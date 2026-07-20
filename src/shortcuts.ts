export type ShortcutAction = "search" | "refresh" | "help";

export function shortcutAction(key: string, editing: boolean, modified: boolean): ShortcutAction | null {
  if (editing || modified) return null;
  if (key === "/") return "search";
  if (key.toLowerCase() === "r") return "refresh";
  return key === "?" ? "help" : null;
}
