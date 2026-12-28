import type {Sample} from "./timeline";
export type Entry=[string,number,number,number];
export type Change={label:string,name:string,size:number};
export function changes(before:Entry[],after:Entry[]){
 const a=new Map(before.map(f=>[f[0],f])),b=new Map(after.map(f=>[f[0],f]));
 const key=(f:Entry)=>f.slice(1).join("/");
 function index(list:Entry[]){
  const m=new Map<string,string|null>();
  for(const f of list)m.set(key(f),m.has(key(f))?null:f[0]);
  return m
 }
 const old=index(before),now=index(after),events:Change[]=[],moved=new Set<string>();
 for(const f of after){
  const [name,size]=f,prev=a.get(name),from=old.get(key(f));
  if(prev){if(key(prev)!==key(f))events.push({label:"Modified",name,size})}
  else if(from&&!b.has(from)&&now.get(key(f))===name){
   moved.add(from);events.push({label:"Likely move",name:from+" → "+name,size})
  }else events.push({label:"Created",name,size})
 }
 for(const [name,size] of before)if(!b.has(name)&&!moved.has(name))events.push({label:"Removed",name,size})
 return events
}
export class Doctor{
 private growth=new Map<string,number[]>();
 private baseline:number[]=[];
 private last=0;
 read(s:Sample){
  const issues:string[]=[],alerts=new Set<string>(),growing=new Set<number>();
  const v=s.traffic.station;
  if(v){
   if(v.cpu>=85)issues.push("CPU pressure · pause heavy tasks or reduce concurrent work.");
   if(v.ram>=85)issues.push("RAM pressure · save work and close unused apps or tabs.");
   if((v.gpu??0)>=90)issues.push("Busy GPU engine · try Eco graphics or a lower FPS cap.");
   if((v.disk??0)>=90)issues.push("Low disk space · review large folders before moving files.");
  }
  const elapsed=s.sampledAt-this.last;
  const next=new Map<string,number[]>();
  for(const p of s.processes){
   const k=p.pid+"/"+p.started,h=elapsed>60?[]:this.growth.get(k)??[];
   h.push(p.memory);if(h.length>12)h.shift();next.set(k,h);
   if(h.length===12&&h[11]-h[0]>=128*1048576&&h.every((x,i)=>!i||x>=h[i-1])){
    growing.add(p.pid);if(p.appId)alerts.add(p.appId)
   }
  }
  this.growth=next;
  if(growing.size)issues.push("Sustained memory growth · possible leak or cache. Check again after the task finishes.");
  const seconds=this.last&&elapsed>0?elapsed:0;
  this.last=s.sampledAt;
  const rate=seconds?(s.traffic.received+(s.traffic.sent??0))/seconds:0;
  const spike=this.baseline.length>=8&&rate>Math.max(1048576,5*this.baseline.reduce((a,b)=>a+b,0)/this.baseline.length);
  if(seconds){this.baseline.push(rate);if(this.baseline.length>20)this.baseline.shift()}
  const busy=s.updates.filter(a=>a.active).sort((a,b)=>(b.io??0)-(a.io??0));
  if(seconds&&s.traffic.io/seconds>64*1048576)issues.push("Heavy process I/O · check large transfers if apps feel slow. I/O includes non-disk operations.");
  for(const a of busy)if((a.cpu??0)>=25||(a.memory??0)>=3*1073741824||(seconds&&(a.io??0)/seconds>=64*1048576))alerts.add(a.id)
  if(alerts.size)issues.push("Red buildings · high usage or sustained growth. Inspect before taking action.");
  return {issues,alerts:[...alerts],growing,spike,seconds,busy}
 }
}