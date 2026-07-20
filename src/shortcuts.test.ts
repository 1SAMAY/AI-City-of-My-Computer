import { shortcutAction } from "./shortcuts.js";

if (shortcutAction("/", false, false) !== "search") throw new Error("slash should focus search");
if (shortcutAction("r", false, false) !== "refresh") throw new Error("R should refresh");
if (shortcutAction("?", false, false) !== "help") throw new Error("question mark should open help");
if (shortcutAction("r", true, false) !== null || shortcutAction("r", false, true) !== null) {
  throw new Error("shortcuts must not hijack editing or modified keys");
}

console.log("keyboard shortcut check passed");
