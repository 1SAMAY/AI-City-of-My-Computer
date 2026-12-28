import {intensity,type Layer} from "./timeline";
import { solarLight } from "./city/sun";
import { Campus } from './city/campus';
import { model } from './city/traffic';
import { figure } from './city/people';
import "@babylonjs/core/Culling/ray";
import { Crowd, type RunningProcess } from "./city/people";
import { tower } from "./city/architecture";
import "@babylonjs/core/Collisions/collisionCoordinator";
import { Fleet, type Traffic, type Source, type Trip } from "./city/traffic";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Scene } from "@babylonjs/core/scene";
import { districtRoads, type BuildingLayout } from "./layout";
import { LANDMARKS } from "./landmarks";
import { cinematicPose } from "./navigation";
import { RENDER_QUALITY_PROFILES } from "./config/renderQualityProfiles";
import type { OrganizedCityPlan } from "./city/organizedCity";
import { OrganizedEnvironment } from "./city/organizedRenderer";
import {
  AdaptiveRenderScaleGovernor,
  FrameLimiter,
  frameRateCap,
  onePercentLowFps,
  resolveRenderScale,
  type FrameRateMode,
  type RenderScaleMode,
} from "./renderSettings";

export type QualityMode = "eco" | "balanced" | "high";
export type CameraMode = "fly" | "walk";

export interface CityApp {
  id: string;
  category: string;
  active: boolean;
}

export interface CityRenderStats {
  currentFps: number;
  averageFps: number;
  onePercentLowFps: number;
  frameTimeMs: number;
  drawCalls: number;
  activeMeshes: number;
  visibleMeshes: number;
  activeLights: number;
  shadowCasters: number;
  triangles: number;
  memoryMb: number | null;
  cityObjectCount: number;
  renderScalePercent: number;
  renderScaleMode: RenderScaleMode;
  frameRateMode: FrameRateMode;
  displayRefreshRate: number;
  quality: QualityMode;
}

import { COLORS } from "./city/palette.js";

export class CityRenderer {
  sky = "local";
  weather="clear";
  private coordinates?:[number,number];
  setCoordinates(value?:[number,number]){this.coordinates=value;this.lastMinute=-1}
  garden(){
    const p=this.organizedEnvironment?.nearestGarden(this.camera.position);
    if(!p)return false;
    this.camera.position.set(p.x-6,3.6,p.z-5);
    this.camera.setTarget(p.add(new Vector3(0,0.64,0)));
    return true;
  }
  hardware(){
    this.camera.position.set(4,79,-145);
    this.camera.setTarget(new Vector3(0,5,-25));
  }
  private campus:Campus;
  private car:Mesh;
  private speed=0;
  private spin=0;
  private indoor=false;
  private transitions=new Map<string,{actor:ReturnType<typeof figure>;t:number;exit:boolean;build:boolean;remove:boolean;body:Mesh}>();
  private sampled=false;
  private flight?:{start:Vector3;end:Vector3;target:Vector3;t:number};
  private crew:ReturnType<typeof figure>[]=[];
  get plan(){return this.organizedPlan}
  directions(id:string){return this.organizedPlan?this.fleet.directions(this.car.isVisible?this.car.position:this.eye,id,this.organizedPlan):[]}
  get eye(){return this.camera.position}
  get driving(){return this.car.isVisible}
  enter(){
    this.indoor=true;
    this.camera.position.set(0,2301.9,-6);
    this.camera.setTarget(new Vector3(0,2301.4,2));
  }
  drive(){
    this.speed=0;
    this.car.position.set(1.4,0.15,-70);
    this.car.rotation.y=0;
    this.car.isVisible=true;
    this.canvas.focus();
  }
  visit(x:number,z:number){
    this.camera.position.set(x+12,25,z-34);
    this.camera.setTarget(new Vector3(x,5,z));
  }
  private change(id:string,body:Mesh,exit:boolean,build=false){
    const old=this.transitions.get(id);
    if(this.reducedMotion || old?.build || this.transitions.size>=20)return;
    old?.actor.mesh.dispose();
    const actor=figure(this.scene,this.trimPaint,id,1729+id.length,build?"Builder":"Employee");
    actor.mesh.metadata={appId:id};
    if(build && !exit)body.scaling.y=0.01;
    this.transitions.set(id,{actor,body,exit,build,remove:exit&&build,t:0});
  }
  private animateChanges(dt:number){
    for(const [id,event] of this.transitions){
      const {body,actor,build,exit,remove}=event;
      event.t+=dt;
      const f=this.reducedMotion?1:Math.min(1,event.t/(build?6:3));
      const {x,z}=body.position;
      const a=body.rotation.y;
      const extent=body.getBoundingInfo().boundingBox.extendSize;
      const r=extent.z+0.42+(build?2:5*(exit?f:1-f));
      actor.mesh.position.set(x+r*Math.sin(a),0.13,z+r*Math.cos(a));
      actor.mesh.rotation.y=a+(exit?0:Math.PI);
      actor.animate(event.t*7);
      if(build){
        body.scaling.y=Math.max(0.01,remove?1-f:f);
        body.position.y=extent.y*body.scaling.y;
        for(const m of this.buildingDetails.get(id)??[])m.scaling.y=body.scaling.y;
      }
      if(f>=1){actor.mesh.dispose();if(remove)body.dispose();this.transitions.delete(id);}
    }
  }
  private readonly crowd:Crowd;
  private personFocus:string|null=null;
  private orbitAngle:number|null=null;
  private readonly trimPaint:StandardMaterial;
  inspect:(target:string|Trip)=>void=()=>{};
  private readonly fleet: Fleet;
  private readonly windows = new Map<string,DynamicTexture>();
  private cycleTime = 0;
  private home: Vector3 | null = null;
  private lastSky = -1;
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly camera: FreeCamera;
  private readonly glow: GlowLayer;
  private readonly instrumentation: SceneInstrumentation;
  private readonly directional: DirectionalLight;
  private ground!: Mesh;
  private shadowGenerator: ShadowGenerator | null = null;
  private readonly buildings = new Map<string, Mesh>();
  private readonly appCategories = new Map<string, string>();
  private readonly busy = new Set<string>();
  private readonly activeIds = new Set<string>();
  private readonly materials = new Map<string, StandardMaterial>();
  private readonly buildingDetails = new Map<string, Mesh[]>();
  private organizedEnvironment: OrganizedEnvironment | null;
  private organizedPlan: OrganizedCityPlan | null;
  private selectedId: string | null = null;
  private paused = false;
  private reducedMotion = false;
  private walkKeys=new Map<string,{held:boolean;until:number}>();
  private cameraMode: CameraMode = "fly";
  private tourActive = false;
  private tourStartedAt = 0;
  private pulse = 0;
  private lastStatsAt = 0;
  private lastRenderedAt = 0;
  private readonly frameDurations: number[] = [];
  private glowBaseIntensity = 0.65;
  private quality: QualityMode = "balanced";
  private renderScaleMode: RenderScaleMode = "auto";
  private frameRateMode: FrameRateMode = "display";
  private renderScalePercent = 83;
  private readonly frameLimiter = new FrameLimiter();
  private readonly renderScaleGovernor = new AdaptiveRenderScaleGovernor();
  backdrop=false;
  private readonly renderFrame = () => {
    const now = performance.now();
    const cap = this.backdrop?30:this.frameRateMode === "display"
      ? null
      : frameRateCap(this.frameRateMode, this.displayRefreshRate);
    if (this.frameLimiter.shouldRender(now, cap)) this.render(now);
  };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onSelect: (id: string | null) => void,
    private readonly onStats: (stats: CityRenderStats) => void,
    private readonly onTourChange: (active: boolean) => void,
    organizedPlan: OrganizedCityPlan | null = null,
    private readonly displayRefreshRate = 60,
  ) {
    this.organizedPlan = organizedPlan;
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
      powerPreference: "high-performance",
    });
    this.scene = new Scene(this.engine);
    this.scene.clearColor = Color4.FromHexString("#02050cff");
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.0045;
    this.scene.fogColor = Color3.FromHexString("#050b17");
    this.scene.collisionsEnabled = true;
    this.scene.gravity = new Vector3(0, -0.2, 0);
    this.instrumentation = new SceneInstrumentation(this.scene);
    this.instrumentation.captureFrameTime = true;

    this.camera = new FreeCamera("free-fly", new Vector3(0, 48, -78), this.scene);
    this.camera.setTarget(new Vector3(0, 8, 0));
    this.camera.speed = 2.2;
    this.camera.angularSensibility = 3400;
    this.camera.minZ = 0.2;
    this.camera.maxZ = organizedPlan ? 1800 : 700;
    this.camera.fov = organizedPlan ? 0.95 : this.camera.fov;
    this.camera.ellipsoid = new Vector3(0.45, 0.9, 0.45);
    this.camera.keysUpward.push(69);this.camera.keysDownward.push(81);
    this.camera.keysUp.push(87);
    this.camera.keysDown.push(83);
    this.camera.keysLeft.push(65);
    this.camera.keysRight.push(68);
    this.camera.attachControl(canvas, true);

    const ambient = new HemisphericLight("ambient", new Vector3(0.1, 1, 0), this.scene);
    ambient.intensity = 0.55;
    ambient.diffuse = Color3.FromHexString("#8bb7ff");
    ambient.groundColor = Color3.FromHexString("#080316");
    this.directional = new DirectionalLight("city-directional", new Vector3(-0.45, -1, 0.35), this.scene);
    this.directional.position.set(45, 90, -35);
    this.directional.diffuse = Color3.FromHexString("#88a9dd");
    this.directional.intensity = 0.22;

    this.glow = new GlowLayer("city-glow", this.scene, { blurKernelSize: 24 });
    this.glow.intensity = 0.65;
    this.fleet = new Fleet(this.scene);
    this.crowd = new Crowd(this.scene,mesh=>{
      this.glow.addExcludedMesh(mesh);
      mesh.onDisposeObservable.addOnce(()=>this.glow.removeExcludedMesh(mesh));
    });
    this.trimPaint=new StandardMaterial("brushed metal and glazing",this.scene);
    this.trimPaint.emissiveColor=new Color3(0.32,0.32,0.32);
    this.trimPaint.specularColor=new Color3(0.12,0.12,0.12);
    this.trimPaint.backFaceCulling=false;
    this.car=model(this.scene,"car",this.trimPaint);this.fleet.player=this.car;
    this.campus=new Campus(this.scene);
    for(const m of this.scene.meshes)if(m instanceof Mesh && m.material?.name==="civic")this.glow.addExcludedMesh(m);
    this.createGround(organizedPlan);
    this.organizedEnvironment = organizedPlan
      ? new OrganizedEnvironment(this.scene, organizedPlan)
      : null;
    this.createCore(organizedPlan);
    this.createTerminals();
    for(const [i,text] of ["POWER","RAM","GPU","DISK","RADIO","RECYCLE"].entries()){
      const sign=MeshBuilder.CreatePlane(text,{width:21,height:5},this.scene);
      sign.position.set(-75+i*30,26,-27);sign.billboardMode=Mesh.BILLBOARDMODE_ALL;
      const mat=new StandardMaterial(text,this.scene);
      const tex=new DynamicTexture(text,{width:512,height:128},this.scene,false);
      tex.drawText(text,null,88,"bold 80px Arial","#8bffeb","#0c2138",true);
      mat.emissiveTexture=tex;mat.disableLighting=true;sign.material=mat;sign.isPickable=false;
    }
    this.createLandmarks(organizedPlan);

    // Remember the object under the pointer before it moves on the next frame.
    let pressed:Trip|string|null=null;
    this.scene.onPointerObservable.add((event) => {
      if(event.type!==PointerEventTypes.POINTERDOWN && event.type!==PointerEventTypes.POINTERTAP) return;
      const target=event.pickInfo?.pickedMesh?.metadata;
      if(event.type===PointerEventTypes.POINTERDOWN){
        pressed=target?.trip ?? target?.person ?? null;
        return;
      }
      if(event.type!==PointerEventTypes.POINTERTAP) return;
      const hit=pressed ?? target?.trip ?? target?.person;
      pressed=null;
      if(hit){this.inspect(hit);return;}
      const id=target?.appId;
      this.select(typeof id === "string" ? id : null);
    });

    canvas.addEventListener("pointerdown", () => this.stopTour());
    canvas.addEventListener("wheel", () => this.stopTour());
    window.addEventListener("keydown", () => this.stopTour());
    // Short taps can start and finish between two WebView animation frames.
    const movement:Record<string,string>={KeyW:"w",KeyA:"a",KeyS:"s",KeyD:"d",
      ArrowUp:"w",ArrowDown:"s",ArrowLeft:"a",ArrowRight:"d"};
    const walkKey=(e:KeyboardEvent)=>movement[e.code] || movement[e.key] ||
      ({w:"w",s:"s",a:"a",d:"d"} as Record<string,string>)[e.key.toLowerCase()];
    window.addEventListener("keydown",e=>{
      const key=walkKey(e);
      if(!key || (this.cameraMode!=="walk" && !this.driving) || e.ctrlKey || e.altKey || e.metaKey ||
        (e.target instanceof HTMLElement && e.target.matches("input,select,textarea,[contenteditable]"))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if(!e.repeat) this.walkKeys.set(key,{held:true,until:performance.now()+130});
    },true);
    window.addEventListener("keyup",e=>{
      const entry=this.walkKeys.get(walkKey(e));
      if(entry) entry.held=false;
    },true);
    window.addEventListener("blur",()=>this.walkKeys.clear());
    canvas.addEventListener("blur",()=>this.walkKeys.clear());

    window.addEventListener("resize", () => this.applyRenderScale());
    this.engine.runRenderLoop(this.renderFrame);
  }

  setApps(apps: CityApp[], layout: Record<string, BuildingLayout>): void {
    const incoming = new Set(apps.map((app) => app.id));
    const populated=this.buildings.size>0;
    for (const [id,previous] of this.buildings) {
      if (incoming.has(id)) continue;
      if(!this.reducedMotion && this.transitions.size<20 && !this.transitions.has(id)){
        const ghost=previous.clone("demolition");ghost.isPickable=false;
        this.change(id,ghost,true,true);
      }
      this.disposeBuilding(id);
      this.appCategories.delete(id);
      this.activeIds.delete(id);
      if (this.selectedId === id) this.select(null);
    }
    if(!populated)this.activeIds.clear();

    for (const app of apps) {
      const position = layout[app.id];
      if (!position) continue;
      const signature = JSON.stringify(position);
      const existing = this.buildings.get(app.id);
      if (!existing || existing.metadata?.layoutSignature !== signature) {
        if (existing) this.disposeBuilding(app.id);
        let mesh: Mesh;
        try {
          mesh = this.createBuilding(app, position, signature);
        } catch (error) {
          console.error(`[AI City] Building ${app.id} used the safe fallback.`, error);
          for (const name of [`building-${app.id}`, `building-roof-${app.id}`, `building-entrance-${app.id}`]) {
            this.scene.getMeshByName(name)?.dispose();
          }
          this.buildingDetails.get(app.id)?.forEach((detail) => detail.dispose());
          this.buildingDetails.delete(app.id);
          mesh = this.createFallbackBuilding(app, position, signature);
        }
        this.buildings.set(app.id, mesh);
        if(populated && !existing)this.change(app.id,mesh,false,true);
      }
      this.appCategories.set(app.id, app.category);
      if (app.active) this.activeIds.add(app.id);
    }
    if (!this.home && this.organizedPlan && apps.length) {
      const occupied=this.organizedPlan.blocks.filter(b=>b.plotIds.some(id=>
        this.organizedPlan!.plots.find(p=>p.plotId===id)?.occupied));
      const block=occupied.sort((a,b)=>Math.hypot(a.position.x,a.position.z)-Math.hypot(b.position.x,b.position.z))[0];
      if (block) {
        this.home = new Vector3(block.position.x,9,block.position.z);
        if (!this.tourActive && this.cameraMode === "fly") this.setCameraMode("fly");
      }
    }
    this.updateBuildingDetail();
    this.updateMaterials();
  }

  setOrganizedPlan(plan: OrganizedCityPlan): void {
    if (!this.organizedEnvironment) throw new Error("The organized renderer is not active.");
    this.following=null;
    this.fleet.reset(plan);
    this.crowd.reset(plan);
    if(this.organizedPlan?.roads.length!==plan.roads.length) {
      this.organizedEnvironment.dispose();
      this.organizedEnvironment=new OrganizedEnvironment(this.scene,plan);
      this.organizedEnvironment.setQuality(this.quality,this.camera.position);
      this.home=null;
    } else this.organizedEnvironment.updatePlan(plan, this.camera.position);
    this.organizedPlan = plan;
  }

  syncPeople(rows:RunningProcess[]):void {
    this.crowd.sync(rows);
  }

  visitPerson(key:string):void{
    this.stopTour();
    this.personFocus=key;
    this.orbitAngle=null;
  }

  private layer:Layer="city";
  private usage=new Map<string,{active:boolean;memory?:number;cpu?:number}>();
  setLayer(mode:Layer){
    this.layer=mode;
    this.updateMaterials();
  }
  clearTrips(){
    this.following=null;
    this.fleet.clear();
    this.sampled=false;
  }
  updateActivity(updates: Array<{ id: string; active: boolean; cpu?: number;memory?:number }>): void {
    this.usage.clear();
    this.busy.clear();
    for (const update of updates) {
      this.usage.set(update.id,update);
      const body=this.buildings.get(update.id);
      if(this.sampled && body && this.activeIds.has(update.id)!==update.active)this.change(update.id,body,!update.active);
      if (update.active && (update.cpu ?? 0) >= 5) this.busy.add(update.id);
      if (update.active) this.activeIds.add(update.id);
      else this.activeIds.delete(update.id);
    }
    this.sampled=true;
    this.updateMaterials();
  }

  select(id: string | null, focus = false): void {
    this.stopTour();
    if (id && !this.buildings.has(id)) id = null;
    this.selectedId = id;
    this.updateMaterials();
    if(id && focus && this.driving){this.car.isVisible=false;this.fleet.motors.hide(this.car)}
    if (id && focus && this.cameraMode === "fly") this.focus(id);
    this.onSelect(id);
  }

  setQuality(mode: QualityMode): void {
    const profile = RENDER_QUALITY_PROFILES[mode];
    this.quality = mode;
    this.applyRenderScale();
    this.glow.isEnabled = profile.glowEnabled;
    this.glow.blurKernelSize = profile.glowKernel;
    this.glowBaseIntensity = profile.glowIntensity;
    this.glow.intensity = profile.glowIntensity;
    this.scene.fogDensity = Math.min(0.00065, profile.fogDensity);
    this.organizedEnvironment?.setQuality(mode, this.camera.position);
    this.updateBuildingDetail();
    this.configureShadows(mode);
  }

  overview(): void {
    this.stopTour();
    const bounds = this.organizedPlan?.bounds;
    const aspect = this.engine.getRenderWidth()/Math.max(1,this.engine.getRenderHeight());
    const altitude = Math.max(bounds?.halfDepth ?? 250,(bounds?.halfWidth ?? 600)/aspect) / Math.tan(this.camera.fov/2);
    this.camera.position.set(0,altitude*1.08,-0.1);
    this.camera.setTarget(Vector3.Zero());
  }

  private following:Trip|null=null;

  private alerts=new Set<string>();
  dispatch(sample: Traffic, updates:Source[]):Trip[] {
    this.alerts=new Set(sample.alerts);this.updateMaterials();
    if(sample.station)this.campus.sample(sample.station);
    if(sample.patrol?.includes("servicing") && !this.crew.length){
      for(let i=0;i<3;i++){
        const actor=figure(this.scene,this.trimPaint,"",1740+i,"Maintenance");
        actor.mesh.isPickable=false;actor.mesh.position.set(15+1.7*i,0.13,16);
        this.crew.push(actor);
      }
    }else if(!sample.patrol?.includes("servicing")){
      this.crew.splice(0).forEach(a=>a.mesh.dispose());
    }
    if (!this.organizedPlan || this.reducedMotion || this.paused) return [];
    this.fleet.dispatch(sample,updates,this.quality==="eco"?5:this.quality==="balanced"?12:22,this.selectedId);
    return this.fleet.moving;
  }

  follow(trip:Trip|null):void {
    this.stopTour();
    this.following=trip;
    if (!trip) {
      this.camera.position.set(0,68,-102);
      this.camera.setTarget(new Vector3(0,12,21));
    }
  }

  private lastMinute=-1;
  private localSun=0;
  private lighting(dt: number): void {
    if (!this.reducedMotion && this.sky === "cycle") this.cycleTime += dt;
    const minute=Math.floor(Date.now()/60000);
    if(this.lastMinute!==minute){
      this.localSun=solarLight(new Date(),this.coordinates);
      this.lastMinute=minute;
    }
    const local=this.localSun;
    const day = this.sky==="local"?local:this.sky === "day" ? 1 : this.sky === "night" ? 0 :
      (1 - Math.cos(this.cycleTime * Math.PI / 180)) / 2;
    if(this.indoor){this.directional.intensity=0.38;this.lastSky=-1;return}
    if (Math.abs(day-this.lastSky)<0.002) return;
    this.lastSky = day;
    const dusk = 4 * day * (1-day);
    this.scene.clearColor.set(0.012+0.37*day+0.24*dusk,0.024+0.65*day,0.067+0.82*day,1);
    this.scene.fogColor.set(this.scene.clearColor.r,this.scene.clearColor.g,this.scene.clearColor.b);
    this.directional.intensity = 0.25 + day*1.25;
    this.directional.diffuse.set(0.55+0.45*day+0.25*dusk,0.69+0.26*day,0.94-0.24*dusk);
    this.organizedEnvironment?.setDaylight(day);
  }

  setRenderScale(mode: RenderScaleMode): void {
    this.renderScaleMode = mode;
    this.renderScaleGovernor.reset();
    this.applyRenderScale();
  }

  setFrameRate(mode: FrameRateMode): void {
    this.frameRateMode = mode;
    this.frameLimiter.reset();
    this.frameDurations.length = 0;
    this.lastRenderedAt = 0;
  }

  adaptRenderScale(fps: number): boolean {
    if (this.renderScaleMode !== "auto") return false;
    const selectedCap = frameRateCap(this.frameRateMode, this.displayRefreshRate);
    const targetFps = Math.min(60, selectedCap ?? 60);
    const level = this.renderScaleGovernor.sample(fps, targetFps);
    if (level === null) return false;
    this.applyRenderScale();
    console.info(`[AI City] Auto render scale level ${level}; average ${fps} FPS.`);
    return true;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) this.stopTour();
  }

  walkStep(key:string):void{
    this.canvas.focus({preventScroll:true});
    this.walkKeys.set(key,{held:false,until:performance.now()+300});
  }

  setCameraMode(mode: CameraMode): void {
    this.stopTour();
    this.walkKeys.clear();
    this.indoor=false;this.car.isVisible=false;this.fleet.motors.hide(this.car);
    this.cameraMode = mode;
    const walking = mode === "walk";
    this.camera.cameraDirection.setAll(0);
    this.camera.cameraRotation.setAll(0);
    // Streets are flat. Clamp eye height instead of integrating gravity into the ground.
    this.camera.applyGravity = false;
    this.camera.checkCollisions = walking;
    this.camera.speed = walking ? 0.75 : 2.2;
    if (walking) {
      this.canvas.focus({preventScroll:true});
      if (this.home) {
        this.camera.position.set(this.home.x - 16, 2.2, this.home.z - 21);
        this.camera.setTarget(new Vector3(this.home.x, 5, this.home.z - 16));
        return;
      }
      this.camera.position.set(0, 2.2, this.organizedPlan ? -80 : -45);
      this.camera.setTarget(new Vector3(0, 2.2, this.organizedPlan ? -45 : -20));
    } else {
      if (this.home) {
        this.camera.position.copyFrom(this.home).addInPlace(new Vector3(33,32,-49));
        this.camera.setTarget(this.home);
      } else if (this.organizedPlan) {
        this.camera.position.set(0, 290, -420);
        this.camera.setTarget(new Vector3(0, 8, -90));
      } else {
        this.camera.position.set(0, 48, -78);
        this.camera.setTarget(new Vector3(0, 8, 0));
      }
    }
  }

  startTour(): boolean {
    if (this.reducedMotion) return false;
    this.setCameraMode("fly");
    this.canvas.focus({preventScroll:true});
    this.tourActive = true;
    this.tourStartedAt = performance.now();
    this.onTourChange(true);
    return true;
  }

  stopTour(): void {
    this.flight=undefined;
    this.personFocus=null;
    this.following=null;
    if (!this.tourActive) return;
    this.tourActive = false;
    this.onTourChange(false);
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) this.engine.stopRenderLoop(this.renderFrame);
    else {
      this.frameLimiter.reset();
      this.lastRenderedAt = 0;
      this.engine.runRenderLoop(this.renderFrame);
    }
  }

  private applyRenderScale(): void {
    const resolved = resolveRenderScale(
      this.renderScaleMode,
      this.quality,
      this.canvas.clientWidth,
      this.canvas.clientHeight,
      window.devicePixelRatio,
      this.renderScaleGovernor.currentLevel(),
    );
    this.renderScalePercent = resolved.percent;
    this.engine.setHardwareScalingLevel(resolved.hardwareScaling);
    this.engine.resize();
  }

  private createGround(plan: OrganizedCityPlan | null): void {
    const width = plan ? plan.bounds.halfWidth * 2 + 40 : 360;
    const depth = plan ? plan.bounds.halfDepth * 2 + 40 : 360;
    const ground = MeshBuilder.CreateGround("ground", { width, height: depth }, this.scene);
    this.ground = ground;
    const material = new StandardMaterial("ground-material", this.scene);
    material.diffuseColor = Color3.FromHexString("#060b14");
    material.specularColor = Color3.FromHexString("#071c32");
    ground.material = material;
    ground.isPickable = false;
    ground.checkCollisions = true;

    const halfWidth = width / 2 - 1;
    const halfDepth = depth / 2 - 1;
    for (const [name, x, z, boundaryWidth, boundaryDepth] of [
      ["north", 0, halfDepth, width, 2],
      ["south", 0, -halfDepth, width, 2],
      ["east", halfWidth, 0, 2, depth],
      ["west", -halfWidth, 0, 2, depth],
    ] as const) {
      const boundary = MeshBuilder.CreateBox(
        `boundary-${name}`,
        { width: boundaryWidth, height: 10, depth: boundaryDepth },
        this.scene,
      );
      boundary.position.set(x, 5, z);
      boundary.isVisible = false;
      boundary.isPickable = false;
      boundary.checkCollisions = true;
    }

    if (plan) return;

    const roadMaterial = new StandardMaterial("road-material", this.scene);
    roadMaterial.diffuseColor = Color3.FromHexString("#07111e");
    roadMaterial.emissiveColor = Color3.FromHexString("#031a2a");
    const laneMaterial = new StandardMaterial("lane-material", this.scene);
    laneMaterial.emissiveColor = Color3.FromHexString("#075774");
    for (const [index, road] of districtRoads().entries()) {
      const surface = MeshBuilder.CreateBox(
        `road-${index}-${road.district}`,
        { width: road.width, height: 0.05, depth: road.depth },
        this.scene,
      );
      surface.position.set(road.x, 0.03, road.z);
      surface.material = roadMaterial;
      surface.isPickable = false;

      const horizontal = road.width > road.depth;
      const lane = MeshBuilder.CreateBox(
        `lane-${index}-${road.district}`,
        {
          width: horizontal ? road.width : 0.08,
          height: 0.02,
          depth: horizontal ? 0.08 : road.depth,
        },
        this.scene,
      );
      lane.position.set(road.x, 0.065, road.z);
      lane.material = laneMaterial;
      lane.isPickable = false;
    }
  }

  private createTerminals():void {
    for(const [x,label,color] of [[-60,"INTERNET","#49d7ff"],[60,"DOWNLOADS","#ffb457"],[18,"SYSTEM","#54ecba"]] as const) {
      const mat=new StandardMaterial(label,this.scene);
      mat.diffuseColor=Color3.FromHexString("#28455e");
      mat.emissiveColor=Color3.FromHexString(color).scale(0.36);
      const ramp=MeshBuilder.CreateBox("terminal-access",{width:x===18?14:4,depth:x===18?4:15,height:0.12},this.scene);
      ramp.position.set(x===18?7:x,0.06,x===18?23:7.5);
      ramp.material=mat;
      if(x!==18) {
        for(let i=0;i<4;i++) {
          const floor=MeshBuilder.CreateBox(label,{width:22-i*2,height:3,depth:13},this.scene);
          floor.position.set(x,1.5+i*3.25,21);
          floor.material=this.material(x<0?"Development":"Productivity","active");
          floor.checkCollisions=true;
          const rim=MeshBuilder.CreateBox("rim",{width:23-i*2,height:0.3,depth:14},this.scene);
          rim.position.set(x,3.1+i*3.25,21);
          rim.material=mat;
        }
      }
      const sign=MeshBuilder.CreatePlane(label,{width:22,height:5,sideOrientation:Mesh.DOUBLESIDE},this.scene);
      sign.position.set(x,x===18?29:17,21);
      sign.billboardMode=Mesh.BILLBOARDMODE_Y;
      sign.isPickable=false;
      const tex=new DynamicTexture(label,{width:512,height:128},this.scene,false);
      tex.drawText(label,null,86,"bold 66px Arial",color,"#09162a",true);
      const ink=new StandardMaterial(label+" sign",this.scene);
      ink.emissiveTexture=tex;
      ink.disableLighting=true;
      sign.material=ink;
    }
  }

  private createCore(plan: OrganizedCityPlan | null): void {
    const core = MeshBuilder.CreateCylinder(
      "system-core",
      { height: 25, diameterTop: 5, diameterBottom: 11, tessellation: 8 },
      this.scene,
    );
    core.position.set(plan ? 18 : 0, 12.5, plan ? 23 : 0);
    core.isPickable = false;
    const material = new StandardMaterial("core-material", this.scene);
    material.diffuseColor = Color3.FromHexString("#071728");
    material.emissiveColor = Color3.FromHexString("#05728d");
    material.specularColor = Color3.FromHexString("#42e8ff");
    core.material = material;
  }

  private createLandmarks(plan: OrganizedCityPlan | null): void {
    const arena = LANDMARKS.find((item) => item.kind === "arena")!;
    const arenaPlot = plan?.plots.find((plot) =>
      plot.districtId === "Gaming" && plot.allowedBuildingTypes.includes("landmark"));
    const arenaX = arenaPlot?.position.x ?? arena.x;
    const arenaZ = arenaPlot?.position.z ?? arena.z;
    const arenaMaterial = new StandardMaterial("neon-arena-material", this.scene);
    arenaMaterial.diffuseColor = Color3.FromHexString("#23051f");
    arenaMaterial.emissiveColor = Color3.FromHexString("#d916b5");
    arenaMaterial.specularColor = Color3.FromHexString("#ff8bea");
    const arenaBase = MeshBuilder.CreateCylinder(
      arena.id,
      { height: 1, diameter: 19, tessellation: 12 },
      this.scene,
    );
    arenaBase.position.set(arenaX, 0.5, arenaZ);
    arenaBase.material = arenaMaterial;
    arenaBase.checkCollisions = true;
    for (const [index, [x, z]] of [[-6, -6], [6, -6], [-6, 6], [6, 6]].entries()) {
      const pylon = MeshBuilder.CreateCylinder(
        `${arena.id}-pylon-${index}`,
        { height: 13, diameterTop: 0.7, diameterBottom: 1.6, tessellation: 6 },
        this.scene,
      );
      pylon.position.set(arenaX + x, 7, arenaZ + z);
      pylon.material = arenaMaterial;
      pylon.checkCollisions = true;
    }
    const halo = MeshBuilder.CreateTorus(
      `${arena.id}-halo`,
      { diameter: 17, thickness: 0.65, tessellation: 24 },
      this.scene,
    );
    halo.position.set(arenaX, 14, arenaZ);
    halo.material = arenaMaterial;

    const spire = LANDMARKS.find((item) => item.kind === "spire")!;
    const spirePlot = plan?.plots.find((plot) =>
      plot.districtId === "Development" && plot.allowedBuildingTypes.includes("landmark"));
    const spireX = spirePlot?.position.x ?? spire.x;
    const spireZ = spirePlot?.position.z ?? spire.z;
    const spireMaterial = new StandardMaterial("code-spire-material", this.scene);
    spireMaterial.diffuseColor = Color3.FromHexString("#041d29");
    spireMaterial.emissiveColor = Color3.FromHexString("#08a8c9");
    spireMaterial.specularColor = Color3.FromHexString("#8cf1ff");
    const spireBase = MeshBuilder.CreateBox(
      spire.id,
      { width: 16, height: 1, depth: 16 },
      this.scene,
    );
    spireBase.position.set(spireX, 0.5, spireZ);
    spireBase.material = spireMaterial;
    spireBase.checkCollisions = true;
    for (let level = 0; level < 5; level += 1) {
      const block = MeshBuilder.CreateBox(
        `${spire.id}-level-${level}`,
        { width: 10 - level, height: 3, depth: 10 - level },
        this.scene,
      );
      block.position.set(spireX + (level % 2 ? 0.8 : -0.8), 2.5 + level * 3, spireZ);
      block.rotation.y = level * 0.22;
      block.material = spireMaterial;
      block.checkCollisions = true;
    }
    const antenna = MeshBuilder.CreateCylinder(
      `${spire.id}-antenna`,
      { height: 8, diameterTop: 0.2, diameterBottom: 1.2, tessellation: 6 },
      this.scene,
    );
    antenna.position.set(spireX, 19, spireZ);
    antenna.material = spireMaterial;
  }

  private createBuilding(app: CityApp, layout: BuildingLayout, signature: string): Mesh {
    const {mesh,detail}=tower(this.scene,app.id,app.category,layout);
    mesh.metadata={appId:app.id,layoutSignature:signature};
    mesh.checkCollisions=true;
    detail.material=this.trimPaint;
    this.buildingDetails.set(app.id,[detail]);
    this.shadowGenerator?.addShadowCaster(mesh);
    return mesh;
  }

  private createFallbackBuilding(app: CityApp, layout: BuildingLayout, signature: string): Mesh {
    const mesh = MeshBuilder.CreateBox(
      `building-fallback-${app.id}`,
      {
        width: Math.max(2.5, Math.min(layout.width || 4, 7)),
        height: Math.max(5, Math.min(layout.height || 8, 18)),
        depth: Math.max(2.5, Math.min(layout.depth || 4, 9)),
      },
      this.scene,
    );
    mesh.position.set(layout.x || 0, mesh.getBoundingInfo().boundingBox.extendSize.y, layout.z || 0);
    mesh.rotation.y = Number.isFinite(layout.rotation) ? layout.rotation : 0;
    mesh.metadata = { appId: app.id, layoutSignature: signature, fallback: true };
    mesh.material = this.material("Other", "idle");
    mesh.checkCollisions = true;
    this.shadowGenerator?.addShadowCaster(mesh);
    return mesh;
  }

  private updateBuildingDetail(): void {
    const detail = RENDER_QUALITY_PROFILES[this.quality].buildingDetail;
    for (const [id, details] of this.buildingDetails) {
      const building = this.buildings.get(id);
      const distance = building
        ? Vector3.DistanceSquared(building.position, this.camera.position)
        : Number.POSITIVE_INFINITY;
      const range=detail==="high"?360:detail==="low"?105:215;
      details[0]?.setEnabled(distance<range**2 || id===this.selectedId);
    }
  }

  private configureShadows(mode: QualityMode): void {
    this.shadowGenerator?.dispose();
    this.shadowGenerator = null;
    this.ground.receiveShadows = false;
    const profile = RENDER_QUALITY_PROFILES[mode];
    if (!profile.shadowEnabled) return;
    const generator = new ShadowGenerator(profile.shadowMapSize, this.directional);
    generator.useBlurExponentialShadowMap = true;
    generator.blurKernel = 12;
    for (const mesh of this.buildings.values()) generator.addShadowCaster(mesh);
    this.ground.receiveShadows = true;
    this.shadowGenerator = generator;
  }

  private disposeBuilding(id: string): void {
    const building = this.buildings.get(id);
    if (building) this.shadowGenerator?.removeShadowCaster(building);
    building?.dispose();
    this.buildings.delete(id);
    this.buildingDetails.get(id)?.forEach((mesh) => mesh.dispose());
    this.buildingDetails.delete(id);
  }

  private facade(active: boolean): DynamicTexture {
    const key = active ? "lit" : "dark";
    const cached = this.windows.get(key);
    if (cached) return cached;
    const texture = new DynamicTexture(key,{width:128,height:256},this.scene,true);
    texture.wrapU=Texture.WRAP_ADDRESSMODE;
    const ctx = texture.getContext();
    ctx.fillStyle = "#091526";
    ctx.fillRect(0,0,128,256);
    for (let row=0; row<16; row++) {
      for (let col=0; col<8; col++) {
        const seed = (row*37 + col*17 + row*col*13)%23;
        ctx.fillStyle = active && seed<17 ? seed<5 ? "#ffdaa0" : "#c6f5ff"
          : seed<6 ? "#557799" : "#294967";
        ctx.fillRect(col*16+2,row*16+2,13,10);
      }
      ctx.fillStyle = row%4 === 0 ? "#8397b4" : "#1a2e46";
      ctx.fillRect(0,row*16+13,128,2);
    }
    texture.update();
    this.windows.set(key,texture);
    return texture;
  }

  private material(category: string, state: "idle" | "active" | "busy" | "selected"): StandardMaterial {
    const key = `${category}:${state}`;
    const existing = this.materials.get(key);
    if (existing) return existing;

    const color = COLORS[category] ?? COLORS.Other;
    const organized = this.organizedPlan !== null;
    const emissiveScale = organized
      ? state === "idle" ? 0.06 : state === "active" ? 0.19 : 0.33
      : state === "idle" ? 0.08 : state === "active" ? 0.8 : 1.15;
    const material = new StandardMaterial(key, this.scene);
    material.diffuseColor = color.scale(state === "idle" ? 0.14 : organized ? 0.22 : 0.35);
    material.emissiveColor = color.scale(emissiveScale);
    material.specularColor = color.scale(0.75);
    if (organized) {
      material.diffuseTexture = this.facade(state !== "idle");
      material.emissiveTexture = material.diffuseTexture;
      material.diffuseColor = new Color3(0.49,0.55,0.62);
      material.emissiveColor = color.scale(emissiveScale).add(Color3.White().scale(
        state === "idle" ? 0.12 : state === "active" ? 0.26 : state === "busy" ? 0.51 : 0.37));
    } else if (state === "idle") material.alpha = 0.88;
    this.materials.set(key, material);
    return material;
  }

  private heatMaterial(level:number){
    const key="load-"+level;
    const existing=this.materials.get(key);
    if(existing)return existing;
    const tint=Color3.FromHexString(["#23374f","#32c7ff","#19ebbe","#f2d669","#ff8049","#fb325d"][level]);
    const m=new StandardMaterial(key,this.scene);
    m.diffuseColor=tint.scale(0.38);
    m.emissiveColor=tint.scale(level?0.6:0.24);
    m.specularColor=Color3.Black();
    if(this.organizedPlan)m.emissiveTexture=this.facade(level>0);
    this.materials.set(key,m);
    return m;
  }
  private updateMaterials(): void {
    for (const [id, mesh] of this.buildings) {
      const state = id === this.selectedId ? "selected" : this.busy.has(id) ? "busy" : this.activeIds.has(id) ? "active" : "idle";
      mesh.material = this.layer==="city"&&this.alerts.has(id)?this.heatMaterial(5):this.layer==="city"?this.material(this.appCategories.get(id) ?? "Other", state):this.heatMaterial(intensity(this.layer,this.usage.get(id)??{active:false}));
      const selectedScale = state === "selected" && !this.organizedPlan ? 1.18 : 1;
      mesh.scaling.x = selectedScale;
      mesh.scaling.z = selectedScale;
    }
  }

  private focus(id: string): void {
    const mesh = this.buildings.get(id);
    if (!mesh) return;
    const height = mesh.getBoundingInfo().boundingBox.extendSizeWorld.y * 2;
    const target = mesh.position.clone();
    const end=target.add(new Vector3(11,Math.max(8,height*0.52),-Math.max(21,height*1.32)));
    if(!this.reducedMotion && Vector3.Distance(this.camera.position,end)>60){
      this.flight={start:this.camera.position.clone(),end,target,t:0};
    }else{this.camera.position.copyFrom(end);this.camera.setTarget(target);}
  }

  private lastLabelTime=0;
  private labels=new Map<string,HTMLSpanElement>();

  setNames(apps:{id:string;name:string}[]):void {
    const layer=document.getElementById("building-labels")!;
    layer.replaceChildren();
    this.labels.clear();
    for(const app of apps){
      const tag=document.createElement("span");
      tag.textContent=app.name;
      tag.hidden=true;
      layer.append(tag);
      this.labels.set(app.id,tag);
    }
  }

  private positionLabels():void {
    const layer=document.getElementById("building-labels")!;
    layer.hidden=!!this.personFocus || this.indoor;
    if(layer.hidden)return;
    const width=this.canvas.clientWidth,height=this.canvas.clientHeight;
    const viewport=this.camera.viewport.toGlobal(width,height);
    const blocked:{x:number; y:number}[]=[];
    const eye=this.camera.position;
    const candidates=[...this.buildings].filter(([id])=>this.labels.has(id));
    for(const tag of this.labels.values()) tag.hidden=true;
    const priority=([id,m]:[string,Mesh])=>id===this.selectedId?-1:Vector3.DistanceSquared(eye,m.position);
    candidates.sort((a,b)=>priority(a)-priority(b));
    for(const [id,m] of candidates){
      const roof=new Vector3(m.position.x,m.position.y*2+1.1,m.position.z);
      const p=Vector3.Project(roof,Matrix.IdentityReadOnly,this.scene.getTransformMatrix(),viewport);
      if(p.z<0 || p.z>1 || p.x<78 || p.x>width-78 || p.y<60 || p.y>height-86) continue;
      if(blocked.some(b=>Math.abs(p.x-b.x)<158 && Math.abs(p.y-b.y)<28)) continue;
      const tag=this.labels.get(id)!;
      tag.hidden=false;
      tag.style.left=Math.round(p.x)+"px";
      tag.style.top=Math.round(p.y)+"px";
      tag.classList.toggle("running",this.activeIds.has(id));
      blocked.push(p);
      if(blocked.length>=6) break;
    }
  }

  private render(now: number): void {
    const dt = this.lastRenderedAt ? Math.min(0.1,(now-this.lastRenderedAt)/1000) : 0;
    this.lighting(dt);
    this.fleet.tick(dt,this.reducedMotion);
    this.crowd.rain=this.weather==="rain" || this.weather==="storm";
    this.crowd.signalClock=this.fleet.clock;
    this.crowd.traffic=this.fleet.moving;
    this.crowd.player=this.driving?this.car:null;
    this.animateChanges(dt);
    if(!this.reducedMotion)this.crew.forEach((a,i)=>a.animate(this.fleet.clock*4+i));
    if(this.flight){
      const f=this.flight;
      f.t=Math.min(1,f.t+dt/1.35);
      const p=f.t*f.t*(3-2*f.t);
      Vector3.LerpToRef(f.start,f.end,p,this.camera.position);
      this.camera.position.y+=Math.sin(p*Math.PI)*75;
      this.camera.setTarget(f.target);
      if(f.t===1)this.flight=undefined;
    }
    const id=this.selectedId??"";
    this.campus.tick(this.reducedMotion?0:dt,this.camera.position,this.weather,this.buildings.get(id),this.activeIds.has(id));
    this.scene.fogDensity=this.weather==="fog"?0.009:this.weather==="clear"?0.00065:0.002;
    this.crowd.tick(dt,this.camera.position,this.reducedMotion,this.quality==="eco",this.personFocus);
    if(this.personFocus) {
      const person=this.crowd.location(this.personFocus);
      if(!person) this.personFocus=null;
      else {
        const {x,z,dx,dz}=person;
        const targetAngle=Math.atan2(dx,dz)+0.29;
        if(this.orbitAngle===null) this.orbitAngle=targetAngle;
        const diff=targetAngle-this.orbitAngle;
        this.orbitAngle+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-5*dt));
        this.camera.position.set(x+2.85*Math.sin(this.orbitAngle),1.42,z+2.85*Math.cos(this.orbitAngle));
        this.camera.setTarget(new Vector3(x,0.96,z));
      }
    }
    if(this.following && !this.fleet.moving.includes(this.following)) this.following=null;
    if(this.following) {
      const p=this.following.mesh.position;
      const scale=this.following.kind==="plane"?2:1;
      this.camera.position.set(p.x+10*scale,p.y+10*scale,p.z-14*scale);
      this.camera.setTarget(p);
    }
    if (this.lastRenderedAt) {
      this.frameDurations.push(now - this.lastRenderedAt);
      if (this.frameDurations.length > 300) this.frameDurations.shift();
    }
    this.lastRenderedAt = now;
    if (this.tourActive) {
      const pose = this.organizedPlan
        ? cinematicPose(now - this.tourStartedAt, {
            radiusX: this.organizedPlan.bounds.halfWidth * 0.86,
            radiusZ: this.organizedPlan.bounds.halfDepth * 1.45,
            height: 155,
            targetY: 10,
          })
        : cinematicPose(now - this.tourStartedAt);
      this.camera.position.set(pose.x, pose.y, pose.z);
      this.camera.setTarget(new Vector3(0, pose.targetY, 0));
    }
    if(this.cameraMode==="walk" || this.driving){
      const down=(key:string)=>{
        const k=this.walkKeys.get(key);
        return k && (k.held || k.until>now) ? 1 : 0;
      };
      const forward=down("w")-down("s"), right=down("d")-down("a");
      if(this.driving){
        this.speed=(this.speed+forward*dt*21)*Math.exp(-dt*0.74);
        const m=this.car;
        m.rotation.y+=right*dt*1.7;
        const dir=new Vector3(Math.sin(m.rotation.y),0,Math.cos(m.rotation.y));
        const next=m.position.add(dir.scale(dt*this.speed));
        const valid=this.organizedPlan?.roads.some(r=>{
          const pad=r.width/2-0.96;
          return next.x>=r.start.x-pad && next.x<=r.end.x+pad && next.z>=r.start.z-pad && next.z<=r.end.z+pad;
        });
        const blocked=this.crowd.crossingNear(next) || this.fleet.moving.some(t=>t.kind!=="plane" && Vector3.DistanceSquared(t.mesh.position,next)<(t.kind==="truck"||t.kind==="bus"?25:14) && Vector3.DistanceSquared(t.mesh.position,m.position)>Vector3.DistanceSquared(t.mesh.position,next));
        if(valid && !blocked){m.position.copyFrom(next);this.spin+=dt*this.speed/0.34}else this.speed=0;
        this.fleet.motors.update(m,"car",this.spin,blocked || forward<0,right*0.32);
        this.camera.position.copyFrom(m.position.subtract(dir.scale(8)));this.camera.position.y=4;
        this.camera.setTarget(m.position.add(dir.scale(5)));
      }else{
      const step=dt*5.5/Math.max(1,Math.hypot(forward,right));
      const yaw=this.camera.rotation.y;
      this.camera.cameraDirection.set(
        step*(Math.sin(yaw)*forward+Math.cos(yaw)*right),0,
        step*(Math.cos(yaw)*forward-Math.sin(yaw)*right));
      this.camera.position.y=this.indoor?2301.9:1.9;
      if(this.indoor)for(const a of ["x","z"] as const)this.camera.position[a]=Math.max(-7.4,Math.min(7.4,this.camera.position[a]));
      }
    } else if(!this.personFocus) this.camera.position.y=Math.max(2.2,this.camera.position.y);
    if (!this.reducedMotion && this.glow.isEnabled) {
      this.pulse += this.engine.getDeltaTime() / 1000;
      this.glow.intensity = this.glowBaseIntensity + Math.sin(this.pulse * 1.8) * 0.06;
    }
    this.organizedEnvironment?.update(this.camera.position);
    if(!this.reducedMotion)this.organizedEnvironment?.animateWater(this.fleet.clock);
    this.scene.render();
    if(now-this.lastLabelTime>80){
      const wet=this.weather==="rain" || this.weather==="storm";
      const road=this.scene.getMaterialByName("organized-road") as StandardMaterial;
      road?.specularColor.setAll(wet?0.95:0.11);
      for(const [i,label] of ["organized-traffic-signal","north-south"].entries()){
        const m=this.scene.getMaterialByName(label) as StandardMaterial;
        m?.emissiveColor.copyFromFloats(...(this.fleet.green(i===0)?[0.1,1,0.42]:[1,0.03,0.01]) as [number,number,number]);
      }
      this.lastLabelTime=now;
      this.positionLabels();
    }
    if (now - this.lastStatsAt > 1000) {
      this.lastStatsAt = now;
      this.updateBuildingDetail();
      const recent = this.frameDurations.slice(-60);
      const fpsFor = (durations: number[]) => durations.length
        ? Math.round(1000 / (durations.reduce((sum, value) => sum + value, 0) / durations.length))
        : 0;
      const currentFps = fpsFor(recent);
      const activeMeshes = this.scene.getActiveMeshes().length;
      const memory = (performance as Performance & {
        memory?: { usedJSHeapSize: number };
      }).memory?.usedJSHeapSize;
      this.onStats({
        currentFps,
        averageFps: fpsFor(this.frameDurations),
        onePercentLowFps: onePercentLowFps(this.frameDurations),
        frameTimeMs: Number((this.instrumentation.frameTimeCounter.lastSecAverage || 1000 / Math.max(1, currentFps)).toFixed(2)),
        drawCalls: this.instrumentation.drawCallsCounter.current,
        activeMeshes,
        visibleMeshes: activeMeshes,
        activeLights: this.scene.lights.filter((light) => light.isEnabled()).length,
        shadowCasters: this.shadowGenerator?.getShadowMap()?.renderList?.length ?? 0,
        triangles: Math.round(this.scene.getActiveIndices() / 3),
        memoryMb: memory ? Number((memory / 1024 / 1024).toFixed(1)) : null,
        cityObjectCount: this.scene.meshes.reduce(
          (count, mesh) => count + Math.max(1, mesh instanceof Mesh ? mesh.thinInstanceCount : 0),
          0,
        ),
        renderScalePercent: this.renderScalePercent,
        renderScaleMode: this.renderScaleMode,
        frameRateMode: this.frameRateMode,
        displayRefreshRate: this.displayRefreshRate,
        quality: this.quality,
      });
    }
  }
}
