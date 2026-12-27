const { buildSync } = require("esbuild");
const source = `
import assert from "node:assert/strict";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Fleet,vehicle } from "./src/city/traffic";
import { generateSeparatedSquareCity } from "./src/city/organizedCity";
assert.equal(vehicle(1048575),"bike");
assert.equal(vehicle(1048576),"car");
assert.equal(vehicle(67108864),"truck");
const engine = new NullEngine();
const scene = new Scene(engine);
const fleet = new Fleet(scene);
const roads = generateSeparatedSquareCity([]).roads;
const sample = {files:[18,1048576,67108864],io:123,watching:true};
for (let i=0;i<100;i++) {
  fleet.dispatch(sample,roads,Vector3.Zero(),3);
  const visible = scene.meshes.filter(m=>m.isVisible);
  assert.deepEqual(visible.map(m=>m.name).sort(),["bike","car","truck"]);
  const before=visible.map(m=>m.position.clone());
  fleet.tick(0.05,false);
  visible.forEach((m,j)=>assert.ok(Vector3.Distance(m.position,before[j])>0));
  fleet.tick(15,false);
  assert.equal(scene.meshes.length,6);
}
fleet.dispatch(sample,roads,Vector3.Zero(),1);
fleet.tick(0.01,true);
assert.equal(scene.meshes.filter(m=>m.isVisible).length,0);
engine.dispose();
console.log("Vehicle sizes, movement, reduced motion and pool limits passed");
`;
const result = buildSync({stdin:{contents:source,resolveDir:process.cwd()},platform:"node",bundle:true,write:false});
new Function("require",result.outputFiles[0].text)(require);
