import type { Doc, Mark } from "./types";

export const EMPTY_DOC: Doc = {
  text: "Welcome to CraftShip.\nSelect text, apply marks, and compile a real Minecraft book command.",
  marks: [
    { from: 0, to: 7, bold: true, color: "gold" },
    {
      from: 11,
      to: 20,
      italic: true,
      clickEvent: { action: "open_url", value: "https://minecraft.net" },
      hoverEvent: { action: "show_text", contents: "Minecraft link component" },
    },
  ],
};

export function normalizeMarks(doc: Doc): Doc {
  const length = doc.text.length;
  const marks = doc.marks
    .map((mark) => ({
      ...mark,
      from: clamp(Math.min(mark.from, mark.to), 0, length),
      to: clamp(Math.max(mark.from, mark.to), 0, length),
    }))
    .filter((mark) => mark.to > mark.from)
    .sort((a, b) => a.from - b.from || a.to - b.to);

  return { text: doc.text, marks };
}

export function applyMark(doc: Doc, from: number, to: number, patch: Partial<Mark>): Doc {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  if (start === end) return doc;
  const mark: Mark = {
    from: start,
    to: end,
    ...patch,
  };
  return normalizeMarks({
    text: doc.text,
    marks: [...removeConflictingChannels(doc.marks, start, end, patch), mark],
  });
}

export function toggleBooleanMark(
  doc: Doc,
  from: number,
  to: number,
  channel: "bold" | "italic",
): Doc {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  if (start === end) return doc;

  const enabled = rangeHasBooleanMark(doc, start, end, channel);
  if (enabled) {
    return removeMarkChannels(doc, start, end, [channel]);
  }

  return applyMark(doc, start, end, { [channel]: true });
}

export function removeMarkChannels(
  doc: Doc,
  from: number,
  to: number,
  channels: Array<keyof Mark>,
): Doc {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  if (start === end || channels.length === 0) return doc;

  const marks = doc.marks.flatMap((mark) => {
    if (mark.to <= start || mark.from >= end) return [mark];

    const pieces: Mark[] = [];
    if (mark.from < start) pieces.push({ ...mark, to: start });

    const overlap = stripChannels({
      ...mark,
      from: Math.max(mark.from, start),
      to: Math.min(mark.to, end),
    }, channels);
    if (overlap) pieces.push(overlap);

    if (mark.to > end) pieces.push({ ...mark, from: end });
    return pieces;
  });

  return normalizeMarks({ text: doc.text, marks });
}

export function clearMarksInRange(doc: Doc, from: number, to: number): Doc {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  if (start === end) return doc;

  const marks = doc.marks.flatMap((mark) => {
    if (mark.to <= start || mark.from >= end) return [mark];
    const pieces: Mark[] = [];
    if (mark.from < start) pieces.push({ ...mark, to: start });
    if (mark.to > end) pieces.push({ ...mark, from: end });
    return pieces;
  });

  return normalizeMarks({ text: doc.text, marks });
}

export function updateTextPreservingMarks(doc: Doc, nextText: string): Doc {
  const diff = findSingleSpanDiff(doc.text, nextText);
  const removed = diff.oldEnd - diff.oldStart;
  const inserted = diff.newEnd - diff.oldStart;
  const delta = inserted - removed;

  const marks = doc.marks
    .map((mark) => shiftMarkForEdit(mark, diff.oldStart, diff.oldEnd, delta))
    .filter((mark): mark is Mark => mark !== null);

  return normalizeMarks({ text: nextText, marks });
}

export function activeMarksAt(doc: Doc, index: number): Mark[] {
  return doc.marks.filter((mark) => mark.from <= index && mark.to >= index);
}

function rangeHasBooleanMark(
  doc: Doc,
  from: number,
  to: number,
  channel: "bold" | "italic",
): boolean {
  let cursor = from;
  const marks = doc.marks
    .filter((mark) => mark[channel] && mark.to > from && mark.from < to)
    .sort((a, b) => a.from - b.from || a.to - b.to);

  for (const mark of marks) {
    if (mark.from > cursor) return false;
    cursor = Math.max(cursor, mark.to);
    if (cursor >= to) return true;
  }

  return false;
}

function shiftMarkForEdit(mark: Mark, start: number, oldEnd: number, delta: number): Mark | null {
  const next = { ...mark };

  if (next.to <= start) return next;

  if (next.from >= oldEnd) {
    next.from += delta;
    next.to += delta;
    return next;
  }

  if (next.from < start && next.to > oldEnd) {
    next.to += delta;
    return next.to > next.from ? next : null;
  }

  if (next.from >= start && next.to <= oldEnd) return null;

  if (next.from < start) {
    next.to = start;
    return next.to > next.from ? next : null;
  }

  next.from = start + Math.max(0, delta);
  next.to += delta;
  return next.to > next.from ? next : null;
}

function findSingleSpanDiff(previous: string, next: string) {
  let oldStart = 0;
  while (
    oldStart < previous.length &&
    oldStart < next.length &&
    previous[oldStart] === next[oldStart]
  ) {
    oldStart += 1;
  }

  let oldEnd = previous.length;
  let newEnd = next.length;
  while (
    oldEnd > oldStart &&
    newEnd > oldStart &&
    previous[oldEnd - 1] === next[newEnd - 1]
  ) {
    oldEnd -= 1;
    newEnd -= 1;
  }

  return { oldStart, oldEnd, newEnd };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function removeConflictingChannels(
  marks: Mark[],
  from: number,
  to: number,
  patch: Partial<Mark>,
): Mark[] {
  const channels = conflictingChannels(patch);
  if (channels.length === 0) return marks;

  return marks.flatMap((mark) => {
    if (mark.to <= from || mark.from >= to) return [mark];

    const pieces: Mark[] = [];
    if (mark.from < from) pieces.push({ ...mark, to: from });

    const overlap = stripChannels({
      ...mark,
      from: Math.max(mark.from, from),
      to: Math.min(mark.to, to),
    }, channels);
    if (overlap) pieces.push(overlap);

    if (mark.to > to) pieces.push({ ...mark, from: to });
    return pieces;
  });
}

function conflictingChannels(patch: Partial<Mark>): Array<keyof Mark> {
  const channels: Array<keyof Mark> = [];
  if ("color" in patch) channels.push("color");
  if ("clickEvent" in patch) channels.push("clickEvent");
  if ("hoverEvent" in patch) channels.push("hoverEvent");
  return channels;
}

function stripChannels(mark: Mark, channels: Array<keyof Mark>): Mark | null {
  const next = { ...mark };
  for (const channel of channels) {
    delete next[channel];
  }

  const hasPayload =
    next.bold ||
    next.italic ||
    next.color ||
    next.clickEvent ||
    next.hoverEvent;

  return hasPayload ? next : null;
}
