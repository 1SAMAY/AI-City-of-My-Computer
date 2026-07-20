import { buildingForm, ensureLayout } from "./layout.js";
import type { BuildingLayout } from "./layout.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

const layout: Record<string, BuildingLayout> = {};
const firstForm = buildingForm("app-deterministic-form");
check(
  JSON.stringify(firstForm) === JSON.stringify(buildingForm("app-deterministic-form")),
  "the same stable identity should always produce the same form",
);
check(
  JSON.stringify(firstForm) !== JSON.stringify(buildingForm("app-distinct-form")),
  "different stable identities should produce visibly distinct form attributes",
);
const legacyApp = { id: "app-legacy", category: "Utilities", legacyIds: [] };
check(ensureLayout([legacyApp], layout), "first install should create a building");
const original = JSON.stringify(layout[legacyApp.id]);

check(!ensureLayout([], layout), "uninstall should not alter the archived layout");
check(JSON.stringify(layout[legacyApp.id]) === original, "uninstall should retain the location");

const reinstalledApp = {
  id: "app-package-family",
  category: "Utilities",
  legacyIds: [legacyApp.id],
};
check(ensureLayout([reinstalledApp], layout), "reinstall should restore the legacy location");
check(
  JSON.stringify(layout[reinstalledApp.id]) === original,
  "reinstalled building should use the exact archived design and position",
);
check(!ensureLayout([reinstalledApp], layout), "a later refresh should keep the restored building stable");

console.log("layout restoration check passed");
