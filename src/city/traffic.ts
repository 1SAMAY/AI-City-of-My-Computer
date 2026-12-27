import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { RoadSegment } from "./organizedCity.js";

export type Traffic = { io: number; files: number[]; watching: boolean };
type Kind = "truck" | "bike" | "car";
export function vehicle(bytes: number): Kind {
  return bytes >= 64 * 1048576 ? "truck" : bytes < 1048576 ? "bike" : "car";
}

// Bake each vehicle into one shared vertex-colored mesh, nose along +Z.
function model(scene: Scene, kind: Kind, paint: StandardMaterial) {
  const parts: Mesh[] = [];
  function part(hex: string, x: number, y: number, z: number, width: number, height: number, depth: number, wheel = false) {
    const mesh = wheel
      ? MeshBuilder.CreateCylinder("tire", {diameter: height, height: width, tessellation: 10}, scene)
      : MeshBuilder.CreateBox("panel", {width, height, depth}, scene);
    if (wheel) mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, y, z);
    const c = Color3.FromHexString(hex);
    const rgba = new Float32Array(mesh.getTotalVertices() * 4);
    for (let i = 0; i < rgba.length; i += 4) rgba.set([c.r,c.g,c.b,1], i);
    mesh.setVerticesData(VertexBuffer.ColorKind, rgba);
    parts.push(mesh);
  }
  const glass = "#254563";
  if (kind === "truck") {
    part("#d2e2ec",0,1.65,-0.85,2.1,2.2,4);
    part("#ff793a",0,1,2.05,2,1.25,1.7);
    part(glass,0,1.86,2,1.88,0.65,1.51);
    part("#ff793a",0,2.24,2,2,0.12,1.7);
    for (const x of [-1.06,1.06]) part("#ff793a",x,1.15,-0.85,0.04,0.3,4);
  } else if (kind === "car") {
    part("#27c6ff",0,0.64,0,1.72,0.64,3.8);
    part(glass,0,1.12,-0.22,1.48,0.54,2.1);
    part("#27c6ff",0,1.42,-0.22,1.52,0.1,1.95);
  } else {
    part("#ffbe32",0,0.66,0,0.49,0.45,1.4);
    part(glass,0,1,0.62,0.85,0.12,0.18);
    part("#243849",0,1.19,-0.12,0.49,0.73,0.45);
    part("#ffd376",0,1.7,0.03,0.4,0.38,0.4);
  }
  const truck = kind === "truck", bike = kind === "bike";
  for (const sign of bike ? [0] : [-1,1]) {
    for (const z of truck ? [-2,-1,2] : bike ? [-0.78,0.78] : [-1.22,1.22])
      part("#10131c",sign*(truck?0.96:0.79),0.35,z,0.24,0.68,0,true);
    const tip = truck ? 2.9 : bike ? 0.71 : 1.91;
    part("#fff4b0", sign*0.58,0.77,tip,0.31,0.17,0.06);
    part("#ff3026", sign*0.58,0.72,-tip,0.29,0.15,0.12);
  }
  const mesh = Mesh.MergeMeshes(parts,true)!;
  mesh.name = kind;
  mesh.material = paint;
  mesh.isPickable = false;
  mesh.isVisible = false;
  return mesh;
}

export class Fleet {
  private models: Record<Kind,Mesh>;
  private moving: {mesh:Mesh; speed:number; life:number}[] = [];
  private pool: Record<Kind,Mesh[]> = {car:[],bike:[],truck:[]};
  private serial = 0;

  constructor(scene: Scene) {
    const paint = new StandardMaterial("traffic paint",scene);
    paint.emissiveColor = new Color3(0.44,0.44,0.44);
    this.models = {car:model(scene,"car",paint),bike:model(scene,"bike",paint),truck:model(scene,"truck",paint)};
  }

  dispatch(sample:Traffic, roads:RoadSegment[], camera:Vector3, limit:number) {
    const kinds = sample.files.map(vehicle);
    if (sample.io > 0) {
      kinds.push("car");
      if (sample.io > 1048576) kinds.push("bike");
      if (sample.io > 67108864) kinds.push("truck");
    }
    if (!kinds.length) return;
    const nearby = roads.map(r => {
      const alongX = r.direction === "horizontal";
      const a = alongX ? r.start.x : r.start.z, b = alongX ? r.end.x : r.end.z;
      const axis = alongX ? camera.x : camera.z;
      const line = alongX ? r.start.z : r.start.x;
      const at = Math.max(a,Math.min(axis,b));
      return {alongX,a,b,line,at,d:Math.hypot(axis-at,(alongX?camera.z:camera.x)-line)};
    }).filter(r=>r.b-r.a>12).sort((a,b)=>a.d-b.d);
    for (const kind of kinds) {
      if (!nearby.length || this.moving.length >= limit) break;
      const index = this.serial++;
      const road = nearby[index % Math.min(nearby.length, 5)];
      const dir = index%2 ? 1 : -1;
      const mesh = this.pool[kind].pop() ?? this.models[kind].clone(kind);
      mesh.isVisible = true;
      mesh.isPickable = false;
      const start = Math.min(road.b-4,Math.max(road.a+4,road.at-dir*26));
      const speed = kind==="truck"?6:kind==="bike"?11:8;
      const lane = road.line + (road.alongX ? -dir : dir)*1.5;
      mesh.position.set(road.alongX?start:lane,0.065,road.alongX?lane:start);
      mesh.rotation.y = road.alongX ? dir*Math.PI/2 : dir>0?0:Math.PI;
      this.moving.push({mesh,speed,life:Math.min(14,(dir>0?road.b-start:start-road.a)/speed)});
    }
  }

  tick(dt:number, reduced:boolean) {
    for (let i=this.moving.length-1;i>=0;i--) {
      const v=this.moving[i];
      v.life-=dt;
      if (v.life<=0 || reduced) {
        v.mesh.isVisible=false;
        this.pool[v.mesh.name as Kind].push(v.mesh);
        this.moving.splice(i,1);
      } else {
        v.mesh.position.x+=Math.sin(v.mesh.rotation.y)*v.speed*dt;
        v.mesh.position.z+=Math.cos(v.mesh.rotation.y)*v.speed*dt;
      }
    }
  }
}
