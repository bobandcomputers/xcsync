import { expect, test } from "bun:test";
import {
  modelsByProvider,
  providerModelRows,
  textModelIDs,
} from "../src/model-list";
import { modelTable } from "../src/model-table";

test("groups each model with the providers that expose it", () => {
  expect(
    modelsByProvider([
      { name: "backup", ids: ["zeta", "shared"] },
      { name: "primary", ids: ["shared", "alpha", "alpha"] },
    ]),
  ).toEqual([
    {
      name: "alpha",
      lastCheck: null,
      providerCount: 1,
      providers: ["primary"],
    },
    {
      name: "shared",
      lastCheck: null,
      providerCount: 2,
      providers: ["backup", "primary"],
    },
    { name: "zeta", lastCheck: null, providerCount: 1, providers: ["backup"] },
  ]);
});

test("the reply picker counts only cached, text-capable providers for each exact ID", () => {
  const chat = {
    values: { type: "chat" as const, input: ["text"], output: ["text"] },
    matches: {},
    sources: {},
  };
  const image = { ...chat, values: { ...chat.values, output: ["image"] } };
  const models = modelsByProvider(
    [
      {
        name: "work",
        ids: textModelIDs(
          { "org/shared": chat, shared: chat, retired: chat, art: image },
          ["shared", "org/shared", "missing", "art"],
        ),
      },
      {
        name: "backup",
        ids: textModelIDs({ "org/shared": chat, shared: image, alpha: chat }),
      },
    ],
    "providerCount",
  );
  expect(models.map(({ name, providers }) => [name, providers])).toEqual([
    ["org/shared", ["backup", "work"]],
    ["alpha", ["backup"]],
    ["shared", ["work"]],
  ]);
});

test("the latest reply test wins among providers that still list the model", () => {
  const sources = [
    {
      name: "primary",
      ids: ["a", "b"],
      replies: {
        a: { status: "failed", checked: 30 },
        b: { status: "replied", checked: 10 },
      },
    },
    {
      name: "backup",
      ids: ["a", "b"],
      replies: {
        a: { status: "replied", checked: 20 },
        b: { status: "replied", checked: 20 },
      },
    },
    {
      name: "retired",
      ids: [],
      replies: {
        a: { status: "replied", checked: 40 },
        b: { status: "failed", checked: 40 },
      },
    },
    { name: "unchecked", ids: ["a", "b"] },
  ] as const;
  for (const order of [sources, sources.toReversed()]) {
    expect(modelsByProvider(order).map((m) => m.lastCheck)).toEqual([
      { status: "failed", checked: 30, provider: "primary" },
      { status: "replied", checked: 20, provider: "backup" },
    ]);
  }
});

test("breaks equal reply-test times by provider name", () => {
  expect(
    modelsByProvider([
      {
        name: "zulu",
        ids: ["model"],
        replies: { model: { status: "failed", checked: 10 } },
      },
      {
        name: "alpha",
        ids: ["model"],
        replies: { model: { status: "replied", checked: 10 } },
      },
    ])[0]?.lastCheck,
  ).toEqual({ provider: "alpha", status: "replied", checked: 10 });
});

test("provider rows keep other sources and distinguish selection from reply status", () => {
  const models = modelsByProvider([
    {
      name: "work",
      ids: ["image-model", "chat-model", "chat-model"],
      replies: { "chat-model": { status: "failed", checked: 42 } },
    },
    { name: "backup", ids: ["other", "chat-model"] },
  ]);
  expect(providerModelRows(models, "work", ["chat-model"])).toEqual([
    {
      name: "chat-model",
      enabled: true,
      lastCheck: { provider: "work", status: "failed", checked: 42 },
      providerCount: 2,
      providers: ["backup", "work"],
    },
    {
      name: "image-model",
      enabled: false,
      lastCheck: null,
      providerCount: 1,
      providers: ["work"],
    },
  ]);
});

test("table has four columns with emoji-only checks and comma-separated providers", () => {
  const models = modelsByProvider([
    {
      name: "work",
      ids: ["alpha", "beta", "image"],
      replies: {
        alpha: { status: "replied", checked: 10 },
        beta: { status: "failed", checked: 11 },
      },
    },
    { name: "backup", ids: ["alpha"] },
  ]);
  const table = Bun.stripANSI(modelTable(models, 100));
  const cells = table
    .split("\n")
    .filter((line) => line.startsWith("│"))
    .map((line) =>
      line
        .split("│")
        .slice(1, -1)
        .map((text) => text.trim()),
    );
  expect(cells).toEqual([
    ["Model", "Last active", "#", "Providers"],
    [
      "alpha",
      expect.stringMatching(/^✅ \d{2}-\d{2} \d{2}:\d{2}$/),
      "2",
      "backup, work",
    ],
    [
      "beta",
      expect.stringMatching(/^❌ \d{2}-\d{2} \d{2}:\d{2}$/),
      "1",
      "work",
    ],
    ["image", "⚪", "1", "work"],
  ]);
  const compact = Bun.stripANSI(modelTable(models, 26));
  expect(compact).toMatch(/✅ \d{2}-\d{2}/);
  expect(compact).toMatch(/❌ \d{2}-\d{2}/);
  expect(Bun.stripANSI(modelTable(models, 22))).toMatch(/│alpha│✅│2│/);
  expect(modelTable([], 80)).toBe("");
});

test("narrow tables preserve full identifiers and align wide characters and multi-digit counts", () => {
  const id = "org/例子-very-long-model-" + "界".repeat(27);
  const providers = Array.from(
    { length: 12 },
    (_, i) => "provider" + String(i).padStart(2, "0"),
  );
  const models = modelsByProvider(
    providers.map((name) => ({ name, ids: [id] })),
  );
  expect(modelTable(models, 12)).toContain("wider");
  for (const width of [18, 22, 26, 32, 40, 60, 80, 120]) {
    const lines = Bun.stripANSI(modelTable(models, width)).split("\n");
    const widths = lines.map((line) => Bun.stringWidth(line));
    expect(Math.max(...widths)).toBeLessThanOrEqual(width);
    const rows = lines.slice(3, -1).map((line) =>
      line
        .split("│")
        .slice(1, -1)
        .map((text) => text.trim()),
    );
    expect(rows.map((row) => row[0]).join("")).toBe(id);
    expect(rows.map((row) => row[1]).join("")).toBe("⚪");
    expect(rows.map((row) => row[2]).join("")).toBe("12");
    expect(
      rows
        .map((row) => row[3])
        .join("")
        .replaceAll(" ", ""),
    ).toBe(providers.join(","));
  }
});
