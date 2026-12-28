import { Color3 } from "@babylonjs/core/Maths/math.color";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import { Geometry } from "./architecture";

// Continuous rings share normals around the contour. Dimensions are radii in metres.
type Ring=[y:number,rx:number,rz:number,z?:number,x?:number];
export function figure(scene:Scene,material:StandardMaterial,key:string,seed:number,role="",near=true){
  const g=new Geometry(),color=Color3.FromHexString;
  const skin=color(["#ffbf93","#d98c61","#985336","#f3a880","#82452f","#b86a43"][seed%6]);
  const hair=color(["#271926","#4b2a24","#a55432","#e4b969","#1a2030","#674442"][(seed>>>4)%6]);
  const coat=Color3.FromHSV(seed%360,0.67,0.8);
  const trim=Color3.FromHSV((seed+154)%360,0.56,0.98);
  const jeans=Color3.FromHSV(201+(seed>>>8)%46,0.48,0.22+(seed>>>15)%13/100);
  const ink=color("#121628"),white=color("#fff6e3"),sole=color("#d7e2ee");
  const junior=(seed>>>6)%6===0,wide=(seed>>>7)%2===0;
  const cut=(seed>>>12)%5,style=(seed>>>17)%4;
  const courier=role==="Courier",helmet=role==="Maintenance"||role==="Builder";
  function shape(c:Color3,rows:Ring[],count=near?16:7){
    let prev=-1;
    for(const [y,rx,rz,z=0,x=0] of rows){
      const base=g.positions.length/3;
      for(let j=0;j<count;j++){
        const a=2*Math.PI*j/count;
        g.positions.push(x+rx*Math.sin(a),y,z+rz*Math.cos(a));
        g.colors.push(c.r,c.g,c.b,1);g.uv.push(0,0);
        if(prev>=0){
          const k=(j+1)%count;
          g.indices.push(prev+j,base+j,base+k,prev+j,base+k,prev+k);
        }
      }
      prev=base;
    }
  }
  function oval(c:Color3,x:number,y:number,z:number,rx:number,ry:number,rz:number,n=near?10:6){
    const rows:Ring[]=[];
    for(let j=0;j<=n/2;j++){
      const a=Math.PI*(2*j/n-0.5),r=Math.max(0.001,Math.cos(a));
      rows.push([y+ry*Math.sin(a),r*rx,r*rz,z,x]);
    }
    shape(c,rows,n);
  }
  const parts:{start:number;end:number;side:number;arm:boolean;lower:number;foot:number}[]=[];
  // Tailored jacket, ribbed waist, raised collar and hood.
  const shoulder=wide?0.228:0.205;
  shape(jeans,[[0.77,0.11,0.08],[0.81,0.174,0.13],[0.94,0.17,0.118]]);
  shape(coat,[[0.856,0.17,0.126],[0.88,0.193,0.141],[0.94,0.19,0.14],[1.04,0.173,0.122],[1.19,shoulder,0.145],[1.29,shoulder,0.119],[1.34,0.133,0.096],[1.35,0.067,0.072]]);
  shape(coat.scale(0.64),[[0.851,0.176,0.13],[0.864,0.19,0.144],[0.898,0.193,0.144]]);
  shape(skin,[[1.29,0.068,0.07],[1.47,0.069,0.068]]);
  oval(coat.scale(0.74),0,1.292,-0.083,0.198,0.119,0.12);
  shape(style===1?trim:coat.scale(0.7),[[1.301,0.14,0.13],[1.35,0.126,0.12],[1.38,0.125,0.113],[1.38,0.067,0.065]]);
  if(near){
    shape(ink,[[0.87,0.007,0.005,0.144],[0.94,0.007,0.005,0.142],[1.04,0.007,0.005,0.124],[1.19,0.007,0.005,0.146],[1.29,0.007,0.005,0.122],[1.37,0.007,0.005,0.117]],6);
    for(const s of [-1,1]){
      oval(white,0.052*s,1.256,0.134,0.005,0.084,0.005);
      oval(ink,0.052*s,1.177,0.14,0.007,0.015,0.006);
      shape(coat.scale(0.52),[[0.923,0.011,0.008,0.134,s*0.068],[1.018,0.011,0.008,0.091,s*0.123]],6);
    }
    oval(trim,0.118,1.207,0.119,0.033,0.034,0.009);
    oval(white,0.118,1.207,0.127,0.016,0.016,0.004);
  }
  if(style===2 || style===3){
    shape(trim,[[1.126,0.21,0.15],[1.16,0.218,0.152]]);
    shape(white,[[1.165,0.218,0.153],[1.177,0.221,0.153]]);
  }
  if(helmet)shape(color("#eff76a"),[[1.063,0.189,0.135],[1.101,0.203,0.142]]);
  if(courier){
    g.prism(0,0.921,0.318,0.46,0.34,0.35,color("#c58240"));
    g.prism(0,0.92,0.319,0.065,0.344,0.353,color("#e9b365"));
    g.prism(0.121,1.08,0.497,0.112,0.08,0.004,white);
  }
  // Rounded cheeks, tapered jaw, ears and layered eyes.
  const head=g.positions.length;
  shape(skin,[[1.397,0.026,0.035,0.073],[1.418,0.083,0.087,0.054],[1.467,0.138,0.138,0.029],[1.534,0.175,0.171,0.014],[1.63,0.185,0.181],[1.703,0.17,0.166],[1.77,0.121,0.125],[1.8,0.005,0.005]],near?24:10);
  const eyeStart=g.positions.length;
  if(near)for(const s of [-1,1]){
    const x=s*0.074;
    oval(ink,x,1.588,0.167,0.044,0.045,0.016);
    oval(white,x,1.584,0.169,0.041,0.04,0.017);
    oval(color("#603d2e"),x,1.588,0.183,0.026,0.035,0.01);
    oval(ink,x,1.589,0.19,0.018,0.027,0.007);
    oval(Color3.White(),x-0.007,1.603,0.197,0.008,0.009,0.004);
  }
  const eyeEnd=g.positions.length;
  for(const s of [-1,1]){
    oval(skin,s*0.176,1.549,-0.003,0.038,0.055,0.034);
    if(near){
      oval(skin.scale(0.7),s*0.19,1.55,0.021,0.015,0.028,0.012);
      oval(hair,s*0.074,1.65,0.166,0.049,0.011,0.011);
      shape(color("#763a36"),[[1.477,0.006,0.005,0.171,0],[1.481,0.017,0.006,0.17,s*0.023],[1.493,0.004,0.004,0.166,s*0.053]],8);
      if(role==="Gamer" || style===2){
        oval(ink,s*0.203,1.566,-0.003,0.044,0.079,0.071);
        oval(trim,s*0.234,1.566,-0.003,0.017,0.053,0.05);
      }
    }
  }
  if(near)oval(skin,0,1.531,0.184,0.023,0.02,0.019);
  oval(hair,0,1.656,-0.072,0.198,0.184,0.151,near?18:8);
  oval(hair,0,1.742,-0.012,0.197,0.114,0.205,near?18:8);
  if(cut===1 || cut===3){
    for(const s of [-1,1])oval(hair,s*0.165,1.49,-0.079,0.048,0.19,0.085);
    if(cut===3)oval(hair,0,1.845,-0.1,0.115,0.113,0.11);
  }
  if(near)for(let j=-3;j<=3;j++){
    const x=j*0.048;
    oval(hair.scale(1+(j%3)*0.085),x,1.749+0.024*Math.cos(j+cut),0.135-x*x*2.9,0.062,0.069,0.067);
  }
  if((helmet && cut!==1 && cut!==3) || role==="Artist" || style===3){
    const hat=helmet?color("#ffac1f"):role==="Artist"?color("#de3649"):coat;
    shape(hat,[[1.712,0.218,0.226],[1.75,0.222,0.224],[1.825,0.205,0.207],[1.873,0.146,0.153],[1.901,0.003,0.003]]);
    oval(hat,0,1.726,0.089,0.224,0.021,0.222);
    if(near)oval(white,0,1.797,0.215,0.034,0.033,0.009);
  }
  if(near && role==="Programmer"){
    for(const s of [-1,1])for(let j=0;j<20;j++){
      const a=j*Math.PI/10;
      oval(ink,s*0.077+0.059*Math.sin(a),1.588+0.054*Math.cos(a),0.205,0.012,0.011,0.006,6);
    }
    oval(ink,0,1.598,0.207,0.023,0.006,0.006);
  }
  const headEnd=g.positions.length;
  for(const side of [-1,1]){
    const x=side*0.093,a=side*(shoulder+0.026);
    const leg={start:g.positions.length,end:0,side,arm:false,lower:0,foot:0};
    oval(jeans,x,0.662,0,0.098,0.273,0.115);
    leg.lower=g.positions.length;
    shape(jeans,[[0.114,0.059,0.071,0,x],[0.19,0.07,0.077,0,x],[0.32,0.083,0.094,0,x],[0.436,0.079,0.095,0,x],[0.485,0.062,0.074,0,x]]);
    oval(jeans,x,0.436,0,0.08,0.088,0.095);
    leg.foot=g.positions.length;
    shape(sole,[[0,0.073,0.128,0.046,x],[0.019,0.088,0.151,0.046,x],[0.047,0.087,0.148,0.046,x]]);
    shape(style===0?ink:coat,[[0.046,0.084,0.146,0.046,x],[0.082,0.081,0.142,0.043,x],[0.12,0.077,0.094,0,x],[0.163,0.069,0.078,0,x]]);
    if(near)for(let j=0;j<3;j++)oval(white,x,0.119-j*0.011,0.095+j*0.023,0.048,0.006,0.012,6);
    leg.end=g.positions.length;parts.push(leg);
    const arm={start:g.positions.length,end:0,side,arm:true,lower:0,foot:Infinity};
    oval(style===1?jeans:coat,a,1.153,0,0.091,0.19,0.103);
    arm.lower=g.positions.length;
    oval(style===1?jeans:coat,a,0.932,0,0.075,0.16,0.079);
    shape(style===0?trim:coat.scale(0.6),[[0.789,0.056,0.061,0,a],[0.838,0.064,0.071,0,a]]);
    oval(skin,a,0.744,0,0.052,0.086,0.055);
    if(near)oval(skin,a-side*0.037,0.752,0.039,0.025,0.043,0.027);
    arm.end=g.positions.length;parts.push(arm);
  }
  const mesh=g.mesh("pedestrian",scene,true);
  mesh.metadata={person:key};mesh.material=material;
  mesh.scaling.setAll((junior?0.72:wide?0.97:0.93)+((seed>>>15)%10)*0.008);
  const pose=new Float32Array(g.positions);
  const normals=mesh.getVerticesData(VertexBuffer.NormalKind)!;
  const rotated=new Float32Array(normals);
  return {mesh,animate(phase:number,sit=false,time=0){
    const blink=Math.min(1,Math.abs(((time+seed%31)%4.2)-2.1)*11);
    const turn=0.115*Math.sin(time*1.43+seed%19);
    const c=Math.cos(turn),s=Math.sin(turn);
    if(near)for(let i=head;i<headEnd;i+=3){
      const x=g.positions[i],z=g.positions[i+2];
      pose[i]=c*x+s*z;pose[i+2]=c*z-s*x;
      if(i>=eyeStart && i<eyeEnd)pose[i+1]=1.586+(g.positions[i+1]-1.586)*blink;
      rotated[i]=c*normals[i]+s*normals[i+2];rotated[i+2]=c*normals[i+2]-s*normals[i];
    }
    let bottomY=Infinity;
    for(const p of parts){
      const swing=p.side*Math.sin(phase);
      const bend=Math.max(0,p.side*Math.cos(phase));
      const hip=p.arm?1.263:0.85,knee=p.arm?1.025:0.436;
      const top=p.arm?(courier?-0.21:sit?-0.63:swing*0.32):sit?-1.57:-swing*0.45-bend*0.19;
      const bottom=p.arm?(courier?-1.68:top-0.29):sit?0:top+bend*(courier?1.18:0.79);
      const cy=hip+(knee-hip)*Math.cos(top),cz=(knee-hip)*Math.sin(top);
      for(const j of [0,1,2]){
        const start=j===0?p.start:j===1?p.lower:p.foot;
        const end=j===0?p.lower:j===1?Math.min(p.foot,p.end):p.end;
        if(start>=end)continue;
        const angle=j===0?top:j===1?bottom:0;
        const co=Math.cos(angle),si=Math.sin(angle);
        const pivot=j===0?hip:j===1?knee:0.12;
        const y0=j===0?hip:j===1?cy:cy+(0.12-knee)*Math.cos(bottom);
        const z0=j===0?0:j===1?cz:cz+(0.12-knee)*Math.sin(bottom);
        if(j===2)bottomY=Math.min(bottomY,y0-pivot);
        for(let i=start;i<end;i+=3){
          const y=g.positions[i+1]-pivot,z=g.positions[i+2];
          pose[i+1]=y0+y*co-z*si;pose[i+2]=z0+y*si+z*co;
          rotated[i+1]=co*normals[i+1]-si*normals[i+2];
          rotated[i+2]=si*normals[i+1]+co*normals[i+2];
        }
      }
    }
    if(!sit)for(let i=1;i<pose.length;i+=3)pose[i]-=bottomY;
    mesh.updateVerticesData(VertexBuffer.PositionKind,pose,false,false);
    mesh.updateVerticesData(VertexBuffer.NormalKind,rotated,false,false);
  }};
}
