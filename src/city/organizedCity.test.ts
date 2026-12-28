import {
  ORGANIZED_DISTRICTS,
  generateOrganizedCity,
  generateSeparatedSquareCity,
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

const separatedTimings: string[] = [];
for (const count of [10, 25, 50, 100, 250, 500, 1000]) {
  const started = performance.now();
  const plan = generateSeparatedSquareCity(apps(count));
  const elapsed = performance.now() - started;
  const errors = validateOrganizedCity(plan);
  const active = Object.values(plan.buildings).filter((building) => !building.archived);
  check(!errors.length, `${count}-app separated city should validate: ${errors.join("; ")}`);
  check(plan.blocks.every(b=>b.plotIds.length===1), "one site per road block");
  check(active.length === count, `${count}-app separated city should place every application`);
  check(new Set(active.map((building) => building.plotId)).size === count, "every app needs a unique plot");
  check(
    plan.plots.filter((plot) => plot.allowedBuildingTypes.includes("application"))
      .every((plot) => plot.width === plot.depth),
    "every application plot must be square",
  );
  check(elapsed < 5000, `${count}-app separated generation should remain bounded`);
  separatedTimings.push(`${count}=${elapsed.toFixed(1)}ms`);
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

const separated = generateSeparatedSquareCity(sampleApps, first);
check(separated.layoutEngineVersion === "separated-square-plots-v1", "migration needs a new engine version");
check(
  separated.buildings[sampleApps[0].id].plotId === first.buildings[sampleApps[0].id].plotId,
  "migration should preserve the logical plot identity when possible",
);
check(
  separated.plots.every((plot) => !separated.streetlights.some((light) =>
    Math.abs(light.position.x - plot.position.x) * 2 < plot.width
      && Math.abs(light.position.z - plot.position.z) * 2 < plot.depth)),
  "streetlights must remain outside every separated plot",
);
const invalidGeometry = structuredClone(separated);
invalidGeometry.plots.find((plot) => plot.allowedBuildingTypes.includes("application"))!.width = 0;
check(
  validateOrganizedCity(invalidGeometry).some((error) => error.includes("invalid plot geometry")),
  "zero-sized plot geometry must be rejected",
);
check(
  separated.buildings[sampleApps[0].id].depth
    <= separated.plots.find((plot) => plot.plotId === separated.buildings[sampleApps[0].id].plotId)!.depth,
  "migration must recompute geometry to fit its square plot",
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

console.log(
  `organized city generation check passed (legacy ${timings.join(", ")}; separated ${separatedTimings.join(", ")})`,
);
