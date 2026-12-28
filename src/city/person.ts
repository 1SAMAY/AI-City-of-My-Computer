import { Color3 } from "@babylonjs/core/Maths/math.color";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import { Geometry } from "./architecture";

// Continuous rings share normals around the contour. Dimensions are radii in metres.
type Ring=[y:number,rx:number,rz:number,z?:number,x?:number];
export function figure(scene:Scene,material:StandardMaterial,key:string,seed:number,role="",near=true,rain=false){
  const g=new Geometry(),color=Color3.FromHexString;
  const skin=color(["#ffbf93","#d98c61","#985336","#f3a880","#82452f","#b86a43"][seed%6]);
  const hair=color(["#271926","#4b2a24","#a55432","#e4b969","#1a2030","#674442"][(seed>>>4)%6]);
  const coat=color(["#c54847","#236596","#4d438a","#277364","#d66c27","#254460","#bf4772","#168996","#57763d","#864769","#ad633c","#435486"][seed%12]);
  const trim=color(["#f4ad45","#7edbdd","#ffe2ae","#ff8666"][(seed>>>11)%4]);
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
  const shoulder=wide?0.214:0.193;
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
  const umbrella=rain && !courier;
  if(umbrella){
    shape(ink,[[0.91,0.012,0.012,0.32,0.24],[2.32,0.012,0.012,0.32,0.24]],8);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      const start=g.positions.length/3;
      for(let k=0;k<=4;k++){
        const phi=a+k*Math.PI/24;
        for(const [radius,y] of [[0.001,2.28],[0.35,2.20],[0.61,2.02+0.03*Math.sin(k*Math.PI/4)]]){
          const shade=j%2?trim:coat;
          g.positions.push(0.24+radius*Math.sin(phi),y,0.32+radius*Math.cos(phi));
          g.colors.push(shade.r,shade.g,shade.b,1);g.uv.push(0,0);
        }
        if(k)for(let h=0;h<2;h++){
          const i=start+3*k+h;
          g.indices.push(i-3,i,i+1,i-3,i+1,i-2);
        }
      }
    }
  }else if(!courier && (seed%3===0 || role==="Programmer")){
    shape(jeans,[[0.918,0.122,0.045,-0.15],[0.95,0.168,0.091,-0.164],[1.21,0.158,0.09,-0.16],[1.29,0.098,0.053,-0.15]]);
    shape(trim,[[1.024,0.167,0.094,-0.165],[1.043,0.167,0.094,-0.165]]);
    for(const d of [-1,1])shape(jeans,[[1.01,0.023,0.012,0.07,d*0.142],[1.19,0.024,0.014,0.12,d*0.133],[1.31,0.023,0.015,0.081,d*0.126],[1.347,0.023,0.033,0,d*0.126],[1.32,0.018,0.03,-0.097,d*0.126]]);
  }
  // Rounded cheeks, tapered jaw, ears and layered eyes.
  const head=g.positions.length;
  shape(skin,[[1.397,0.026,0.035,0.073],[1.418,0.083,0.087,0.054],[1.467,0.138,0.138,0.029],[1.534,0.175,0.171,0.014],[1.63,0.185,0.181],[1.703,0.17,0.166],[1.77,0.121,0.125],[1.8,0.005,0.005]],near?24:10);
  // Sweep a tapered circular section along a hair lock, smile or brow.
  function stroke(c:Color3,path:[number,number,number,number][],sides=8){
    for(let i=0;i<path.length;i++){
      const [x,y,z,r]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const base=g.positions.length/3;
      for(let j=0;j<sides;j++){
        const t=2*Math.PI*j/sides,u=r*Math.sin(t);
        g.positions.push(x-u*Math.sin(angle),y+u*Math.cos(angle),z+r*Math.cos(t));
        g.colors.push(c.r,c.g,c.b,1);g.uv.push(0,0);
        if(i){
          const m=base+j,n=base+(j+1)%sides;
          g.indices.push(m-sides,n-sides,n,m-sides,n,m);
        }
      }
    }
  }
  const iris=color(["#643425","#27526a","#465936","#864828"][(seed>>>14)%4]);
  const eyeStart=g.positions.length;
  if(near)for(const s of [-1,1]){
    const x=s*0.073;
    oval(white,x,1.583,0.167,0.045,0.031,0.015,16);
    oval(ink,x,1.585,0.179,0.024,0.029,0.007,14);
    oval(iris,x,1.584,0.184,0.021,0.026,0.006,14);
    oval(ink,x,1.587,0.189,0.013,0.019,0.004);
    oval(Color3.White(),x-0.007,1.599,0.193,0.006,0.007,0.003);
    oval(white,x+0.009,1.574,0.193,0.003,0.003,0.002,6);
    stroke(ink,[[0.029*s,1.588,0.18,0.002],[0.047*s,1.608,0.177,0.004],[0.074*s,1.615,0.171,0.005],[0.102*s,1.607,0.162,0.005],[0.123*s,1.59,0.146,0.001]]);
  }
  const eyeEnd=g.positions.length;
  for(const s of [-1,1]){
    oval(skin,s*0.176,1.549,-0.003,0.038,0.055,0.034);
    if(near){
      oval(skin.scale(0.7),s*0.19,1.55,0.021,0.015,0.028,0.012);
      stroke(hair,[[0.034*s,1.637,0.18,0.006],[0.059*s,1.644,0.174,0.009],[0.089*s,1.646,0.159,0.008],[0.126*s,1.634,0.137,0.001]]);
      stroke(skin.scale(0.55),[[0,1.478,0.175,0.004],[0.025*s,1.48,0.173,0.004],[0.042*s,1.484,0.169,0.003],[0.054*s,1.493,0.166,0.001]]);
      for(let j=0;j<3;j++)oval(skin.scale(0.71),s*(0.083+j*0.012),1.535+(j%2)*0.009,0.167-j*0.008,0.0032,0.0032,0.0032,6);
      if(role==="Gamer" || style===2){
        oval(ink,s*0.203,1.566,-0.003,0.044,0.079,0.071);
        oval(trim,s*0.234,1.566,-0.003,0.017,0.053,0.05);
      }
    }
  }
  if(near){
    shape(skin,[[1.516,0.009,0.008,0.184],[1.525,0.022,0.016,0.188],[1.538,0.019,0.018,0.188],[1.573,0.012,0.009,0.18]]);
    oval(skin.scale(0.84),0,1.465,0.168,0.023,0.005,0.004);
  }
  oval(hair,0,1.656,-0.072,0.198,0.184,0.151,near?18:8);
  oval(hair,0,1.742,-0.012,0.197,0.114,0.205,near?18:8);
  if(cut===1 || cut===3){
    for(const s of [-1,1])oval(hair,s*0.165,1.49,-0.079,0.048,0.19,0.085);
    if(cut===3)oval(hair,0,1.845,-0.1,0.115,0.113,0.11);
  }
  const covered=(helmet && cut!==1 && cut!==3) || role==="Artist" || style===3;
  if(near){
    for(const d of [-1,1]){
      stroke(hair,[[0.134*d,1.764,0.064,0.052],[0.166*d,1.702,0.053,0.043],[0.176*d,1.633,0.049,0.025],[0.171*d,1.577,0.048,0.002]]);
    }
    if(cut===2 && !covered){
      for(let j=-4;j<=4;j++){
        const x=j*0.043;
        oval(hair.scale(1+(j%3)*0.055),x,1.749+0.025*Math.cos(j),0.13-x*x*3,0.059,0.086,0.071,14);
      }
    }else{
      const d=seed%2?1:-1;
      for(let j=0;j<6;j++){
        const x=(j-2)*0.044;
        stroke(hair.scale(0.91+j*0.044),[
          [d*(x-0.081),1.781,0.061,0.028],
          [d*(x-0.063),covered?1.748:1.796,0.135,0.05],
          [d*(x-0.032),1.737,0.163-x*x*2,0.046],
          [d*x,1.695+0.012*Math.sin(j),0.174-x*x*2,0.025],
          [d*(x+0.03),1.662+0.015*Math.sin(j),0.18-(x+0.03)**2*2.6,0.001]
        ],12);
      }
    }
  }
  if(covered){
    const hat=helmet?color("#ffac1f"):role==="Artist"?color("#de3649"):coat;
    shape(hat,[[1.712,0.218,0.226],[1.75,0.222,0.224],[1.825,0.205,0.207],[1.873,0.146,0.153],[1.901,0.003,0.003]]);
    oval(hat,0,1.726,0.089,0.224,0.021,0.222);
    if(near){
      shape(hat.scale(0.65),[[1.729,0.224,0.229],[1.746,0.225,0.23]]);
      oval(white,0,1.797,0.215,0.034,0.033,0.009);
      oval(ink,0,1.797,0.224,0.022,0.021,0.004);
      if(helmet)shape(hat,[[1.837,0.036,0.19],[1.89,0.032,0.104],[1.912,0.022,0.044]]);
    }
  }
  if(near && role==="Programmer"){
    for(const s of [-1,1]){
      stroke(ink,Array.from({length:33},(_,j)=>{
        const a=j*Math.PI/16;
        return [s*0.077+0.059*Math.sin(a),1.588+0.047*Math.cos(a),0.204,0.005];
      }));
    }
    oval(ink,0,1.598,0.207,0.023,0.006,0.006);
  }
  const headEnd=g.positions.length;
  // Keep the neck joint fixed when changing proportions.
  if(!junior)for(let i=head;i<headEnd;i+=3){
    g.positions[i]*=0.89;g.positions[i+2]*=0.89;
    g.positions[i+1]=1.397+(g.positions[i+1]-1.397)*0.91;
  }
  for(const side of [-1,1]){
    const x=side*0.091,a=side*(shoulder+0.024);
    const leg={start:g.positions.length,end:0,side,arm:false,lower:0,foot:0};
    // A single surface spans both bones so knee flexion never opens a seam.
    shape(jeans,[
      [0.12,0.059,0.068,0,x],[0.155,0.066,0.071,0,x],[0.174,0.064,0.073,0,x],
      [0.19,0.07,0.077,0,x],[0.3,0.078,0.087,-0.009,x],
      [0.37,0.075,0.083,0,x],[0.41,0.077,0.087,0,x],[0.436,0.08,0.092,0,x],
      [0.458,0.079,0.091,0,x],[0.505,0.082,0.092,0,x],[0.66,0.091,0.106,0,x],
      [0.79,0.099,0.12,0,x],[0.862,0.089,0.111,0,x]
    ]);
    leg.lower=g.positions.length;
    shape(jeans.scale(0.7),[[0.147,0.07,0.081,0,x],[0.18,0.071,0.081,0,x]]);
    leg.foot=g.positions.length;
    shape(ink,[[0,0.071,0.128,0.046,x],[0.014,0.086,0.151,0.046,x]]);
    shape(sole,[[0.014,0.073,0.128,0.046,x],[0.019,0.088,0.151,0.046,x],[0.047,0.087,0.148,0.046,x]]);
    shape(style===0?ink:coat,[[0.046,0.084,0.146,0.046,x],[0.082,0.081,0.142,0.043,x],[0.12,0.077,0.094,0,x],[0.163,0.069,0.078,0,x]]);
    if(near)for(let j=0;j<3;j++)oval(white,x,0.119-j*0.011,0.095+j*0.023,0.048,0.006,0.012,6);
    leg.end=g.positions.length;parts.push(leg);
    const arm={start:g.positions.length,end:0,side,arm:true,lower:0,foot:Infinity};
    const sleeve=style===1?jeans:coat;
    shape(sleeve,[
      [0.8,0.053,0.057,0,a],[0.848,0.065,0.068,0,a],[0.863,0.062,0.064,0,a],
      [0.92,0.069,0.073,0,a],[0.982,0.069,0.072,0,a],[1.018,0.068,0.07,0,a],
      [1.048,0.07,0.075,0,a],[1.086,0.069,0.074,0,a],[1.17,0.077,0.085,0,a],
      [1.248,0.085,0.093,0,a-side*0.02],[1.294,0.078,0.081,0,a-side*0.04],
      [1.326,0.051,0.059,0,a-side*0.063],[1.338,0.008,0.009,0,a-side*0.078]
    ]);
    arm.lower=g.positions.length;
    shape(style===0?trim:sleeve.scale(0.6),[[0.79,0.053,0.058,0,a],[0.824,0.062,0.066,0,a]]);
    oval(skin,a,0.756,0,0.039,0.065,0.052);
    if(near){
      oval(skin,a-side*0.032,0.75,0.038,0.018,0.043,0.019);
      for(let j=0;j<4;j++)oval(skin,a,0.709+Math.abs(j-1)*0.005,(j-1.5)*0.02,0.023,0.039,0.011,8);
    }
    arm.end=g.positions.length;parts.push(arm);
  }
  const mesh=g.mesh("pedestrian",scene,true);
  mesh.metadata={person:key};mesh.material=material;
  mesh.scaling.setAll((junior?0.72:wide?0.97:0.93)+((seed>>>15)%10)*0.008);
  const pose=new Float32Array(g.positions);
  const normals=mesh.getVerticesData(VertexBuffer.NormalKind)!;
  const rotated=new Float32Array(normals);
  return {mesh,animate(phase:number,sit=false,time=0){
    const eyeY=junior?1.585:1.568;
    const blink=Math.min(1,Math.abs(((time+seed%31)%4.2)-2.1)*11);
    const turn=0.115*Math.sin(time*1.43+seed%19);
    const c=Math.cos(turn),s=Math.sin(turn);
    if(near)for(let i=head;i<headEnd;i+=3){
      const x=g.positions[i],z=g.positions[i+2];
      pose[i]=c*x+s*z;pose[i+2]=c*z-s*x;
      if(i>=eyeStart && i<eyeEnd)pose[i+1]=eyeY+(g.positions[i+1]-eyeY)*blink;
      rotated[i]=c*normals[i]+s*normals[i+2];rotated[i+2]=c*normals[i+2]-s*normals[i];
    }
    let bottomY=Infinity;
    for(const p of parts){
      const swing=p.side*Math.sin(phase);
      const bend=Math.max(0,p.side*Math.cos(phase));
      const hip=p.arm?1.263:0.85,knee=p.arm?1.025:0.436;
      const holding=umbrella && p.arm && p.side===1;
      const top=holding?-0.13:p.arm?(courier?-0.21:sit?-0.63:swing*0.32):sit?-1.57:-swing*0.45-bend*0.19;
      const bottom=holding?-1.88:p.arm?(courier?-1.68:top-0.29):sit?0:top+bend*(courier?1.18:0.79);
      const cy=hip+(knee-hip)*Math.cos(top),cz=(knee-hip)*Math.sin(top);
      for(const j of [0,1,2]){
        const start=j===0?p.start:j===1?p.lower:p.foot;
        const end=j===0?p.lower:j===1?Math.min(p.foot,p.end):p.end;
        if(start>=end)continue;
        const angle=j===0?top:j===1?bottom:0;
        const cb=Math.cos(bottom),sb=Math.sin(bottom);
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
          if(j===0 && g.positions[i+1]<knee+0.065){
            const dy=g.positions[i+1]-knee;
            const weight=Math.min(1,0.5-dy/0.13);
            pose[i+1]+=weight*(cy+dy*cb-z*sb-pose[i+1]);
            pose[i+2]+=weight*(cz+dy*sb+z*cb-pose[i+2]);
            rotated[i+1]+=weight*(cb*normals[i+1]-sb*normals[i+2]-rotated[i+1]);
            rotated[i+2]+=weight*(sb*normals[i+1]+cb*normals[i+2]-rotated[i+2]);
          }
        }
      }
    }
    // Reset from the bind pose each frame to avoid accumulating gait offsets.
    for(let i=1;i<parts[0].start;i+=3)if(i<eyeStart || i>=eyeEnd)pose[i]=g.positions[i];
    if(!sit){
      const sway=0.026*Math.sin(phase),breath=0.005*Math.sin(time*2.6+seed%29);
      for(let i=0;i<pose.length;i+=3){
        const weight=Math.min(1,Math.max(0,(g.positions[i+1]-0.42)/0.85));
        pose[i]=i>=head && i<headEnd?pose[i]+sway:g.positions[i]+sway*weight;
        pose[i+1]+=breath*weight-bottomY;
      }
    }else for(let i=0;i<pose.length;i+=3)if(i<head || i>=headEnd)pose[i]=g.positions[i];
    mesh.updateVerticesData(VertexBuffer.PositionKind,pose,false,false);
    mesh.updateVerticesData(VertexBuffer.NormalKind,rotated,false,false);
  }};
}
