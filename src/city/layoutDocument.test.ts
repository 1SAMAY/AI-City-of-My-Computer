import { createLayoutDocument, parseLayoutDocument, serializeLayoutDocument } from "./layoutDocument.js";
import { generateOrganizedCity, generateSeparatedSquareCity } from "./organizedCity.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

function same(actual: unknown, expected: unknown, message: string): void {
  check(JSON.stringify(actual) === JSON.stringify(expected), message);
}

const legacy = {
  "app-alpha": {
    x: 12,
    z: 18,
    height: 9,
    width: 4,
    depth: 5,
    rotation: 0,
    style: 1,
    district: "Development",
  },
};

const old = parseLayoutDocument(JSON.stringify(legacy));
check(old.source === "legacy-v1", "raw v0.1.0 maps must be recognized");
check(old.document.activeEngine === "legacy", "v0.1.0 maps must stay on the legacy renderer");
same(old.document.legacyLayout, legacy, "legacy positions must be preserved exactly");

const plan = generateOrganizedCity([
  { id: "app-alpha", category: "Development", legacyIds: [], installedSizeBytes: 2_000_000_000 },
]);
const migrated = createLayoutDocument(old.document.legacyLayout, plan, "organized");
const roundTrip = parseLayoutDocument(serializeLayoutDocument(migrated));
check(roundTrip.source === "v2", "v2 documents must round trip");
check(roundTrip.document.activeEngine === "organized", "valid organized layouts must stay enabled");
check(roundTrip.document.organizedLayout?.buildings["app-alpha"].archived === false, "active buildings must survive migration");
same(roundTrip.document.legacyLayout, legacy, "migration must retain the legacy rollback layout");

const separatedPlan = generateSeparatedSquareCity([
  { id: "app-alpha", category: "Development", legacyIds: [], installedSizeBytes: 2_000_000_000 },
], plan);
const separatedDocument = createLayoutDocument(
  old.document.legacyLayout,
  plan,
  "separated",
  separatedPlan,
);
const separatedRoundTrip = parseLayoutDocument(serializeLayoutDocument(separatedDocument));
check(separatedRoundTrip.document.activeEngine === "separated", "valid separated layouts must stay enabled");
check(
  separatedRoundTrip.document.organizedLayout?.layoutEngineVersion === "organized-grid-v1",
  "v0.1.1 organized layout must remain available after migration",
);
check(
  separatedRoundTrip.document.separatedLayout?.layoutEngineVersion === "separated-square-plots-v1",
  "v0.1.2 square layout must survive persistence",
);

const corruptSeparated = JSON.parse(serializeLayoutDocument(separatedDocument));
corruptSeparated.separatedLayout.plots[0].width = -1;
const separatedFallback = parseLayoutDocument(JSON.stringify(corruptSeparated));
check(
  separatedFallback.document.activeEngine === "organized",
  "corrupt separated data must fall back to the retained v0.1.1 organized renderer",
);
check(separatedFallback.document.separatedLayout === null, "corrupt separated data must not reach rendering");
check(separatedFallback.document.organizedLayout !== null, "fallback must retain the v0.1.1 organized plan");

const corrupt = JSON.parse(serializeLayoutDocument(migrated));
corrupt.organizedLayout.roads[0].end = corrupt.organizedLayout.roads[0].start;
const recovered = parseLayoutDocument(JSON.stringify(corrupt));
check(recovered.document.activeEngine === "legacy", "corrupt organized data must fall back");
check(recovered.document.organizedLayout === null, "corrupt organized data must not reach rendering");
check(recovered.warnings.length >= 1, "organized rejection must be reported");
same(recovered.document.legacyLayout, legacy, "fallback must retain legacy positions");

const invalidJson = parseLayoutDocument("not json");
check(invalidJson.document.activeEngine === "legacy", "invalid JSON must use legacy fallback");
check(invalidJson.warnings.length === 1, "invalid JSON must be reported");

console.log("versioned layout migration and fallback check passed");
