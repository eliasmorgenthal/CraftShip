import type { CompilerIR, Diagnostic, Doc, LayoutLine, LineSegment, Mark } from "./types";
import { normalizeMarks } from "./marks";

export const MAX_LINE_WIDTH = 110;
export const MAX_LINES_PER_PAGE = 14;

const NARROW = new Set("!.,:;|iIl'` ");
const WIDE = new Set("@#%MW&QG");

export function measureChar(char: string): number {
  if (char === "\t") return 12;
  if (char === " ") return 4;
  if (NARROW.has(char)) return 2;
  if (WIDE.has(char)) return 7;
  if (char.charCodeAt(0) > 127) return 6;
  return 5;
}

export function measureText(text: string): number {
  return Array.from(text).reduce((width, char) => width + measureChar(char), 0);
}

export function compileToIR(input: Doc): CompilerIR {
  const doc = normalizeMarks(input);
  const diagnostics = collectDiagnostics(doc);
  const lines = layoutDocument(doc);
  const pages = paginate(lines);
  const markMap = doc.marks.map((mark) => ({
    range: [mark.from, mark.to] as [number, number],
    styles: [
      mark.bold ? "bold" : "",
      mark.italic ? "italic" : "",
      mark.color ? `color:${mark.color}` : "",
    ].filter(Boolean),
    click: mark.clickEvent,
    hover: mark.hoverEvent,
  }));

  if (pages.length > 100) {
    diagnostics.push({
      severity: "warning",
      message: "Minecraft written books support 100 pages; export will include only the first 100 pages.",
    });
  }

  return { lines, pages, markMap, diagnostics };
}

export function layoutDocument(doc: Doc): LayoutLine[] {
  const paragraphs = doc.text.split("\n");
  const lines: LayoutLine[] = [];
  let offset = 0;

  for (const paragraph of paragraphs) {
    const paragraphLines = layoutParagraph(doc, paragraph, offset);
    lines.push(...paragraphLines);
    offset += paragraph.length + 1;
  }

  return lines.length > 0 ? lines : [makeLine(doc, 0, 0)];
}

function layoutParagraph(doc: Doc, paragraph: string, offset: number): LayoutLine[] {
  if (paragraph.length === 0) return [makeLine(doc, offset, offset)];

  const lines: LayoutLine[] = [];
  let lineStart = 0;
  let lineWidth = 0;
  let lastBreak = -1;
  let widthAtBreak = 0;

  for (let index = 0; index < paragraph.length; index += 1) {
    const char = paragraph[index];
    const nextWidth = lineWidth + measureChar(char);

    if (char === " " || char === "-") {
      lastBreak = index + 1;
      widthAtBreak = nextWidth;
    }

    if (nextWidth > MAX_LINE_WIDTH && index > lineStart) {
      const breakAt = lastBreak > lineStart ? lastBreak : index;
      lines.push(makeLine(doc, offset + lineStart, offset + breakAt));
      lineStart = breakAt;
      while (paragraph[lineStart] === " ") lineStart += 1;
      index = lineStart - 1;
      lastBreak = -1;
      widthAtBreak = 0;
      lineWidth = 0;
      continue;
    }

    lineWidth = nextWidth;
    if (lastBreak === index + 1) widthAtBreak = lineWidth;
  }

  if (lineStart < paragraph.length) {
    lines.push(makeLine(doc, offset + lineStart, offset + paragraph.length));
  }

  void widthAtBreak;
  return lines;
}

function paginate(lines: LayoutLine[]) {
  const pages = [];
  for (let index = 0; index < lines.length; index += MAX_LINES_PER_PAGE) {
    pages.push({
      index: pages.length,
      lines: lines.slice(index, index + MAX_LINES_PER_PAGE),
    });
  }
  return pages;
}

function makeLine(doc: Doc, from: number, to: number): LayoutLine {
  const text = doc.text.slice(from, to);
  return {
    text,
    from,
    to,
    width: measureText(text),
    segments: segmentLine(doc, from, to),
  };
}

function segmentLine(doc: Doc, from: number, to: number): LineSegment[] {
  if (from === to) return [{ text: "", from, to, marks: [] }];

  const cuts = new Set([from, to]);
  for (const mark of doc.marks) {
    if (mark.to <= from || mark.from >= to) continue;
    cuts.add(Math.max(from, mark.from));
    cuts.add(Math.min(to, mark.to));
  }

  const sorted = Array.from(cuts).sort((a, b) => a - b);
  const segments: LineSegment[] = [];
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const start = sorted[index];
    const end = sorted[index + 1];
    segments.push({
      text: doc.text.slice(start, end),
      from: start,
      to: end,
      marks: doc.marks.filter((mark) => mark.from < end && mark.to > start),
    });
  }
  return segments;
}

function collectDiagnostics(doc: Doc): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  for (const mark of doc.marks) {
    if (mark.clickEvent?.action === "open_url" && !/^https?:\/\//i.test(mark.clickEvent.value)) {
      diagnostics.push({
        severity: "warning",
        message: "open_url click events should start with http:// or https://.",
        from: mark.from,
        to: mark.to,
      });
    }
    if (mark.clickEvent && mark.clickEvent.value.trim() === "") {
      diagnostics.push({
        severity: "error",
        message: "Click events require a non-empty value.",
        from: mark.from,
        to: mark.to,
      });
    }
    if (mark.hoverEvent?.action === "show_text" && String(mark.hoverEvent.contents).trim() === "") {
      diagnostics.push({
        severity: "warning",
        message: "show_text hover events should include visible text.",
        from: mark.from,
        to: mark.to,
      });
    }
  }
  return diagnostics;
}

export function mergeMarks(marks: Mark[]) {
  return marks.reduce<Mark>((merged, mark) => ({
    ...merged,
    bold: merged.bold || mark.bold,
    italic: merged.italic || mark.italic,
    color: mark.color ?? merged.color,
    clickEvent: mark.clickEvent ?? merged.clickEvent,
    hoverEvent: mark.hoverEvent ?? merged.hoverEvent,
  }), { from: 0, to: 0 });
}
