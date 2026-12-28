import type { ActivityUpdate } from "./activity";
import type { RunningProcess } from "./city/people";
import type { Traffic } from "./city/traffic";

export interface Sample {
  sampledAt:number;
  updates:ActivityUpdate[];
  processes:RunningProcess[];
  traffic:Traffic;
  unknownProcessCount:number;
}
export type Layer="city"|"cpu"|"ram";
export function intensity(mode:Layer,a:Pick<ActivityUpdate,"active"|"memory"|"cpu">){
  if(!a.active || mode==="city")return 0;
  const value=mode==="cpu"?a.cpu??0:(a.memory??0)/1048576;
  const bands=mode==="cpu"?[0.5,2,5,15]:[64,256,512,1024];
  return 1+bands.filter(v=>value>=v).length;
}
// Recent samples are dense. Retain one per minute further back, with a second
// cap on process rows for busy machines. No history is written to disk.
export class Timeline {
  private recent:Sample[]=[];
  private older:Sample[]=[];
  private rows=0;
  get length(){return this.older.length+this.recent.length}
  get latest(){return this.recent[this.recent.length-1]}
  at(i:number){return i<this.older.length?this.older[i]:this.recent[i-this.older.length]}
  all(){return this.older.concat(this.recent)}
  clear(){this.recent=[];this.older=[];this.rows=0}
  add(raw:Sample){
    const {traffic:t}=raw;
    const frame:Sample={...raw,updates:raw.updates.filter(u=>u.active || u.io || u.launchedBy),
      traffic:{...t,chrome:undefined,files:t.files.slice()}};
    this.recent.push(frame);
    this.rows+=frame.processes.length+frame.updates.length;
    while(this.recent.length>1 && (this.recent.length>120 || this.rows>120000 || raw.sampledAt-this.recent[0].sampledAt>86400)){
      const first=this.recent.shift()!;
      const last=this.older[this.older.length-1];
      if(!last || first.sampledAt-last.sampledAt>=60)this.older.push(first);
      else this.rows-=first.processes.length+first.updates.length;
      this.prune(raw.sampledAt);
    }
    this.prune(raw.sampledAt);
    return frame;
  }
  private prune(now:number){
    while(this.older.length && (this.rows>120000 || this.older.length>1440 || now-this.older[0].sampledAt>86400)){
      const frame=this.older.shift()!;
      this.rows-=frame.processes.length+frame.updates.length;
    }
  }
}
