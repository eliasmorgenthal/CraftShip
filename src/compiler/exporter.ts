import type { ClickEvent, CompilerIR, HoverEvent, MinecraftTextComponent } from "./types";
import { mergeMarks } from "./layout";

const DEFAULT_BOOK_COLOR = "black";

export function exportGiveCommand(ir: CompilerIR, title = "CraftShip", author = "CraftShip") {
  const pages: MinecraftTextComponent[] = ir.pages.slice(0, 100).map((page) => {
    const components: MinecraftTextComponent[] = [];
    page.lines.forEach((line, lineIndex) => {
      line.segments.forEach((segment) => {
        if (segment.text.length === 0) return;
        const mark = mergeMarks(segment.marks);
        components.push({
          text: segment.text,
          bold: Boolean(mark.bold),
          italic: Boolean(mark.italic),
          color: mark.color ?? DEFAULT_BOOK_COLOR,
          click_event: mark.clickEvent ? toModernClickEvent(mark.clickEvent) : undefined,
          hover_event: mark.hoverEvent ? toModernHoverEvent(mark.hoverEvent) : undefined,
        });
      });
      if (lineIndex < page.lines.length - 1) {
        components.push({
          text: "\n",
          bold: false,
          italic: false,
          color: DEFAULT_BOOK_COLOR,
        });
      }
    });
    return {
      text: "",
      bold: false,
      italic: false,
      color: DEFAULT_BOOK_COLOR,
      extra: components,
    };
  });

  const content = snbt({
    title,
    author,
    pages,
  });

  return `/give @p written_book[minecraft:written_book_content=${content}]`;
}

function toModernClickEvent(event: ClickEvent): Record<string, unknown> {
  if (event.action === "open_url") {
    return { action: event.action, url: event.value };
  }
  if (event.action === "run_command" || event.action === "suggest_command") {
    return { action: event.action, command: event.value };
  }
  return { action: event.action, value: event.value };
}

function toModernHoverEvent(event: HoverEvent): Record<string, unknown> {
  if (event.action === "show_text") {
    return { action: event.action, value: event.contents };
  }

  if (
    event.action === "show_item" &&
    typeof event.contents === "object" &&
    event.contents !== null
  ) {
    return { action: event.action, ...(event.contents as Record<string, unknown>) };
  }

  if (
    event.action === "show_entity" &&
    typeof event.contents === "object" &&
    event.contents !== null
  ) {
    const contents = event.contents as Record<string, unknown>;
    const { type, id, ...rest } = contents;
    return {
      action: event.action,
      ...rest,
      uuid: id,
      id: type,
    };
  }

  return { action: event.action, value: event.contents };
}

function snbt(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return quote(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return `[${value.map(snbt).join(",")}]`;
  if (typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .map(([key, item]) => `${key}:${snbt(item)}`)
      .join(",")}}`;
  }
  return quote(String(value));
}

function quote(value: string) {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
}
