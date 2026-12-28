import { Geometry } from "./architecture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Kind } from "./traffic";

export function bodywork(scene:Scene,paint:string){
  // Loft a continuous shell across the boot, wheel arches, belt and nose.
  const g=new Geometry(),c=Color3.FromHexString(paint);
  const profile=[
    [-1.9,0.72,0.79],[-1.78,0.84,0.85],[-1.28,0.9,0.96],
    [-0.89,0.875,0.97],[0.81,0.875,0.95],[1.22,0.90,0.93],
    [1.77,0.82,0.81],[1.91,0.71,0.68]
  ];
  for(const [z,w,h] of profile){
    const base=g.positions.length/3;
    for(const [x,y,k] of [[-0.84,0.29,0.4],[-1,0.46,0.72],[-1,h-0.1,0.94],[-0.84,h,1],[0.84,h,1],[1,h-0.1,0.94],[1,0.46,0.72],[0.84,0.29,0.4]]){
      g.positions.push(w*x,y,z);g.colors.push(c.r*k,c.g*k,c.b*k,1);g.uv.push(0,0);
    }
    if(base)for(let i=0;i<8;i++){
      const a=base+i,b=base+(i+1)%8;
      g.indices.push(a-8,b,a,b,a-8,b-8);
    }
  }
  const last=g.positions.length/3-8;
  for(let i=1;i<7;i++)g.indices.push(0,i+1,i,last,last+i,last+i+1);
  return g.mesh("coachwork",scene);
}

// One small dynamic mesh per nearby vehicle. The moving parts share a draw call.
function makeRig(body:Mesh,kind:Kind,paint:StandardMaterial){
  const g=new Geometry(),c=Color3.FromHexString;
  const bike=kind==="bike",long=kind==="bus"||kind==="truck";
  const axles=long?[-2,-1,2]:bike?[-0.78,0.78]:[-1.22,1.22];
  const spokes:{start:number;x:number;z:number;angle:number}[]=[];
  for(const d of [-1,1])for(const z of axles){
    const x=d*(bike?0.141:long?1.102:0.932);
    for(let j=0;j<3;j++){
      spokes.push({start:g.positions.length,x,z,angle:j*Math.PI/3});
      g.prism(x,0.157,z,0.021,0.386,0.036,c("#d4eaf3"));
    }
  }
  const tip=bike?0.77:kind==="bus"?3.09:long?2.98:1.98;
  const rear=g.colors.length;
  for(const d of bike?[0]:[-1,1])g.prism(d*0.57,0.675,-tip,0.37,0.094,0.035,c("#ff221e"));
  const front=g.colors.length;
  for(const d of bike?[0]:[-1,1])g.prism(d*0.57,0.737,tip,0.39,0.088,0.032,c("#c9ebff"));
  const m=g.mesh("wheel spokes and lamps",body.getScene(),true);
  m.parent=body;m.material=paint;m.isPickable=false;
  const positions=new Float32Array(g.positions),colors=new Float32Array(g.colors);
  let last=-1;
  return {m,draw(phase:number,brake:boolean,steer:number){
    for(const {start,x,z,angle} of spokes){
      const a=angle+phase,co=Math.cos(a),si=Math.sin(a),yaw=z>0?steer:0;
      for(let i=start;i<start+30;i+=3){
        const y=g.positions[i+1]-0.35,v=g.positions[i+2]-z;
        const dz=si*y+co*v;
        positions[i]=g.positions[i]+Math.sign(x)*Math.abs(yaw)*0.21+dz*Math.sin(yaw);
        positions[i+1]=0.35+co*y-si*v;
        positions[i+2]=z+dz*Math.cos(yaw);
      }
    }
    m.updateVerticesData(VertexBuffer.PositionKind,positions);
    if(last!==Number(brake)){
      last=Number(brake);
      for(let i=rear;i<front;i+=4)colors[i]=brake?3.7:0.45;
      m.updateVerticesData(VertexBuffer.ColorKind,colors);
    }
  }};
}

export class Motors {
  private paint:StandardMaterial;
  private rigs=new Map<Mesh,ReturnType<typeof makeRig>>();
  constructor(paint:StandardMaterial){this.paint=paint}
  hide(body:Mesh){this.rigs.get(body)?.m.setEnabled(false)}
  update(body:Mesh,kind:Kind,phase:number,brake:boolean,steer:number){
    const camera=body.getScene().activeCamera;
    if(!camera || kind==="plane" || camera.position.subtract(body.position).lengthSquared()>48*48){
      this.hide(body);return;
    }
    let rig=this.rigs.get(body);
    if(!rig){rig=makeRig(body,kind,this.paint);this.rigs.set(body,rig)}
    rig.m.setEnabled(true);
    rig.draw(phase,brake,steer);
  }
}
