import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import type { BuildingLayout } from "../layout.js";
import { COLORS } from "./palette.js";

export function seedFor(id:string) {
  let seed=2166136261;
  for(const char of id) seed=Math.imul(seed^char.charCodeAt(0),16777619);
  return seed>>>0;
}

// A flat front face at +Z and exact bounding dimensions for every polygon.
export function footprint(sides:number) {
  const ring=Array.from({length:sides},(_,i)=>{
    const a=(2*i-1)*Math.PI/sides;
    return {x:Math.sin(a),z:Math.cos(a)};
  });
  const rx=Math.max(...ring.map(p=>p.x)),rz=ring[0].z;
  return ring.map(p=>({x:p.x/rx,z:p.z/rz}));
}

export class Geometry {
  positions:number[]=[];
  colors:number[]=[];
  indices:number[]=[];
  uv:number[]=[];
  prism(x:number,y:number,z:number,w:number,h:number,d:number,color:Color3,
        sides=4,top=1,shift=0,panels=1) {
    const ring=footprint(sides);
    const row=this.positions.length/3;
    for(let i=0;i<=sides;i++){
      const p=ring[i%sides];
      for(const j of [0,1]){
        const scale=j?top:1;
        this.positions.push(x+p.x*w*scale/2,y+j*h,z+p.z*d*scale/2+j*shift);
        this.colors.push(color.r,color.g,color.b,1);
        this.uv.push(i*panels,j);
      }
      const a=row+i*2;
      if(i<sides) this.indices.push(a,a+1,a+3,a,a+3,a+2);
      if(i>0 && i<sides-1) this.indices.push(row,a,a+2,row+1,a+3,a+1);
    }
  }
  mesh(name:string,scene:Scene,dynamic=false) {
    const data=new VertexData();
    data.positions=this.positions;
    data.colors=this.colors;
    data.indices=this.indices;
    data.uvs=this.uv;
    const normals:number[]=[];
    VertexData.ComputeNormals(this.positions,this.indices,normals);
    data.normals=normals;
    const mesh=new Mesh(name,scene);
    data.applyToMesh(mesh,dynamic);
    return mesh;
  }
}

export function tower(scene:Scene,id:string,category:string,layout:BuildingLayout) {
  const seed=seedFor(id);
  const sides=[4,6,8,10,12,4,8,6][(seed+layout.style)%8];
  const taper=[1,0.93,0.76,1,0.87][(seed>>>5)%5];
  const crown=(seed>>>13)%5;
  const w=layout.width,d=layout.depth,h=layout.height;
  const accent=(COLORS[category] ?? COLORS.Other).scale(0.86);
  const steel=Color3.FromHexString("#30485d"), dark=Color3.FromHexString("#112434");
  const stone=Color3.FromHexString("#718da3");
  const body=new Geometry(), trim=new Geometry();
  body.prism(0,-h/2,0,w,h,d,Color3.White(),sides,taper,0,sides>=8?0.5:1);
  const wall=(y:number)=>1-(1-taper)*y/h;
  function belt(y:number,height:number,scale:number,color:Color3,top=1) {
    trim.prism(0,y,0,w*scale,height,d*scale,color,sides,top);
  }
  belt(0,0.32,1.018,steel,wall(0.32));
  for(let y=3.1;y<h-1;y+=3.3+(seed%4)*0.85) {
    belt(y,0.13,wall(y)*1.018,steel);
    if(crown===1 || crown===3) belt(y+0.13,0.065,wall(y)*1.012,accent);
  }
  belt(h-0.12,0.36,taper*1.02,steel);
  belt(h+0.24,0.11,taper*1.02,accent);
  belt(h+0.35,0.11,taper,dark);
  const capHeight=Math.min(2.8,h*0.1);
  if(crown===0) belt(h+0.46,capHeight,taper*0.75,stone,0.14);
  if(crown===1) for(let i=0;i<3;i++) belt(h+0.46+i*0.42,0.42,taper*(0.8-i*0.19),i===1?accent:steel);
  if(crown===2 || crown===4) {
    belt(h+0.46,0.68,taper*0.61,steel);
    const mast=1.2+(seed%31)/12;
    trim.prism(0,h+1.14,0,0.18,mast,0.18,stone,6,0.55);
    trim.prism(0,h+1.14+mast,0,0.18,0.2,0.18,accent,6);
  }
  if(crown===3) belt(h+0.46,0.56,taper*0.74,stone,0.85);
  if(crown===4) for(const sign of [-1,1])
    trim.prism(sign*w*taper*0.36,h+0.46,0,w*0.09,capHeight,d*taper*0.22,accent);
  // The jamb backs follow the inclined facade. The two glazed leaves
  // sit just in front of it, including at the plinth.
  const doorH=Math.min(2.6,h*0.32);
  const width=Math.min(2.45,w*footprint(sides)[1].x*wall(doorH)*0.91);
  const front=(y:number)=>wall(y)*d/2;
  const slope=front(doorH)-front(0);
  trim.prism(0,0,front(0)+0.10,width,doorH,0.23,dark,4,1,slope);
  for(const sign of [-1,1]){
    trim.prism(sign*width*0.245,0.11,front(0)+0.24,width*0.44,doorH-0.21,0.055,
      Color3.FromHexString("#38778f"),4,1,slope*(doorH-0.21)/doorH);
    trim.prism(sign*width*0.49,0,front(0)+0.15,0.085,doorH,0.27,stone,4,1,slope);
    trim.prism(sign*width*0.08,0.87,front(0.87)+0.31,0.045,0.45,0.07,accent,4,1,slope*0.45/doorH);
  }
  trim.prism(0,doorH,front(doorH)+0.44,width*1.18,0.15,1.07,stone);
  trim.prism(0,doorH+0.015,front(doorH)+0.99,width*1.17,0.11,0.055,accent);
  const mesh=body.mesh("building-"+id,scene);
  const detail=trim.mesh("building-trim-"+id,scene);
  mesh.position.set(layout.x,h/2,layout.z);
  detail.position.set(layout.x,0,layout.z);
  mesh.rotation.y=detail.rotation.y=layout.rotation;
  detail.metadata={appId:id};
  return {mesh,detail};
}
