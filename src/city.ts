import "@babylonjs/core/Collisions/collisionCoordinator";
import { Fleet, type Traffic, type Source, type Trip } from "./city/traffic";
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
  sky = "cycle";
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
  private readonly renderFrame = () => {
    const now = performance.now();
    const cap = this.frameRateMode === "display"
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
    this.createGround(organizedPlan);
    this.organizedEnvironment = organizedPlan
      ? new OrganizedEnvironment(this.scene, organizedPlan)
      : null;
    this.createCore(organizedPlan);
    this.createTerminals();
    this.createLandmarks(organizedPlan);

    this.scene.onPointerObservable.add((event) => {
      if (event.type !== PointerEventTypes.POINTERPICK) return;
      const id = event.pickInfo?.pickedMesh?.metadata?.appId;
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
      if(!key || this.cameraMode!=="walk" || e.ctrlKey || e.altKey || e.metaKey ||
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
    for (const [id] of this.buildings) {
      if (incoming.has(id)) continue;
      this.disposeBuilding(id);
      this.appCategories.delete(id);
      this.activeIds.delete(id);
      if (this.selectedId === id) this.select(null);
    }
    this.activeIds.clear();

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
    if(this.organizedPlan?.roads.length!==plan.roads.length) {
      this.organizedEnvironment.dispose();
      this.organizedEnvironment=new OrganizedEnvironment(this.scene,plan);
      this.organizedEnvironment.setQuality(this.quality,this.camera.position);
      this.home=null;
    } else this.organizedEnvironment.updatePlan(plan, this.camera.position);
    this.organizedPlan = plan;
  }

  updateActivity(updates: Array<{ id: string; active: boolean; cpu?: number }>): void {
    this.busy.clear();
    for (const update of updates) {
      if (update.active && (update.cpu ?? 0) >= 5) this.busy.add(update.id);
      if (update.active) this.activeIds.add(update.id);
      else this.activeIds.delete(update.id);
    }
    this.updateMaterials();
  }

  select(id: string | null, focus = false): void {
    this.stopTour();
    if (id && !this.buildings.has(id)) id = null;
    this.selectedId = id;
    this.updateMaterials();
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

  dispatch(sample: Traffic, updates:Source[]):Trip[] {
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

  private lighting(dt: number): void {
    if (!this.reducedMotion && this.sky === "cycle") this.cycleTime += dt;
    const day = this.sky === "day" ? 1 : this.sky === "night" ? 0 :
      (1 - Math.cos(this.cycleTime * Math.PI / 180)) / 2;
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
    const common = { height: layout.height };
    const mesh =
      layout.style === 1
        ? MeshBuilder.CreateCylinder(
            `building-${app.id}`,
            { ...common, diameter: (layout.width + layout.depth) / 2, tessellation: 6 },
            this.scene,
          )
        : layout.style === 3
          ? MeshBuilder.CreateCylinder(
              `building-${app.id}`,
              {
                ...common,
                diameterTop: Math.min(layout.width, layout.depth) * 0.58,
                diameterBottom: Math.max(layout.width, layout.depth),
                tessellation: 8,
              },
              this.scene,
            )
        : MeshBuilder.CreateBox(
            `building-${app.id}`,
            {
              ...common,
              width: layout.style === 2 ? layout.width * 0.72 : layout.width,
              depth: layout.style === 2 ? layout.depth * 1.0 : layout.depth,
            },
            this.scene,
          );
    mesh.position.set(layout.x, layout.height / 2, layout.z);
    mesh.rotation.y = layout.rotation;
    mesh.metadata = { appId: app.id, layoutSignature: signature };
    mesh.checkCollisions = true;
    const details: Mesh[] = [];
    const roof = MeshBuilder.CreateBox(
      `building-roof-${app.id}`,
      { width: layout.width * 0.72, height: 0.35, depth: layout.depth * 0.72 },
      this.scene,
    );
    roof.position.set(layout.x, layout.height + 0.18, layout.z);
    roof.rotation.y = layout.rotation;
    roof.metadata = { appId: app.id };
    roof.material = this.material(app.category, "idle");
    details.push(roof);

    const entrance = MeshBuilder.CreateBox(
      `building-entrance-${app.id}`,
      { width: Math.min(1.5, layout.width * 0.5), height: 1.8, depth: 0.22 },
      this.scene,
    );
    const facingX = Math.sin(layout.rotation);
    const facingZ = Math.cos(layout.rotation);
    entrance.position.set(
      layout.x + facingX * (layout.depth / 2 + 0.12),
      0.9,
      layout.z + facingZ * (layout.depth / 2 + 0.12),
    );
    entrance.rotation.y = layout.rotation;
    entrance.metadata = { appId: app.id };
    entrance.material = this.material(app.category, "active");
    details.push(entrance);
    this.buildingDetails.set(app.id, details);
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
      details[0]?.setEnabled(detail !== "low" && distance <= (detail === "high" ? 320 ** 2 : 190 ** 2));
      details[1]?.setEnabled(detail === "high" && distance <= 130 ** 2);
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

  private updateMaterials(): void {
    for (const [id, mesh] of this.buildings) {
      const state = id === this.selectedId ? "selected" : this.busy.has(id) ? "busy" : this.activeIds.has(id) ? "active" : "idle";
      mesh.material = this.material(this.appCategories.get(id) ?? "Other", state);
      const details = this.buildingDetails.get(id);
      if (details) {
        const category = this.appCategories.get(id) ?? "Other";
        details[0].material = this.material(category, "idle");
        details[1].material = this.material(category, this.activeIds.has(id) ? "active" : "idle");
      }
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
    this.camera.position = target.add(new Vector3(11, Math.max(9, height + 5), -15));
    this.camera.setTarget(target);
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
    if(this.cameraMode==="walk"){
      const down=(key:string)=>{
        const k=this.walkKeys.get(key);
        return k && (k.held || k.until>now) ? 1 : 0;
      };
      const forward=down("w")-down("s"), right=down("d")-down("a");
      const step=dt*5.5/Math.max(1,Math.hypot(forward,right));
      const yaw=this.camera.rotation.y;
      this.camera.cameraDirection.set(
        step*(Math.sin(yaw)*forward+Math.cos(yaw)*right),0,
        step*(Math.cos(yaw)*forward-Math.sin(yaw)*right));
      this.camera.position.y=1.9;
    } else this.camera.position.y=Math.max(2.2,this.camera.position.y);
    if (!this.reducedMotion && this.glow.isEnabled) {
      this.pulse += this.engine.getDeltaTime() / 1000;
      this.glow.intensity = this.glowBaseIntensity + Math.sin(this.pulse * 1.8) * 0.06;
    }
    this.organizedEnvironment?.update(this.camera.position);
    this.scene.render();
    if(now-this.lastLabelTime>80){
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
