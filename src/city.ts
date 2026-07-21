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
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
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

const COLORS: Record<string, Color3> = {
  Gaming: Color3.FromHexString("#ff2bd6"),
  Development: Color3.FromHexString("#12d9ff"),
  Creative: Color3.FromHexString("#9d5cff"),
  Media: Color3.FromHexString("#ff6f61"),
  Communication: Color3.FromHexString("#47f4a4"),
  Productivity: Color3.FromHexString("#ffd166"),
  Utilities: Color3.FromHexString("#79a7ff"),
  Other: Color3.FromHexString("#8a9aaa"),
};

export class CityRenderer {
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
  private readonly activeIds = new Set<string>();
  private readonly materials = new Map<string, StandardMaterial>();
  private readonly buildingDetails = new Map<string, Mesh[]>();
  private readonly organizedEnvironment: OrganizedEnvironment | null;
  private organizedPlan: OrganizedCityPlan | null;
  private selectedId: string | null = null;
  private paused = false;
  private reducedMotion = false;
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
    this.createGround(organizedPlan);
    this.organizedEnvironment = organizedPlan
      ? new OrganizedEnvironment(this.scene, organizedPlan)
      : null;
    this.createCore(organizedPlan);
    this.createLandmarks(organizedPlan);

    this.scene.onPointerObservable.add((event) => {
      if (event.type !== PointerEventTypes.POINTERPICK) return;
      const id = event.pickInfo?.pickedMesh?.metadata?.appId;
      this.select(typeof id === "string" ? id : null);
    });

    canvas.addEventListener("pointerdown", () => this.stopTour());
    canvas.addEventListener("wheel", () => this.stopTour());
    window.addEventListener("keydown", () => this.stopTour());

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
    this.updateBuildingDetail();
    this.updateMaterials();
  }

  setOrganizedPlan(plan: OrganizedCityPlan): void {
    if (!this.organizedEnvironment) throw new Error("The organized renderer is not active.");
    this.organizedEnvironment.updatePlan(plan, this.camera.position);
    this.organizedPlan = plan;
  }

  updateActivity(updates: Array<{ id: string; active: boolean }>): void {
    for (const update of updates) {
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
    this.scene.fogDensity = profile.fogDensity;
    this.organizedEnvironment?.setQuality(mode, this.camera.position);
    this.updateBuildingDetail();
    this.configureShadows(mode);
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

  setCameraMode(mode: CameraMode): void {
    this.stopTour();
    this.cameraMode = mode;
    const walking = mode === "walk";
    this.camera.applyGravity = walking;
    this.camera.checkCollisions = walking;
    this.camera.speed = walking ? 0.75 : 2.2;
    if (walking) {
      this.camera.position.set(0, 2.2, this.organizedPlan ? -80 : -45);
      this.camera.setTarget(new Vector3(0, 2.2, this.organizedPlan ? -45 : -20));
    } else {
      if (this.organizedPlan) {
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
    this.tourActive = true;
    this.tourStartedAt = performance.now();
    this.onTourChange(true);
    return true;
  }

  stopTour(): void {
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
              depth: layout.style === 2 ? layout.depth * 1.28 : layout.depth,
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

  private material(category: string, state: "idle" | "active" | "selected"): StandardMaterial {
    const key = `${category}:${state}`;
    const existing = this.materials.get(key);
    if (existing) return existing;

    const color = COLORS[category] ?? COLORS.Other;
    const organized = this.organizedPlan !== null;
    const emissiveScale = organized
      ? state === "idle" ? 0.06 : state === "active" ? 0.32 : 0.48
      : state === "idle" ? 0.08 : state === "active" ? 0.8 : 1.15;
    const material = new StandardMaterial(key, this.scene);
    material.diffuseColor = color.scale(state === "idle" ? 0.14 : organized ? 0.22 : 0.35);
    material.emissiveColor = color.scale(emissiveScale);
    material.specularColor = color.scale(0.75);
    if (state === "idle") material.alpha = 0.88;
    this.materials.set(key, material);
    return material;
  }

  private updateMaterials(): void {
    for (const [id, mesh] of this.buildings) {
      const state = id === this.selectedId ? "selected" : this.activeIds.has(id) ? "active" : "idle";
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

  private render(now: number): void {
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
    this.camera.position.y = Math.max(this.cameraMode === "walk" ? 1.8 : 2.2, this.camera.position.y);
    if (!this.reducedMotion && this.glow.isEnabled) {
      this.pulse += this.engine.getDeltaTime() / 1000;
      this.glow.intensity = this.glowBaseIntensity + Math.sin(this.pulse * 1.8) * 0.06;
    }
    this.organizedEnvironment?.update(this.camera.position);
    this.scene.render();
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
