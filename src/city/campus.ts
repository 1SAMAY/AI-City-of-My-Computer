import { Geometry } from "./architecture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Station } from "./traffic";

const teal="#30f4cb",gold="#ffa655",steel="#436284",navy="#172d49",glass="#55deff";
export class Campus {
  private fills:Mesh[]=[];
  private paint:StandardMaterial;
  private bars:Mesh[]=[];
  private rotor:Mesh;
  private boat:Mesh;
  private dock=0;
  private heat=0;
  private clouds:Mesh;
  private office:Mesh;
  private workers:Mesh;
  private doors:Mesh[]=[];
  private lift:Mesh;
  private fan:Mesh;
  private time=0;
  private g=new Geometry();
  private part(x:number,y:number,z:number,w:number,h:number,d:number,c:string,n=4,t=1){
    this.g.prism(x,y,z,w,h,d,Color3.FromHexString(c),n,t)
  }
  private bake(name:string,x=0,y=0,z=0){
    const m=this.g.mesh(name,this.scene);
    this.g=new Geometry();
    m.material=this.paint;m.isPickable=false;m.position.set(x,y,z);
    return m;
  }
  constructor(private scene:Scene){
    this.paint=new StandardMaterial("civic",scene);
    this.paint.emissiveColor.setAll(0.085);this.paint.specularColor.setAll(0.02);this.paint.diffuseColor.setAll(0.72);
    this.paint.backFaceCulling=false;
    const box=this.part.bind(this);
    for(let i=0;i<6;i++){
      const x=-75+i*30;
      box(0,0,0,24,0.45,20,navy);
      box(0,0.45,0,21,0.23,17,steel);
      if(i===0){
        for(const u of [-5,5]){
          box(u,0.7,0,8,12,8,steel,12,0.68);
          box(u,12.7,0,5.7,0.5,5.7,gold,12);
        }
      } else if(i===1 || i===2){
        for(let k=0;k<8;k++){
          const w=i===1?17:18-k;
          box(0,0.7+k*2,0,w,1.9,12,navy,i===1?4:8);
          for(let j=-2;j<=2;j++)box(j*2.2,k*2+1,-6.02,1.6,0.92,0.12,"#2b4563");
        }
      } else if(i===4){
        box(0,0.7,0,4,24,4,steel,8,0.16);
        for(let k=0;k<4;k++)box(0,14+k*3,0,6-k,0.45,6-k,glass,12);
      } else {
        box(0,0.7,0,18,6,12,navy);
        box(0,6.7,0,19,1.5,13,i===3?gold:teal,4,0.74);
        for(let j=-1;j<=1;j++)box(j*5,0.8,-6,4,4,0.15,steel);
      }
      this.bake(["Power plant","Apartments","GPU labs","Storage","Radio","Recycling"][i],x,0,-27);
      box(0,0,0,17,0.44,1.2,navy);
      this.bake("meter base",x,0.71,-34.5);
      box(0,0,0,16,0.52,1.26,i%2?gold:teal);
      this.bars.push(this.bake("load",x,0.73,-34.5));
    }
    for(let k=0;k<8;k++){
      for(let j=-2;j<=2;j++)box(j*2.2,0,0,1.6,0.92,0.08,gold);
      this.fills.push(this.bake("occupied apartments",-45,1+2*k,-33.14));
      box(0,0,0,0.72,1.5,0.84,glass);
      this.fills.push(this.bake("gpu core",-22+k*2,0.7,-34));
      box(0,0,0,2,1.5,1.7,gold);box(0,0.6,0,2.08,0.15,1.73,navy);
      this.fills.push(this.bake("storage crates",7+2.4*k,0.7,-32));
    }
    this.fills.forEach(m=>m.isVisible=false);
    for(const a of [0,1])box(0,0,0,a?1:5.6,0.32,a?5.6:1,glass);
    this.rotor=this.bake("cooling fan",-80,13.4,-27);
    box(0,0,0,110,0.16,18,"#156298");
    this.bake("harbour",154,0,24);
    box(0,0,0,17,2.2,6,navy,8,1.1);
    box(6,2,0,3,4,5,steel);
    for(let k=-2;k<2;k++)box(4*k+2,2.2,0,3.7,2.3,5,k%2?gold:teal);
    this.boat=this.bake("removable storage",200,0.2,24);
    this.boat.isVisible=false;
    for(let k=0;k<45;k++)box(Math.sin(k*29)*340,Math.cos(k*3)*7,Math.cos(k*13)*330,85,13,48,"#9aafc5",10,0.55);
    this.clouds=this.bake("cloud banks");
    // A separate room above the city avoids clipping through opaque tower shells.
    box(0,0,0,16,0.15,16,steel);
    box(0,4,0,16,0.16,16,navy);
    for(const d of [-1,1]){
      box(d*8,0,0,0.2,4,16,navy);
      box(0,0,d*8,16,4,0.2,navy);
      box(d*3,3.94,0,0.32,0.08,14,glass);
      for(let k=-2;k<3;k++)box(k*2,1,d*7.86,1.75,2,0.1,glass);
      for(let k=0;k<3;k++){
        const x=d*4,z=k*4-3;
        box(x,0.9,z,4,0.15,1.3,gold);
        for(const s of [-1,1])box(x+s*1.7,0,z,0.15,1,1,navy);
        box(x,1,z,0.22,0.5,0.2,steel);
        box(x,1.3,z,1.4,0.82,0.12,navy);
        box(x,1.36,z+0.08,1.29,0.67,0.03,teal);
        box(x,0,z+1.15,0.72,0.62,0.72,navy);
      }
    }
    this.office=this.bake("office",0,2300,0);
    for(let i=0;i<6;i++){
      const x=i%2?4:-4,z=Math.floor(i/2)*4-2;
      box(x,0.61,z,0.53,0.76,0.42,i%3?steel:gold);
      box(x,1.37,z,0.32,0.36,0.32,"#ce916e",8);
      box(x,1.63,z,0.35,0.12,0.35,navy,8);
      for(const s of [-1,1])box(x+s*0.28,1.1,z-0.27,0.14,0.15,0.62,steel);
    }
    this.workers=this.bake("employees",0,2300,0);
    for(let i=0;i<2;i++){
      box(0,0,0,1,2.35,0.08,glass);
      this.doors.push(this.bake("automatic door"));
    }
    box(0,0,0,1.2,1.7,1,teal);
    this.lift=this.bake("panoramic elevator");
    box(0,0,0,3,0.16,0.4,glass);
    box(0,0,0,0.4,0.16,3,glass);
    this.fan=this.bake("roof turbine");
  }
  sample(v:Station){
    this.fills.forEach((m,i)=>m.isVisible=Math.floor(i/3)*12.5<([v.ram,v.gpu,v.disk][i%3]??0));
    this.heat=v.temp??0;
    this.boat.isVisible=v.removable>0;
    if(!v.removable)this.dock=0;
    [v.cpu,v.ram,v.gpu,v.disk,v.bluetooth?100:0,v.recycled].forEach((value,i)=>{
      const b=this.bars[i];b.isVisible=value!==null && value>0;
      b.scaling.x=Math.min(1,(value??0)/100);
      b.position.x=-75+i*30-8*(1-b.scaling.x);
    });
  }
  tick(dt:number,eye:Vector3,weather:string,b?:Mesh,active=false){
    this.time+=dt;
    this.clouds.isVisible=weather!=="clear" && eye.y<2000;
    this.clouds.position.set(eye.x+45*Math.sin(this.time*0.04),Math.max(105,eye.y+65),eye.z);
    this.rotor.rotation.y+=dt*(1+this.heat/10);
    this.dock=Math.min(1,this.dock+dt/14);
    this.boat.position.x=200-87*this.dock;
    this.workers.isVisible=active && eye.y>2200;
    this.workers.position.z=0.055*Math.sin(this.time*4);
    this.office.isVisible=eye.y>2200;
    for(const m of [...this.doors,this.lift,this.fan])m.isVisible=!!b && eye.y<2200;
    if(!b)return;
    const {x,y,z}=b.position,angle=b.rotation.y;
    const {x:w,z:d}=b.getBoundingInfo().boundingBox.extendSize;
    const front=new Vector3(Math.sin(angle),0,Math.cos(angle));
    const side=new Vector3(front.z,0,-front.x);
    const door=new Vector3(x,0.15,z).add(front.scale(d+0.36));
    const opening=Vector3.Distance(door,eye)<5 || active?(1+Math.sin(this.time*1.6))/2:0;
    this.doors.forEach((m,i)=>{
      m.position.copyFrom(door.add(side.scale((i?1:-1)*(0.5+opening)*Math.min(1,w/4))));
      m.scaling.x=Math.min(1,w/4);m.scaling.y=Math.min(1,y*0.25);m.rotation.y=angle;
    });
    this.lift.position.copyFrom(new Vector3(x,Math.max(0,y-1)*(1+Math.sin(this.time*0.54)),z).subtract(front.scale(d+0.52)));
    this.fan.position.set(x,y*2+1.5,z);this.fan.rotation.y+=dt*2;
  }
}
