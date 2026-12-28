const { buildSync } = require("esbuild");
const source = `
import {Doctor,changes} from "./src/diagnose";
import {solarLight} from "./src/city/sun";
import { Timeline, intensity } from "./src/timeline";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import assert from "node:assert/strict";

{
const old=[["a",4,2,3],["b",3,2,4],["c",6,7,8]];
assert.deepEqual(changes(old,[["d",4,2,3],["b",5,2,4],["e",1,1,1]]).map(x=>x.label),["Likely move","Modified","Created","Removed"]);
assert.equal(changes([["a",1,2,3],["b",1,2,3]],[["c",1,2,3]]).some(x=>x.label==="Likely move"),false);
const doctor=new Doctor();
const step=i=>doctor.read({sampledAt:100+i*3,processes:[{pid:42,appId:"x",started:i>=12?2:1,memory:i*16*1048576}],updates:[],traffic:{io:0,received:i===11?6000000:0}});
for(let i=0;i<11;i++)assert.equal(step(i).alerts.length,0);
const result=step(11);
assert.equal(result.spike,true);
assert.deepEqual(result.alerts,["x"]);
assert.equal(step(12).alerts.length,0);
}
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { Ray } from "@babylonjs/core/Culling/ray";
import { figure, Crowd,sidewalks,identity } from "./src/city/people";
import { tower,footprint } from "./src/city/architecture";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Streets } from "./src/city/routes";
import { Fleet,vehicle } from "./src/city/traffic";
import { generateSeparatedSquareCity } from "./src/city/organizedCity";
assert.equal(solarLight(new Date("2026-03-20T12:00:00Z"),[0,0]),1);
assert.equal(solarLight(new Date("2026-03-20T00:00:00Z"),[0,0]),0);
assert.equal(solarLight(new Date("2026-03-20T12:00:00Z"),[0,180]),0);
assert.equal(vehicle(1048575),"bike");
assert.equal(vehicle(1048576),"car");
assert.equal(vehicle(67108864),"truck");
const timeline=new Timeline();
for(let i=0;i<2000;i++){
 const raw={sampledAt:3*i,updates:[{id:"a",active:true,cpu:i%25},{id:"b",active:false}],processes:[],traffic:{io:0,received:0,files:[i],chrome:[{bytes:20}]}};
 timeline.add(raw);
 raw.traffic.files.splice(0);
}
assert.ok(timeline.length>120 && timeline.length<225);
assert.equal(timeline.latest.traffic.files[0],1999);
assert.equal(timeline.latest.traffic.chrome,undefined);
assert.equal(timeline.latest.updates.length,1);
assert.equal(intensity("cpu",timeline.latest.updates[0]),5);
assert.equal(intensity("ram",{active:true,memory:1024*1048576}),5);
assert.equal(intensity("cpu",{active:false,cpu:99}),0);
assert.ok(timeline.all().every((s,i)=>s===timeline.at(i)));
timeline.clear();assert.equal(timeline.length,0);
console.log("History compaction, heatmap thresholds, privacy and clear passed");
const engine = new NullEngine();
const scene = new Scene(engine);
function checkHit(mesh) {
  mesh.computeWorldMatrix(true);
  const center=mesh.getBoundingInfo().boundingBox.centerWorld;
  const ray=new Ray(center.add(new Vector3(0,0,-10)),new Vector3(0,0,1));
  assert.ok(scene.pickWithRay(ray,m=>m===mesh && m.isPickable).pickedMesh===mesh,mesh.name);
}
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
const clothing=new StandardMaterial("clothing",scene);
for(const [i,role] of ["Gamer","Maintenance","Artist","Programmer","Courier","Employee"].entries()){
  const actor=figure(scene,clothing,"test-"+i,123453+i*9138,role);
  assert.equal(actor.mesh.metadata.person,"test-"+i);
  for(const phase of [0,1.57,3.14,4.71]){
    actor.animate(phase,false,phase);
    assert.ok(actor.mesh.getVerticesData("position").every(Number.isFinite));
    assert.ok(actor.mesh.getVerticesData("normal").every(Number.isFinite));
  }
  actor.animate(1.57,false,1);
  const reference=Float32Array.from(actor.mesh.getVerticesData("position"));
  for(let frame=0;frame<120;frame++)actor.animate(frame/10,false,frame/30);
  actor.animate(1.57,false,1);
  assert.deepEqual(Float32Array.from(actor.mesh.getVerticesData("position")),reference);
  checkHit(actor.mesh);
  actor.animate(0,true,2);
  assert.ok(actor.mesh.getVerticesData("position").every(Number.isFinite));
  actor.mesh.dispose();
}
console.log("Detailed character poses, normals and selection passed");
const fleet = new Fleet(scene);
const apps=Array.from({length:94},(_,i)=>({id:"app-"+i,category:"Development",legacyIds:[]}));
const plan=generateSeparatedSquareCity(apps);
const streets=new Streets(plan);
for(const app of apps) {
  const route=streets.route(app.id,"core");
  assert.ok(route.length>2);
  assert.equal(route[0].x,plan.buildings[app.id].x);
  assert.deepEqual(route.at(-1),{x:12,z:23});
}
fleet.reset(plan);
fleet.clock=18;
assert.ok(!fleet.green(true) && !fleet.green(false));
fleet.clock=0;
const sample={files:[],received:0,io:0,watching:true};
const updates=apps.slice(0,3).map((a,i)=>({...a,active:true,io:[100,1048576,67108864][i]}));
for(let i=0;i<100;i++){
  fleet.dispatch(sample,updates,3,null);
  assert.deepEqual(fleet.moving.map(t=>t.kind).sort(),["bike","car","truck"]);
  for(const t of fleet.moving) assert.ok(t.mesh.isPickable && t.mesh.metadata.trip===t);
  const before=fleet.moving.map(t=>t.mesh.position.clone());
  if(!i) for(const t of fleet.moving) checkHit(t.mesh);
  fleet.tick(0.05,false);
  fleet.moving.forEach((t,j)=>assert.ok(t.mesh.position.subtract(before[j]).length()>0));
  for(let n=0;n<300 && fleet.moving.length;n++) fleet.tick(0.5,false);
  assert.equal(scene.meshes.length,9);
  assert.equal(fleet.moving.length,0);
}
fleet.dispatch({...sample,files:[1000],received:40000},[{...updates[1],launchedBy:updates[0].id}],4,null);
assert.ok(fleet.moving.some(t=>t.to===updates[1].id && t.from===updates[0].id));
fleet.tick(6,false);
assert.ok(fleet.moving.some(t=>t.kind==="plane" && t.mesh.position.y>40));
fleet.tick(0,true);
assert.equal(fleet.moving.length,0);
fleet.dispatch({...sample,files:[1000]},[],4,null);
assert.equal(fleet.moving[0].kind,"bike");
assert.equal(fleet.moving[0].to,"downloads");
fleet.tick(0,true);
fleet.dispatch({...sample,flight:"Chrome completed",received:0,files:[25]},[],4,null);
assert.equal(fleet.moving[0].kind,"plane");
fleet.tick(15,false);
fleet.dispatch(sample,[],3,null);
assert.equal(fleet.moving[0].reason,"Airport delivery");
fleet.tick(0,true);
fleet.dispatch({...sample,sent:1000000},[],2,null);
assert.equal(fleet.moving[0].to,"internet");
fleet.tick(0,true);
assert.equal(fleet.moving.length,0);
for(const sides of [4,6,8,10,12]){
  const ring=footprint(sides);
  assert.ok(Math.abs(ring[0].z-1)<1e-8 && Math.abs(ring[1].z-1)<1e-8);
}
const designs=new Set();
for(const b of Object.values(plan.buildings)){
  const {mesh,detail}=tower(scene,b.appId,b.district,b);
  assert.equal(mesh.rotation.y,detail.rotation.y);
  assert.ok(mesh.getVerticesData("position").every(Number.isFinite));
  assert.ok(detail.getVerticesData("position").every(Number.isFinite));
  designs.add(detail.getTotalVertices());
  mesh.dispose();detail.dispose();
}
assert.ok(designs.size>15);
const crowd=new Crowd(scene);
crowd.reset(plan);
const rows=Array.from({length:500},(_,pid)=>({pid,started:1,appId:apps[pid%94].id}));
crowd.sync(rows);
const positions=()=>rows.map(row=>crowd.location(identity(row)));
const initial=positions();
assert.ok(initial.every(Boolean));
crowd.sync([...rows].reverse());
assert.deepEqual(positions(),initial);
const eye=new Vector3(initial[0].x,2,initial[0].z);
for(let i=0;i<15;i++){
  crowd.tick(0.1,eye,false,false,null);
  const points=positions();
  for(let j=0;j<points.length;j++)for(let k=0;k<j;k++)
    assert.ok((points[j].x-points[k].x)**2+(points[j].z-points[k].z)**2>0.9);
}
assert.ok(scene.meshes.some(m=>m.metadata?.person===identity(rows[0]) && m.isPickable));
checkHit(scene.meshes.find(m=>m.metadata?.person===identity(rows[0])));
assert.notDeepEqual(positions(),initial);
const frozen=positions();
crowd.tick(1,eye,true,false,null);
assert.deepEqual(positions(),frozen);
crowd.sync([]);
assert.ok(positions().every(p=>!p));
console.log("Building geometry, pedestrian spacing, selection and cleanup passed");
const view=new FreeCamera("vehicle test",Vector3.Zero(),scene);
scene.activeCamera=view;
fleet.dispatch(sample,updates,3,null);
for(const t of fleet.moving){
  view.position.copyFrom(t.mesh.position);
  fleet.motors.update(t.mesh,t.kind,2,true,0.25);
  const child=t.mesh.getChildMeshes().find(m=>m.name==="wheel spokes and lamps");
  assert.ok(child && child.getVerticesData("position").every(Number.isFinite));
}
fleet.clear();
assert.ok(scene.meshes.filter(m=>m.name==="wheel spokes and lamps").every(m=>!m.isEnabled()));
engine.dispose();
console.log("Vehicle sizes, movement, reduced motion and pool limits passed");
`;
const result = buildSync({stdin:{contents:source,resolveDir:process.cwd()},platform:"node",bundle:true,write:false});
new Function("require",result.outputFiles[0].text)(require);
