import { styleText } from "node:util";
import type { ModelProviders } from "./model-list";

const icons = { replied: "✅", failed: "❌", unchecked: "⚪" };

export function replyLegend(columns: number) {
  const compact = columns < 14;
  return [
    `${icons.replied} Active`,
    `${icons.failed} ${compact ? "Inactive" : "Not active"}`,
    `${icons.unchecked} Unchecked`,
  ].join(columns < 35 ? "\n" : "  ");
}

function pad(
  text: string,
  width: number,
  align: "left" | "center" | "right" = "left",
) {
  const space = Math.max(0, width - Bun.stringWidth(text));
  const before =
    align === "left" ? 0 : align === "right" ? space : Math.floor(space / 2);
  return " ".repeat(before) + text + " ".repeat(space - before);
}

function lastCheck(model: ModelProviders, columns: number) {
  if (!model.lastCheck) return icons.unchecked;
  const status = icons[model.lastCheck.status];
  if (columns < 24) return status;
  const date = new Date(model.lastCheck.checked);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  if (columns < 40) return `${status} ${month}-${day}`;
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${status} ${month}-${day} ${hour}:${minute}`;
}

export function modelTable(models: readonly ModelProviders[], columns: number) {
  if (!models.length) return "";
  if (columns < 18)
    return Bun.wrapAnsi("Model table needs a wider terminal.", columns);
  const compact = columns < 68;
  const tiny = columns <= 22;
  const margin = columns < 36 ? "" : " ";
  const modelLabel = tiny ? "M" : "Model";
  const checkLabel = tiny ? "T" : compact ? "Active" : "Last active";
  const countLabel = "#";
  const providerLabel = tiny ? "P" : columns < 32 ? "From" : "Providers";
  let countWidth = countLabel.length;
  let longestName = modelLabel.length;
  let longestList = providerLabel.length;
  const rows = models.map((model) => {
    const providers = model.providers.join(", ");
    const count = String(model.providerCount);
    countWidth = Math.max(countWidth, count.length);
    longestName = Math.max(longestName, Bun.stringWidth(model.name));
    longestList = Math.max(longestList, Bun.stringWidth(providers));
    return {
      name: model.name,
      check: lastCheck(model, columns),
      count,
      providers,
    };
  });
  const checkWidth = Math.max(
    Bun.stringWidth(icons.unchecked),
    checkLabel.length,
    ...rows.map((row) => Bun.stringWidth(row.check)),
  );

  // Split the space left by the dividers and numeric columns, lending spare room to either side.
  const available = columns - 5 - 8 * margin.length - checkWidth - countWidth;
  const nameWidth = Math.min(
    longestName,
    Math.max(Math.floor(available / 2), available - longestList),
    Math.max(1, available - providerLabel.length),
  );
  const listWidth = Math.max(1, Math.min(longestList, available - nameWidth));
  const widths = [nameWidth, checkWidth, countWidth, listWidth];
  const rules = widths.map((width) => "─".repeat(width + 2 * margin.length));
  const border = (left: string, middle: string, right: string) =>
    styleText("dim", left + rules.join(middle) + right);
  const divider = styleText("dim", "│");
  function line(name: string, check: string, count: string, providers: string) {
    const cells = [
      pad(name, nameWidth),
      pad(check, checkWidth, "center"),
      pad(count, countWidth, "right"),
      pad(providers, listWidth),
    ];
    return `${divider}${margin}${cells.join(margin + divider + margin)}${margin}${divider}`;
  }

  const lines = [
    border("╭", "┬", "╮"),
    styleText(
      ["bold", "cyan"],
      line(modelLabel, checkLabel, countLabel, providerLabel),
    ),
    border("├", "┼", "┤"),
  ];
  for (const row of rows) {
    const names = Bun.wrapAnsi(row.name, nameWidth, {
      hard: true,
      trim: false,
      wordWrap: false,
    }).split("\n");
    const lists = Bun.wrapAnsi(row.providers, listWidth, { hard: true }).split(
      "\n",
    );
    for (let i = 0; i < Math.max(names.length, lists.length); i++) {
      const name = names[i];
      lines.push(
        line(
          name ? styleText("bold", name) : "",
          i ? "" : row.check,
          i ? "" : row.count,
          lists[i] ?? "",
        ),
      );
    }
  }
  lines.push(border("╰", "┴", "╯"));
  return lines.join("\n");
}
