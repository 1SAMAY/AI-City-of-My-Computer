import { DISTRICT_CENTERS, buildingForm, districtRoads, ensureLayout } from "./layout.js";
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
const roads = districtRoads();
check(
  JSON.stringify(roads) === JSON.stringify(districtRoads()),
  "district road connections should be deterministic",
);
for (const district of Object.keys(DISTRICT_CENTERS)) {
  check(
    roads.some((road) => road.district === district),
    `${district} should have a road connection to the core`,
  );
}

const stableDistrict: Record<string, BuildingLayout> = {};
const changingApp = { id: "app-stable-district", category: "Gaming", legacyIds: [] };
ensureLayout([changingApp], stableDistrict);
const originalDistrict = JSON.stringify(stableDistrict[changingApp.id]);
check(
  !ensureLayout([{ ...changingApp, category: "Development" }], stableDistrict),
  "refresh should not move an existing building when classification changes",
);
check(
  JSON.stringify(stableDistrict[changingApp.id]) === originalDistrict,
  "saved district placement should remain exact across refreshes",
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
