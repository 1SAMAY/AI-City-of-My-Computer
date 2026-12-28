import {bodywork,Motors} from "./motors";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import { Streets, distance, internet, downloads } from "./routes.js";
import type { OrganizedCityPlan, Point2 } from "./organizedCity.js";

export interface ChromeDownload {started:number;ended:number;bytes:number;state:number}
export interface Station {volumes?:[string,number,number][];cpu:number;ram:number;disk:number|null;temp:number|null;gpu:number|null;recycled:number|null;removable:number;bluetooth:boolean}
export type Traffic = {alerts?:string[];parcel?:number; station?:Station; sent?:number; patrol?:string; chrome?:ChromeDownload[]|null; flight?:string; io: number; received:number; files: number[]; watching: boolean };
export type Kind = "bus" | "plane" | "truck" | "bike" | "car";
export function vehicle(bytes: number): Kind {
  return bytes >= 64 * 1048576 ? "truck" : bytes < 1048576 ? "bike" : "car";
}

// Bake each vehicle into one shared vertex-colored mesh, nose along +Z.
export function model(scene: Scene, kind: Kind, paint: StandardMaterial) {
  const parts: Mesh[] = [];
  function part(hex: string, x: number, y: number, z: number, width: number, height: number, depth: number, wheel = false) {
    const mesh = wheel
      ? MeshBuilder.CreateCylinder("tire", {diameter: height, height: width, tessellation: 18}, scene)
      : MeshBuilder.CreateBox("panel", {width, height, depth}, scene);
    if (wheel) mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, y, z);
    const c = Color3.FromHexString(hex);
    const rgba = new Float32Array(mesh.getTotalVertices() * 4);
    for (let i = 0; i < rgba.length; i += 4) rgba.set([c.r,c.g,c.b,1], i);
    mesh.setVerticesData(VertexBuffer.ColorKind, rgba);
    parts.push(mesh);
  }
  const glass = "#11263b";
  function taperRoof(front:number,rear:number) {
    const mesh=parts[parts.length-1];
    const positions=mesh.getVerticesData(VertexBuffer.PositionKind)!;
    for(let i=0;i<positions.length;i+=3) if(positions[i+1]>0) {
      positions[i]*=0.88;
      positions[i+2]*=positions[i+2]>0?front:rear;
    }
    mesh.setVerticesData(VertexBuffer.PositionKind,positions);
    mesh.createNormals(false);
  }
  if(kind==="plane") {
    part("#e2faff",0,0.9,0,1.7,1.45,10);
    part(glass,0,1.1,4.6,1.45,0.82,1.5);
    part("#47caff",0,1.96,-4.4,0.32,2.45,1.6);
    part("#71ddff",0,1.15,-4.3,5.6,0.25,1.55);
    for(const side of [-1,1]) {
      part("#cdf6ff",side*3.5,0.92,0,6.2,0.25,2.2);
      parts[parts.length-1].rotation.y=side*0.32;
      part("#2476c0",side*2.7,0.43,0.48,1,0.85,2.7);
      for(let i=0;i<8;i++) part(glass,side*0.86,1.15,3-i*0.83,0.06,0.29,0.39);
    }
  } else if(kind==="bus"){
    part("#00b79d",0,1.41,0,2.12,2,6);
    part(glass,0,1.96,0,2.14,0.86,6.02);
    part("#edfaff",0,2.45,0,2.17,0.14,6.04);
    for(let i=-3;i<=3;i++)part("#14877e",0,1.94,i*0.92,2.17,0.95,0.08);
    part("#fff4ac",0,2.21,3.03,1.3,0.2,0.03);
  } else if (kind === "truck") {
    part("#d2e2ec",0,1.65,-0.85,2.1,2.2,4);
    part("#ff793a",0,1,2.05,2,1.25,1.7);
    part(glass,0,1.86,2,1.88,0.65,1.51);
    part("#ff793a",0,2.24,2,2,0.12,1.7);
    for(const x of [-0.82,0.82]) part("#546977",x,1.6,-2.86,0.08,2,0.06);
    for(const x of [-1.06,1.06]) for(let j=0;j<8;j++) part("#849bad",x,1.97,-2.65+j*0.5,0.03,1.34,0.055);
    part(glass,0,0.92,2.92,0.79,0.48,0.06);
    for (const x of [-1.06,1.06]) part("#ff793a",x,1.15,-0.85,0.04,0.3,4);
  } else if (kind === "car") {
    parts.push(bodywork(scene,"#257bc2"));
    for(const side of [-1,1]){
      part("#253047",0.876*side,0.67,0.26,0.04,0.066,0.24);
      part("#b8d4e3",0.877*side,0.705,0.26,0.041,0.036,0.2);
      part("#142a43",0.69*side,1.43,-0.28,0.046,0.052,1.33);
      part("#142a43",0.852*side,0.83,-0.03,0.042,0.18,0.024);
    }
    for(let j=0;j<4;j++)part("#b2d2df",0,0.52+0.057*j,1.948,0.64,0.014,0.016);
    part("#e6eeef",0,0.428,1.93,0.39,0.105,0.03);
    part("#1b2835",0,0.354,1.905,1.42,0.105,0.11);
    for(const x of [-0.86,0.86]) {
      part("#123351",x,0.49,0,0.09,0.16,1.68);
      part("#1275ca",x,1.08,0.57,0.26,0.12,0.23);
      part("#1a3242",x*0.87,1.15,-0.16,0.06,0.56,0.11);
    }
    part(glass,0,1.12,-0.22,1.48,0.54,2.1);
    taperRoof(0.53,0.74);
    part("#2096df",0,1.42,-0.33,1.34,0.1,1.34);
    part(glass,0,0.6,1.91,0.78,0.28,0.06);
    part("#13212c",0,0.41,-1.91,1.58,0.12,0.07);
    part("#e3f3ff",0,0.66,-1.91,0.43,0.16,0.05);
  } else {
    part("#ffbe32",0,0.66,0,0.49,0.45,1.4);
    part(glass,0,1,0.62,0.85,0.12,0.18);
    part("#243849",0,1.19,-0.12,0.49,0.73,0.45);
    part("#ffd376",0,1.7,0.03,0.4,0.38,0.4);taperRoof(0.69,0.7);
    for(const d of [-1,1]){
      part("#9aaeb7",d*0.15,0.67,0.717,0.056,0.83,0.06);
      parts[parts.length-1].rotation.x=-0.21;
      part("#292336",d*0.238,0.412,0.074,0.18,0.13,0.39);
      part("#9eaebc",d*0.285,0.47,-0.49,0.11,0.13,0.64);
    }
    part(glass,0,1.72,0.22,0.36,0.15,0.1);
    for(const x of [-0.26,0.26]) {
      part("#263144",x,1.22,0.25,0.12,0.16,0.7);
      parts[parts.length-1].rotation.x=0.47;
      part("#1a2532",x,0.69,-0.02,0.17,0.64,0.23);
    }
  }
  const truck = kind === "truck" || kind==="bus", bike = kind === "bike";
  if (kind!=="plane") for (const sign of bike ? [0] : [-1,1]) {
    for (const z of truck ? [-2,-1,2] : bike ? [-0.78,0.78] : [-1.22,1.22]) {
      part("#10131c",sign*(truck?0.96:0.79),0.35,z,0.24,0.68,0,true);
      part("#28364b",sign*(truck?0.96:0.79),0.35,z,0.265,0.37,0,true);
    }
    const tip = kind==="bus"?3.02:truck ? 2.9 : bike ? 0.71 : 1.91;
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

export interface Source {id:string;active:boolean;cpu?:number;io?:number;launchedBy?:string|null}
export interface Trip {bytes:number;from:string;to:string;kind:Kind;reason:string;mesh:Mesh;path:Point2[];step:number;speed:number;spin:number;velocity:number}
export class Fleet {
  private models: Record<Kind,Mesh>;
  readonly moving:Trip[]=[];
  private pool: Record<Kind,Mesh[]> = {bus:[],car:[],bike:[],truck:[],plane:[]};
  private streets?:Streets;
  private cursor=0;
  clock=0;
  private delivery=0;
  readonly motors:Motors;
  private beacon:Mesh;
  player:Mesh|null=null;
  private bays=new Map<Point2,Trip>();
  private lights:OrganizedCityPlan["intersections"]=[];

  get phase(){return this.clock%26}
  green(horizontal:boolean){return horizontal?this.phase<7:this.phase>=8 && this.phase<15}

  constructor(scene: Scene) {
    const paint = new StandardMaterial("traffic paint",scene);
    paint.emissiveColor = new Color3(0.13,0.13,0.13);
    paint.specularColor=new Color3(0.09,0.09,0.09);
    const lights=new StandardMaterial("road lamps",scene);
    lights.emissiveColor.setAll(0.78);lights.backFaceCulling=false;
    this.motors=new Motors(lights);
    this.beacon=MeshBuilder.CreateBox("service beacon",{width:1.12,height:0.17,depth:0.32},scene);
    const light=new StandardMaterial("emergency lights",scene);
    light.emissiveColor.set(0.12,0.47,1);
    this.beacon.material=light;this.beacon.isVisible=false;this.beacon.isPickable=false;
    this.models = {bus:model(scene,"bus",paint),car:model(scene,"car",paint),bike:model(scene,"bike",paint),
      truck:model(scene,"truck",paint),plane:model(scene,"plane",paint)};
  }

  directions(pos:Point2,id:string,plan:OrganizedCityPlan){
    const nearby=Object.values(plan.buildings).filter(b=>!b.archived);
    nearby.sort((a,b)=>distance(a,pos)-distance(b,pos));
    const from=nearby.length && distance(nearby[0],pos)<distance({x:12,z:23},pos)?nearby[0].appId:"core";
    return this.streets?.route(from,id)??[];
  }

  clear(){this.bays.clear();this.tick(0,true);this.delivery=0;this.cursor=0}
  reset(plan:OrganizedCityPlan) {
    this.tick(0,true);
    this.bays.clear();this.delivery=0;this.lights=plan.intersections.filter(i=>i.trafficLightsEnabled);this.streets=new Streets(plan);
  }

  dispatch(sample:Traffic, updates:Source[], limit:number, selected:string|null) {
    const start=(from:string,to:string,kind:Kind,reason:string)=>{
      if(this.moving.some(t=>t.from===from && t.to===to)) return;
      const path=kind==="plane"?(from==="internet"?[internet,downloads]:[downloads,internet]):this.streets?.route(from,to);
      if(!path?.length) return;
      if(kind!=="plane"){
        // Leave room for the entire vehicle at both doors, including the long cargo body.
        const inset=kind==="truck" || kind==="bus"?3.1:kind==="car"?2.1:1.25;
        for(const i of [0,path.length-1]){
          const door=path[i],next=path[i===0?1:i-1];
          const ratio=Math.min(0.7,inset/Math.max(0.01,distance(door,next)));
          path[i]={x:door.x+(next.x-door.x)*ratio,z:door.z+(next.z-door.z)*ratio};
        }
      }
      if(kind!=="plane" && this.moving.some(t=>t.kind!=="plane" && distance(path[0],t.mesh.position)<6)) return;
      const priority=from==="downloads" || kind==="plane" || to!=="core" || from===selected;
      if(this.moving.length>=limit) {
        if(!priority) return;
        const i=this.moving.findIndex(t=>t.to==="core" && t.from!==selected);
        if(i<0) return;
        this.finish(i);
      }
      const mesh=this.pool[kind].pop() ?? this.models[kind].clone(kind);
      mesh.isVisible=true;
      mesh.rotation.x=0;
      mesh.isPickable=true;
      mesh.position.set(path[0].x,kind==="plane"?14:0.15,path[0].z);
      mesh.rotation.y=Math.atan2(path[1].x-path[0].x,path[1].z-path[0].z);
      const bytes=reason.startsWith("Folder activity")?sample.parcel??0:kind==="plane"?(from==="internet"?sample.files[0]||sample.received:sample.sent||0):from==="downloads"?this.delivery:updates.find(u=>u.id===from)?.io ?? (from==="core"?sample.files[0]:0) ?? 0;
      const trip={from,to,mesh,kind,reason,path,step:1,bytes,spin:0,velocity:kind==="plane"?9:2,speed:kind==="plane"?9:kind==="truck"?14:kind==="bike"?22:18};
      if(reason===sample.patrol||reason==="Performance inspection"){
        this.beacon.parent=mesh;
        this.beacon.position.set(0,kind==="truck"?2.42:1.55,kind==="truck"?2:-0.3);
        this.beacon.isVisible=true;
        (this.beacon.material as StandardMaterial).emissiveColor.set(...(kind==="truck"?[1,0.54,0.04]:[0.12,0.47,1]) as [number,number,number]);
      }
      mesh.metadata={trip};
      this.moving.push(trip);
    };
    if(this.delivery){
      start("downloads","core","truck","Airport delivery");
      if(this.moving.some(t=>t.reason==="Airport delivery")) this.delivery=0;
    }
    if((sample.sent??0)>=524288)start("downloads","internet","plane","Outbound traffic · possible upload");
    if(sample.parcel)start("core","downloads","truck","Folder activity · symbolic delivery");
    if(sample.alerts?.length)start("core",sample.alerts[0],"car","Performance inspection");
    if(sample.patrol)start("core","downloads",sample.patrol.includes("servicing")?"truck":"car",sample.patrol);
    const size=sample.files[0] ?? 0;
    if(sample.flight) start("internet","downloads","plane",sample.flight);
    else if(size && sample.chrome==null && sample.received>=16384) start("internet","downloads","plane","Likely download");
    else if(size) start("core","downloads",vehicle(size),"File growth");
    for(const u of updates) if(u.launchedBy) start(u.launchedBy,u.id,"car","Process launch");
    const active=updates.filter(u=>u.active && ((u.io??0)>0 || (u.cpu??0)>0.01));
    const send=(u:Source)=>{
      const bytes=u.io??0;
      start(u.id,"core",!bytes && this.cursor%7===6?"bus":bytes?vehicle(bytes):"car",bytes?"Process I/O":"CPU work");
    };
    const focused=active.find(u=>u.id===selected);
    if(focused) send(focused);
    for(let i=0;i<active.length && this.moving.length<limit;i++) send(active[this.cursor++%active.length]);
  }

  private finish(i:number) {
    const [t]=this.moving.splice(i,1);
    if(this.beacon.parent===t.mesh){this.beacon.parent=null;this.beacon.isVisible=false;}
    this.motors.hide(t.mesh);
    for(const [p,holder] of this.bays)if(holder===t)this.bays.delete(p);
    t.mesh.metadata=null;
    t.mesh.isPickable=false;
    t.mesh.isVisible=false;
    this.pool[t.kind].push(t.mesh);
  }

  tick(dt:number,reduced:boolean) {
    if(!reduced)this.clock+=dt;
    for(let i=this.moving.length-1;i>=0;i--) {
      const t=this.moving[i];
      if(reduced){this.finish(i);continue;}
      const pos=t.mesh.position;
      t.velocity=Math.min(t.speed,t.velocity+dt*10);
      let remaining=dt*t.velocity;
      const requested=remaining;
      let steer=0;
      const oldYaw=t.mesh.rotation.y;
      while(remaining>0 && t.step<t.path.length) {
        const target=t.path[t.step];
        const length=distance(pos,target);
        if(length<0.001){t.step++;continue;}
        const dx=(target.x-pos.x)/length,dz=(target.z-pos.z)/length;
        let move=Math.min(length,remaining);
        // Maintain a following distance without blocking adjacent or opposing lanes.
        if(t.kind!=="plane") {
          const horizontal=Math.abs(dx)>0.98;
          if(horizontal || Math.abs(dz)>0.98){
            for(const {position:p,size} of this.lights){
              const x=p.x-pos.x,z=p.z-pos.z;
              if(Math.abs(x*dz-z*dx)>2.6) continue;
              const gap=x*dx+z*dz-size/2-3.4;
              if(gap < -0.001 || gap>move+8)continue;
              let holder=this.bays.get(p);
              if(holder && distance(p,holder.mesh.position)>size/2+6){this.bays.delete(p);holder=undefined}
              if(!this.green(horizontal) || (holder && holder!==t)){
                move=Math.min(move,Math.max(0,gap),Math.sqrt(22*Math.max(0,gap))*dt);
              }else if(gap<=move+0.5)this.bays.set(p,t);
            }
          }
          const half=(v:Trip)=>v.kind==="truck" || v.kind==="bus"?3:v.kind==="car"?2:1.2;
          if(this.player?.isVisible){
            const x=this.player.position.x-pos.x,z=this.player.position.z-pos.z;
            if(x*dx+z*dz>0 && Math.abs(x*dz-z*dx)<2.4)move=Math.min(move,Math.max(0,x*dx+z*dz-half(t)-2.5));
          }
          for(const other of this.moving){
            if(other===t || other.kind==="plane") continue;
            const ax=other.mesh.position.x-pos.x,az=other.mesh.position.z-pos.z;
            const gap=ax*dx+az*dz;
            if(gap<=0 || gap>9 || Math.abs(ax*dz-az*dx)>2.18) continue;
            const alignment=Math.cos(other.mesh.rotation.y)*dz+Math.sin(other.mesh.rotation.y)*dx;
            if(alignment>0.88) move=Math.min(move,Math.max(0,gap-half(other)-half(t)-0.6));
          }
        }
        if(move<0.00001) break;
        const yaw=Math.atan2(dx,dz);
        const delta=Math.atan2(Math.sin(yaw-oldYaw),Math.cos(yaw-oldYaw));
        steer=Math.max(-0.35,Math.min(0.35,delta));
        t.mesh.rotation.y=t.kind==="plane"?yaw:oldYaw+delta*Math.min(1,dt*8);
        pos.x+=dx*move;
        pos.z+=dz*move;
        remaining-=move;
        if(move===length) t.step++;
      }
      if(t.kind!=="plane" && dt>0){
        const moved=requested-remaining;
        t.velocity=moved/dt;
        t.spin=(t.spin+moved/0.34)%(Math.PI*2);
        this.motors.update(t.mesh,t.kind,t.spin,t.velocity<1 || remaining>0.001,steer);
      }
      if(t.kind==="plane") {
        const phase=(pos.x-internet.x)/(downloads.x-internet.x);
        pos.y=14+(t.from==="internet"?0:10)*Math.sin(phase*Math.PI);
        pos.y+=34*Math.sin(phase*Math.PI);
        t.mesh.rotation.x=(t.from==="internet"?-0.54:0.54)*Math.cos(phase*Math.PI);
      }
      if(t.step===t.path.length){if(t.from==="internet")this.delivery=t.bytes||1;this.finish(i);}
    }
  }
}
