import { CITY_DIMENSIONS as city } from "../config/cityDimensions.js";
import { resolveBuildingDesign } from "./buildingDesign.js";

export type RoadType = "main-avenue" | "district-road" | "secondary-street" | "service-road";
export type RoadDirection = "horizontal" | "vertical";
export type RoadFacingDirection = "north" | "south" | "east" | "west";
export type OrganizedLayoutEngineVersion = "organized-grid-v1" | "separated-square-plots-v1";

export interface Point2 {
  x: number;
  z: number;
}

export interface OrganizedApp {
  id: string;
  category: string;
  legacyIds: string[];
  installedSizeBytes?: number | null;
}

export interface RoadSegment {
  roadId: string;
  type: RoadType;
  start: Point2;
  end: Point2;
  width: number;
  laneCount: number;
  direction: RoadDirection;
  connectedRoadIds: string[];
  sidewalkEnabled: boolean;
  streetlightEnabled: boolean;
}

export interface RoadIntersection {
  intersectionId: string;
  position: Point2;
  size: number;
  connectedRoadIds: string[];
  crosswalkEnabled: boolean;
  trafficLightsEnabled: boolean;
}

export interface CityBlock {
  blockId: string;
  districtId: string;
  gridRow?: number;
  gridColumn?: number;
  position: Point2;
  centerPosition?: Point2;
  rotation?: number;
  width: number;
  depth: number;
  roadIds: string[];
  roadConnections?: string[];
  plotIds: string[];
  reserved?: boolean;
  blockType?: "application" | "landmark";
}

export interface BuildingPlot {
  plotId: string;
  blockId: string;
  districtId: string;
  gridX?: number;
  gridZ?: number;
  position: Point2;
  centerPosition?: Point2;
  rotation: number;
  width: number;
  depth: number;
  roadFacingDirection: RoadFacingDirection;
  roadFacingSide?: RoadFacingDirection;
  occupied: boolean;
  applicationId?: string | null;
  entrancePosition?: Point2;
  allowedBuildingTypes: string[];
  maximumHeight: number;
}

export interface OrganizedBuilding {
  appId: string;
  plotId: string;
  district: string;
  x: number;
  z: number;
  height: number;
  width: number;
  depth: number;
  rotation: number;
  style: number;
  normalizedSize: number;
  sizeSource: "installed" | "default";
  roadFacingDirection: RoadFacingDirection;
  entrancePosition: Point2;
  archived: boolean;
}

export interface StreetlightPlacement {
  streetlightId: string;
  roadId: string;
  position: Point2;
  rotation: number;
  side: "left" | "right" | "intersection";
  dual: boolean;
}

export interface OrganizedCityPlan {
  schemaVersion: 2;
  layoutEngineVersion: OrganizedLayoutEngineVersion;
  bounds: { halfWidth: number; halfDepth: number };
  roads: RoadSegment[];
  intersections: RoadIntersection[];
  blocks: CityBlock[];
  plots: BuildingPlot[];
  buildings: Record<string, OrganizedBuilding>;
  streetlights: StreetlightPlacement[];
}

interface DistrictSpec {
  id: string;
  center: Point2;
  maximumHeight: number;
  landmarkPlot: boolean;
}

export const ORGANIZED_DISTRICTS: readonly DistrictSpec[] = [
  { id: "Gaming", center: { x: -450, z: -130 }, maximumHeight: 36, landmarkPlot: true },
  { id: "Development", center: { x: -150, z: -130 }, maximumHeight: 42, landmarkPlot: true },
  { id: "Productivity", center: { x: 150, z: -130 }, maximumHeight: 30, landmarkPlot: false },
  { id: "Utilities", center: { x: 450, z: -130 }, maximumHeight: 24, landmarkPlot: false },
  { id: "Creative", center: { x: -450, z: 130 }, maximumHeight: 34, landmarkPlot: false },
  { id: "Media", center: { x: -150, z: 130 }, maximumHeight: 32, landmarkPlot: false },
  { id: "Communication", center: { x: 150, z: 130 }, maximumHeight: 40, landmarkPlot: false },
  { id: "Other", center: { x: 450, z: 130 }, maximumHeight: 30, landmarkPlot: false },
] as const;

const MAIN_ROAD_X = [-300, 0, 300] as const;
const MAIN_ROAD_Z_NODES = [-city.worldHalfDepth, -130, 0, 130, city.worldHalfDepth] as const;
const MAIN_ROAD_X_NODES = [-city.worldHalfWidth, -300, 0, 300, city.worldHalfWidth] as const;

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function rounded(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function pointKey(point: Point2): string {
  return `${rounded(point.x)},${rounded(point.z)}`;
}

function finitePoint(point: Point2): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.z);
}

function roadWidth(type: RoadType): number {
  if (type === "main-avenue") return city.mainRoadWidth;
  if (type === "district-road") return city.districtRoadWidth;
  if (type === "service-road") return city.serviceRoadWidth;
  return city.secondaryRoadWidth;
}

function laneCount(type: RoadType): number {
  if (type === "main-avenue") return 4;
  return type === "service-road" ? 1 : 2;
}

function makeRoad(roadId: string, type: RoadType, first: Point2, second: Point2): RoadSegment {
  const horizontal = first.z === second.z;
  const start = horizontal
    ? (first.x <= second.x ? first : second)
    : (first.z <= second.z ? first : second);
  const end = start === first ? second : first;
  return {
    roadId,
    type,
    start: { x: rounded(start.x), z: rounded(start.z) },
    end: { x: rounded(end.x), z: rounded(end.z) },
    width: roadWidth(type),
    laneCount: laneCount(type),
    direction: horizontal ? "horizontal" : "vertical",
    connectedRoadIds: [],
    sidewalkEnabled: true,
    streetlightEnabled: true,
  };
}

function buildRoadsAndBlocks(
  count: number,
  engineVersion: OrganizedLayoutEngineVersion,
): { roads: RoadSegment[]; blocks: CityBlock[]; plots: BuildingPlot[] } {
  const roads: RoadSegment[] = [];
  const blocks: CityBlock[] = [];
  const plots: BuildingPlot[] = [];
  const separated = engineVersion === "separated-square-plots-v1";
  // Even rows maintain a continuous east-west access road at each district centre.
  const [columns,rows] = separated
    ? [[5,4],[7,6],[10,8],[13,10],[16,10]].find(([x,z])=>x*z*8-2 >= count) ?? [16,10]
    : [city.blockColumns,city.blockRows];
  const xStep = 250 / columns, zStep = 168 / rows;
  const size = Math.min(22, Math.floor((Math.min(xStep-8,zStep-10)-0.02)*10)/10);
  const plotWidth = separated ? size : city.plotWidth;
  const plotDepth = separated ? size : city.plotDepth;

  for (const [mainIndex, x] of MAIN_ROAD_X.entries()) {
    for (let index = 0; index < MAIN_ROAD_Z_NODES.length - 1; index += 1) {
      roads.push(
        makeRoad(
          `road-main-v-${mainIndex}-${index}`,
          "main-avenue",
          { x, z: MAIN_ROAD_Z_NODES[index] },
          { x, z: MAIN_ROAD_Z_NODES[index + 1] },
        ),
      );
    }
  }
  for (let index = 0; index < MAIN_ROAD_X_NODES.length - 1; index += 1) {
    roads.push(
      makeRoad(
        `road-main-h-${index}`,
        "main-avenue",
        { x: MAIN_ROAD_X_NODES[index], z: 0 },
        { x: MAIN_ROAD_X_NODES[index + 1], z: 0 },
      ),
    );
  }

  for (const district of ORGANIZED_DISTRICTS) {
    const districtSlug = slug(district.id);
    const xs = Array.from({length:columns+1},(_,i)=>district.center.x+(i-columns/2)*xStep);
    const zs = Array.from({length:rows+1},(_,i)=>district.center.z+(i-rows/2)*zStep);

    for (let xIndex = 0; xIndex < xs.length; xIndex += 1) {
      const edge = xIndex === 0 || xIndex === xs.length - 1;
      for (let zIndex = 0; zIndex < zs.length - 1; zIndex += 1) {
        roads.push(
          makeRoad(
            `road-${districtSlug}-v-${xIndex}-${zIndex}`,
            edge ? "service-road" : "secondary-street",
            { x: xs[xIndex], z: zs[zIndex] },
            { x: xs[xIndex], z: zs[zIndex + 1] },
          ),
        );
      }
    }

    for (let zIndex = 0; zIndex < zs.length; zIndex += 1) {
      const edge = zIndex === 0 || zIndex === zs.length - 1;
      const center = zIndex === Math.floor(zs.length / 2);
      for (let xIndex = 0; xIndex < xs.length - 1; xIndex += 1) {
        roads.push(
          makeRoad(
            `road-${districtSlug}-h-${zIndex}-${xIndex}`,
            center ? "district-road" : edge ? "service-road" : "secondary-street",
            { x: xs[xIndex], z: zs[zIndex] },
            { x: xs[xIndex + 1], z: zs[zIndex] },
          ),
        );
      }
    }

    const nearestMainX = MAIN_ROAD_X.reduce((best, value) =>
      Math.abs(value - district.center.x) < Math.abs(best - district.center.x) ? value : best,
    );
    const boundaryX = nearestMainX > district.center.x ? xs[xs.length - 1] : xs[0];
    roads.push(
      makeRoad(
        `road-${districtSlug}-access`,
        "district-road",
        { x: boundaryX, z: district.center.z },
        { x: nearestMainX, z: district.center.z },
      ),
    );

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const blockId = `block-${districtSlug}-${column}-${row}`;
        const block: CityBlock = {
          blockId,
          districtId: district.id,
          gridRow: row,
          gridColumn: column,
          position: {
            x: rounded((xs[column] + xs[column + 1]) / 2),
            z: rounded((zs[row] + zs[row + 1]) / 2),
          },
          rotation: 0,
          width: xStep-8,
          depth: zStep-8,
          roadIds: [
            `road-${districtSlug}-v-${column}-${row}`,
            `road-${districtSlug}-v-${column + 1}-${row}`,
            `road-${districtSlug}-h-${row}-${column}`,
            `road-${districtSlug}-h-${row + 1}-${column}`,
          ],
          roadConnections: [],
          plotIds: [],
          reserved: district.landmarkPlot && column === 0 && row === 0,
          blockType: district.landmarkPlot && column === 0 && row === 0 ? "landmark" : "application",
        };
        block.centerPosition = { ...block.position };
        block.roadConnections = [...block.roadIds];

        if (district.landmarkPlot && column === 0 && row === 0) {
          const plotId = `plot-${districtSlug}-landmark`;
          plots.push({
            plotId,
            blockId,
            districtId: district.id,
            gridX: column * city.plotColumns,
            gridZ: row * city.plotRows,
            position: { ...block.position },
            centerPosition: { ...block.position },
            rotation: 0,
            width: block.width - city.buildingSetback * 2,
            depth: block.depth - city.buildingSetback * 2,
            roadFacingDirection: "south",
            roadFacingSide: "south",
            occupied: false,
            applicationId: null,
            allowedBuildingTypes: ["landmark"],
            maximumHeight: district.maximumHeight,
          });
          block.plotIds.push(plotId);
          blocks.push(block);
          continue;
        }

        for (let plotRow = 0; plotRow < (separated ? 1 : city.plotRows); plotRow += 1) {
          for (let plotColumn = 0; plotColumn < (separated ? 1 : city.plotColumns); plotColumn += 1) {
            const plotId = `plot-${districtSlug}-${column}-${row}-${plotColumn}-${plotRow}`;
            const facing: RoadFacingDirection = plotRow === 0 ? "north" : "south";
            const xOffset = separated ? 0 : (plotColumn - (city.plotColumns - 1) / 2)
              * (plotWidth + city.buildingSpacing);
            const zOffset = separated ? 0 : (plotRow - (city.plotRows - 1) / 2)
              * (plotDepth + city.buildingSpacing);
            const position = {
              x: rounded(block.position.x + xOffset),
              z: rounded(block.position.z + zOffset),
            };
            const rotation = facing === "north" ? Math.PI : 0;
            const entrance = entrancePosition({
              position,
              width: plotWidth,
              depth: plotDepth,
              roadFacingDirection: facing,
            });
            plots.push({
              plotId,
              blockId,
              districtId: district.id,
              gridX: column * city.plotColumns + plotColumn,
              gridZ: row * city.plotRows + plotRow,
              position,
              centerPosition: { ...position },
              rotation,
              width: plotWidth,
              depth: plotDepth,
              roadFacingDirection: facing,
              roadFacingSide: facing,
              occupied: false,
              applicationId: null,
              entrancePosition: entrance,
              allowedBuildingTypes: ["application"],
              maximumHeight: district.maximumHeight,
            });
            block.plotIds.push(plotId);
          }
        }
        blocks.push(block);
      }
    }
  }

  return { roads, blocks, plots };
}

function connectRoads(roads: RoadSegment[]): RoadIntersection[] {
  const endpoints = new Map<string, { point: Point2; roadIds: string[] }>();
  for (const road of roads) {
    for (const point of [road.start, road.end]) {
      const key = pointKey(point);
      const endpoint = endpoints.get(key) ?? { point, roadIds: [] };
      endpoint.roadIds.push(road.roadId);
      endpoints.set(key, endpoint);
    }
  }

  const byId = new Map(roads.map((road) => [road.roadId, road]));
  const intersections: RoadIntersection[] = [];
  for (const [key, endpoint] of endpoints) {
    const roadIds = [...new Set(endpoint.roadIds)].sort();
    if (roadIds.length < 2) continue;
    const size = Math.max(...roadIds.map((id) => byId.get(id)?.width ?? 0));
    for (const roadId of roadIds) {
      const road = byId.get(roadId)!;
      road.connectedRoadIds = [
        ...new Set([...road.connectedRoadIds, ...roadIds.filter((id) => id !== roadId)]),
      ].sort();
    }
    intersections.push({
      intersectionId: `intersection-${key.replace(/[^0-9-]+/g, "-")}`,
      position: endpoint.point,
      size,
      connectedRoadIds: roadIds,
      crosswalkEnabled: roadIds.some((id) => (byId.get(id)?.laneCount ?? 0) >= 2),
      trafficLightsEnabled: roadIds.some((id) => byId.get(id)?.type === "main-avenue"),
    });
  }
  return intersections.sort((left, right) => left.intersectionId.localeCompare(right.intersectionId));
}

function entrancePosition(plot: Pick<BuildingPlot, "position" | "width" | "depth" | "roadFacingDirection">): Point2 {
  if (plot.roadFacingDirection === "north") {
    return { x: plot.position.x, z: rounded(plot.position.z - plot.depth / 2) };
  }
  if (plot.roadFacingDirection === "south") {
    return { x: plot.position.x, z: rounded(plot.position.z + plot.depth / 2) };
  }
  if (plot.roadFacingDirection === "east") {
    return { x: rounded(plot.position.x + plot.width / 2), z: plot.position.z };
  }
  return { x: rounded(plot.position.x - plot.width / 2), z: plot.position.z };
}

function placementFor(app: OrganizedApp, plot: BuildingPlot): OrganizedBuilding {
  const design = resolveBuildingDesign(app, plot);
  return {
    appId: app.id,
    plotId: plot.plotId,
    district: plot.districtId,
    x: plot.position.x,
    z: plot.position.z,
    height: design.height,
    width: design.width,
    depth: design.depth,
    rotation: plot.rotation,
    style: design.style,
    normalizedSize: design.normalizedSize,
    sizeSource: design.sizeSource,
    roadFacingDirection: plot.roadFacingDirection,
    entrancePosition: entrancePosition(plot),
    archived: false,
  };
}

function buildingFitsPlot(building: OrganizedBuilding, plot: BuildingPlot): boolean {
  return building.width <= plot.width - city.buildingSetback * 2 + 0.001
    && building.depth <= plot.depth - city.buildingSetback * 2 + 0.001
    && building.height <= plot.maximumHeight;
}

function reconcileBuildings(
  apps: OrganizedApp[],
  plots: BuildingPlot[],
  engineVersion: OrganizedLayoutEngineVersion,
  previous?: OrganizedCityPlan,
): Record<string, OrganizedBuilding> {
  const plotById = new Map(plots.map((plot) => [plot.plotId, plot]));
  const buildings: Record<string, OrganizedBuilding> = {};
  if (previous) {
    for (const [id, building] of Object.entries(previous.buildings)) {
      if (!plotById.has(building.plotId)) continue;
      buildings[id] = { ...building, entrancePosition: { ...building.entrancePosition }, archived: true };
    }
  }

  const activePlots = new Set<string>();
  const reservedPlots = new Set(Object.values(buildings).map((building) => building.plotId));
  const applicationPlots = plots.filter((plot) => plot.allowedBuildingTypes.includes("application"));
  const sortedApps = [...apps].sort((left, right) => left.id.localeCompare(right.id));

  for (const app of sortedApps) {
    const previousBuilding = buildings[app.id]
      ?? app.legacyIds.map((id) => buildings[id]).find(Boolean);
    if (previousBuilding && !activePlots.has(previousBuilding.plotId)) {
      const plot = plotById.get(previousBuilding.plotId)!;
      buildings[app.id] = previous?.layoutEngineVersion === engineVersion
        && previousBuilding.x === plot.position.x && previousBuilding.z === plot.position.z
        && buildingFitsPlot(previousBuilding, plot)
        ? {
            ...previousBuilding,
            appId: app.id,
            entrancePosition: { ...previousBuilding.entrancePosition },
            archived: false,
          }
        : placementFor(app, plot);
      activePlots.add(previousBuilding.plotId);
      continue;
    }

    const district = ORGANIZED_DISTRICTS.some((item) => item.id === app.category)
      ? app.category
      : "Other";
    const candidates = applicationPlots.filter((plot) => plot.districtId === district);
    const plot = candidates.find((candidate) => !reservedPlots.has(candidate.plotId) && !activePlots.has(candidate.plotId))
      ?? candidates.find((candidate) => !activePlots.has(candidate.plotId))
      ?? applicationPlots.find(p=>!activePlots.has(p.plotId) && !reservedPlots.has(p.plotId))
      ?? applicationPlots.find(p=>!activePlots.has(p.plotId));
    if (!plot) throw new Error(`No organized building plot remains in ${district}`);
    buildings[app.id] = placementFor(app, plot);
    activePlots.add(plot.plotId);
    reservedPlots.add(plot.plotId);
  }

  const appByPlot = new Map(Object.values(buildings)
    .filter((building) => !building.archived)
    .map((building) => [building.plotId, building.appId]));
  for (const plot of plots) {
    plot.occupied = activePlots.has(plot.plotId);
    plot.applicationId = appByPlot.get(plot.plotId) ?? null;
    plot.entrancePosition ??= entrancePosition(plot);
  }
  return buildings;
}

function roadLength(road: RoadSegment): number {
  return road.direction === "horizontal"
    ? Math.abs(road.end.x - road.start.x)
    : Math.abs(road.end.z - road.start.z);
}

function buildStreetlights(
  roads: RoadSegment[],
  intersections: RoadIntersection[],
  entrances: Point2[],
  excludedPlots: BuildingPlot[] = [],
): StreetlightPlacement[] {
  const placements: StreetlightPlacement[] = [];
  const used = new Set<string>();
  const add = (placement: StreetlightPlacement) => {
    const key = pointKey(placement.position);
    if (used.has(key)) return;
    if (entrances.some((entry) => Math.hypot(entry.x - placement.position.x, entry.z - placement.position.z) < 3)) return;
    if (excludedPlots.some((plot) => rectanglesOverlap(
      { x: placement.position.x, z: placement.position.z, width: 0.1, depth: 0.1 },
      { x: plot.position.x, z: plot.position.z, width: plot.width, depth: plot.depth },
    ))) return;
    used.add(key);
    placements.push(placement);
  };

  for (const road of roads) {
    if (!road.streetlightEnabled) continue;
    const length = roadLength(road);
    const clearance = Math.max(city.intersectionSize / 2, road.width / 2) + 2;
    const usable = length - clearance * 2;
    if (usable < city.streetlightSpacing) continue;
    const count = Math.max(1, Math.floor(usable / city.streetlightSpacing));
    const step = usable / count;
    const dual = road.type === "main-avenue" || road.type === "district-road";
    for (let index = 0; index <= count; index += 1) {
      const distance = clearance + index * step;
      const sides: Array<"left" | "right"> = dual ? ["left", "right"] : [index % 2 ? "right" : "left"];
      for (const side of sides) {
        const sideSign = side === "left" ? -1 : 1;
        const offset = road.width / 2 + city.streetlightRoadOffset;
        const position = road.direction === "horizontal"
          ? { x: rounded(road.start.x + distance), z: rounded(road.start.z + sideSign * offset) }
          : { x: rounded(road.start.x + sideSign * offset), z: rounded(road.start.z + distance) };
        add({
          streetlightId: `light-${road.roadId}-${index}-${side}`,
          roadId: road.roadId,
          position,
          rotation: road.direction === "horizontal"
            ? (side === "left" ? 0 : Math.PI)
            : (side === "left" ? Math.PI / 2 : -Math.PI / 2),
          side,
          dual,
        });
      }
    }
  }

  const roadsById = new Map(roads.map((road) => [road.roadId, road]));
  for (const intersection of intersections.filter((item) => item.trafficLightsEnabled)) {
    const offset = intersection.size / 2 + city.sidewalkWidth * 0.6;
    for (const [index, [xSign, zSign]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
      add({
        streetlightId: `light-${intersection.intersectionId}-${index}`,
        roadId: intersection.connectedRoadIds.find((id) => roadsById.get(id)?.type === "main-avenue")
          ?? intersection.connectedRoadIds[0],
        position: {
          x: rounded(intersection.position.x + xSign * offset),
          z: rounded(intersection.position.z + zSign * offset),
        },
        rotation: Math.atan2(-xSign, -zSign),
        side: "intersection",
        dual: true,
      });
    }
  }
  return placements.sort((left, right) => left.streetlightId.localeCompare(right.streetlightId));
}

export function generateOrganizedCity(
  apps: OrganizedApp[],
  previous?: OrganizedCityPlan,
): OrganizedCityPlan {
  return generateCity(apps, "organized-grid-v1", previous);
}

export function generateSeparatedSquareCity(
  apps: OrganizedApp[],
  previous?: OrganizedCityPlan,
): OrganizedCityPlan {
  return generateCity(apps, "separated-square-plots-v1", previous);
}

function generateCity(
  apps: OrganizedApp[],
  engineVersion: OrganizedLayoutEngineVersion,
  previous?: OrganizedCityPlan,
): OrganizedCityPlan {
  if (new Set(apps.map((app) => app.id)).size !== apps.length) {
    throw new Error("Duplicate application identity in organized city input");
  }
  const { roads, blocks, plots } = buildRoadsAndBlocks(apps.length,engineVersion);
  const intersections = connectRoads(roads);
  const buildings = reconcileBuildings(apps, plots, engineVersion, previous);
  const activeEntrances = Object.values(buildings)
    .filter((building) => !building.archived)
    .map((building) => building.entrancePosition);
  const plan: OrganizedCityPlan = {
    schemaVersion: 2,
    layoutEngineVersion: engineVersion,
    bounds: { halfWidth: city.worldHalfWidth, halfDepth: city.worldHalfDepth },
    roads: roads.sort((left, right) => left.roadId.localeCompare(right.roadId)),
    intersections,
    blocks: blocks.sort((left, right) => left.blockId.localeCompare(right.blockId)),
    plots: plots.sort((left, right) => left.plotId.localeCompare(right.plotId)),
    buildings,
    streetlights: buildStreetlights(
      roads,
      intersections,
      activeEntrances,
      engineVersion === "separated-square-plots-v1" ? plots : [],
    ),
  };
  const errors = validateOrganizedCity(plan);
  if (errors.length) throw new Error(`Organized city validation failed: ${errors.slice(0, 5).join("; ")}`);
  return plan;
}

function rectanglesOverlap(
  left: { x: number; z: number; width: number; depth: number },
  right: { x: number; z: number; width: number; depth: number },
  margin = 0,
): boolean {
  return Math.abs(left.x - right.x) * 2 < left.width + right.width + margin * 2
    && Math.abs(left.z - right.z) * 2 < left.depth + right.depth + margin * 2;
}

function roadRectangle(road: RoadSegment): { x: number; z: number; width: number; depth: number } {
  return road.direction === "horizontal"
    ? {
        x: (road.start.x + road.end.x) / 2,
        z: road.start.z,
        width: Math.abs(road.end.x - road.start.x),
        depth: road.width,
      }
    : {
        x: road.start.x,
        z: (road.start.z + road.end.z) / 2,
        width: road.width,
        depth: Math.abs(road.end.z - road.start.z),
      };
}

export function validateOrganizedCity(plan: OrganizedCityPlan): string[] {
  const errors: string[] = [];
  const supported = plan.layoutEngineVersion === "organized-grid-v1"
    || plan.layoutEngineVersion === "separated-square-plots-v1";
  if (plan.schemaVersion !== 2 || !supported) {
    errors.push("unsupported organized layout version");
  }
  const separated = plan.layoutEngineVersion === "separated-square-plots-v1";

  const roadIds = new Set<string>();
  const roadShapes = new Set<string>();
  const roadById = new Map<string, RoadSegment>();
  for (const road of plan.roads) {
    if (roadIds.has(road.roadId)) errors.push(`duplicate road ID ${road.roadId}`);
    roadIds.add(road.roadId);
    roadById.set(road.roadId, road);
    if (!finitePoint(road.start) || !finitePoint(road.end) || !(road.width > 0) || !(road.laneCount > 0)) {
      errors.push(`invalid road geometry ${road.roadId}`);
    }
    if (road.start.x !== road.end.x && road.start.z !== road.end.z) errors.push(`non-axis road ${road.roadId}`);
    if (road.start.x === road.end.x && road.start.z === road.end.z) errors.push(`zero-length road ${road.roadId}`);
    if ([road.start, road.end].some((point) =>
      Math.abs(point.x) > plan.bounds.halfWidth || Math.abs(point.z) > plan.bounds.halfDepth)) {
      errors.push(`road outside bounds ${road.roadId}`);
    }
    const shape = `${pointKey(road.start)}:${pointKey(road.end)}`;
    if (roadShapes.has(shape)) errors.push(`duplicate road geometry ${road.roadId}`);
    roadShapes.add(shape);
  }

  for (const road of plan.roads) {
    for (const connectedId of road.connectedRoadIds) {
      const connected = roadById.get(connectedId);
      if (!connected) errors.push(`missing road connection ${connectedId}`);
      else if (!connected.connectedRoadIds.includes(road.roadId)) {
        errors.push(`asymmetric road connection ${road.roadId}/${connectedId}`);
      }
    }
  }
  if (plan.roads.length) {
    const visited = new Set<string>();
    const pending = [plan.roads[0].roadId];
    while (pending.length) {
      const id = pending.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);
      pending.push(...(roadById.get(id)?.connectedRoadIds ?? []));
    }
    if (visited.size !== plan.roads.length) errors.push("road network is disconnected");
  }

  const blockById = new Map<string, CityBlock>();
  for (const block of plan.blocks) {
    if (blockById.has(block.blockId)) errors.push(`duplicate block ID ${block.blockId}`);
    if (!finitePoint(block.position) || !(block.width > 0) || !(block.depth > 0)) {
      errors.push(`invalid block geometry ${block.blockId}`);
    }
    if ([...blockById.values()].some((other) => rectanglesOverlap(
      { x: block.position.x, z: block.position.z, width: block.width, depth: block.depth },
      { x: other.position.x, z: other.position.z, width: other.width, depth: other.depth },
    ))) errors.push(`overlapping block ${block.blockId}`);
    blockById.set(block.blockId, block);
  }
  const plotById = new Map<string, BuildingPlot>();
  const plotsByBlock = new Map<string, BuildingPlot[]>();
  for (const plot of plan.plots) {
    if (plotById.has(plot.plotId)) errors.push(`duplicate plot ID ${plot.plotId}`);
    plotById.set(plot.plotId, plot);
    if (!finitePoint(plot.position) || !(plot.width > 0) || !(plot.depth > 0) || !(plot.maximumHeight > 0)) {
      errors.push(`invalid plot geometry ${plot.plotId}`);
    }
    const block = blockById.get(plot.blockId);
    if (!block) {
      errors.push(`plot without block ${plot.plotId}`);
      continue;
    }
    if (
      Math.abs(plot.position.x - block.position.x) + plot.width / 2 > block.width / 2
      || Math.abs(plot.position.z - block.position.z) + plot.depth / 2 > block.depth / 2
    ) errors.push(`plot outside block ${plot.plotId}`);
    if (separated && plot.allowedBuildingTypes.includes("application")) {
      if (Math.abs(plot.width - plot.depth) > 0.001) errors.push(`non-square application plot ${plot.plotId}`);
      if (!plot.centerPosition
        || plot.centerPosition.x !== plot.position.x
        || plot.centerPosition.z !== plot.position.z) {
        errors.push(`invalid plot center ${plot.plotId}`);
      }
      if (!Number.isInteger(plot.gridX)
        || !Number.isInteger(plot.gridZ)
        || plot.roadFacingSide !== plot.roadFacingDirection) {
        errors.push(`invalid logical plot grid ${plot.plotId}`);
      }
      const expectedEntrance = entrancePosition(plot);
      if (!plot.entrancePosition
        || plot.entrancePosition.x !== expectedEntrance.x
        || plot.entrancePosition.z !== expectedEntrance.z) {
        errors.push(`invalid plot entrance ${plot.plotId}`);
      }
    }
    const siblings = plotsByBlock.get(plot.blockId) ?? [];
    if (siblings.some((other) => rectanglesOverlap(
      { x: plot.position.x, z: plot.position.z, width: plot.width, depth: plot.depth },
      { x: other.position.x, z: other.position.z, width: other.width, depth: other.depth },
      separated ? city.buildingSpacing / 2 : 0,
    ))) errors.push(`overlapping plot ${plot.plotId}`);
    siblings.push(plot);
    plotsByBlock.set(plot.blockId, siblings);
    for (const road of plan.roads) {
      if (rectanglesOverlap(
        { x: plot.position.x, z: plot.position.z, width: plot.width, depth: plot.depth },
        roadRectangle(road),
      )) {
        errors.push(`road crosses plot ${road.roadId}/${plot.plotId}`);
        break;
      }
    }
  }

  const active = Object.values(plan.buildings).filter((building) => !building.archived);
  const occupiedPlots = new Set<string>();
  const activeAppByPlot = new Map<string, string>();
  const buildingsByBlock = new Map<string, OrganizedBuilding[]>();
  for (const [savedId, building] of Object.entries(plan.buildings).filter(([, item]) => !item.archived)) {
    if (building.appId !== savedId) errors.push(`building identity mismatch ${savedId}`);
    if (![building.x, building.z, building.height, building.width, building.depth, building.rotation, building.style]
      .every(Number.isFinite)
      || !(building.height > 0)
      || !(building.width > 0)
      || !(building.depth > 0)) {
      errors.push(`invalid building geometry ${building.appId}`);
    }
    const plot = plotById.get(building.plotId);
    if (!plot) {
      errors.push(`building without plot ${building.appId}`);
      continue;
    }
    if (occupiedPlots.has(plot.plotId)) errors.push(`duplicate active plot ${plot.plotId}`);
    occupiedPlots.add(plot.plotId);
    activeAppByPlot.set(plot.plotId, building.appId);
    if (building.width > plot.width - city.buildingSetback * 2 + 0.001
      || building.depth > plot.depth - city.buildingSetback * 2 + 0.001
      || building.height > plot.maximumHeight) {
      errors.push(`building exceeds plot ${building.appId}`);
    }
    if (building.x !== plot.position.x || building.z !== plot.position.z
      || building.rotation !== plot.rotation
      || building.roadFacingDirection !== plot.roadFacingDirection) {
      errors.push(`building not snapped to plot ${building.appId}`);
    }
    const blockBuildings = buildingsByBlock.get(plot.blockId) ?? [];
    if (blockBuildings.some((other) => rectanglesOverlap(building, other, city.buildingSpacing / 2))) {
      errors.push(`overlapping building ${building.appId}`);
    }
    blockBuildings.push(building);
    buildingsByBlock.set(plot.blockId, blockBuildings);
    for (const road of plan.roads) {
      if (rectanglesOverlap(building, roadRectangle(road))) {
        errors.push(`road crosses building ${road.roadId}/${building.appId}`);
        break;
      }
    }
  }

  for (const plot of plan.plots) {
    if (plot.occupied !== occupiedPlots.has(plot.plotId)) errors.push(`incorrect occupancy ${plot.plotId}`);
    if (separated && plot.applicationId !== (activeAppByPlot.get(plot.plotId) ?? null)) {
      errors.push(`incorrect plot application identity ${plot.plotId}`);
    }
  }
  for (const block of plan.blocks) {
    if (!block.roadIds.every((id) => roadIds.has(id))) errors.push(`block has missing road ${block.blockId}`);
    if (!block.plotIds.every((id) => plotById.has(id))) errors.push(`block has missing plot ${block.blockId}`);
    if (separated && (
      !block.centerPosition
      || block.centerPosition.x !== block.position.x
      || block.centerPosition.z !== block.position.z
      || block.roadConnections?.length !== block.roadIds.length
    )) errors.push(`invalid separated block metadata ${block.blockId}`);
  }
  for (const light of plan.streetlights) {
    if (!roadIds.has(light.roadId)) errors.push(`streetlight has missing road ${light.streetlightId}`);
    if (Math.abs(light.position.x) > plan.bounds.halfWidth || Math.abs(light.position.z) > plan.bounds.halfDepth) {
      errors.push(`streetlight outside bounds ${light.streetlightId}`);
    }
    if (!finitePoint(light.position)) errors.push(`invalid streetlight position ${light.streetlightId}`);
    if (separated && plan.plots.some((plot) => rectanglesOverlap(
      { x: light.position.x, z: light.position.z, width: 0.1, depth: 0.1 },
      { x: plot.position.x, z: plot.position.z, width: plot.width, depth: plot.depth },
    ))) errors.push(`streetlight inside plot ${light.streetlightId}`);
    if (plan.roads.some((road) => rectanglesOverlap(
      { x: light.position.x, z: light.position.z, width: 0.1, depth: 0.1 },
      roadRectangle(road),
    ))) errors.push(`streetlight inside road lane ${light.streetlightId}`);
    if (active.some((building) => Math.hypot(
      building.entrancePosition.x - light.position.x,
      building.entrancePosition.z - light.position.z,
    ) < 3)) errors.push(`streetlight blocks entrance ${light.streetlightId}`);
  }
  return errors;
}
