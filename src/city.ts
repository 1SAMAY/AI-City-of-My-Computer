import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Scene } from "@babylonjs/core/scene";
import { districtRoads, type BuildingLayout } from "./layout";
import { LANDMARKS } from "./landmarks";
import { cinematicPose } from "./navigation";

export type QualityMode = "eco" | "balanced" | "high";
export type CameraMode = "fly" | "walk";

export interface CityApp {
  id: string;
  category: string;
  active: boolean;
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
  private readonly buildings = new Map<string, Mesh>();
  private readonly appCategories = new Map<string, string>();
  private readonly activeIds = new Set<string>();
  private readonly materials = new Map<string, StandardMaterial>();
  private selectedId: string | null = null;
  private paused = false;
  private reducedMotion = false;
  private cameraMode: CameraMode = "fly";
  private tourActive = false;
  private tourStartedAt = 0;
  private pulse = 0;
  private lastStatsAt = 0;
  private readonly renderFrame = () => this.render();

  constructor(
    canvas: HTMLCanvasElement,
    private readonly onSelect: (id: string | null) => void,
    private readonly onStats: (fps: number) => void,
    private readonly onTourChange: (active: boolean) => void,
  ) {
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

    this.camera = new FreeCamera("free-fly", new Vector3(0, 48, -78), this.scene);
    this.camera.setTarget(new Vector3(0, 8, 0));
    this.camera.speed = 2.2;
    this.camera.angularSensibility = 3400;
    this.camera.minZ = 0.2;
    this.camera.maxZ = 700;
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

    this.glow = new GlowLayer("city-glow", this.scene, { blurKernelSize: 24 });
    this.glow.intensity = 0.65;
    this.createGround();
    this.createCore();
    this.createLandmarks();

    this.scene.onPointerObservable.add((event) => {
      if (event.type !== PointerEventTypes.POINTERPICK) return;
      const id = event.pickInfo?.pickedMesh?.metadata?.appId;
      this.select(typeof id === "string" ? id : null);
    });

    canvas.addEventListener("pointerdown", () => this.stopTour());
    canvas.addEventListener("wheel", () => this.stopTour());
    window.addEventListener("keydown", () => this.stopTour());

    window.addEventListener("resize", () => this.engine.resize());
    this.engine.runRenderLoop(this.renderFrame);
  }

  setApps(apps: CityApp[], layout: Record<string, BuildingLayout>): void {
    for (const mesh of this.buildings.values()) mesh.dispose();
    this.buildings.clear();
    this.appCategories.clear();
    this.activeIds.clear();

    for (const app of apps) {
      const position = layout[app.id];
      if (!position) continue;
      const mesh = this.createBuilding(app, position);
      this.buildings.set(app.id, mesh);
      this.appCategories.set(app.id, app.category);
      if (app.active) this.activeIds.add(app.id);
    }
    this.updateMaterials();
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
    const scaling = mode === "eco" ? 1.65 : mode === "balanced" ? 1.2 : 1;
    this.engine.setHardwareScalingLevel(scaling);
    this.glow.isEnabled = mode !== "eco";
    this.glow.blurKernelSize = mode === "high" ? 32 : 20;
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
      this.camera.position.set(0, 2.2, -45);
      this.camera.setTarget(new Vector3(0, 2.2, -20));
    } else {
      this.camera.position.set(0, 48, -78);
      this.camera.setTarget(new Vector3(0, 8, 0));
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
    else this.engine.runRenderLoop(this.renderFrame);
  }

  private createGround(): void {
    const ground = MeshBuilder.CreateGround("ground", { width: 360, height: 360 }, this.scene);
    const material = new StandardMaterial("ground-material", this.scene);
    material.diffuseColor = Color3.FromHexString("#060b14");
    material.specularColor = Color3.FromHexString("#071c32");
    ground.material = material;
    ground.isPickable = false;
    ground.checkCollisions = true;

    for (const [name, x, z, width, depth] of [
      ["north", 0, 179, 360, 2],
      ["south", 0, -179, 360, 2],
      ["east", 179, 0, 2, 360],
      ["west", -179, 0, 2, 360],
    ] as const) {
      const boundary = MeshBuilder.CreateBox(
        `boundary-${name}`,
        { width, height: 10, depth },
        this.scene,
      );
      boundary.position.set(x, 5, z);
      boundary.isVisible = false;
      boundary.isPickable = false;
      boundary.checkCollisions = true;
    }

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

  private createCore(): void {
    const core = MeshBuilder.CreateCylinder(
      "system-core",
      { height: 25, diameterTop: 5, diameterBottom: 11, tessellation: 8 },
      this.scene,
    );
    core.position.y = 12.5;
    core.isPickable = false;
    const material = new StandardMaterial("core-material", this.scene);
    material.diffuseColor = Color3.FromHexString("#071728");
    material.emissiveColor = Color3.FromHexString("#05728d");
    material.specularColor = Color3.FromHexString("#42e8ff");
    core.material = material;
  }

  private createLandmarks(): void {
    const arena = LANDMARKS.find((item) => item.kind === "arena")!;
    const arenaMaterial = new StandardMaterial("neon-arena-material", this.scene);
    arenaMaterial.diffuseColor = Color3.FromHexString("#23051f");
    arenaMaterial.emissiveColor = Color3.FromHexString("#d916b5");
    arenaMaterial.specularColor = Color3.FromHexString("#ff8bea");
    const arenaBase = MeshBuilder.CreateCylinder(
      arena.id,
      { height: 1, diameter: 19, tessellation: 12 },
      this.scene,
    );
    arenaBase.position.set(arena.x, 0.5, arena.z);
    arenaBase.material = arenaMaterial;
    arenaBase.checkCollisions = true;
    for (const [index, [x, z]] of [[-6, -6], [6, -6], [-6, 6], [6, 6]].entries()) {
      const pylon = MeshBuilder.CreateCylinder(
        `${arena.id}-pylon-${index}`,
        { height: 13, diameterTop: 0.7, diameterBottom: 1.6, tessellation: 6 },
        this.scene,
      );
      pylon.position.set(arena.x + x, 7, arena.z + z);
      pylon.material = arenaMaterial;
      pylon.checkCollisions = true;
    }
    const halo = MeshBuilder.CreateTorus(
      `${arena.id}-halo`,
      { diameter: 17, thickness: 0.65, tessellation: 24 },
      this.scene,
    );
    halo.position.set(arena.x, 14, arena.z);
    halo.material = arenaMaterial;

    const spire = LANDMARKS.find((item) => item.kind === "spire")!;
    const spireMaterial = new StandardMaterial("code-spire-material", this.scene);
    spireMaterial.diffuseColor = Color3.FromHexString("#041d29");
    spireMaterial.emissiveColor = Color3.FromHexString("#08a8c9");
    spireMaterial.specularColor = Color3.FromHexString("#8cf1ff");
    const spireBase = MeshBuilder.CreateBox(
      spire.id,
      { width: 16, height: 1, depth: 16 },
      this.scene,
    );
    spireBase.position.set(spire.x, 0.5, spire.z);
    spireBase.material = spireMaterial;
    spireBase.checkCollisions = true;
    for (let level = 0; level < 5; level += 1) {
      const block = MeshBuilder.CreateBox(
        `${spire.id}-level-${level}`,
        { width: 10 - level, height: 3, depth: 10 - level },
        this.scene,
      );
      block.position.set(spire.x + (level % 2 ? 0.8 : -0.8), 2.5 + level * 3, spire.z);
      block.rotation.y = level * 0.22;
      block.material = spireMaterial;
      block.checkCollisions = true;
    }
    const antenna = MeshBuilder.CreateCylinder(
      `${spire.id}-antenna`,
      { height: 8, diameterTop: 0.2, diameterBottom: 1.2, tessellation: 6 },
      this.scene,
    );
    antenna.position.set(spire.x, 19, spire.z);
    antenna.material = spireMaterial;
  }

  private createBuilding(app: CityApp, layout: BuildingLayout): Mesh {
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
    mesh.metadata = { appId: app.id };
    mesh.checkCollisions = true;
    return mesh;
  }

  private material(category: string, state: "idle" | "active" | "selected"): StandardMaterial {
    const key = `${category}:${state}`;
    const existing = this.materials.get(key);
    if (existing) return existing;

    const color = COLORS[category] ?? COLORS.Other;
    const material = new StandardMaterial(key, this.scene);
    material.diffuseColor = color.scale(state === "idle" ? 0.14 : 0.35);
    material.emissiveColor = color.scale(state === "idle" ? 0.08 : state === "active" ? 0.8 : 1.15);
    material.specularColor = color.scale(0.75);
    if (state === "idle") material.alpha = 0.88;
    this.materials.set(key, material);
    return material;
  }

  private updateMaterials(): void {
    for (const [id, mesh] of this.buildings) {
      const state = id === this.selectedId ? "selected" : this.activeIds.has(id) ? "active" : "idle";
      mesh.material = this.material(this.appCategories.get(id) ?? "Other", state);
      mesh.scaling.x = state === "selected" ? 1.18 : 1;
      mesh.scaling.z = state === "selected" ? 1.18 : 1;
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

  private render(): void {
    if (this.tourActive) {
      const pose = cinematicPose(performance.now() - this.tourStartedAt);
      this.camera.position.set(pose.x, pose.y, pose.z);
      this.camera.setTarget(new Vector3(0, pose.targetY, 0));
    }
    this.camera.position.y = Math.max(this.cameraMode === "walk" ? 1.8 : 2.2, this.camera.position.y);
    if (!this.reducedMotion) {
      this.pulse += this.engine.getDeltaTime() / 1000;
      this.glow.intensity = 0.62 + Math.sin(this.pulse * 1.8) * 0.08;
    }
    this.scene.render();
    const now = performance.now();
    if (now - this.lastStatsAt > 1000) {
      this.lastStatsAt = now;
      this.onStats(Math.round(this.engine.getFps()));
    }
  }
}
