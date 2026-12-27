import { COLORS } from "./palette.js";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Scene } from "@babylonjs/core/scene";
import { CITY_DIMENSIONS as city } from "../config/cityDimensions.js";
import { RENDER_QUALITY_PROFILES } from "../config/renderQualityProfiles.js";
import type { QualityName } from "../quality.js";
import {
  ORGANIZED_DISTRICTS,
  validateOrganizedCity,
  type BuildingPlot,
  type CityBlock,
  type OrganizedCityPlan,
  type Point2,
  type RoadSegment,
  type StreetlightPlacement,
} from "./organizedCity.js";

interface InstanceTransform {
  position: Vector3;
  scale: Vector3;
  rotation?: number;
}

interface LightVisual {
  position: Point2;
  pole: InstanceTransform[];
  arm: InstanceTransform[];
  lamp: InstanceTransform[];
}

function material(
  scene: Scene,
  name: string,
  diffuse: string,
  emissive = "#000000",
  specular = "#000000",
): StandardMaterial {
  const value = new StandardMaterial(name, scene);
  value.diffuseColor = Color3.FromHexString(diffuse);
  value.emissiveColor = Color3.FromHexString(emissive);
  value.specularColor = Color3.FromHexString(specular);
  return value;
}

function matrix(transform: InstanceTransform): Matrix {
  return Matrix.Compose(
    transform.scale,
    Quaternion.FromEulerAngles(0, transform.rotation ?? 0, 0),
    transform.position,
  );
}

function setInstances(mesh: Mesh, transforms: InstanceTransform[]): void {
  mesh.setEnabled(transforms.length > 0);
  if (!transforms.length) return;
  const buffer = new Float32Array(transforms.length * 16);
  transforms.forEach((transform, index) => matrix(transform).copyToArray(buffer, index * 16));
  mesh.thinInstanceSetBuffer("matrix", buffer, 16, true);
  mesh.thinInstanceRefreshBoundingInfo(true);
}

function instanceBox(
  scene: Scene,
  name: string,
  transforms: InstanceTransform[],
  boxMaterial: StandardMaterial,
): Mesh {
  const mesh = MeshBuilder.CreateBox(name, { size: 1 }, scene);
  mesh.material = boxMaterial;
  mesh.isPickable = false;
  mesh.doNotSyncBoundingInfo = true;
  setInstances(mesh, transforms);
  return mesh;
}

function intersectionAt(plan: OrganizedCityPlan, point: Point2): number {
  return plan.intersections.find((item) =>
    item.position.x === point.x && item.position.z === point.z)?.size ?? 0;
}

function trimmedRoad(plan: OrganizedCityPlan, road: RoadSegment): {
  center: Point2;
  length: number;
} | null {
  const startTrim = intersectionAt(plan, road.start) / 2;
  const endTrim = intersectionAt(plan, road.end) / 2;
  if (road.direction === "horizontal") {
    const start = road.start.x + startTrim;
    const end = road.end.x - endTrim;
    return end > start ? { center: { x: (start + end) / 2, z: road.start.z }, length: end - start } : null;
  }
  const start = road.start.z + startTrim;
  const end = road.end.z - endTrim;
  return end > start ? { center: { x: road.start.x, z: (start + end) / 2 }, length: end - start } : null;
}

function alongRoad(
  road: RoadSegment,
  center: Point2,
  length: number,
  width: number,
  height: number,
  offset = 0,
  y = height / 2,
): InstanceTransform {
  return road.direction === "horizontal"
    ? {
        position: new Vector3(center.x, y, center.z + offset),
        scale: new Vector3(length, height, width),
      }
    : {
        position: new Vector3(center.x + offset, y, center.z),
        scale: new Vector3(width, height, length),
      };
}

function roadVisuals(plan: OrganizedCityPlan): {
  surfaces: InstanceTransform[];
  intersections: InstanceTransform[];
  sidewalks: InstanceTransform[];
  curbs: InstanceTransform[];
  markings: InstanceTransform[];
  crosswalks: InstanceTransform[];
  trafficPoles: InstanceTransform[];
  trafficSignals: InstanceTransform[];
} {
  const surfaces: InstanceTransform[] = [];
  const sidewalks: InstanceTransform[] = [];
  const curbs: InstanceTransform[] = [];
  const markings: InstanceTransform[] = [];

  for (const road of plan.roads) {
    const trimmed = trimmedRoad(plan, road);
    if (!trimmed) continue;
    surfaces.push(alongRoad(road, trimmed.center, trimmed.length, road.width, city.roadSurfaceHeight));
    const side = road.width / 2 + city.sidewalkWidth / 2;
    sidewalks.push(
      alongRoad(road, trimmed.center, trimmed.length, city.sidewalkWidth, city.sidewalkHeight, -side),
      alongRoad(road, trimmed.center, trimmed.length, city.sidewalkWidth, city.sidewalkHeight, side),
    );
    const curbOffset = road.width / 2 + city.curbWidth / 2;
    curbs.push(
      alongRoad(road, trimmed.center, trimmed.length, city.curbWidth, city.curbHeight, -curbOffset),
      alongRoad(road, trimmed.center, trimmed.length, city.curbWidth, city.curbHeight, curbOffset),
    );

    if (road.laneCount > 1) {
      const dashLength = 3;
      const gap = 3;
      const count = Math.floor(trimmed.length / (dashLength + gap));
      for (let index = 0; index < count; index += 1) {
        const distance = -trimmed.length / 2 + gap / 2 + index * (dashLength + gap);
        const center = road.direction === "horizontal"
          ? { x: trimmed.center.x + distance, z: trimmed.center.z }
          : { x: trimmed.center.x, z: trimmed.center.z + distance };
        markings.push(alongRoad(
          road,
          center,
          dashLength,
          city.laneMarkingWidth,
          0.025,
          0,
          city.roadSurfaceHeight + 0.02,
        ));
      }
      if (road.laneCount >= 4) {
        const laneOffset = city.laneWidth;
        markings.push(
          alongRoad(road, trimmed.center, trimmed.length, city.laneMarkingWidth, 0.02, -laneOffset, city.roadSurfaceHeight + 0.018),
          alongRoad(road, trimmed.center, trimmed.length, city.laneMarkingWidth, 0.02, laneOffset, city.roadSurfaceHeight + 0.018),
        );
      }
    }
  }

  const intersections = plan.intersections.map((item) => ({
    position: new Vector3(item.position.x, city.roadSurfaceHeight / 2, item.position.z),
    scale: new Vector3(item.size, city.roadSurfaceHeight, item.size),
  }));
  const crosswalks: InstanceTransform[] = [];
  const trafficPoles: InstanceTransform[] = [];
  const trafficSignals: InstanceTransform[] = [];
  for (const item of plan.intersections) {
    if (item.crosswalkEnabled) {
      for (const sign of [-1, 1]) {
        for (let stripe = -2; stripe <= 2; stripe += 1) {
          crosswalks.push(
            {
              position: new Vector3(
                item.position.x + stripe * 1.15,
                city.roadSurfaceHeight + 0.025,
                item.position.z + sign * (item.size / 2 - 1.1),
              ),
              scale: new Vector3(0.65, 0.025, city.crosswalkWidth),
            },
            {
              position: new Vector3(
                item.position.x + sign * (item.size / 2 - 1.1),
                city.roadSurfaceHeight + 0.025,
                item.position.z + stripe * 1.15,
              ),
              scale: new Vector3(city.crosswalkWidth, 0.025, 0.65),
            },
          );
        }
      }
    }
    if (item.trafficLightsEnabled) {
      const offset = item.size / 2 + city.sidewalkWidth * 0.7;
      for (const [xSign, zSign] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = item.position.x + xSign * offset;
        const z = item.position.z + zSign * offset;
        trafficPoles.push({ position: new Vector3(x, 2.3, z), scale: new Vector3(0.16, 4.6, 0.16) });
        trafficSignals.push({ position: new Vector3(x, 4.45, z), scale: new Vector3(0.55, 0.85, 0.55) });
      }
    }
  }
  return { surfaces, intersections, sidewalks, curbs, markings, crosswalks, trafficPoles, trafficSignals };
}

function squarePlotVisuals(plan: OrganizedCityPlan): {
  pads: InstanceTransform[];
  accents: Map<string, InstanceTransform[]>;
  borders: InstanceTransform[];
  accessPaths: InstanceTransform[];
} {
  if (plan.layoutEngineVersion !== "separated-square-plots-v1") {
    return { accents: new Map(), pads: [], borders: [], accessPaths: [] };
  }
  const pads: InstanceTransform[] = [];
  const accents = new Map<string, InstanceTransform[]>();
  const borders: InstanceTransform[] = [];
  const accessPaths: InstanceTransform[] = [];
  const blocks = new Map<string, CityBlock>(plan.blocks.map((block) => [block.blockId, block]));
  for (const plot of plan.plots.filter((item) => item.allowedBuildingTypes.includes("application"))) {
    pads.push({
      position: new Vector3(plot.position.x, city.plotSurfaceHeight / 2, plot.position.z),
      scale: new Vector3(plot.width, city.plotSurfaceHeight, plot.depth),
    });
    const w = city.plotBorderWidth;
    const y = city.plotSurfaceHeight + w / 2;
    const { x, z } = plot.position;
    const edges = plot.occupied ? accents.get(plot.districtId) ?? [] : borders;
    if (plot.occupied) accents.set(plot.districtId, edges);
    for (const side of ["north", "south", "west", "east"] as const) {
      const alongX = side === "north" || side === "south";
      const sign = side === "north" || side === "west" ? -1 : 1;
      const span = alongX ? plot.width : plot.depth;
      const gap = plot.occupied && side === plot.roadFacingDirection ? city.plotAccessWidth : 0;
      const length = gap ? (span - gap) / 2 : span;
      const offset = (length + gap) / 2;
      for (const shift of gap ? [-offset, offset] : [0]) {
        edges.push({
          position: new Vector3(
            x + (alongX ? shift : sign * plot.width / 2), y,
            z + (alongX ? sign * plot.depth / 2 : shift),
          ),
          scale: alongX ? new Vector3(length, w, w) : new Vector3(w, w, length),
        });
      }
    }
    if (plot.occupied) {
      const access = accessPath(plot, blocks.get(plot.blockId));
      if (access) accessPaths.push(access);
    }
  }
  return { accents, pads, borders, accessPaths };
}

function accessPath(plot: BuildingPlot, block?: CityBlock): InstanceTransform | null {
  if (!block) return null;
  const entrance = plot.entrancePosition ?? plot.position;
  const blockEdge = plot.roadFacingDirection === "north"
    ? block.position.z - block.depth / 2
    : plot.roadFacingDirection === "south"
      ? block.position.z + block.depth / 2
      : plot.roadFacingDirection === "east"
        ? block.position.x + block.width / 2
        : block.position.x - block.width / 2;
  const vertical = plot.roadFacingDirection === "north" || plot.roadFacingDirection === "south";
  const length = Math.abs(blockEdge - (vertical ? entrance.z : entrance.x));
  if (length <= 0) return null;
  return vertical
    ? {
        position: new Vector3(entrance.x, city.plotSurfaceHeight, (entrance.z + blockEdge) / 2),
        scale: new Vector3(city.plotAccessWidth, city.plotSurfaceHeight, length),
      }
    : {
        position: new Vector3((entrance.x + blockEdge) / 2, city.plotSurfaceHeight, entrance.z),
        scale: new Vector3(length, city.plotSurfaceHeight, city.plotAccessWidth),
      };
}

function lightVisual(light: StreetlightPlacement): LightVisual {
  const facing = { x: Math.sin(light.rotation), z: Math.cos(light.rotation) };
  const directions = light.dual ? [1, -1] : [1];
  const pole: InstanceTransform[] = [{
    position: new Vector3(light.position.x, 3.2, light.position.z),
    scale: new Vector3(0.16, 6.4, 0.16),
  }];
  const arm: InstanceTransform[] = [];
  const lamp: InstanceTransform[] = [];
  for (const direction of directions) {
    arm.push({
      position: new Vector3(
        light.position.x + facing.x * direction * 0.8,
        6.25,
        light.position.z + facing.z * direction * 0.8,
      ),
      scale: new Vector3(0.13, 0.13, 1.6),
      rotation: light.rotation + (direction < 0 ? Math.PI : 0),
    });
    lamp.push({
      position: new Vector3(
        light.position.x + facing.x * direction * 1.65,
        6.15,
        light.position.z + facing.z * direction * 1.65,
      ),
      scale: new Vector3(0.55, 0.18, 0.8),
      rotation: light.rotation,
    });
  }
  return { position: light.position, pole, arm, lamp };
}

export class OrganizedEnvironment {
  private readonly meshes: Mesh[] = [];
  private readonly lights: PointLight[] = [];
  private lightVisuals: LightVisual[];
  private readonly poleMesh: Mesh;
  private readonly armMesh: Mesh;
  private readonly lampMesh: Mesh;
  private readonly accents = new Map<string, Mesh>();
  private readonly plotPadMesh?: Mesh;
  private readonly plotBorderMesh?: Mesh;
  private readonly plotAccessMesh?: Mesh;
  private quality: QualityName = "balanced";
  private lastLightCell = "";

  constructor(private readonly scene: Scene, private plan: OrganizedCityPlan) {
    const errors = validateOrganizedCity(plan);
    if (errors.length) throw new Error(`Organized renderer rejected the city: ${errors.slice(0, 5).join("; ")}`);

    const road = material(scene, "organized-road", "#07101b", "#01070d", "#15344a");
    const pavement = material(scene, "organized-sidewalk", "#111b27", "#02101a", "#263b4a");
    const curb = material(scene, "organized-curb", "#283544", "#06141e");
    const marking = material(scene, "organized-marking", "#68d7ef", "#17839c");
    const crossing = material(scene, "organized-crosswalk", "#b7dbe4", "#1a3942");
    const metal = material(scene, "organized-street-metal", "#111927", "#03101a", "#294d62");
    const lamp = material(scene, "organized-street-lamp", "#bdf8ff", "#4edcf8", "#ffffff");
    const signal = material(scene, "organized-traffic-signal", "#17211f", "#36e79c", "#7effcf");
    const visuals = roadVisuals(plan);
    this.meshes.push(
      instanceBox(scene, "organized-road-surfaces", visuals.surfaces, road),
      instanceBox(scene, "organized-intersections", visuals.intersections, road),
      instanceBox(scene, "organized-sidewalks", visuals.sidewalks, pavement),
      instanceBox(scene, "organized-curbs", visuals.curbs, curb),
      instanceBox(scene, "organized-lane-markings", visuals.markings, marking),
      instanceBox(scene, "organized-crosswalks", visuals.crosswalks, crossing),
      instanceBox(scene, "organized-traffic-poles", visuals.trafficPoles, metal),
      instanceBox(scene, "organized-traffic-signals", visuals.trafficSignals, signal),
    );

    if (plan.layoutEngineVersion === "separated-square-plots-v1") {
      const plotPad = material(scene, "separated-plot-pad", "#0b1722", "#010912", "#14374a");
      const plotBorder = material(scene, "separated-plot-border", "#132837", "#061622");
      const plotAccess = material(scene, "separated-plot-access", "#263747", "#133e50");
      const plotVisuals = squarePlotVisuals(plan);
      for (const { id } of ORGANIZED_DISTRICTS) {
        const name = "plot-trim-" + id;
        const trim = material(scene, name, "#111c26");
        trim.emissiveColor = COLORS[id].scale(0.65);
        const mesh = instanceBox(scene, name, plotVisuals.accents.get(id) ?? [], trim);
        this.accents.set(id, mesh);
        this.meshes.push(mesh);
      }
      this.plotPadMesh = instanceBox(scene, "separated-square-plot-pads", plotVisuals.pads, plotPad);
      this.plotBorderMesh = instanceBox(scene, "separated-square-plot-borders", plotVisuals.borders, plotBorder);
      this.plotAccessMesh = instanceBox(scene, "separated-square-plot-access", plotVisuals.accessPaths, plotAccess);
      this.meshes.push(this.plotPadMesh, this.plotBorderMesh, this.plotAccessMesh);
    }

    this.lightVisuals = plan.streetlights.map(lightVisual);
    this.poleMesh = instanceBox(scene, "organized-streetlight-poles", [], metal);
    this.armMesh = instanceBox(scene, "organized-streetlight-arms", [], metal);
    this.lampMesh = instanceBox(scene, "organized-streetlight-lamps", [], lamp);
    this.meshes.push(this.poleMesh, this.armMesh, this.lampMesh);

    for (let index = 0; index < RENDER_QUALITY_PROFILES.high.realLightLimit; index += 1) {
      const point = new PointLight(`organized-real-streetlight-${index}`, Vector3.Zero(), scene);
      point.diffuse = Color3.FromHexString("#68dcff");
      point.specular = Color3.FromHexString("#baf6ff");
      point.intensity = 0.55;
      point.range = 22;
      point.setEnabled(false);
      this.lights.push(point);
    }
    this.createDistrictSigns();
  }

  setQuality(quality: QualityName, cameraPosition: Vector3): void {
    this.quality = quality;
    this.lastLightCell = "";
    this.update(cameraPosition);
  }

  updatePlan(plan: OrganizedCityPlan, cameraPosition: Vector3): void {
    const errors = validateOrganizedCity(plan);
    if (errors.length) throw new Error(`Organized renderer rejected the update: ${errors.slice(0, 5).join("; ")}`);
    this.plan = plan;
    if (this.plotPadMesh && this.plotBorderMesh && this.plotAccessMesh) {
      const visuals = squarePlotVisuals(plan);
      this.accents.forEach((mesh, id) => setInstances(mesh, visuals.accents.get(id) ?? []));
      setInstances(this.plotPadMesh, visuals.pads);
      setInstances(this.plotBorderMesh, visuals.borders);
      setInstances(this.plotAccessMesh, visuals.accessPaths);
    }
    this.lightVisuals = plan.streetlights.map(lightVisual);
    this.lastLightCell = "";
    this.update(cameraPosition);
  }

  update(cameraPosition: Vector3): void {
    const profile = RENDER_QUALITY_PROFILES[this.quality];
    const cell = `${Math.round(cameraPosition.x / 15)},${Math.round(cameraPosition.z / 15)},${this.quality}`;
    if (cell === this.lastLightCell) return;
    this.lastLightCell = cell;
    const nearby = this.lightVisuals
      .map((visual) => ({
        visual,
        distance: Math.hypot(visual.position.x - cameraPosition.x, visual.position.z - cameraPosition.z),
      }))
      .filter((item) => item.distance <= profile.streetlightDistance)
      .sort((left, right) => left.distance - right.distance);
    setInstances(this.poleMesh, nearby.flatMap((item) => item.visual.pole));
    setInstances(this.armMesh, nearby.flatMap((item) => item.visual.arm));
    setInstances(this.lampMesh, nearby.flatMap((item) => item.visual.lamp));

    for (const [index, light] of this.lights.entries()) {
      const visual = nearby[index]?.visual;
      const enabled = index < profile.realLightLimit && Boolean(visual);
      light.setEnabled(enabled);
      if (enabled && visual) light.position.set(visual.position.x, 6.1, visual.position.z);
    }
  }

  dispose(): void {
    this.meshes.forEach((mesh) => mesh.dispose());
    this.lights.forEach((light) => light.dispose());
  }

  private createDistrictSigns(): void {
    for (const district of ORGANIZED_DISTRICTS) {
      const access = this.plan.roads.find((road) => road.roadId === `road-${district.id.toLowerCase()}-access`);
      if (!access) continue;
      const entrance = Math.abs(access.start.x - district.center.x) < Math.abs(access.end.x - district.center.x)
        ? access.start
        : access.end;
      const sign = MeshBuilder.CreatePlane(
        `district-sign-${district.id.toLowerCase()}`,
        { width: 11, height: 2.8, sideOrientation: Mesh.DOUBLESIDE },
        this.scene,
      );
      sign.position.set(entrance.x, 4.3, entrance.z - access.width / 2 - city.sidewalkWidth - 0.8);
      sign.isPickable = false;
      const texture = new DynamicTexture(`district-sign-text-${district.id}`, { width: 512, height: 128 }, this.scene, false);
      texture.hasAlpha = true;
      texture.drawText(district.id.toUpperCase(), null, 82, "bold 40px Arial", COLORS[district.id].scale(0.55).add(Color3.White().scale(0.45)).toHexString(), "#06101d", true);
      const signMaterial = new StandardMaterial(`district-sign-material-${district.id}`, this.scene);
      signMaterial.diffuseTexture = texture;
      signMaterial.emissiveTexture = texture;
      signMaterial.emissiveColor = COLORS[district.id].scale(0.35);
      signMaterial.backFaceCulling = false;
      sign.material = signMaterial;
      this.meshes.push(sign);
    }
  }
}
