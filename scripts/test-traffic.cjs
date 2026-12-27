const { buildSync } = require("esbuild");
const source = `
import assert from "node:assert/strict";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { Streets } from "./src/city/routes";
import { Fleet,vehicle } from "./src/city/traffic";
import { generateSeparatedSquareCity } from "./src/city/organizedCity";
assert.equal(vehicle(1048575),"bike");
assert.equal(vehicle(1048576),"car");
assert.equal(vehicle(67108864),"truck");
const engine = new NullEngine();
const scene = new Scene(engine);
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
const sample={files:[],received:0,io:0,watching:true};
const updates=apps.slice(0,3).map((a,i)=>({...a,active:true,io:[100,1048576,67108864][i]}));
for(let i=0;i<100;i++){
  fleet.dispatch(sample,updates,3,null);
  assert.deepEqual(fleet.moving.map(t=>t.kind).sort(),["bike","car","truck"]);
  const before=fleet.moving.map(t=>t.mesh.position.clone());
  fleet.tick(0.05,false);
  fleet.moving.forEach((t,j)=>assert.ok(t.mesh.position.subtract(before[j]).length()>0));
  fleet.tick(300,false);
  assert.equal(scene.meshes.length,7);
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
assert.equal(fleet.moving.length,0);
engine.dispose();
console.log("Vehicle sizes, movement, reduced motion and pool limits passed");
`;
const result = buildSync({stdin:{contents:source,resolveDir:process.cwd()},platform:"node",bundle:true,write:false});
new Function("require",result.outputFiles[0].text)(require);
