import type {Trip} from "./traffic";
import { figure } from "./person";
export { figure };
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { OrganizedCityPlan } from "./organizedCity.js";
import { Geometry, seedFor } from "./architecture.js";

export interface RunningProcess {
  role?:string; pid:number; started:number; name:string; appId:string|null; cpu:number; memory:number;
}
export const identity=(p:RunningProcess)=>p.pid+":"+p.started;
interface Lane { x:number; z:number; axis:"x"|"z"; length:number; app?:string }
interface Walker {
  wet?:boolean;progress?:number;cycle?:number;wait?:boolean;yaw?:number;near?:boolean; role?:string; crossing?:number; lane:Lane; seed:number; offset:number; direction:number; figure?:Figure;
}
interface Figure {shadow?:Mesh;seat?:Mesh;mesh:Mesh; animate:(phase:number,sit?:boolean,time?:number)=>void}

// Reserve a separate strip for each pedestrian, clear of driveways, corners and lamp posts.
export function sidewalks(plan:OrganizedCityPlan, count:number):Lane[] {
  const lanes:Lane[]=[];
  const front=new Map<string,string>();
  const blocks=new Map(plan.blocks.map(b=>[b.blockId,b]));
  for(const p of plan.plots) if(p.applicationId){
    const block=blocks.get(p.blockId)!;
    front.set(block.roadIds[p.roadFacingDirection==="north"?2:3],p.applicationId);
  }
  for(const road of plan.roads){
    if(!road.sidewalkEnabled || road.type==="main-avenue" || road.roadId.endsWith("-access")) continue;
    const axis=road.direction==="horizontal"?"x":"z";
    const low=road.start[axis],high=road.end[axis],mid=(low+high)/2;
    const margin=road.type==="service-road"?6.5:7.5;
    for(const sign of [-1,1]){
      const pad=(road.width/2+0.64)*sign;
      const ranges=axis==="x" ? [[low+margin,mid-3.2],[mid+3.2,high-margin]] : [[low+margin,high-margin]];
      for(const [start,end] of ranges){
        if(end-start<1.2) continue;
        lanes.push({x:axis==="x"?start:road.start.x+pad,z:axis==="z"?start:road.start.z+pad,
          axis,length:end-start,app:axis==="x" && sign>0?front.get(road.roadId):undefined});
      }
    }
  }
  while(lanes.length<count){
    const longest=lanes.reduce((a,b)=>a.length>b.length?a:b);
    if(longest.length<3.2) break;
    longest.length=(longest.length-1.2)/2;
    const second={...longest};
    second[second.axis]+=longest.length+1.2;
    lanes.push(second);
  }
  return lanes;
}

function distantFigure(scene:Scene,material:StandardMaterial,key:string,seed:number,role=""):Figure {
  const g=new Geometry();
  const color=Color3.FromHexString;
  const skin=["#f2be92","#c87e51","#854a34","#e3a376","#ac6944","#663b2f"][seed%6];
  const hair=["#221621","#422c26","#a0572e","#d6a55d","#463935","#9a8b85"][(seed>>>4)%6];
  const coat=Color3.FromHSV(seed%360,0.55+((seed>>>9)%35)/100,0.62+((seed>>>17)%37)/100);
  const pants=Color3.FromHSV((seed>>>8)%360,0.45,0.16+((seed>>>19)%24)/100);
  const accent=Color3.FromHSV((seed+141)%360,0.52,0.98);
  const junior=(seed>>>6)%6===0, feminine=(seed>>>7)%2===0;
  const style=(seed>>>12)%5;
  const dark=color("#152137"),white=color("#eee8da"),skinTone=color(skin),locks=color(hair);
  const shoulder=feminine?0.37:0.43;
  const limbs:{from:number;to:number;pivot:number;sign:number;arm:boolean}[]=[];
  function segment(sign:number,arm:boolean,draw:()=>void) {
    const from=g.positions.length;
    draw();
    limbs.push({from,to:g.positions.length,pivot:arm?1.32:0.85,sign,arm});
  }
  // Rounded head, jaw, fringe, eyes, ears and a small collar.
  g.prism(0,1.36,0,0.137,0.18,0.14,skinTone,8);
  g.prism(0,1.47,0.018,0.20,0.11,0.20,skinTone,10,1.35);
  g.prism(0,1.58,0.018,0.27,0.17,0.27,skinTone,10,0.93);
  g.prism(0,1.70,-0.003,0.3,0.105,0.318,locks,10,0.71);
  g.prism(0,1.55,-0.095,0.255,0.19,0.13,locks,8,1.1);
  g.prism(0,1.567,0.151,0.046,0.04,0.04,skinTone,6,0.62);
  g.prism(0,1.524,0.15,0.078,0.018,0.018,color("#793c37"));
  for(const s of [-1,1]){
    g.prism(s*0.13,1.565,0,0.05,0.071,0.054,skinTone,6);
    g.prism(s*0.056,1.616,0.147,0.039,0.043,0.022,dark,6);
    g.prism(s*0.055,1.67,0.139,0.062,0.013,0.017,locks);
    if(style===3){
      g.prism(s*0.065,1.602,0.155,0.11,0.074,0.016,dark,6);
      g.prism(0,1.64,0.162,0.24,0.014,0.014,dark);
    }
    if(feminine) g.prism(s*0.129,1.414,-0.044,0.079,0.31,0.18,locks,6,0.81);
  }
  if(style===0 || junior) {
    g.prism(0,1.73,0,0.32,0.11,0.33,accent,10,0.69);
    g.prism(0,1.72,0.15,0.28,0.024,0.19,accent,8);
  } else if(feminine) g.prism(0,1.74,-0.116,0.155,0.135,0.15,locks,8,0.76);
  g.prism(0,0.77,0,0.369,0.19,0.256,pants,8,0.9);
  g.prism(0,0.87,0,0.38,0.19,0.26,coat,8,feminine?0.8:0.93);
  g.prism(0,1.06,0,feminine?0.304:0.354,0.28,0.24,coat,8,shoulder/(feminine?0.304:0.354));
  g.prism(0,1.34,0,shoulder,0.085,0.25,coat,8,0.59);
  g.prism(0,1.399,0,0.25,0.052,0.235,style%2?accent:white,8,0.84);
  if(style===2 || style===3) {
    for(let i=0;i<3;i++) g.prism(0,1.09+i*0.078,0,0.33+i*0.03,0.028,0.27+i*0.019,style===2?accent:white,8);
  } else g.prism(0,0.9,0.15,0.023,0.5,0.021,white);
  if(style===1 || junior){
    g.prism(0,0.97,-0.18,0.33,0.38,0.19,accent,8,0.9);
    g.prism(0,1,-0.27,0.26,0.16,0.09,dark,6);
  }
  for(const s of [-1,1]){
    segment(s,false,()=>{
      const x=s*0.102;
      g.prism(x,0.43,0,0.144,0.42,0.17,pants,8,1.18);
      g.prism(x,0.115,0,0.125,0.34,0.145,style===4?skinTone:pants,8,1.15);
      g.prism(x,0.033,0.043,0.157,0.112,0.28,dark,8,0.91);
      g.prism(x,0.009,0.043,0.16,0.04,0.285,white,8);
    });
    segment(s,true,()=>{
      const x=s*(shoulder/2+0.045);
      g.prism(x,1.06,0,0.115,0.31,0.139,coat,8,1.19);
      g.prism(x,0.815,0.053,0.091,0.25,0.107,style===4?skinTone:coat,8,1.2,-0.053);
      g.prism(x,0.804,0.053,0.1,0.048,0.111,accent,8);
      g.prism(x,0.703,0.077,0.091,0.11,0.104,skinTone,8);
      g.prism(x-s*0.043,0.754,0.116,0.038,0.058,0.043,skinTone,6);
    });
  }
  if(role==="Courier")g.prism(0,0.88,0.38,0.48,0.4,0.4,color("#da9743"));
  if(role==="Maintenance" || role==="Builder"){
    g.prism(0,1.74,0,0.36,0.13,0.36,color("#ffb322"),10,0.65);
    g.prism(0,1.73,0.04,0.37,0.035,0.43,color("#ffd525"),10);
    g.prism(0,1.08,0,0.49,0.085,0.32,color("#fdff49"));
  }
  if(role==="Gamer")for(const d of [-1,1])g.prism(0.165*d,1.6,0,0.08,0.19,0.18,accent);
  if(role==="Artist")g.prism(0,1.76,0,0.43,0.1,0.39,color("#f34362"),10,0.6);
  if(role==="Programmer")g.prism(0.1,1.16,0.17,0.1,0.13,0.03,white);
  const mesh=g.mesh("pedestrian",scene,true);
  mesh.metadata={person:key};
  mesh.material=material;
  mesh.scaling.setAll((junior?0.72:feminine?0.92:0.97)+((seed>>>15)%10)*0.009);
  const pose=new Float32Array(g.positions);
  return {mesh,animate(phase:number,sit=false){
    const stride=Math.sin(phase);
    for(const part of limbs) {
      const angle=sit?(part.arm?-0.78:-Math.PI/2):stride*part.sign*(part.arm?-0.36:0.44);
      const co=Math.cos(angle),si=Math.sin(angle);
      for(let i=part.from;i<part.to;i+=3){
        const y=g.positions[i+1]-part.pivot,z=g.positions[i+2];
        if(sit && !part.arm && y< -0.41){
          pose[i+1]=part.pivot+y+0.41;
          pose[i+2]=0.41+z;
          continue;
        }
        pose[i+1]=part.pivot+y*co-z*si;
        pose[i+2]=y*si+z*co;
      }
    }
    mesh.updateVerticesData(VertexBuffer.PositionKind,pose,false,false);
  }};
}


export class Crowd {
  private lanes:Lane[]=[];
  private walkers=new Map<string,Walker>();
  private material:StandardMaterial;
  private shade:StandardMaterial;
  private plan?:OrganizedCityPlan;
  private clock=0;
  private lastPose=-1;
  constructor(private scene:Scene,private onCreate?:(mesh:Mesh)=>void){
    this.shade=new StandardMaterial("contact shade",scene);
    this.shade.disableLighting=true;
    this.shade.emissiveColor.set(0.015,0.024,0.06);
    this.shade.backFaceCulling=false;
    this.shade.alpha=0.41;
    this.material=new StandardMaterial("street clothing",scene);
    this.material.emissiveColor=new Color3(0.24,0.21,0.19);
    this.material.specularColor=Color3.Black();
    this.material.backFaceCulling=false;
  }
  reset(plan:OrganizedCityPlan) {
    for(const w of this.walkers.values()) w.figure?.mesh.dispose();
    this.walkers.clear();
    this.plan=plan;
    this.lanes=sidewalks(plan,0);
  }
  rain=false;
  signalClock=0;
  traffic:Trip[]=[];
  player:Mesh|null=null;
  crossingNear(next:Vector3){
    for(const [key,w] of this.walkers){
      if(w.crossing===undefined)continue;
      const p=this.location(key)!;
      if((p.x-next.x)**2+(p.z-next.z)**2<7)return true;
    }
    return false;
  }
  sync(rows:RunningProcess[]) {
    if(!this.plan) return;
    if(this.lanes.length<rows.length){
      this.reset(this.plan);
      this.lanes=sidewalks(this.plan,rows.length);
    }
    const ids=new Set(rows.map(identity));
    const used=new Set<Lane>();
    for(const [key,w] of this.walkers) {
      if(!ids.has(key)){w.figure?.mesh.dispose();this.walkers.delete(key);}
      else used.add(w.lane);
    }
    for(const row of [...rows].sort((a,b)=>Number(!!b.appId)-Number(!!a.appId) || a.pid-b.pid)){
      const key=identity(row);
      const existing=this.walkers.get(key);
      if(existing){
        if(existing.role!==row.role){existing.figure?.mesh.dispose();existing.figure=undefined;existing.role=row.role;}
        continue;
      }
      const seed=seedFor(key);
      let lane=row.appId?this.lanes.find(l=>l.app===row.appId && !used.has(l)):undefined;
      for(let i=0;!lane && i<this.lanes.length;i++){
        const candidate=this.lanes[(seed+i)%this.lanes.length];
        if(!used.has(candidate)) lane=candidate;
      }
      if(!lane) continue;
      used.add(lane);
      const crossing=row.name && !row.appId && row.pid%3===0 ? this.plan.intersections.findIndex((j,i)=>j.trafficLightsEnabled && j.crosswalkEnabled && !Array.from(this.walkers.values()).some(w=>w.crossing===i)):-1;
      this.walkers.set(key,{role:row.role,crossing:crossing>=0?crossing:undefined,lane,seed,offset:lane.length*((seed>>>8)%1000)/1000,direction:seed%2?1:-1});
    }
  }
  location(key:string){
    const w=this.walkers.get(key);
    if(!w) return;
    if(w.crossing!==undefined && this.plan){
      const {position,size}=this.plan.intersections[w.crossing];
      const f=w.progress??0;
      const dx=w.direction;
      return {x:position.x+dx*(f-0.5)*(size+1.6),z:position.z+size/2-1.1,dx,dz:0};
    }
    const {lane,offset,direction}=w;
    const horizontal=lane.axis==="x";
    return {x:lane.x+(horizontal?offset:0),z:lane.z+(horizontal?0:offset),
      dx:horizontal?direction:0,dz:horizontal?0:direction};
  }
  tick(dt:number,eye:Vector3,reduced:boolean,eco:boolean,focus:string|null) {
    if(!reduced) this.clock+=dt;
    const pose=this.clock-this.lastPose>1/(eco?18:30);
    if(pose) this.lastPose=this.clock;
    for(const [key,w] of this.walkers){
      if(w.crossing!==undefined && this.plan && !reduced){
        const cycle=Math.floor(this.signalClock/26);
        if(cycle!==w.cycle){
          if(w.progress===1)w.direction*=-1;
          w.progress=0;w.cycle=cycle;w.wait=false;
        }
        const f=Math.min(1,Math.max(0,(this.signalClock%26-17)/8));
        if(f>0 && !w.progress && !w.wait){
          const {position,size}=this.plan.intersections[w.crossing];
          const near=(m:Mesh)=>Math.abs(m.position.x-position.x)<size/2+3 && Math.abs(m.position.z-position.z-size/2+1.1)<4;
          w.wait=this.traffic.some(t=>t.kind!=="plane" && near(t.mesh)) || !!(this.player && near(this.player));
        }
        if(!w.wait)w.progress=f;
      }
      const speed=(1.04+(w.seed%53)/100)*(w.role==="Courier"?1.9:1);
      const sit=!this.rain && key!==focus && w.crossing===undefined && w.role!=="Courier" && (this.clock+w.seed%47)%47<4;
      if(!reduced && !sit && w.crossing===undefined){
        w.offset+=dt*w.direction*speed;
        if(w.offset>=w.lane.length || w.offset<=0){
          w.offset=Math.min(w.lane.length,Math.max(0,w.offset));
          w.direction*=-1;
        }
      }
      const {x,z,dx,dz}=this.location(key)!;
      const dist=(x-eye.x)**2+(z-eye.z)**2+eye.y**2;
      if(dist>(eco?80:145)**2 && key!==focus){
        if(w.figure){
          w.figure.mesh.dispose();
          w.figure=undefined;
        }
        continue;
      }
      const detail=key===focus || dist<(eco?10:18)**2*(w.near?1.44:1);
      const wet=detail && this.rain && !eco;
      if(w.figure && (detail!==w.near || w.wet!==wet)){w.figure.mesh.dispose();w.figure=undefined}
      if(!w.figure) {
        w.near=detail;w.wet=wet;
        w.figure=detail?figure(this.scene,this.material,key,w.seed,w.role,true,wet):distantFigure(this.scene,this.material,key,w.seed,w.role);
        if(detail){
          const disk=new Geometry();
          for(const r of [0.001,0.36,0.66,1]){
            const base=disk.positions.length/3;
            for(let j=0;j<20;j++){
              const a=j*Math.PI/10;
              disk.positions.push(0.36*r*Math.cos(a),0,0.47*r*Math.sin(a));
              disk.colors.push(1,1,1,1-r);disk.uv.push(0,0);
              if(base){const k=(j+1)%20;disk.indices.push(base+j,base+k,base+j-20,base+k,base+k-20,base+j-20)}
            }
          }
          const shade=disk.mesh("soft shadow",this.scene);
          shade.material=this.shade;shade.hasVertexAlpha=true;shade.isPickable=false;
          shade.parent=w.figure.mesh;w.figure.shadow=shade;
          shade.position.y=0.003;
        }
        this.onCreate?.(w.figure.mesh);
      }
      const mesh=w.figure.mesh;
      const phase=w.crossing!==undefined?(!w.wait && this.signalClock%26>17 && this.signalClock%26<25?this.clock*9:0):(w.offset*4.7+w.seed%31)*w.direction;
      mesh.position.set(x,(w.crossing===undefined?0.13:0.073)-(sit?0.41*mesh.scaling.y:0)+(detail||reduced||sit?0:Math.sin(phase)**2*0.025),z);
      if(detail){
        const shadow=w.figure.shadow;
        if(shadow)shadow.position.y=sit?0.413:0.003;
      }
      if(sit && !w.figure.seat){
        const stool=new Geometry();
        stool.prism(0,0.727,0,0.41,0.061,0.31,Color3.FromHexString("#956748"));
        for(const side of [-1,1])stool.prism(side*0.16,0.41,0,0.045,0.33,0.24,Color3.FromHexString("#364752"));
        const seat=stool.mesh("rest stool",this.scene);seat.isPickable=false;seat.material=this.material;seat.parent=mesh;w.figure.seat=seat;
      }
      if(w.figure.seat)w.figure.seat.isVisible=sit;
      const yaw=Math.atan2(dx,dz);
      if(w.yaw===undefined || reduced)w.yaw=yaw;
      const gap=yaw-w.yaw;
      w.yaw+=Math.atan2(Math.sin(gap),Math.cos(gap))*(1-Math.exp(-dt*11));
      mesh.rotation.y=w.yaw;
      if((pose && dist<65**2) || (key===focus && !reduced))w.figure.animate(reduced?0:phase,sit,this.clock);
    }
  }
}
