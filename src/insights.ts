import {invoke} from "@tauri-apps/api/core";
import {Doctor,changes,type Entry,type Change} from "./diagnose";
import {plot,region} from "./globe";
import type {Sample} from "./timeline";
import "./insights.css";
type Net={home:string,partial:boolean,rows:[number,string,[number,number]|null][]};
type Survey={files:Entry[],copies:[string,string,number][],partial:boolean,limited:boolean};
const bytes=(n:number)=>{
 const i=Math.min(4,Math.floor(Math.log(Math.max(1,n))/Math.log(1024)));
 return (n/1024**i).toFixed(i?1:0)+" "+["B","KiB","MiB","GiB","TiB"][i]
}
const pct=(n?:number|null)=>n==null?"—":n.toFixed(1)+"%";
export function insights(name:(id:string)=>string,visit:(id:string)=>void,full:()=>boolean,motion:()=>boolean){
 const dialog=document.createElement("dialog");
 dialog.id="insight";
 dialog.innerHTML=`<header><b>AI CITY / LIVE INSIGHTS</b><button aria-label="Close">×</button></header>
 <nav><button>Performance</button><button>Network</button><button>Storage</button></nav>
 <div class="tools"><label>Watch local folder <select><option value="">Off</option><option>Downloads</option><option>Documents</option><option>Desktop</option><option>Pictures</option></select></label><button>Compare duplicates</button></div>
 <main></main>`;
 document.body.append(dialog);
 const body=dialog.querySelector("main")!,tools=dialog.querySelector<HTMLElement>(".tools")!,folder=tools.querySelector("select")!,compare=tools.querySelector("button")!;
 const doctor=new Doctor();
 let sample:Sample|undefined,d:ReturnType<Doctor["read"]>,tab=0,focus="",net:Net|undefined,query=false;
 let survey:Survey|undefined,checking=false,error="",events:Change[]=[],dupes:Survey|undefined,parcel=0,generation=0;
 let daily={day:"",rx:0,tx:0},timer=0;
 function row(title:string,value="",click? :()=>void){
  const r=document.createElement(click?"button":"div");r.className="reading";
  const t=document.createElement("span"),b=document.createElement("b");
  t.textContent=title;b.textContent=value;r.append(t,b);if(click)r.onclick=click;body.append(r);return r
 }
 function note(text:string,tag="p"){
  const el=document.createElement(tag);el.textContent=text;body.append(el);return el
 }
 function summary(items:string[][]){
 const group=document.createElement("section");body.append(group);
 for(const [key,val] of items)group.append(row(key,val))
 }
 function draw(){
 clearInterval(timer);
 if(!dialog.open)return;
 const pos=body.scrollTop;
 body.replaceChildren();tools.hidden=tab!==2;compare.disabled=!folder.value||checking;
 dialog.querySelectorAll("nav button").forEach((b,i)=>b.classList.toggle("current",i===tab));
 if(!sample){note("Waiting for the next Windows sample…");return}
 const {traffic:t,processes}=sample,v=t.station;
 const {seconds}=d;
 const rate=(n:number)=>seconds?bytes(n/seconds)+"/s":"—";
 const jump=(id:string)=>()=>{dialog.close();visit(id)};
 const label=(pid:number)=>{
 const p=processes.find(x=>x.pid===pid);
 return p?.appId?name(p.appId):full()&&p?.name?p.name:"PID "+pid
 };
 if(tab===0){
 summary([["CPU",pct(v?.cpu)],["RAM",pct(v?.ram)],["GPU engine",pct(v?.gpu)],["Fullest drive",pct(v?.disk)]]);
 note("Performance doctor · local rules","h3");
 if(!d.issues.length)note("No pressure thresholds crossed in the latest sample.");
 for(const issue of d.issues)note(issue).className="warn";
 for(const pid of d.growing)row(label(pid),"Growth · PID "+pid);
 for(const id of d.alerts.slice(0,5))row(name(id),"Inspect building →",jump(id));
 for(const metric of ["cpu","memory"] as const){
 note(metric==="cpu"?"Top CPU processes":"Top memory users","h3");
 for(const p of processes.slice().sort((a,b)=>b[metric]-a[metric]).slice(0,5))
 row(label(p.pid)+" · "+p.pid,metric==="cpu"?pct(p.cpu):bytes(p.memory),p.appId?jump(p.appId):undefined)
 }
 }else if(tab===1){
 summary([["Inbound",rate(t.received)],["Outbound",rate(t.sent??0)],["Today ↓",bytes(daily.rx)],["Today ↑",bytes(daily.tx)]]);
 if(d.spike)note("Traffic spike · over 5× the recent average. Check active transfers.").className="warn";
 note("All adapters while running, including local traffic and VPNs. Daily totals stay on this device.");
 if(!net){note("Waiting for TCP readings…");return}
 const codes=[...new Set(net.rows.map(r=>r[1]))];
 if(!codes.includes(focus))focus="";
 const pick=(code:string)=>{focus=focus===code?"":code;draw()};
 const canvas=document.createElement("canvas");canvas.width=900;canvas.height=450;body.append(canvas);
 const paint=plot(canvas,net.home,codes,focus,pick);
 if(motion()&&codes.length)timer=window.setInterval(paint,100);
 const legend=note("Windows region · "+(region(net.home)||"unknown")+" / Approximate endpoints · symbolic flights · ");
 const link=document.createElement("a");link.href="https://db-ip.com";link.target="_blank";link.rel="noreferrer";link.textContent="IP Geolocation by DB-IP";legend.append(link);
 const filters=document.createElement("div");body.append(filters);
 for(const code of ["",...codes]){
 const b=document.createElement("button");b.textContent=code?region(code):"All";b.classList.toggle("current",code===focus);b.onclick=()=>pick(code);filters.append(b)
 }
 note("Established public TCP · "+net.rows.length+(net.partial?" · partial":"")+" / ↓ received   ↑ sent","h3");
 note("Rates cover measured IPv4 connections only. A dash means Windows supplied no usable counters. UDP and QUIC are excluded.");
 const groups=new Map<string,{n:number,rx:number,tx:number,count:number,id?:string}>();
 for(const [pid,code,speed] of net.rows){
 if(focus&&code!==focus)continue;
 const id=processes.find(x=>x.pid===pid)?.appId??undefined;
 const key=label(pid)+" · "+region(code),g=groups.get(key)??{n:0,rx:0,tx:0,count:0,id};
 g.n++;if(speed){g.rx+=speed[0];g.tx+=speed[1];g.count++}groups.set(key,g)
 }
 for(const [app,g] of [...groups].sort((a,b)=>b[1].n-a[1].n))row(app+" × "+g.n,g.count?"↓ "+bytes(g.rx)+"/s ↑ "+bytes(g.tx)+"/s · "+g.count+"/"+g.n:"—",g.id?jump(g.id):undefined)
 }else{
 note("Drive districts","h3");
 for(const [disk,total,free] of v?.volumes??[]){
 const r=row(disk+" · "+bytes(free)+" free",pct(100-100*free/total)+" used");
 r.style.background="linear-gradient(90deg,#174462 "+(100-100*free/total)+"%,#102439 0)"
 }
 note("Application I/O · includes non-disk operations","h3");
 for(const a of d.busy.filter(a=>a.io).slice(0,5))row(name(a.id),rate(a.io!),jump(a.id));
 note("Folder warehouses","h3");
 note("Optional local metadata snapshots · up to 5,000 entries. Compare duplicates reads candidate files only on request. Switching off clears this view.");
 if(error)note(error).className="warn";
 if(survey){
 const folders=new Map<string,Entry[]>();
 for(const f of survey.files){
 const parts=f[0].split("\\"),k=parts.length>1?parts[0]:"Top level";
 if(!folders.has(k))folders.set(k,[]);folders.get(k)!.push(f)
 }
 note(survey.files.length+" files"+(survey.partial?" · partial coverage, change detection paused":" · changes since monitoring began"));
 for(const e of events.slice(0,10))row(e.label+(full()?" · "+e.name:""),bytes(e.size));
 if(dupes){
 note("Last comparison · "+dupes.copies.length+" matching pairs"+(dupes.limited||dupes.partial?" · limited scan":""),"h3");
 for(const [a,b,n] of dupes.copies)row(full()?a+" = "+b:"Matching pair",bytes(n))
 }
 const size=(fs:Entry[])=>fs.reduce((n,f)=>n+f[1],0);
 for(const [i,[key,files]] of [...folders].sort((a,b)=>size(b[1])-size(a[1])).slice(0,10).entries()){
 const r=row("⌂  "+(full()?key:"Warehouse "+(i+1))+" · "+files.length,bytes(size(files)));
 const boxes=document.createElement("div");boxes.className="packages";
 for(const f of files.slice().sort((a,b)=>b[1]-a[1]).slice(0,32)){
 const box=document.createElement("i");box.title=(full()?f[0]+" · ":"")+bytes(f[1]);boxes.append(box)
 }
 r.firstChild!.appendChild(boxes)
 }
 }
 }
 body.scrollTop=pos
 }
 async function poll(check=false){
 if(checking||!folder.value)return;
 checking=true;compare.disabled=true;
 const token=generation;
 try{
 const next=await invoke<Survey>("survey",{folder:folder.value,check});
 if(token!==generation)return;
 if(survey&&!survey.partial&&!next.partial&&!error){
 const diff=changes(survey.files,next.files);
 events=diff.concat(events).slice(0,10);
 parcel=Math.max(parcel,...diff.filter(e=>e.label!=="Removed").map(e=>e.size))
 }
 error="";survey=next;if(check)dupes=next
 }catch{if(token===generation)error="Local folder unavailable. Monitoring paused."}
 finally{checking=false;if(tab===2)draw()}
 }
 folder.onchange=()=>{generation++;survey=dupes=undefined;events=[];parcel=0;error="";draw();void poll()};
 compare.onclick=()=>void poll(true);
 dialog.querySelector("header button")!.addEventListener("click",()=>dialog.close());
 dialog.onclose=()=>{clearInterval(timer);net=undefined};
 dialog.onkeydown=e=>e.stopPropagation();
 dialog.querySelectorAll<HTMLButtonElement>("nav button").forEach((b,i)=>b.onclick=()=>{tab=i;body.scrollTop=0;draw()});
 document.getElementById("insights")!.onclick=()=>{dialog.showModal();draw()};
 return (s:Sample)=>{
 sample=s;d=doctor.read(s);
 const t=s.traffic,day=new Date().toDateString();
 if(daily.day!==day){
 daily={day,rx:0,tx:0};
 try{const saved=JSON.parse(localStorage.getItem("cityDaily")??"null");if(saved?.day===day&&Number.isFinite(saved.rx)&&Number.isFinite(saved.tx))daily=saved}catch{}
 }
 if(d.seconds){daily.rx+=t.received;daily.tx+=t.sent??0;try{localStorage.setItem("cityDaily",JSON.stringify(daily))}catch{}}
 t.alerts=d.alerts;t.parcel=parcel;parcel=0;
 void poll();
 if(!query&&dialog.open&&tab===1){
 query=true;
 invoke<Net>("connections").then(result=>net=result).catch(()=>net=undefined).finally(()=>{query=false;if(tab===1)draw()})
 }
 draw()
 }
}
