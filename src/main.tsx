import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Bold,
  Braces,
  Clipboard,
  Code2,
  Eye,
  FileDown,
  FileUp,
  Highlighter,
  Italic,
  Palette,
  MousePointerClick,
  RotateCcw,
  RotateCw,
  Unlink,
  Trash2,
} from "lucide-react";
import "./styles.css";
import { TEMPLATES } from "./templates";
import {
  EMPTY_DOC,
  applyMark,
  clearMarksInRange,
  normalizeMarks,
  removeMarkChannels,
  toggleBooleanMark,
  updateTextPreservingMarks,
} from "./compiler/marks";
import { compileToIR } from "./compiler/layout";
import { exportGiveCommand } from "./compiler/exporter";
import type { ClickAction, ClickEvent, Doc, HoverAction, HoverEvent, Mark } from "./compiler/types";

const COLORS = ["black", "dark_blue", "dark_green", "dark_aqua", "dark_red", "gold", "gray", "white"];
const CLICK_ACTIONS: ClickAction[] = ["run_command", "suggest_command", "open_url", "copy_to_clipboard"];
const HOVER_ACTIONS: HoverAction[] = ["show_text", "show_item", "show_entity"];
const PROJECT_FILE_VERSION = 1;

function App() {
  const [doc, setDoc] = useState<Doc>(EMPTY_DOC);
  const [selection, setSelection] = useState({ from: 0, to: 0 });
  const [color, setColor] = useState("gold");
  const [clickAction, setClickAction] = useState<ClickAction>("suggest_command");
  const [clickValue, setClickValue] = useState("");
  const [hoverAction, setHoverAction] = useState<HoverAction>("show_text");
  const [hoverValue, setHoverValue] = useState("");
  const [history, setHistory] = useState<Doc[]>([]);
  const [future, setFuture] = useState<Doc[]>([]);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const selectionRef = useRef(selection);
  const lastRangeRef = useRef(selection);

  const ir = useMemo(() => compileToIR(doc), [doc]);
  const command = useMemo(() => exportGiveCommand(ir), [ir]);

  useEffect(() => {
    const range = selection.from !== selection.to ? selection : null;
    const selectedClick = range ? findSelectedClickEvent(doc, range.from, range.to) : undefined;
    const selectedHover = range ? findSelectedHoverEvent(doc, range.from, range.to) : undefined;

    setClickAction(selectedClick?.action ?? "suggest_command");
    setClickValue(selectedClick?.value ?? "");
    setHoverAction(selectedHover?.action ?? "show_text");
    setHoverValue(selectedHover ? eventContentsToInput(selectedHover.contents) : "");
  }, [doc, selection]);

  function commit(next: Doc) {
    setHistory((items) => [...items.slice(-40), doc]);
    setFuture([]);
    setDoc(next);
  }

  function updateSelection() {
    const editor = editorRef.current;
    if (!editor) return;
    const next = { from: editor.selectionStart, to: editor.selectionEnd };
    selectionRef.current = next;
    if (next.from !== next.to) {
      lastRangeRef.current = next;
    }
    setSelection(next);
  }

  function restoreSelection(range = selectionRef.current) {
    requestAnimationFrame(() => {
      const editor = editorRef.current;
      if (!editor) return;
      editor.selectionStart = range.from;
      editor.selectionEnd = range.to;
      editor.focus();
    });
  }

  function markSelection(patch: Partial<Mark>) {
    const current = selectionRef.current;
    const fallback = lastRangeRef.current;
    const { from, to } = current.from !== current.to ? current : fallback;
    if (from === to) return;
    commit(applyMark(doc, from, to, patch));
    restoreSelection({ from, to });
  }

  function transformSelection(transform: (from: number, to: number) => Doc) {
    const current = selectionRef.current;
    const fallback = lastRangeRef.current;
    const range = current.from !== current.to ? current : fallback;
    if (range.from === range.to) return;
    commit(transform(range.from, range.to));
    restoreSelection(range);
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setFuture((items) => [doc, ...items]);
    setHistory((items) => items.slice(0, -1));
    setDoc(previous);
  }

  function redo() {
    const next = future[0];
    if (!next) return;
    setHistory((items) => [...items, doc]);
    setFuture((items) => items.slice(1));
    setDoc(next);
  }

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;

      const key = event.key.toLowerCase();
      if (key === "l") {
        event.preventDefault();
        redo();
        return;
      }

      if (key === "k") {
        event.preventDefault();
        undo();
        return;
      }

      if (key === "b") {
        event.preventDefault();
        transformSelection((from, to) => toggleBooleanMark(doc, from, to, "bold"));
        return;
      }

      if (key === "i") {
        event.preventDefault();
        transformSelection((from, to) => toggleBooleanMark(doc, from, to, "italic"));
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [doc, future, history]);

  function loadTemplate(templateId: string) {
    const template = TEMPLATES.find((item) => item.id === templateId);
    if (!template) return;
    commit({
      text: template.doc.text,
      marks: template.doc.marks.map((mark) => ({ ...mark })),
    });
    const range = { from: 0, to: 0 };
    selectionRef.current = range;
    lastRangeRef.current = range;
    setSelection(range);
  }

  function exportProject() {
    const project = {
      version: PROJECT_FILE_VERSION,
      app: "CraftShip",
      doc,
    };
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${projectFileName(doc)}.craftship`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function importProject(file: File) {
    try {
      const contents = await file.text();
      const project = JSON.parse(contents);
      const nextDoc = readProjectDoc(project);
      commit(nextDoc);
      const range = { from: 0, to: 0 };
      selectionRef.current = range;
      lastRangeRef.current = range;
      setSelection(range);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Could not import that CraftShip project.");
    }
  }

  return (
    <main className="h-screen overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="app-shell">
        <aside className="panel sidebar-panel border-r border-zinc-800">
          <header className="mb-5">
            <div className="flex items-center gap-2 text-sm text-emerald-300">
              <Code2 size={16} />
              CraftShip 1.21.11
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal">Book Compiler IDE</h1>
          </header>

          <section className="tool-section">
            <h2>Templates</h2>
            <select defaultValue="" onChange={(event) => {
              loadTemplate(event.target.value);
              event.currentTarget.value = "";
            }}>
              <option value="" disabled>Load template...</option>
              {TEMPLATES.map((template) => (
                <option key={template.id} value={template.id}>{template.name}</option>
              ))}
            </select>
            <div className="template-list">
              {TEMPLATES.map((template) => (
                <button
                  className="template-button"
                  key={template.id}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => loadTemplate(template.id)}
                  title={template.description}
                >
                  <span>{template.name}</span>
                  <small>{template.description}</small>
                </button>
              ))}
            </div>
          </section>

          <section className="tool-section">
            <h2>Marks</h2>
            <div className="grid grid-cols-4 gap-2">
              <IconButton label="Toggle bold" onClick={() => transformSelection((from, to) => toggleBooleanMark(doc, from, to, "bold"))}>
                <Bold size={18} />
              </IconButton>
              <IconButton label="Toggle italic" onClick={() => transformSelection((from, to) => toggleBooleanMark(doc, from, to, "italic"))}>
                <Italic size={18} />
              </IconButton>
              <IconButton label="Clear range marks" onClick={() => {
                const current = selectionRef.current;
                const range = current.from !== current.to ? current : lastRangeRef.current;
                commit(clearMarksInRange(doc, range.from, range.to));
                restoreSelection(range);
              }}>
                <Trash2 size={18} />
              </IconButton>
              <IconButton label="Copy command" onClick={() => navigator.clipboard?.writeText(command)}>
                <Clipboard size={18} />
              </IconButton>
            </div>
          </section>

          <section className="tool-section">
            <h2>Color</h2>
            <div className="grid grid-cols-4 gap-2">
              {COLORS.map((item) => (
                <button
                  className={`swatch ${color === item ? "ring-2 ring-emerald-300" : ""}`}
                  key={item}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setColor(item);
                    markSelection({ color: item });
                  }}
                  title={item}
                  style={{ background: colorToCss(item) }}
                />
              ))}
              <IconButton label="Remove color" onClick={() => transformSelection((from, to) => removeMarkChannels(doc, from, to, ["color"]))}>
                <Palette size={18} />
              </IconButton>
            </div>
          </section>

          <section className="tool-section">
            <h2>Click Event</h2>
            <select value={clickAction} onChange={(event) => setClickAction(event.target.value as ClickAction)}>
              {CLICK_ACTIONS.map((action) => <option key={action}>{action}</option>)}
            </select>
            <input value={clickValue} onChange={(event) => setClickValue(event.target.value)} />
            <button
              className="command-button"
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => markSelection({ clickEvent: { action: clickAction, value: clickValue } })}
            >
              <MousePointerClick size={16} />
              Attach click event
            </button>
            <button
              className="command-button"
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => transformSelection((from, to) => removeMarkChannels(doc, from, to, ["clickEvent"]))}
            >
              <Unlink size={16} />
              Remove click event
            </button>
          </section>

          <section className="tool-section">
            <h2>Hover Event</h2>
            <select value={hoverAction} onChange={(event) => setHoverAction(event.target.value as HoverAction)}>
              {HOVER_ACTIONS.map((action) => <option key={action}>{action}</option>)}
            </select>
            <input value={hoverValue} onChange={(event) => setHoverValue(event.target.value)} />
            <button
              className="command-button"
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => markSelection({ hoverEvent: { action: hoverAction, contents: hoverValue } })}
            >
              <Highlighter size={16} />
              Attach hover event
            </button>
            <button
              className="command-button"
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => transformSelection((from, to) => removeMarkChannels(doc, from, to, ["hoverEvent"]))}
            >
              <Unlink size={16} />
              Remove hover event
            </button>
          </section>

          <section className="tool-section">
            <h2>History</h2>
            <div className="grid grid-cols-2 gap-2">
              <button className="command-button" type="button" disabled={!history.length} onMouseDown={(event) => event.preventDefault()} onClick={undo}><RotateCcw size={16} /> Undo</button>
              <button className="command-button" type="button" disabled={!future.length} onMouseDown={(event) => event.preventDefault()} onClick={redo}><RotateCw size={16} /> Redo</button>
            </div>
          </section>

          <section className="tool-section">
            <h2>Project Files</h2>
            <button className="command-button" type="button" onClick={exportProject}>
              <FileDown size={16} />
              Export .craftship
            </button>
            <button className="command-button" type="button" onClick={() => importRef.current?.click()}>
              <FileUp size={16} />
              Import .craftship
            </button>
            <input
              ref={importRef}
              accept=".craftship,application/json"
              className="hidden"
              type="file"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) void importProject(file);
                event.currentTarget.value = "";
              }}
            />
          </section>
        </aside>

        <section className="flex min-w-0 flex-col border-r border-zinc-800">
          <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3">
            <div>
              <div className="text-xs uppercase tracking-wider text-zinc-500">Source Model</div>
              <div className="text-sm text-zinc-300">{doc.text.length} chars · {doc.marks.length} marks · selection {selection.from}:{selection.to}</div>
            </div>
            <div className="rounded bg-zinc-900 px-3 py-1 font-mono text-xs text-emerald-300">Doc(AST) → IR → SNBT</div>
          </div>
          <textarea
            ref={editorRef}
            className="editor"
            spellCheck={false}
            value={doc.text}
            onChange={(event) => commit(updateTextPreservingMarks(doc, event.target.value))}
            onSelect={updateSelection}
            onKeyUp={updateSelection}
            onMouseUp={updateSelection}
          />
        </section>

        <aside className="panel min-w-0 overflow-y-auto">
          <section className="mb-5">
            <div className="mb-3 flex items-center gap-2 text-sm text-emerald-300">
              <Eye size={16} />
              Minecraft Preview
            </div>
            <div className="space-y-4">
              {ir.pages.map((page) => (
                <article className="book-page" key={page.index}>
                  <div className="mb-2 flex justify-between text-xs text-zinc-500">
                    <span>Page {page.index + 1}</span>
                    <span>{page.lines.length}/14 lines</span>
                  </div>
                  <div className="minecraft-lines">
                    {page.lines.map((line, index) => (
                      <div className="minecraft-line" key={`${line.from}-${index}`}>
                        {line.segments.map((segment) => renderSegment(segment.text, segment.marks, `${segment.from}-${segment.to}`))}
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="mb-5">
            <div className="mb-2 flex items-center gap-2 text-sm text-emerald-300">
              <Braces size={16} />
              IR Debug
            </div>
            <pre className="debug-block">{JSON.stringify({
              lines: ir.lines.map((line) => ({ text: line.text, from: line.from, to: line.to, width: line.width })),
              pages: ir.pages.map((page) => page.lines.map((line) => line.text)),
              markMap: ir.markMap,
              diagnostics: ir.diagnostics,
            }, null, 2)}</pre>
          </section>

          <section>
            <div className="mb-2 text-sm text-emerald-300">Export Command</div>
            <pre className="debug-block whitespace-pre-wrap break-words">{command}</pre>
          </section>
        </aside>
      </div>
    </main>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button className="icon-button" type="button" onMouseDown={(event) => event.preventDefault()} onClick={onClick} title={label} aria-label={label}>
      {children}
    </button>
  );
}

function renderSegment(text: string, marks: Mark[], key: string) {
  const merged = marks.reduce<Partial<Mark>>((item, mark) => ({
    ...item,
    bold: item.bold || mark.bold,
    italic: item.italic || mark.italic,
    color: mark.color ?? item.color,
    clickEvent: mark.clickEvent ?? item.clickEvent,
    hoverEvent: mark.hoverEvent ?? item.hoverEvent,
  }), {});
  return (
    <span
      key={key}
      title={[
        merged.clickEvent ? `click: ${merged.clickEvent.action} ${merged.clickEvent.value}` : "",
        merged.hoverEvent ? `hover: ${merged.hoverEvent.action}` : "",
      ].filter(Boolean).join(" | ") || undefined}
      style={{
        background: merged.hoverEvent ? "rgb(52 211 153 / 0.2)" : undefined,
        borderBottom: merged.clickEvent ? "1px solid currentColor" : undefined,
        color: merged.color ? colorToCss(merged.color) : undefined,
        fontWeight: merged.bold ? 800 : 400,
        fontStyle: merged.italic ? "italic" : "normal",
      }}
    >
      {text || " "}
    </span>
  );
}

function findSelectedClickEvent(doc: Doc, from: number, to: number): ClickEvent | undefined {
  return findSelectedEvent(doc, from, to, "clickEvent");
}

function findSelectedHoverEvent(doc: Doc, from: number, to: number): HoverEvent | undefined {
  return findSelectedEvent(doc, from, to, "hoverEvent");
}

function findSelectedEvent<T extends "clickEvent" | "hoverEvent">(
  doc: Doc,
  from: number,
  to: number,
  channel: T,
): Mark[T] | undefined {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  const containing = doc.marks.find((mark) => mark[channel] && mark.from <= start && mark.to >= end);
  if (containing?.[channel]) return containing[channel];

  const overlapping = doc.marks.find((mark) => mark[channel] && mark.from < end && mark.to > start);
  return overlapping?.[channel];
}

function eventContentsToInput(contents: unknown): string {
  if (typeof contents === "string") return contents;
  if (contents === undefined || contents === null) return "";
  try {
    return JSON.stringify(contents);
  } catch {
    return String(contents);
  }
}

function readProjectDoc(project: unknown): Doc {
  if (!isRecord(project)) {
    throw new Error("That file is not a valid CraftShip project.");
  }

  const candidate = "doc" in project ? project.doc : project;
  if (!isRecord(candidate) || typeof candidate.text !== "string" || !Array.isArray(candidate.marks)) {
    throw new Error("That file does not contain a valid CraftShip document.");
  }

  const marks = candidate.marks.map((mark) => {
    if (
      !isRecord(mark) ||
      typeof mark.from !== "number" ||
      typeof mark.to !== "number"
    ) {
      throw new Error("That project has an invalid mark range.");
    }

    return {
      ...mark,
      from: mark.from,
      to: mark.to,
    } as Mark;
  });

  return normalizeMarks({ text: candidate.text, marks });
}

function projectFileName(doc: Doc) {
  const firstLine = doc.text.split(/\r?\n/, 1)[0]?.trim() || "CraftShip Project";
  const cleaned = firstLine
    .replace(/[^a-z0-9 _-]/gi, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 48);

  return cleaned || "CraftShip-Project";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function colorToCss(color: string) {
  const map: Record<string, string> = {
    black: "#000000",
    dark_blue: "#0000aa",
    dark_green: "#00aa00",
    dark_aqua: "#00aaaa",
    dark_red: "#aa0000",
    gold: "#ffaa00",
    gray: "#aaaaaa",
    white: "#ffffff",
  };
  return map[color] ?? color;
}

const rootElement = document.getElementById("root")!;
const root = window.__craftshipRoot ?? createRoot(rootElement);
window.__craftshipRoot = root;

root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

declare global {
  interface Window {
    __craftshipRoot?: ReturnType<typeof createRoot>;
  }
}
