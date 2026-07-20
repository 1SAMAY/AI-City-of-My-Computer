import { resolveBuildingDesign } from "./buildingDesign.js";
import type { BuildingPlot, OrganizedApp } from "./organizedCity.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

const plot: BuildingPlot = {
  plotId: "plot-test",
  blockId: "block-test",
  districtId: "Development",
  position: { x: 0, z: 0 },
  rotation: 0,
  width: 9.5,
  depth: 15.5,
  roadFacingDirection: "south",
  occupied: false,
  allowedBuildingTypes: ["application"],
  maximumHeight: 42,
};
const app = (id: string, bytes?: number | null): OrganizedApp => ({
  id,
  category: "Development",
  legacyIds: [],
  installedSizeBytes: bytes,
});

const small = resolveBuildingDesign(app("app-0000000000000001", 1024 * 1024), plot);
const medium = resolveBuildingDesign(app("app-0000000000000001", 512 * 1024 * 1024), plot);
const large = resolveBuildingDesign(app("app-0000000000000001", 100 * 1024 * 1024 * 1024), plot);
check(small.height < medium.height && medium.height < large.height, "installed size should increase height");
check(small.width < medium.width && medium.width <= large.width, "installed size should increase footprint");
check(small.depth < medium.depth && medium.depth <= large.depth, "installed size should increase depth");
check(large.height <= plot.maximumHeight, "height must respect the district skyline");
check(large.width <= plot.width - 2.4 && large.depth <= plot.depth - 2.4, "building must respect setbacks");
check(large.width / large.depth > 0.35, "the resolver must not create an implausibly thin tower");

const missing = resolveBuildingDesign(app("app-0000000000000002", null), plot);
check(missing.sizeSource === "default", "missing size must use the documented neutral default");
check(
  JSON.stringify(missing) === JSON.stringify(resolveBuildingDesign(app("app-0000000000000002"), plot)),
  "missing-size design must stay deterministic",
);
check(
  resolveBuildingDesign({ ...app("app-0000000000000002"), category: "Utilities" }, plot).height < missing.height,
  "district style should apply a bounded skyline multiplier",
);

console.log("application-size building dimension check passed");
