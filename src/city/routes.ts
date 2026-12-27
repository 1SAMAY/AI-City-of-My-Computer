import type { OrganizedCityPlan, Point2 } from "./organizedCity.js";

const key = (p:Point2) => p.x + ":" + p.z;
export const distance = (a:Point2,b:Point2) => Math.hypot(a.x-b.x,a.z-b.z);
export const internet = {x:-60,z:21};
export const downloads = {x:60,z:21};
export const core = {x:12,z:23};

export class Streets {
  private links = new Map<string,Point2[]>();
  private doors = new Map<string,Point2>();
  private trees = new Map<string,Map<string,Point2>>();
  constructor(plan:OrganizedCityPlan) {
    const doors = new Map<string,{id:string;door:Point2;curb:Point2}[]>();
    function add(road:string,id:string,door:Point2,curb:Point2) {
      const entries = doors.get(road) ?? [];
      entries.push({id,door,curb});
      doors.set(road,entries);
    }
    add("road-main-v-1-2","core",core,{x:0,z:core.z});
    add("road-main-h-2","downloads",{x:60,z:15},{x:60,z:0});
    const blocks = new Map(plan.blocks.map(b=>[b.blockId,b]));
    const roads = new Map(plan.roads.map(r=>[r.roadId,r]));
    for (const p of plan.plots) {
      if (!p.applicationId) continue;
      const b = plan.buildings[p.applicationId];
      const block = blocks.get(p.blockId)!;
      const sign = p.roadFacingDirection==="north"?-1:1;
      const road = roads.get(block.roadIds[sign<0?2:3])!;
      add(road.roadId,b.appId,{x:b.x,z:b.z+sign*(b.depth/2+0.3)},{x:b.x,z:road.start.z});
    }
    const connect = (a:Point2,b:Point2) => {
      for(const [from,to] of [[a,b],[b,a]]) {
        const edges=this.links.get(key(from)) ?? [];
        edges.push(to);
        this.links.set(key(from),edges);
      }
    };
    for (const road of plan.roads) {
      const entries = doors.get(road.roadId) ?? [];
      const points = [road.start,road.end];
      for(const {id,door,curb} of entries) {
        this.doors.set(id,door);
        connect(door,curb);
        points.push(curb);
      }
      points.sort((a,b)=>a.x-b.x || a.z-b.z);
      for(let i=1;i<points.length;i++) connect(points[i-1],points[i]);
    }
  }

  route(from:string,to:string):Point2[] {
    const start=this.doors.get(from), end=this.doors.get(to);
    if(!start || !end || from===to) return [];
    let next=this.trees.get(to);
    if(!next) {
      next=new Map();
      const queue=[end];
      next.set(key(end),end);
      for(let i=0;i<queue.length;i++) {
        const p=queue[i];
        for(const n of this.links.get(key(p)) ?? []) {
          if(next.has(key(n))) continue;
          next.set(key(n),p);
          queue.push(n);
        }
      }
      if(this.trees.size>=8) this.trees.clear();
      this.trees.set(to,next);
    }
    const path=[start];
    let p=start;
    while(p!==end) {
      const n=next.get(key(p));
      if(!n || path.length>this.links.size) return [];
      path.push(n);
      p=n;
    }
    // Offset the centreline at each intersection for right-hand traffic.
    return path.map((v,i)=>{
      if(i===0 || i===path.length-1) return v;
      const before=path[i-1],after=path[i+1];
      return {x:v.x+1.36*Math.sign(after.z-before.z),z:v.z-1.36*Math.sign(after.x-before.x)};
    });
  }
}
