import type { Doc } from "./compiler/types";

export type Template = {
  id: string;
  name: string;
  description: string;
  doc: Doc;
};

export const TEMPLATES: Template[] = [
  {
    id: "server-menu",
    name: "Server Menu",
    description: "Clickable command menu for common player actions.",
    doc: {
      text: "Server Menu\n\n[Spawn]\n[Kit Starter]\n[Rules]\n[Website]",
      marks: [
        { from: 0, to: 11, bold: true, color: "gold" },
        { from: 13, to: 20, color: "dark_green", clickEvent: { action: "run_command", value: "/spawn" }, hoverEvent: { action: "show_text", contents: "Teleport to spawn" } },
        { from: 21, to: 34, color: "dark_aqua", clickEvent: { action: "run_command", value: "/kit starter" }, hoverEvent: { action: "show_text", contents: "Claim the starter kit" } },
        { from: 35, to: 42, color: "dark_red", clickEvent: { action: "suggest_command", value: "/rules" }, hoverEvent: { action: "show_text", contents: "Suggest the rules command" } },
        { from: 43, to: 52, color: "dark_blue", clickEvent: { action: "open_url", value: "https://minecraft.net" }, hoverEvent: { action: "show_text", contents: "Open server website" } },
      ],
    },
  },
  {
    id: "quest-log",
    name: "Quest Log",
    description: "Styled roleplay quest page with hover hints.",
    doc: {
      text: "Quest Log\n\n1. Speak with the Archivist\n2. Recover the lost compass\n3. Return before nightfall\n\nReward: 12 emeralds",
      marks: [
        { from: 0, to: 9, bold: true, color: "gold" },
        { from: 14, to: 40, color: "white", hoverEvent: { action: "show_text", contents: "The Archivist waits near the library." } },
        { from: 44, to: 69, color: "dark_aqua", hoverEvent: { action: "show_text", contents: "Search shipwreck ruins." } },
        { from: 73, to: 96, color: "gray", italic: true },
        { from: 98, to: 117, bold: true, color: "dark_green" },
      ],
    },
  },
  {
    id: "shop-catalog",
    name: "Shop Catalog",
    description: "Clickable shop entries with command suggestions.",
    doc: {
      text: "Market Catalog\n\nIron Bundle - 32 coins\nRedstone Pack - 48 coins\nExplorer Map - 75 coins",
      marks: [
        { from: 0, to: 14, bold: true, color: "gold" },
        { from: 16, to: 28, color: "gray", clickEvent: { action: "suggest_command", value: "/shop buy iron_bundle" }, hoverEvent: { action: "show_text", contents: "Suggest purchase command" } },
        { from: 40, to: 53, color: "dark_red", clickEvent: { action: "suggest_command", value: "/shop buy redstone_pack" }, hoverEvent: { action: "show_text", contents: "Great for engineers." } },
        { from: 65, to: 77, color: "dark_green", clickEvent: { action: "suggest_command", value: "/shop buy explorer_map" }, hoverEvent: { action: "show_text", contents: "Points toward a landmark." } },
      ],
    },
  },
  {
    id: "rules-handbook",
    name: "Rules Handbook",
    description: "Clean server rules page with emphasized warnings.",
    doc: {
      text: "Server Rules\n\nBe kind. No griefing. No cheating.\nRespect claims and shared builds.\nReport issues to staff.",
      marks: [
        { from: 0, to: 12, bold: true, color: "gold" },
        { from: 23, to: 34, bold: true, color: "dark_red", hoverEvent: { action: "show_text", contents: "Griefing can result in a ban." } },
        { from: 36, to: 48, bold: true, color: "dark_red", hoverEvent: { action: "show_text", contents: "Cheats, exploits, and hacked clients are forbidden." } },
        { from: 50, to: 83, color: "dark_aqua" },
        { from: 84, to: 107, color: "gray", clickEvent: { action: "suggest_command", value: "/report " } },
      ],
    },
  },
  {
    id: "adventure-map",
    name: "Adventure Map",
    description: "Narrative intro with one clickable start command.",
    doc: {
      text: "The Ashen Harbor\n\nFog crawls over the docks. A sealed crate hums beneath the lighthouse.\n\n[Begin Chapter One]",
      marks: [
        { from: 0, to: 17, bold: true, color: "dark_red" },
        { from: 19, to: 85, italic: true, color: "gray", hoverEvent: { action: "show_text", contents: "A moody intro page for adventure maps." } },
        { from: 87, to: 106, bold: true, color: "gold", clickEvent: { action: "run_command", value: "/trigger chapter_one" }, hoverEvent: { action: "show_text", contents: "Start the first chapter" } },
      ],
    },
  },
];
