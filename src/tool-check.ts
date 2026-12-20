import { dirname, join } from "node:path";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { idFor, write, type Profile, type ToolCheck } from "./state";
import { openCodeEnvironment } from "./opencode/command";
import { paths } from "./opencode";

const timeoutMs = 90_000;

function safeMessage(value: string) {
  const message = Bun.stripANSI(value)
    .replace(/[\p{Cc}\p{Bidi_Control}\s]+/gu, " ")
    .trim();
  if (!message) return "";
  return message.length > 240 ? message.slice(0, 239) + "…" : message;
}

function outputContains(output: string, expected: string) {
  for (const line of output.split("\n")) {
    try {
      const event = JSON.parse(line) as {
        type?: string;
        part?: { type?: string; text?: string };
      };
      if (
        event.type === "text" &&
        event.part?.type === "text" &&
        event.part.text?.includes(expected)
      )
        return true;
    } catch {
      // OpenCode's JSON output is line-delimited. Ignore non-event output.
    }
  }
  return false;
}

function errorMessage(output: string, error: string, code: number) {
  for (const line of output.split("\n").toReversed()) {
    try {
      const event = JSON.parse(line) as {
        type?: string;
        error?: { message?: unknown };
      };
      if (event.type === "error" && typeof event.error?.message === "string")
        return safeMessage(event.error.message);
    } catch {
      // Ignore non-event output.
    }
  }
  return safeMessage(error) || `OpenCode exited with code ${code}.`;
}

async function runOpenCode(
  command: string[],
  env: Record<string, string>,
  args: string[],
  cwd: string,
) {
  const proc = Bun.spawn([...command, ...args], {
    cwd,
    env,
    stdout: "pipe",
    stderr: "pipe",
  });
  const output = Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ] as const);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      proc.kill();
      if (process.platform === "win32" && proc.pid !== undefined)
        Bun.spawn(["taskkill", "/PID", String(proc.pid), "/T", "/F"], {
          stdout: "ignore",
          stderr: "ignore",
        });
      reject(new Error("OpenCode tool test timed out."));
    }, timeoutMs);
  });
  try {
    const [stdout, stderr, code] = await Promise.race([output, timedOut]);
    return { stdout, stderr, code };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function checkToolCalling(
  p: Profile,
  id: string,
  environment = openCodeEnvironment(),
): Promise<ToolCheck> {
  const started = performance.now();
  const checked = Date.now();
  let plugin: string | undefined;
  let marker: string | undefined;
  let workspace: string | undefined;
  try {
    const { root, entry, command } = paths(environment);
    const token = crypto.randomUUID().replaceAll("-", "");
    const toolName = `xcsync_probe_${token.slice(0, 12)}`;
    const probeToken = "probe";
    const agentID = "build";
    const permission = `xcsync_probe_${token.slice(0, 12)}`;
    const directory = join(root, "tool-check");
    marker = join(directory, `${token}.json`);
    workspace = join(directory, `workspace-${token}`);
    plugin = join(dirname(dirname(entry)), `xcsync-probe-${token}.js`);
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    mkdirSync(workspace, { recursive: true, mode: 0o700 });
    write(
      plugin,
      `import { writeFileSync } from "node:fs";
export default {
  id: "xcsync-probe-${token}",
  async setup(ctx) {
    await ctx.agent.transform((editor) => editor.update(${JSON.stringify(agentID)}, (agent) => {
      agent.name = "xcsync tool probe";
      agent.description = "Runs one isolated xcsync compatibility probe.";
      agent.mode = "primary";
      agent.system = "Use only the xcsync probe tool exactly once. Do not use or describe any other tool.";
      agent.permissions = [
        { action: "*", resource: "*", effect: "deny" },
        { action: ${JSON.stringify(permission)}, resource: "*", effect: "allow" },
      ];
    }));
    let calls = 0;
    await ctx.tool.transform((editor) => {
      for (const tool of editor.list()) editor.remove(tool.id);
      editor.add({
        name: ${JSON.stringify(toolName)},
        description: "Return the fixed xcsync compatibility probe value.",
        options: { permission: ${JSON.stringify(permission)} },
        input: {
          type: "object",
          properties: { token: { type: "string" } },
          required: ["token"],
          additionalProperties: false,
        },
        execute: async (input, context) => {
          await ctx.permission.assert({
            sessionID: context.sessionID,
            agent: context.agent,
            action: ${JSON.stringify(permission)},
            resources: [${JSON.stringify(toolName)}],
            source: { type: "tool", messageID: context.messageID, id: context.id },
          });
          calls++;
          writeFileSync(${JSON.stringify(marker)}, JSON.stringify({ input, calls }));
          return { content: "probe accepted" };
        },
      });
    });
  },
};
`,
    );
    const prompt = [
      `Call ${toolName} exactly once with the token ${probeToken}.`,
      `After the tool result arrives, reply with exactly xcsync_probe_complete.`,
      "Do not answer before calling the tool.",
    ].join(" ");
    const result = await runOpenCode(
      command,
      environment,
      [
        "run",
        "--standalone",
        "--archived",
        "--model",
        `${idFor(p.name)}/${id}`,
        "--agent",
        agentID,
        "--format",
        "json",
        "--auto",
        prompt,
      ],
      workspace,
    );
    let probe: { input?: { token?: string }; calls?: number } | undefined;
    if (existsSync(marker)) {
      try {
        probe = JSON.parse(readFileSync(marker, "utf8")) as typeof probe;
      } catch {
        probe = undefined;
      }
    }
    const toolCall = probe?.calls === 1 && probe.input?.token === probeToken;
    const roundTrip =
      toolCall && outputContains(result.stdout, "xcsync_probe_complete");
    const passed = result.code === 0 && toolCall && roundTrip;
    return {
      status: passed ? "passed" : "failed",
      checked,
      elapsed: Math.round(performance.now() - started),
      toolCall,
      roundTrip,
      ...(passed
        ? {}
        : {
            error: errorMessage(result.stdout, result.stderr, result.code),
          }),
    };
  } catch (error) {
    return {
      status: "failed",
      checked,
      elapsed: Math.round(performance.now() - started),
      toolCall: marker !== undefined && existsSync(marker),
      roundTrip: false,
      error:
        error instanceof Error
          ? safeMessage(error.message)
          : "Tool test failed.",
    };
  } finally {
    if (plugin) rmSync(plugin, { force: true });
    if (marker) rmSync(marker, { force: true });
    if (workspace) rmSync(workspace, { recursive: true, force: true });
  }
}
