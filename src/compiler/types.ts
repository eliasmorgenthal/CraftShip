export type ClickAction =
  | "run_command"
  | "suggest_command"
  | "open_url"
  | "copy_to_clipboard";

export type HoverAction = "show_text" | "show_item" | "show_entity";

export type ClickEvent = {
  action: ClickAction;
  value: string;
};

export type HoverEvent = {
  action: HoverAction;
  contents: unknown;
};

export type Mark = {
  from: number;
  to: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  clickEvent?: ClickEvent;
  hoverEvent?: HoverEvent;
};

export type Doc = {
  text: string;
  marks: Mark[];
};

export type Line = string;
export type Page = Line[];

export type LineSegment = {
  text: string;
  from: number;
  to: number;
  marks: Mark[];
};

export type LayoutLine = {
  text: string;
  from: number;
  to: number;
  width: number;
  segments: LineSegment[];
};

export type IRPage = {
  index: number;
  lines: LayoutLine[];
};

export type Diagnostic = {
  severity: "warning" | "error";
  message: string;
  from?: number;
  to?: number;
};

export type CompilerIR = {
  lines: LayoutLine[];
  pages: IRPage[];
  markMap: Array<{
    range: [number, number];
    styles: string[];
    click?: ClickEvent;
    hover?: HoverEvent;
  }>;
  diagnostics: Diagnostic[];
};

export type MinecraftTextComponent = {
  text: string;
  bold: boolean;
  italic: boolean;
  color?: string;
  extra?: MinecraftTextComponent[];
  click_event?: Record<string, unknown>;
  hover_event?: Record<string, unknown>;
};
