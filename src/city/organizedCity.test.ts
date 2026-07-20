import {
  ORGANIZED_DISTRICTS,
  generateOrganizedCity,
  validateOrganizedCity,
  type OrganizedApp,
} from "./organizedCity.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

const categories = ORGANIZED_DISTRICTS.map((district) => district.id);
function apps(count: number): OrganizedApp[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `app-${index.toString(16).padStart(16, "0")}`,
    category: categories[index % categories.length],
    legacyIds: [],
    installedSizeBytes: (index + 1) * 1024 * 1024,
  }));
}

const timings: string[] = [];
for (const count of [10, 50, 100, 300, 500, 1000]) {
  const started = performance.now();
  const plan = generateOrganizedCity(apps(count));
  const elapsed = performance.now() - started;
  const errors = validateOrganizedCity(plan);
  check(!errors.length, `${count}-app city should validate: ${errors.join("; ")}`);
  check(
    Object.values(plan.buildings).filter((building) => !building.archived).length === count,
    `${count}-app city should place every application`,
  );
  check(elapsed < 5000, `${count}-app generation should remain bounded`);
  timings.push(`${count}=${elapsed.toFixed(1)}ms`);
}

const sampleApps = apps(100);
let duplicateRejected = false;
try {
  generateOrganizedCity([sampleApps[0], sampleApps[0]]);
} catch {
  duplicateRejected = true;
}
check(duplicateRejected, "duplicated application identities must fail before placement");
const first = generateOrganizedCity(sampleApps);
const second = generateOrganizedCity(sampleApps);
check(JSON.stringify(first) === JSON.stringify(second), "organized generation must be deterministic");
check(first.roads.every((road) => road.connectedRoadIds.length > 0), "every road must be connected");
check(first.intersections.some((item) => item.trafficLightsEnabled), "main intersections need traffic-light sites");
check(first.streetlights.length > 0, "organized roads need aligned streetlight placements");
check(
  first.plots.filter((plot) => plot.allowedBuildingTypes.includes("landmark")).every((plot) => plot.width >= 19),
  "reserved landmark plots must contain the procedural landmarks",
);
check(
  Object.values(first.buildings).every((building) => building.rotation === 0 || building.rotation === Math.PI),
  "building entrances must face their horizontal block road",
);

const retained = first.buildings[sampleApps[0].id];
const refreshed = generateOrganizedCity(sampleApps.slice(1), first);
check(refreshed.buildings[sampleApps[0].id].archived, "uninstalled buildings must retain an archived plot");
const reinstalled = generateOrganizedCity(
  [...sampleApps.slice(1), { ...sampleApps[0], id: "app-ffffffffffffffff", legacyIds: [sampleApps[0].id] }],
  refreshed,
);
check(
  reinstalled.buildings["app-ffffffffffffffff"].plotId === retained.plotId,
  "reliable reinstall identity must restore the previous plot when available",
);

console.log(`organized city generation check passed (${timings.join(", ")})`);
