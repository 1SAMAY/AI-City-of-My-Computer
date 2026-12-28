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
    // Inset reflective strips delineate both sidewalk edges at night.
    for (const sign of [-1,1]) {
      markings.push(alongRoad(road, trimmed.center, trimmed.length, 0.095, 0.018,
        sign * (road.width / 2 - 0.32), city.roadSurfaceHeight + 0.012));
    }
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
      const building=plot.applicationId ? plan.buildings[plot.applicationId] : null;
      const door=building ? {x:building.x,z:building.z+(plot.roadFacingDirection==="north"?-1:1)*building.depth/2} : plot.entrancePosition;
      const access = accessPath({...plot,entrancePosition:door}, blocks.get(plot.blockId));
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
  private parks: Mesh[] = [];
  private gardens:Vector3[]=[];
  private fountains:Vector3[]=[];
  private nextSpray=0;
  private closePonds:Vector3[]=[];
  private droplets?:Mesh;
  private bloom:Mesh[]=[];
  animateWater(clock:number){
    if(!this.droplets || !this.closePonds.length || this.quality==="eco" || clock<this.nextSpray)return;
    this.nextSpray=clock+0.055;
    const jets:InstanceTransform[]=[];
    for(const p of this.closePonds)for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      for(let j=0;j<6;j++){
        const t=(j/6+clock*0.85+i/8)%1;
        jets.push({position:new Vector3(p.x+Math.sin(a)*1.8*t,0.43+5*t*(1-t),p.z+Math.cos(a)*1.8*t),scale:new Vector3(0.073,0.12,0.073)});
      }
    }
    setInstances(this.droplets,jets);
  }
  nearestGarden(eye:Vector3){
    return [...(this.fountains.length?this.fountains:this.gardens)].sort((a,b)=>Vector3.DistanceSquared(eye,a)-Vector3.DistanceSquared(eye,b))[0];
  }
  private lastLightCell = "";

  constructor(private readonly scene: Scene, private plan: OrganizedCityPlan) {
    const errors = validateOrganizedCity(plan);
    if (errors.length) throw new Error(`Organized renderer rejected the city: ${errors.slice(0, 5).join("; ")}`);

    const road = material(scene, "organized-road", "#202837", "#070a12", "#15344a");
    const pavement = material(scene, "organized-sidewalk", "#48576a", "#0b1724", "#263b4a");
    const curb = material(scene, "organized-curb", "#283544", "#06141e");
    const marking = material(scene, "organized-marking", "#ffe6ae", "#755631");
    const crossing = material(scene, "organized-crosswalk", "#b7dbe4", "#1a3942");
    const metal = material(scene, "organized-street-metal", "#111927", "#03101a", "#294d62");
    const lamp = material(scene, "organized-street-lamp", "#bdf8ff", "#4edcf8", "#ffffff");
    const signal = material(scene, "organized-traffic-signal", "#17211f", "#36e79c", "#7effcf");
    const alternate=material(scene,"north-south","#240d10","#ff3838");
    const visuals = roadVisuals(plan);
    const lights=visuals.trafficSignals;
    this.meshes.push(instanceBox(scene,"north-south-lights",lights.filter((_,i)=>[1,2].includes(i%4)),alternate));
    this.meshes.push(
      instanceBox(scene, "organized-road-surfaces", visuals.surfaces, road),
      instanceBox(scene, "organized-intersections", visuals.intersections, road),
      instanceBox(scene, "organized-sidewalks", visuals.sidewalks, pavement),
      instanceBox(scene, "organized-curbs", visuals.curbs, curb),
      instanceBox(scene, "organized-lane-markings", visuals.markings, marking),
      instanceBox(scene, "organized-crosswalks", visuals.crosswalks, crossing),
      instanceBox(scene, "organized-traffic-poles", visuals.trafficPoles, metal),
      instanceBox(scene, "organized-traffic-signals", lights.filter((_,i)=>[0,3].includes(i%4)), signal),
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
    this.plantParks(plan);
    this.droplets=instanceBox(scene,"fountain mist",[],material(scene,"spray","#9af2ff","#4da3cd"));
    for(const shade of ["#fe6d85","#ffbf47","#b69aff","#57a65e"]){
      const m=MeshBuilder.CreateIcoSphere("border garden",{radius:1,subdivisions:1},scene);
      m.isPickable=false;m.material=material(scene,"flowers",shade,"#230e12");m.setEnabled(false);
      this.bloom.push(m);
    }
    this.meshes.push(this.droplets,...this.bloom);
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
    this.plantParks(plan);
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
    const max=this.quality==="eco"?0:75;
    this.closePonds=this.fountains.filter(p=>Vector3.DistanceSquared(p,cameraPosition)<max*max);
    if(this.droplets && !this.closePonds.length)this.droplets.setEnabled(false);
    const beds:InstanceTransform[][]=[[],[],[],[]];
    for(const point of this.gardens){
      if(Vector3.DistanceSquared(point,cameraPosition)>=max*max)continue;
      for(let j=0;j<32;j++){
        const x=point.x+(j%16)*0.46;
        const z=point.z+Math.floor(j/16)*0.54+Math.sin(j*7)*0.11;
        beds[3].push({position:new Vector3(x,0.31,z),scale:new Vector3(0.32,0.23,0.32)});
        beds[j%3].push({position:new Vector3(x,0.51+Math.cos(j)*0.06,z),scale:new Vector3(0.16,0.11,0.16)});
      }
    }
    this.bloom.forEach((m,i)=>setInstances(m,beds[i]));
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

  setDaylight(day: number): void {
    const night = 1 - day;
    (this.lampMesh.material as StandardMaterial).emissiveColor.set(0.1 + night * 0.9, 0.15 + night * 0.74, 0.18 + night * 0.55);
    for (const light of this.lights) light.intensity = night * 0.72;
  }

  private plantParks(plan: OrganizedCityPlan): void {
    if (plan.layoutEngineVersion !== "separated-square-plots-v1") return;
    const lawns: InstanceTransform[] = [], trunks: InstanceTransform[] = [];
    this.gardens=[];this.fountains=[];
    const crowns: InstanceTransform[] = [], benches: InstanceTransform[] = [];
    const highlights:InstanceTransform[]=[], shade:InstanceTransform[]=[], iron:InstanceTransform[]=[];
    const paths:InstanceTransform[]=[], pools:InstanceTransform[]=[], shrubs:InstanceTransform[]=[];
    const blocks=new Map(plan.blocks.map(b=>[b.blockId,b]));
    const box=(x:number,y:number,z:number,w:number,h:number,d:number)=>({
      position:new Vector3(x,y,z),scale:new Vector3(w,h,d)
    });
    for (const [i,p] of plan.plots.entries()) {
      if (!p.allowedBuildingTypes.includes("application")) continue;
      const block=blocks.get(p.blockId)!;
      if(block.width<18 || block.depth<17) continue;
      const {x,z}=p.position;
      const w=block.width/2-2.5, d=block.depth/2-2.5;
      // Keep the centre clear for the entrance and a continuous walking path.
      for(const side of [-1,1]) {
        const tx=x+side*(w-2);
        if(p.occupied && w<p.width/2+4) continue;
        lawns.push(box(tx,0.07,z,4,0.13,d*2));
        for(let j=0;j<3;j++){
          const tz=z+(j-1)*(d-2);
          const h=2.4+((i*7+j*13)%5)*0.49;
          trunks.push(box(tx,h*0.38,tz,0.39,h*0.76,0.39));
          crowns.push(box(tx,h,tz,1.72,h*0.57,1.78),box(tx+side*0.78,h-0.44,tz+0.64,1.25,1.42,1.23));
        }
        shrubs.push(box(tx,0.45,z,1.5,0.7,d*1.8));
      }
      if(p.occupied) continue;
      lawns.push(box(x,0.07,z,2*w-8,0.12,d*2));
      paths.push(box(x,0.155,z,2.2,0.04,2*d),box(x,0.16,z,2*w,0.05,1.9));
      if(w>12 && d>9) {
        const flip=i%2?1:-1;
        if(i%3!==0){
          const width=i%3===1?7:10;
          paths.push(box(x+7,0.19,z+6*flip,width,0.15,6));
          this.fountains.push(new Vector3(x+7,0.3,z+6*flip));
          pools.push(box(x+7,0.28,z+6*flip,width-0.7,0.08,5.3));
        }
        for(let k=0;k<5;k++){
          const tx=x+3.5+(k%3)*3.9;
          const tz=z-flip*(4+Math.floor(k/3)*4);
          trunks.push(box(tx,1.6,tz,0.36,3,0.36));
          const size=1.6+(i+k)%3*0.29;
          crowns.push(box(tx,3.34,tz,size,1.55+k%3*0.68,size));
          highlights.push(box(tx+0.61,3.82+k%3*0.71,tz-0.49,1.44,1.27,1.32),
            box(tx-0.98,3.02,tz+0.51,1.35,1.21,1.42));
          shade.push(box(tx+0.42,0.147,tz+0.43,size*1.2,0.012,size));
        }
        this.gardens.push(new Vector3(x-10,0,z-d+3.65));
        for(const dx of [-9,-6,-3]) shrubs.push(box(x+dx,0.58,z-d+2,2.6,1,1.6));
        for(const dz of [-4,4]) {
          for(const offset of [-0.31,0,0.31])benches.push(box(x-4,0.68,z+dz+offset,3.12,0.08,0.26));
          const rear=z+dz+Math.sign(dz)*0.44;
          for(const y of [0.91,1.12,1.33])benches.push(box(x-4,y,rear,3.12,0.17,0.092));
          for(const dx of [-1.29,1.29]){
            const sx=x-4+dx;
            iron.push(box(sx,0.69,rear,0.092,1.27,0.091),box(sx,0.52,z+dz-0.38*Math.sign(dz),0.088,0.86,0.088),
              box(sx,0.94,z+dz,0.084,0.068,0.91),box(sx,0.605,z+dz,0.12,0.08,0.96));
          }
        }
      }
    }
    if (!this.parks.length) {
      const canopy = MeshBuilder.CreateIcoSphere("tree canopies",{radius:1,subdivisions:2,flat:false},this.scene);
      canopy.isPickable = false;
      canopy.material = material(this.scene,"leaves","#367749","#0b2717");
      const leaves=MeshBuilder.CreateIcoSphere("sunlit leaves",{radius:1,subdivisions:2},this.scene);
      leaves.material=material(this.scene,"spring foliage","#497a39","#061603");leaves.isPickable=false;
      const shadows=MeshBuilder.CreateCylinder("tree shade",{diameter:2,height:1,tessellation:12},this.scene);
      shadows.material=material(this.scene,"canopy shade","#143729");shadows.isPickable=false;
      const hedges=MeshBuilder.CreateIcoSphere("hedges",{radius:0.62,subdivisions:2,flat:false},this.scene);
      hedges.material=material(this.scene,"boxwood","#386633","#071608");hedges.isPickable=false;
      this.parks = [
        instanceBox(this.scene,"grass",lawns,material(this.scene,"lawn","#25472d","#031207")),
        instanceBox(this.scene,"trunks",trunks,material(this.scene,"bark","#724832")),
        canopy,
        instanceBox(this.scene,"seats",benches,material(this.scene,"wood","#a66739","#190a05")),
        instanceBox(this.scene,"paths",paths,material(this.scene,"gravel","#857662","#100e09")),
        instanceBox(this.scene,"ponds",pools,material(this.scene,"water","#0b5669","#033146","#54aeb8")),
        hedges,leaves,shadows,instanceBox(this.scene,"bench frames",iron,material(this.scene,"frame","#223547")),
      ];
      this.meshes.push(...this.parks);
    }
    [lawns,trunks,crowns,benches,paths,pools,shrubs,highlights,shade,iron].forEach((items,i)=>setInstances(this.parks[i],items));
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
