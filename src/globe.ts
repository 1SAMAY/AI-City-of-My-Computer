import world from "./world.json";
const base=document.createElement("canvas");
base.width=900;base.height=450;
const ctx=base.getContext("2d")!;
ctx.fillStyle="#193957";ctx.strokeStyle="#355777";
for(const c of world)for(const ring of c.rings){
 ctx.beginPath();for(const [x,y] of ring)ctx.lineTo(450+x*2.5,225-y*2.5);
 ctx.fill();ctx.stroke()
}
const coords=(code:string)=>{
 const c=world.find(c=>c.code===code);
 return c?[450+c.x*2.5,225-c.y*2.5]:null
}
export const region=(code:string)=>world.find(c=>c.code===code)?.name??(code==="??"?"Unknown":code);
export function plot(el:HTMLCanvasElement,home:string,codes:string[],focus:string,pick:(code:string)=>void){
 const g=el.getContext("2d")!,origin=coords(home);
 const points=codes.flatMap(code=>{const p=coords(code);return p?[{code,x:p[0],y:p[1]}]:[]});
 el.onclick=e=>{
 const r=el.getBoundingClientRect(),dist=(p:typeof points[number])=>Math.hypot((e.clientX-r.left)*900/r.width-p.x,(e.clientY-r.top)*450/r.height-p.y);
 const near=points.slice().sort((a,b)=>dist(a)-dist(b))[0];if(near&&dist(near)<24)pick(near.code)
 };
 const draw=()=>{
 g.clearRect(0,0,900,450);g.drawImage(base,0,0);
 if(origin){
 const [a,b]=origin;
 for(const {x,y,code} of points){
 if(code===home||focus&&focus!==code)continue;
 const mid=(a+x)/2,top=Math.max(0,Math.min(y,b)-48);
 g.strokeStyle="#4bcbd9";g.beginPath();g.moveTo(a,b);g.quadraticCurveTo(mid,top,x,y);g.stroke();
 const t=performance.now()/5800%1,u=1-t;
 g.save();g.translate(a*u+x*t,b*u*u+2*top*u*t+y*t*t);g.rotate(Math.atan2(2*((top-b)*u+(y-top)*t),x-a));
 g.fillStyle="#fff";g.font="22px Segoe UI Symbol";g.fillText("✈",-10,7);g.restore()
 }
 g.fillStyle="#ffce76";g.fillRect(a-8,b-8,16,16)
 }
 for(const {x,y,code} of points){g.fillStyle=focus===code?"#ff76b1":"#50f7df";g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.fill()}
 };
 draw();return draw
}