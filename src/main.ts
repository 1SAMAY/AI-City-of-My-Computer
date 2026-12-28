import {insights} from "./insights";
import {Timeline,type Sample,type Layer} from "./timeline";
import { identity, type RunningProcess } from "./city/people";
import type { Traffic, Trip, ChromeDownload } from "./city/traffic";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ActivityUpdate, applyActivity } from "./activity";
import { CameraMode, CityRenderer, QualityMode, type CityRenderStats } from "./city";
import { BuildingLayout, ensureLayout } from "./layout";
import { initialQuality } from "./quality";
import { AdaptiveQualityGovernor } from "./performance";
import {
  detectDisplayRefreshRate,
  type FrameRateMode,
  type RenderScaleMode,
} from "./renderSettings";
import { shortcutAction } from "./shortcuts";
import {
  createLayoutDocument,
  parseLayoutDocument,
  serializeLayoutDocument,

  type LayoutDocumentV2,
} from "./city/layoutDocument";
import {
  generateOrganizedCity,
  generateSeparatedSquareCity,
  type OrganizedCityPlan,
} from "./city/organizedCity";
import "./styles.css";

interface AppInfo {
  id: string;
  displayName: string;
  publisher: string;
  version: string;
  installedSizeBytes: number | null;
  sourceType: string;
  category: string;
  legacyIds: string[];
}

interface AppView extends AppInfo {
  active: boolean;
  matchedProcessCount: number;
  memory?: number;
  cpu?: number;
}

interface InventoryResult {
  apps: AppInfo[];
  hiddenCount: number;
  warnings: string[];
  scannedAt: number;
}


let processes:RunningProcess[]=[];
function renderProcesses() {
  const list=required("process-list");
  if(list.closest("section")?.hidden) return;
  const query=required<HTMLInputElement>("process-search").value.toLowerCase().trim();
  const rows=document.createDocumentFragment();
  let visible=0;
  for(const p of processes) {
    const linked=apps.find(a=>a.id===p.appId);
    const name=settings.privacy==="full" ? p.name || "System process" : "Process "+p.pid;
    if(![name,String(p.pid),linked?privacyName(linked):""].join(" ").toLowerCase().includes(query)) continue;
    const row=document.createElement("button");
    row.onclick=()=>openSubject(identity(p),true);
    row.className="process-row";
    const title=document.createElement("strong"),meta=document.createElement("small");
    title.textContent=name;
    meta.textContent="PID "+p.pid+" · "+p.cpu.toFixed(1)+"% · "+Math.round(p.memory/1048576)+" MiB";
    row.append(title,meta);
    if(linked){
      const badge=document.createElement("small");
      badge.textContent="↗ "+privacyName(linked);
      row.append(badge);

    }
    rows.append(row);
    visible++;
  }
  required("process-count").textContent=visible+" / "+processes.length+" PROCESSES";
  list.replaceChildren(rows);
}

function refreshNames() {
  required("name-toggle").textContent=settings.privacy==="full"?"Full names on · Hide":"Show full names";
  city.setNames(apps.map(a=>({id:a.id,name:privacyName(a)})));
  renderProcesses();
}

interface ActivityResult {
  processes:RunningProcess[];
  traffic: Traffic;
  updates: ActivityUpdate[];
  unknownProcessCount: number;
  sampledAt: number;
}

interface HardwareProfile {
  totalMemoryMb: number;
  logicalCpus: number;
  physicalCores: number | null;
  suggestedQuality: QualityMode;
  reason: string;
}

interface PersistentState {
  settings: string | null;
  layout: string | null;
  migrated: boolean;
  recovered: boolean;
  recoveryArchive: string | null;
}

interface SaveResult {
  recovered: boolean;
  recoveryArchive: string | null;
}

interface ExportResult {
  path: string;
}

type PrivacyMode = "full" | "selected" | "generic";

interface Settings {
  privacy: PrivacyMode;
  quality: QualityMode;
  qualityManual: boolean;
  reducedMotion: boolean;
  onboarded: boolean;
  renderScale: RenderScaleMode;
  frameRate: FrameRateMode;
}

const SETTINGS_KEY = "ai-city-settings-v1";
const LAYOUT_KEY = "ai-city-layout-v1";
const DEFAULT_SETTINGS: Settings = {
  privacy: "full",
  quality: "balanced",
  qualityManual: false,
  reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  onboarded: false,
  renderScale: "auto",
  frameRate: "display",
};
let apps: AppView[] = [];
let layout: Record<string, BuildingLayout> = {};
let layoutDocument: LayoutDocumentV2 = createLayoutDocument({}, null, "legacy");
let layoutStorageFormat: "legacy-v1" | "v2" = "legacy-v1";
let layoutWarnings: string[] = [];
let settings: Settings = { ...DEFAULT_SETTINGS };
let city: CityRenderer;
let selectedId: string | null = null;
let paused = false;
let sampleInFlight = false;
let inventoryBusy = false;
let monitoringFailed = false;
let cameraMode: CameraMode = "fly";
let hardwareProfile: HardwareProfile | null = null;
let qualityGovernor: AdaptiveQualityGovernor | null = null;
let hiddenComponentCount = 0;
let unknownProcessCount: number | null = 0;
let inventoryWarnings: string[] = [];
let latestRenderStats: CityRenderStats | null = null;

const required = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Required UI element #${id} is missing`);
  return element as T;
};

function parseSettings(raw: string | null): Settings {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<Settings> | null;
    const validQuality = ["eco", "balanced", "high"].includes(value?.quality ?? "");
    const validRenderScale = ["auto", "50", "67", "75", "85", "100", "native"]
      .includes(value?.renderScale ?? "");
    const validFrameRate = ["30", "60", "90", "120", "144", "165", "240", "display", "unlimited"]
      .includes(value?.frameRate ?? "");
    return {
      privacy: ["full", "selected", "generic"].includes(value?.privacy ?? "")
        ? (value?.privacy as PrivacyMode)
        : DEFAULT_SETTINGS.privacy,
      quality: validQuality
        ? (value?.quality as QualityMode)
        : DEFAULT_SETTINGS.quality,
      qualityManual:
        typeof value?.qualityManual === "boolean"
          ? value.qualityManual
          : Boolean(value && validQuality),
      reducedMotion:
        typeof value?.reducedMotion === "boolean"
          ? value.reducedMotion
          : DEFAULT_SETTINGS.reducedMotion,
      onboarded: value?.onboarded === true,
      renderScale: validRenderScale ? value!.renderScale as RenderScaleMode : DEFAULT_SETTINGS.renderScale,
      frameRate: validFrameRate ? value!.frameRate as FrameRateMode : DEFAULT_SETTINGS.frameRate,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function writePersistentState(key: "settings" | "layout", value: string): Promise<SaveResult> {
  return invoke<SaveResult>("save_persistent_state", { key, value });
}

function saveWithFallback(key: "settings" | "layout", value: string): void {
  const fallbackKey = key === "settings" ? SETTINGS_KEY : LAYOUT_KEY;
  void writePersistentState(key, value)
    .then((result) => {
      localStorage.removeItem(fallbackKey);
      if (result.recovered) {
        showNotice("Corrupt local data was quarantined and SQLite persistence was restored.", "warning");
      }
    })
    .catch((error) => {
      localStorage.setItem(fallbackKey, value);
      showNotice(
        `SQLite persistence is temporarily unavailable; ${key} were retained in the local fallback. ${String(error)}`,
        "warning",
      );
    });
}

function saveSettings(): void {
  saveWithFallback("settings", JSON.stringify(settings));
}

function saveLayout(): void {
  const serialized = layoutStorageFormat === "v2"
    ? serializeLayoutDocument(layoutDocument)
    : JSON.stringify(layout);
  saveWithFallback("layout", serialized);
}

function applyLoadedLayout(raw: string | null): void {
  const parsed = parseLayoutDocument(raw);
  layoutDocument = parsed.document;
  layout = layoutDocument.legacyLayout;
  layoutStorageFormat = parsed.source === "v2" ? "v2" : "legacy-v1";
  layoutWarnings = parsed.warnings;
  if (!raw?.trim() || layoutDocument.activeEngine !== "separated") {
    const emptyPlan = generateSeparatedSquareCity([]);
    layoutDocument = createLayoutDocument(layout, layoutDocument.organizedLayout, "separated", layoutDocument.separatedLayout ?? emptyPlan);
    layoutStorageFormat = "v2";
  }
}

async function loadPersistentState(): Promise<string> {
  const legacySettings = localStorage.getItem(SETTINGS_KEY);
  const legacyLayout = localStorage.getItem(LAYOUT_KEY);
  let persisted: PersistentState;

  try {
    persisted = await invoke<PersistentState>("load_persistent_state", {
      legacySettings,
      legacyLayout,
    });
  } catch (error) {
    settings = parseSettings(legacySettings);
    applyLoadedLayout(legacyLayout);
    return `SQLite persistence is unavailable; this session is using the local browser fallback. ${String(error)}`;
  }

  settings = parseSettings(persisted.settings);
  applyLoadedLayout(persisted.layout);
  try {
    await writePersistentState("settings", JSON.stringify(settings));
    if (persisted.migrated) {
      localStorage.removeItem(SETTINGS_KEY);
      localStorage.removeItem(LAYOUT_KEY);
    }
  } catch (error) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    localStorage.setItem(
      LAYOUT_KEY,
      layoutStorageFormat === "v2" ? serializeLayoutDocument(layoutDocument) : JSON.stringify(layout),
    );
    return `The local database was read, but its normalized state could not be saved. A browser fallback was retained. ${String(error)}`;
  }

  if (layoutWarnings.length) return layoutWarnings.join(" ");
  if (persisted.recovered) {
    return persisted.recoveryArchive
      ? "Corrupt local data was quarantined and a fresh SQLite database was created."
      : "Invalid legacy data was archived locally and safe defaults were restored.";
  }
  return persisted.migrated
    ? "Local persistence was initialized in SQLite; any existing browser data was migrated once."
    : "";
}

function organizedBuildingLayout(plan: OrganizedCityPlan): Record<string, BuildingLayout> {
  return Object.fromEntries(
    Object.values(plan.buildings)
      .filter((building) => !building.archived)
      .map((building) => [building.appId, {
        x: building.x,
        z: building.z,
        height: building.height,
        width: building.width,
        depth: building.depth,
        rotation: building.rotation,
        style: building.style,
        district: building.district,
      }]),
  );
}

function privacyName(app: AppView, revealSelected = false): string {
  if (settings.privacy === "full" || (settings.privacy === "selected" && revealSelected)) {
    return app.displayName;
  }
  return `${app.category} app · ${app.id.slice(-4).toUpperCase()}`;
}

function formatTime(seconds: number): string {
  return new Date(seconds * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function updateQualitySource(): void {
  const label = required("quality-source");
  if (!hardwareProfile) {
    label.textContent = "Hardware probe unavailable · current setting retained";
    return;
  }
  const memoryGb = Math.round(hardwareProfile.totalMemoryMb / 1024);
  label.textContent = settings.qualityManual
    ? `Manual override · auto suggested ${hardwareProfile.suggestedQuality}`
    : `Automatic ${settings.quality} · ${memoryGb} GB · ${hardwareProfile.logicalCpus} logical CPUs`;
  label.title = hardwareProfile.reason;
}

async function applyHardwareQuality(): Promise<void> {
  try {
    hardwareProfile = await invoke<HardwareProfile>("probe_hardware");
    const selected = initialQuality(
      settings.quality,
      settings.qualityManual,
      hardwareProfile.suggestedQuality,
    );
    if (selected !== settings.quality) {
      settings.quality = selected;
      saveSettings();
    }
  } catch {
    hardwareProfile = null;
  }
  updateQualitySource();
}

function renderCategories(): void {
  const select = required<HTMLSelectElement>("category-filter");
  const current = select.value;
  const categories = [...new Set(apps.map((app) => app.category))].sort();
  select.replaceChildren(new Option("All districts", "all"), ...categories.map((item) => new Option(item, item)));
  select.value = categories.includes(current) ? current : "all";
}

function filteredApps(): AppView[] {
  const query = required<HTMLInputElement>("search").value.trim().toLowerCase();
  const category = required<HTMLSelectElement>("category-filter").value;
  const activeOnly = required<HTMLInputElement>("active-only").checked;
  return apps.filter(
    (app) =>
      (!query || `${app.displayName} ${app.publisher} ${app.category}`.toLowerCase().includes(query)) &&
      (category === "all" || app.category === category) &&
      (!activeOnly || app.active),
  );
}

function renderAppList(): void {
  const list = required<HTMLElement>("app-list");
  const filtered = filteredApps();
  const fragment = document.createDocumentFragment();

  for (const app of filtered.slice(0, 160)) {
    const button = document.createElement("button");
    button.className = `app-row${app.active ? " active" : ""}${app.id === selectedId ? " selected" : ""}`;
    button.type = "button";
    button.addEventListener("click", () => city.select(app.id, true));

    const marker = document.createElement("span");
    marker.className = "app-marker";
    const text = document.createElement("span");
    text.className = "app-row-copy";
    const title = document.createElement("strong");
    title.textContent = privacyName(app, app.id === selectedId);
    button.title=title.textContent;
    const meta = document.createElement("small");
    meta.textContent = `${app.category} · ${app.sourceType}${app.active ? " · active" : ""}`;
    text.append(title, meta);
    button.append(marker, text);
    fragment.append(button);
  }
  list.replaceChildren(fragment);
  required("visible-count").textContent =
    filtered.length > 160 ? `Showing 160 of ${filtered.length}` : `${filtered.length} visible`;
}

let subject:string|Trip|null=null;
let trackSubject:(target:string|Trip)=>void=()=>{};

function openSubject(target:string|Trip,follow=false){
  city.select(null);
  subject=target;
  if(follow) trackSubject(target);
  renderDetails();
  required("details-panel").scrollTop=0;
}

function routeName(id:string){
  const app=apps.find(a=>a.id===id);
  return app ? privacyName(app) : id==="core"?"System core":id==="downloads"?"Downloads":id==="internet"?"Internet":"App unavailable";
}

function renderSubject(target:string|Trip){
  const data=required("subject-data");
  graph(target);
  data.replaceChildren();
  function field(name:string,value:string){
    const pair=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");
    dt.textContent=name;
    dd.textContent=value;
    pair.append(dt,dd);
    data.append(pair);
  }
  let live=false,appId:string|undefined;
  const name=required("subject-name"),state=required("subject-state"),title=required("subject-type");
  if(typeof target==="string"){
    const p=processes.find(row=>identity(row)===target);
    title.textContent="PEDESTRIAN · PROCESS";
    name.textContent=p && settings.privacy==="full" ? p.name || "System process" : "Process "+target.split(":")[0];
    live=!!p;
    state.textContent=p?(replay?"IN SAMPLE":"RUNNING"):monitoringFailed?"UNAVAILABLE":"ENDED";
    if(p){
      appId=p.appId??undefined;
      field("Occupation",p.role??"Employee");
      field("Process ID",String(p.pid));
      field("Application",appId?routeName(appId):"No app match");
      field("CPU",p.cpu.toFixed(2)+"%");
      field("Memory",Math.round(p.memory/1048576)+" MiB");
      field("Started",p.started?new Date(p.started*1000).toLocaleString():"Unavailable");
    }
  } else {
    const t=target;
    live=t.mesh.metadata?.trip===t;
    title.textContent="TRAFFIC · "+t.kind.toUpperCase();
    name.textContent=t.reason;
    state.textContent=live?"IN TRANSIT":"TRIP ENDED";
    appId=apps.find(a=>a.id===t.from || a.id===t.to)?.id;
    field("From",routeName(t.from));
    field("To",routeName(t.to));
    const app=apps.find(a=>a.id===appId);
    if(app){
      field("Matched processes",String(app.matchedProcessCount));
      field("Current CPU",(app.cpu??0).toFixed(2)+"%");
      field("Current memory",Math.round((app.memory??0)/1048576)+" MiB");
    }
    if(t.bytes>0 && (t.reason==="Process I/O" || t.reason==="File growth"))
      field(t.reason==="Process I/O"?"I/O at dispatch":"File size",t.bytes.toLocaleString()+" B");
    if(t.bytes && (t.kind==="plane" || t.reason==="Airport delivery"))field("Observed volume",volume(t.bytes));
    field("Route",t.reason==="Process launch"?"Parent → child application":"Activity visualization");
  }
  state.classList.toggle("live",live);
  const track=required<HTMLButtonElement>("track-subject");
  track.hidden=!live;
  track.textContent=typeof target==="string"?"FOLLOW PERSON":"FOLLOW "+target.kind.toUpperCase();
  track.onclick=()=>trackSubject(target);
  const visit=required<HTMLButtonElement>("visit-app");
  visit.hidden=!appId;
  visit.onclick=()=>{if(appId)city.select(appId,true);};
}

function renderDetails(): void {
  const panel = required("details-panel");
  const app = apps.find((item) => item.id === selectedId);
  panel.classList.toggle("empty", !app && !subject);
  required("subject").hidden=!subject;
  if(subject) renderSubject(subject);
  required("details-empty").toggleAttribute("hidden", Boolean(app || subject));
  required("details-content").toggleAttribute("hidden", !app);
  if (!app) return;

  appChart(app.id);
  const reveal = settings.privacy !== "generic";
  required("detail-name").textContent = privacyName(app, true);
  required("detail-category").textContent = app.category;
  required("detail-state").textContent = app.active ? replay?"ACTIVE IN SAMPLE":"ACTIVE NOW" : "STANDBY";
  required("detail-state").classList.toggle("live", app.active);
  required("detail-publisher").textContent = reveal ? app.publisher || "Unknown publisher" : "Hidden by privacy mode";
  required("detail-version").textContent = reveal ? app.version || "Not reported" : "Hidden by privacy mode";
  required("detail-source").textContent = app.sourceType;
  required("resources").textContent = app.active ? (app.cpu ?? 0).toFixed(1) + "% · " + Math.round((app.memory ?? 0)/1048576) + " MiB" : "—";
  required("detail-processes").textContent = String(app.matchedProcessCount);
}

function updateSummary(): void {
  required("app-count").textContent = String(apps.length);
  required("active-count").textContent = String(apps.filter((app) => app.active).length);
}

function showNotice(message: string, kind: "info" | "warning" | "error" = "info"): void {
  const notice = required("notice");
  notice.textContent = message;
  notice.dataset.kind = kind;
  notice.toggleAttribute("hidden", !message);
}

function currentLayoutPayload(): Record<string, BuildingLayout> | LayoutDocumentV2 {
  return layoutStorageFormat === "v2" ? layoutDocument : layout;
}

async function writeLocalExport(kind: "backup" | "diagnostics"): Promise<ExportResult> {
  const content = kind === "backup"
    ? {
        schemaVersion: 2,
        product: "AI City of My Computer",
        exportedAt: new Date().toISOString(),
        settings,
        layout: currentLayoutPayload(),
      }
    : {
        schemaVersion: 1,
        product: "AI City of My Computer",
        version: "0.5.0",
        createdAt: new Date().toISOString(),
        platform: "Windows x64",
        inventory: {
          visibleApplications: apps.length,
          activeApplications: apps.filter((app) => app.active).length,
          hiddenComponents: hiddenComponentCount,
          unknownProcesses: unknownProcessCount,
          warnings: inventoryWarnings.slice(0, 20),
        },
        hardware: hardwareProfile,
        runtime: {
          quality: settings.quality,
          qualityManual: settings.qualityManual,
          reducedMotion: settings.reducedMotion,
          renderingPaused: paused,
          cityLayoutEngine: layoutDocument.activeEngine,
          renderMetrics: latestRenderStats,
        },
        privacy: "No application names, publishers, versions, process names, or paths are included.",
      };
  return invoke<ExportResult>("export_local_file", {
    kind,
    content: kind === "backup" ? JSON.stringify(content) : JSON.stringify(content, null, 2),
  });
}

async function exportLocalFile(kind: "backup" | "diagnostics"): Promise<void> {
  try {
    const result = await writeLocalExport(kind);
    showNotice(`${kind === "backup" ? "City backup" : "Diagnostic report"} saved locally: ${result.path}`);
  } catch (error) {
    showNotice(`Local export failed: ${String(error)}`, "error");
  }
}

async function persistLayoutDocument(document: LayoutDocumentV2): Promise<void> {
  const value = serializeLayoutDocument(document);
  await writePersistentState("layout", value);
  localStorage.removeItem(LAYOUT_KEY);
  layoutDocument = document;
  layout = document.legacyLayout;
  layoutStorageFormat = "v2";
}

async function regenerateCity(engine: "organized" | "separated" = "separated"): Promise<void> {
  const separated = engine === "separated";
  const label = separated ? "Separated Square Plots City" : "v0.1.1 Organized City";
  if (!apps.length) {
    showNotice(`Refresh the city before generating the ${label}.`, "warning");
    return;
  }
  const confirmed = window.confirm(
    `Regenerate ${label} will reposition application buildings. AI City will first export a local backup and will retain the current layout if generation or saving fails. Continue?`,
  );
  if (!confirmed) {
    return;
  }

  const button = required<HTMLButtonElement>("regenerate-city");
  button.disabled = true;
  button.textContent = "GENERATING…";
  try {
    const backup = await writeLocalExport("backup");
    const plan = separated
      ? generateSeparatedSquareCity(
          apps,
          layoutDocument.separatedLayout ?? layoutDocument.organizedLayout ?? undefined,
        )
      : generateOrganizedCity(apps, layoutDocument.organizedLayout ?? undefined);
    const next = createLayoutDocument(
      layout,
      separated ? layoutDocument.organizedLayout : plan,
      engine,
      separated ? plan : layoutDocument.separatedLayout,
    );
    await persistLayoutDocument(next);
    showNotice(`Backup saved to ${backup.path}. ${label} validated and saved.`);
    window.location.reload();
  } catch (error) {
    showNotice(`${label} generation failed. The current layout was retained. ${String(error)}`, "error");
  } finally {
    button.disabled = false;
    button.textContent = "REBUILD CITY";
  }
}

function openOnboarding(): void {
  const dialog = required<HTMLDialogElement>("onboarding");
  if (!dialog.open) dialog.showModal();
}

function updateTourControl(active: boolean): void {
  const button = required<HTMLButtonElement>("tour-mode");
  button.textContent = active ? "Stop tour" : "Tour";
  button.setAttribute("aria-pressed", String(active));
}

async function refreshInventory(quiet=false): Promise<void> {
  if (inventoryBusy || replay) return;
  inventoryBusy = true;
  const refresh = required<HTMLButtonElement>("refresh");
  refresh.disabled = true;
  refresh.textContent = "SCANNING…";
  if(!quiet)showNotice("Reading installed application metadata. Nothing on your computer is changed.");
  try {
    const result = await invoke<InventoryResult>("refresh_inventory");
    hiddenComponentCount = result.hiddenCount;
    inventoryWarnings = result.warnings;
    if(replay)return;
    if(quiet && apps.length===result.apps.length && result.apps.every((a,i)=>apps[i].id===a.id && apps[i].version===a.version))return;
    apps = result.apps.map((app) => ({ ...app, active: false, matchedProcessCount: 0 }));
    if (layoutDocument.activeEngine !== "legacy") {
      const separated = layoutDocument.activeEngine === "separated";
      const previous = separated
        ? layoutDocument.separatedLayout ?? undefined
        : layoutDocument.organizedLayout ?? undefined;
      const plan = separated
        ? generateSeparatedSquareCity(result.apps, previous)
        : generateOrganizedCity(result.apps, previous);
      const changed = JSON.stringify(plan) !== JSON.stringify(previous);
      layoutDocument = createLayoutDocument(
        layout,
        separated ? layoutDocument.organizedLayout : plan,
        layoutDocument.activeEngine,
        separated ? plan : layoutDocument.separatedLayout,
      );
      layoutStorageFormat = "v2";
      city.setOrganizedPlan(plan);
      city.setApps(apps, organizedBuildingLayout(plan));
      if (changed) saveLayout();
    } else {
      if (ensureLayout(result.apps, layout)) saveLayout();
      city.setApps(apps, layout);
    }
    refreshNames();
    renderCategories();
    renderAppList();
    updateSummary();
    required("last-scan").textContent = formatTime(result.scannedAt);
    required("hidden-count").textContent = String(result.hiddenCount);
    showNotice(
      result.warnings.length
        ? result.warnings.join(" ")
        : `${apps.length} applications mapped into Living City.`,
      result.warnings.length ? "warning" : "info",
    );
    await refreshActivity();
  } catch (error) {
    showNotice(`Inventory failed: ${String(error)}`, "error");
  } finally {
    inventoryBusy = false;
    refresh.disabled = !!replay;
    refresh.textContent = "REFRESH CITY";
  }
}

let followRoute:(t:Trip)=>void=()=>{};
const volume=(n:number)=>n>=1048576?(n/1048576).toFixed(1)+" MiB":Math.round(n/1024)+" KiB";
function showRoutes(sample:Traffic,trips:Trip[]) {
  const label=(id:string)=>{
    const app=apps.find(a=>a.id===id);
    return app ? privacyName(app) : id==="core" ? "System core" : id==="downloads" ? "Downloads" : "Internet";
  };
  required("net-in").textContent=volume(sample.received);
  required("io-total").textContent=volume(sample.io);
  required("route-note").textContent=settings.reducedMotion?"Motion paused in Settings.":"Since last sample · Select a trip to follow";
  const list=required("trips");
  list.replaceChildren();
  for(const t of [...trips].sort((a,b)=>Number(b.kind==="plane")-Number(a.kind==="plane"))) {
    const button=document.createElement("button");
    button.className="trip "+t.kind;
    const title=document.createElement("strong"), meta=document.createElement("small");
    title.textContent=label(t.from)+" → "+label(t.to);
    meta.textContent=t.kind.toUpperCase()+"   /   "+t.reason;
    button.append(meta,title);
    button.title=title.textContent;
    button.onclick=()=>{if(trips.includes(t)) followRoute(t); else button.remove();};
    list.append(button);
  }
}

const monitorKey="ai-city-chrome-monitor";
let monitorSince=Date.now();
let previousDownloads:ChromeDownload[]|null=null;
let flightTimeout=0;
function replayDownload() {
  if(settings.reducedMotion) {
    showNotice("Turn off Reduced motion in Settings to replay a flight.");
    return;
  }
  const trips=city.dispatch({io:0,files:[],received:0,watching:true,flight:"Chrome replay"},[]);
  const plane=trips.find(t=>t.kind==="plane");
  if(plane) followRoute(plane);
}

function downloadFeed(t:Traffic) {
  const feed=required("download-feed");
  const rows=t.chrome;
  feed.hidden=false;
  if(!rows){
    feed.textContent=t.watching?"Chrome unavailable · Watching Downloads folder":"Download monitoring unavailable";
    return;
  }
  const fresh=rows.filter(d=>d.state===1 && d.ended>=monitorSince &&
    !previousDownloads?.some(p=>p.started===d.started && p.state===1 && p.ended===d.ended));
  const latest=fresh[0];
  if(latest){
    t.files.unshift(latest.bytes);
    t.flight="Chrome completed";
    const banner=required("flight-notice");
    banner.textContent="Chrome download complete · "+(settings.reducedMotion?"Dismiss":"Follow flight →");
    banner.hidden=false;
    banner.onclick=()=>{banner.hidden=true;if(!settings.reducedMotion) replayDownload();};
    clearTimeout(flightTimeout);
    flightTimeout=window.setTimeout(()=>banner.hidden=true,20000);
  }
  if(previousDownloads && JSON.stringify(rows)===JSON.stringify(previousDownloads) && feed.childElementCount) return;
  previousDownloads=rows;
  const heading=document.createElement("strong");
  heading.textContent="CHROME  ·  LAST 24 HOURS";
  feed.replaceChildren(heading);
  if(!rows.length) feed.append("No recent downloads");
  for(const d of rows){
    const item=document.createElement("button");
    const status=["In progress","Complete","Canceled","Interrupted"][d.state]??"Unknown";
    const size=d.bytes>=1048576?(d.bytes/1048576).toFixed(1)+" MiB":d.bytes>=1024?(d.bytes/1024).toFixed(1)+" KiB":d.bytes+" B";
    item.textContent=status+" · "+size+" · "+formatTime((d.ended>0?d.ended:d.started)/1000);
    item.disabled=d.state!==1;
    if(d.state===1){
      item.textContent+="  ↗";
      item.title="Replay Internet → Downloads";
      item.onclick=replayDownload;
    }
    feed.append(item);
  }
}

const log40=new Timeline();
let replay:Sample|null=null,playing=0,layer:Layer="city";
let playlist:Sample[]=[];
function trend(canvas:HTMLCanvasElement,points:number[][],maximum:number[],labels=false){
  const ctx=canvas.getContext("2d")!,w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  ctx.strokeStyle="#19324a";ctx.lineWidth=1;
  for(let j=1;j<4;j++){ctx.beginPath();ctx.moveTo(0,j*h/4);ctx.lineTo(w,j*h/4);ctx.stroke()}
  ["#58edd2","#ffbd65"].forEach((color,i)=>{
    ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=2.5;ctx.beginPath();
    if(labels){ctx.font="bold 15px Segoe UI";ctx.fillText((i?"RAM ":"CPU ")+maximum[i].toFixed(1)+(i?" MiB":"%")+" peak",i*137+6,18)}
    points.forEach((p,j)=>ctx.lineTo(3+j*(w-6)/Math.max(points.length-1,1),h-4-p[i]*(h-(labels?30:8))/Math.max(0.01,maximum[i])));
    ctx.stroke();
  });
}
function appChart(id:string){
  const list=replay?playlist:log40.all();
  const end=replay?list.indexOf(replay)+1:list.length;
  const points=list.slice(Math.max(0,end-60),end).map(row=>{
    const u=row.updates.find(a=>a.id===id);
    return [u?.cpu??0,(u?.memory??0)/1048576];
  });
  trend(required<HTMLCanvasElement>("app-trace"),points,[0,1].map(i=>Math.max(0,...points.map(p=>p[i]))),true);
}
function rank40(){
  const el=required("leaders");el.replaceChildren();
  if(layer==="city")return;
  const amount=(a:AppView)=>layer==="cpu"?a.cpu??0:(a.memory??0)/1048576;
  for(const a of apps.filter(a=>a.active).sort((a,b)=>amount(b)-amount(a)).slice(0,3)){
    const b=document.createElement("button"),name=document.createElement("span"),value=document.createElement("b");
    name.textContent=privacyName(a);
    value.textContent=amount(a).toFixed(layer==="cpu"?1:0)+(layer==="cpu"?"%":" MiB");
    b.append(name,value);b.onclick=()=>{required("home").click();city.select(a.id,true)};el.append(b);
  }
}
function lens40(mode:Layer){
  layer=mode;city.setLayer(mode);
  for(const b of document.querySelectorAll<HTMLButtonElement>("[data-lens]"))b.setAttribute("aria-pressed",String(b.dataset.lens===mode));
  required("scale-key").hidden=mode==="city";
  document.querySelector<HTMLElement>(".district-key")!.hidden=mode!=="city";
  required("scale-text").textContent=mode==="cpu"?"CPU · <0.5 / 0.5 / 2 / 5 / 15%+":"RAM · <64 / 64 / 256 / 512 / 1024+ MiB";
  rank40();
}
function timelineView(){
  if(required("timeline").hidden)return;
  const list=replay?playlist:log40.all(),seek=required<HTMLInputElement>("seek");
  seek.max=String(Math.max(0,list.length-1));seek.disabled=list.length<2;
  seek.value=String(replay?list.indexOf(replay):list.length-1);
  required("cursor").textContent=replay?"Replay · "+formatTime(replay.sampledAt):"Live · "+(list.length?formatTime(list[list.length-1].sampledAt):"Waiting");
  required("span40").textContent=list.length?list.length+" samples from "+formatTime(list[0].sampledAt):"";
  required("play40").textContent=playing?"Pause":"Play";
  trend(required<HTMLCanvasElement>("trace"),list.map(s=>[s.traffic.station?.cpu??0,s.traffic.station?.ram??0]),[100,100]);
}
function present40(frame:Sample){
  processes=frame.processes;
  const t=frame.traffic,v=t.station;
  stationDisplay(t,frame.sampledAt);
  required("total-cpu").textContent=v?Math.round(v.cpu)+"%":"—";
  required("total-ram").textContent=v?Math.round(v.ram)+"%":"—";
  required("route-title").textContent=replay?"REPLAY · "+formatTime(frame.sampledAt):"LIVE ROUTES";
  required("render-state").textContent=replay?"REPLAY":paused?"RENDER PAUSED":"RENDER LIVE";
  required("traffic").textContent=volume(t.io)+" I/O in sample"+(replay?" · Replay":t.watching?" · Downloads on":"");
  city.syncPeople(processes);
  city.updateActivity(applyActivity(apps,frame.updates));
  showRoutes(t,city.dispatch(t,frame.updates));
  unknownProcessCount=frame.unknownProcessCount;
  required("unknown-count").textContent=String(unknownProcessCount);
  required("last-sample").textContent=formatTime(frame.sampledAt);
  updateSummary();renderAppList();renderProcesses();renderDetails();rank40();timelineView();
}
function wire40(){
  const panel=required("timeline"),seek=required<HTMLInputElement>("seek");
  const stop=()=>{clearInterval(playing);playing=0};
  const live=()=>{
    stop();replay=null;playlist=[];document.body.classList.remove("rewind");
    required<HTMLButtonElement>("refresh").disabled=inventoryBusy;
    city.clearTrips();
    if(log40.latest)present40(log40.latest);
    if(monitoringFailed)void refreshActivity();
  };
  const jump=(i:number)=>{
    if(!replay)playlist=log40.all();
    if(!playlist[i])return;
    replay=playlist[i];document.body.classList.add("rewind");
    required<HTMLButtonElement>("refresh").disabled=true;
    required("flight-notice").hidden=true;
    city.clearTrips();present40(replay);
  };
  for(const b of document.querySelectorAll<HTMLButtonElement>("[data-lens]"))b.onclick=()=>lens40(b.dataset.lens as Layer);
  required("history-toggle").onclick=()=>{
    panel.hidden=!panel.hidden;
    required("history-toggle").setAttribute("aria-expanded",String(!panel.hidden));
    if(panel.hidden && replay)live();
    if(!panel.hidden){required("studio").hidden=true;required("map30").hidden=true;timelineView()}
  };
  seek.oninput=()=>{stop();jump(Number(seek.value))};
  required("live40").onclick=live;
  required("clear40").onclick=()=>{
    live();log40.clear();changes.length=0;history30.clear();lastActive=undefined;
    required("reply").textContent="Session history cleared.";timelineView();renderDetails();void refreshActivity();
  };
  required("play40").onclick=()=>{
    if(playing){stop();timelineView();return}
    if(log40.length<2){showNotice("Wait for two activity samples to replay.");return}
    if(!replay || replay===playlist[playlist.length-1])jump(0);
    playing=window.setInterval(()=>{
      if(paused)return;
      const n=playlist.indexOf(replay!)+1;
      if(n>=playlist.length){stop();timelineView()}else jump(n);
    },1000);
    timelineView();
  };
}

let updateInsights:((s:ActivityResult)=>void)|undefined;
async function refreshActivity(): Promise<void> {
  if (sampleInFlight) return;
  sampleInFlight = true;
  try {
    const watch = required<HTMLSelectElement>("watch").value === "on";
    const result = await invoke<ActivityResult>("sample_activity", { watch });
    stationSample(result.traffic,result.updates,result.processes);
    result.processes.sort((a,b)=>b.cpu-a.cpu || b.memory-a.memory);
    const t=result.traffic;
    if(watch && required<HTMLSelectElement>("watch").value==="on")downloadFeed(t);
    else {t.files=[];t.chrome=null}
    updateInsights?.(result);
    const frame=log40.add(result);
    const recovered=monitoringFailed;
    monitoringFailed=false;
    if(replay)return;
    present40(frame);
    if (recovered) showNotice("Activity monitoring recovered; live building state is current.");
  } catch (error) {
    monitoringFailed = true;
    if(replay)return;
    unknownProcessCount = null;
    processes=[];
    city.syncPeople([]);
    renderProcesses();
    required("trips").replaceChildren();
    required("traffic").textContent = "Activity unavailable";
    city.updateActivity(applyActivity(apps, []));
    required("unknown-count").textContent = "N/A";
    required("last-sample").textContent = "Unavailable";
    updateSummary();
    renderAppList();
    renderDetails();
    showNotice(`Activity monitoring failed; the static city is still available. ${String(error)}`, "warning");
  } finally {
    sampleInFlight = false;
  }
}

async function activityLoop(): Promise<void> {
  await refreshActivity();
  window.setTimeout(() => void activityLoop(), paused ? 30_000 : 3_000);
}

function setPaused(value: boolean): void {
  if (paused === value) return;
  paused = value;
  city.setPaused(paused);
  required("render-state").textContent = replay?"REPLAY":paused ? "RENDER PAUSED" : "RENDER LIVE";
  required("render-state").classList.toggle("paused", paused);
}

async function bindWindowState(): Promise<void> {
  let minimized = false;
  const update = () => setPaused(minimized || document.hidden);
  document.addEventListener("visibilitychange", update);
  const appWindow = getCurrentWindow();
  minimized = await appWindow.isMinimized();
  await appWindow.onResized(async () => {
    minimized = await appWindow.isMinimized();
    update();
  });
  update();
}

const history30=new Map<string,number[][]>();
const changes:{time:Date;label:string;id:string}[]=[];
let lastActive:Map<string,boolean>|undefined;
function stationDisplay(t:Traffic,stamp:number){
  const v=t.station;
  const percent=(x:number|null)=>x==null?"N/A":Math.round(x)+"%";
  if(v)required("vitals").textContent=[
    "Power plant "+percent(v.cpu)+"  ·  RAM "+percent(v.ram)+"  ·  GPU peak engine "+percent(v.gpu),
    "Fullest disk "+percent(v.disk)+"  ·  CPU "+(v.temp==null?"sensor unavailable":Math.round(v.temp)+"°C"),
    "Removable drives "+v.removable+"  ·  Radio "+(v.bluetooth?"detected":"unavailable")+"  ·  Bin "+(v.recycled??"—"),
    "Outbound "+volume(t.sent??0)+"  ·  "+formatTime(stamp)
  ].join("\n");
}
function stationSample(t:Traffic,updates:ActivityUpdate[],processes:RunningProcess[]){
  const next=new Map(updates.map(u=>[u.id,u.active]));
  if(lastActive){
    for(const [id,active] of next){
      if(lastActive.get(id)!==active)changes.unshift({id,label:lastActive.has(id)?active?"Opened":"Closed":"Added",time:new Date()});
    }
    for(const id of lastActive.keys())if(!next.has(id))changes.unshift({id,label:"Removed",time:new Date()});
    changes.splice(120);
  }
  lastActive=next;
  const current=new Set(processes.map(identity));
  for(const id of history30.keys())if(!current.has(id))history30.delete(id);
  const byApp=new Map(apps.map(a=>[a.id,a.category]));
  const io=new Set(updates.filter(u=>u.io).map(u=>u.id));
  for(const p of processes){
    const id=identity(p),h=history30.get(id)??[];
    h.push([p.cpu,p.memory/1048576]);if(h.length>36)h.shift();history30.set(id,h);
    const category=byApp.get(p.appId??"");
    p.role=!p.appId?"Maintenance":io.has(p.appId)?"Courier":category==="Development"?"Programmer":category==="Creative"?"Artist":category==="Gaming"?"Gamer":"Employee";
    if(p.cpu>0 && /^(TiWorker|MoUsoCoreWorker|TrustedInstaller)\.exe$/i.test(p.name))t.patrol="Possible Windows servicing";
    if(p.cpu>1 && /^MsMpEng\.exe$/i.test(p.name))t.patrol="Defender activity · possible scan";
  }
}
function graph(target:string|Trip){
  const canvas=required<HTMLCanvasElement>("spark");
  const data=typeof target==="string"?replay?playlist.slice(Math.max(0,playlist.indexOf(replay)-35),playlist.indexOf(replay)+1).map(s=>{
    const p=s.processes.find(p=>identity(p)===target);
    return [p?.cpu??0,(p?.memory??0)/1048576];
  }):history30.get(target):undefined;
  canvas.hidden=!data;
  if(!data)return;
  const g=canvas.getContext("2d")!;
  g.clearRect(0,0,190,66);
  ["#49edcf","#ffb664"].forEach((color,i)=>{
    const max=Math.max(1,...data.map(d=>d[i]));
    g.fillStyle=g.strokeStyle=color;g.fillText((i?"RAM ":"CPU ")+max.toFixed(1)+(i?" MiB":"%")+" peak",i*87,11);
    g.beginPath();
    data.forEach((d,j)=>g.lineTo(j*5+5,63-43*d[i]/max));g.stroke();
  });
}
function tools30(mode:(m:CameraMode)=>void){
  const panel=required("studio"),map=required<HTMLCanvasElement>("map30"),rain=required<HTMLCanvasElement>("rain");
  const ask=required<HTMLInputElement>("ask"),reply=required("reply");
  const appWindow=getCurrentWindow();
  let backdrop=false;
  const go=(id:string)=>{mode("fly");city.select(id,true);panel.hidden=true;};
  function answer(q:string){
    q=q.trim().toLowerCase();
    const title=(p:RunningProcess)=>settings.privacy==="full"?p.name:"PID "+p.pid;
    if(q==="cpu map" || q==="memory map" || q==="normal map"){
      lens40(q==="cpu map"?"cpu":q==="memory map"?"ram":"city");panel.hidden=true;return;
    }
    if(q==="show hardware" || q==="go home" || q==="start tour"){
      panel.hidden=true;required(q==="go home"?"home":q==="start tour"?"tour-mode":"systems").click();return;
    }
    if(/biggest|largest|most active/.test(q)){
      const score=(a:AppView)=>q.includes("active")?a.cpu??0:a.installedSizeBytes??0;
      const best=[...apps].sort((a,b)=>score(b)-score(a))[0];
      if(best && score(best)>0)go(best.id);else reply.textContent="No matching measurement yet.";return;
    }
    if(/report|summary/.test(q)){
      const data=replay?playlist.slice(0,playlist.indexOf(replay)+1):log40.all();
      const stats=data.map(r=>r.traffic.station).filter(v=>!!v);
      if(!stats.length){reply.textContent="Waiting for readings.";return}
      reply.textContent=stats.length+" session samples · CPU peak "+Math.round(Math.max(...stats.map(v=>v.cpu)))+"% · RAM peak "+Math.round(Math.max(...stats.map(v=>v.ram)))+"% · "+processes.length+" processes in this sample.";return;
    }
    if(/change|today|recent/.test(q)){
      const date=new Date().toDateString();
      reply.textContent="Today · this session\n"+(changes.filter(c=>c.time.toDateString()===date && (!replay || c.time.getTime()<(replay.sampledAt+1)*1000)).slice(0,12).map(c=>c.time.toLocaleTimeString()+" "+c.label+" "+(apps.some(a=>a.id===c.id)?routeName(c.id):"application")).join("\n")||"No changes observed.");
    }else if(/background|running|services/.test(q)){
      reply.textContent=processes.length+" running processes including background services. Open Processes for the complete list.\n"+processes.slice(0,8).map(title).join(", ");
      required("process-tab").click();
    }else if(/ram\b|memory|slow|cpu|load/.test(q)){
      const memory=/ram\b|memory/.test(q);
      reply.textContent="Highest "+(memory?"RAM":"CPU")+" use in sample\n"+[...processes].sort((a,b)=>memory?b.memory-a.memory:b.cpu-a.cpu).slice(0,6).map(p=>title(p)+" · "+(memory?Math.round(p.memory/1048576)+" MiB":p.cpu.toFixed(2)+"%")).join("\n");
    }else{
      const term=q.replace(/^(take me to|go to|show me|fly to|find)\s+/,"").replace(/[?.!]$/,"");
      const a=term && apps.find(a=>privacyName(a).toLowerCase().includes(term));
      if(a)go(a.id);else reply.textContent="Try “Show me RAM”, “What changed today?” or “Take me to Chrome”.";
    }
  }
  for(const id of ["cpu","ram","bg","today"])required(id+"Q").onclick=()=>answer(id==="bg"?"background":id);
  const voice=required<HTMLButtonElement>("speak40");
  voice.onclick=async()=>{
    if(voice.disabled)return;
    voice.disabled=true;voice.textContent="Listening…";
    try{
      const phrase=await invoke<string>("listen_once");
      ask.value=phrase;answer(phrase);
    }catch(e){reply.textContent=String(e)}
    finally{voice.disabled=false;voice.textContent="Voice command"}
  };
  ask.onkeydown=e=>{if(e.key==="Enter")answer(ask.value)};
  required("search").addEventListener("keydown",e=>{if(e.key==="Enter" && filteredApps()[0])go(filteredApps()[0].id)});
  required("tools").onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden)map.hidden=true;};
  required("drive").onclick=()=>{mode("fly");city.drive();panel.hidden=true;required("navigation-hint").textContent="W / S ACCELERATE · A / D STEER · ESC EXIT";};
  required("drone").onclick=()=>{mode("fly");panel.hidden=true;required("city-canvas").focus();required("navigation-hint").textContent="WASD FLY · E / Q ALTITUDE · DRAG LOOK";};
  required("garden").onclick=()=>{mode("fly");panel.hidden=true;if(!city.garden())showNotice("No large park fits this layout.")};
  required("systems").onclick=()=>{mode("fly");city.hardware();panel.hidden=true};
  required("enter").onclick=()=>{mode("walk");city.enter();panel.hidden=true};
  required("open-app").onclick=async()=>{
    if(replay)return;
    if(!selectedId || settings.privacy==="generic"){showNotice("Show application names before opening a shortcut.");return;}
    try{await invoke("open_application",{id:selectedId})}catch(e){showNotice(String(e),"warning")}
  };
  required("gps").onclick=()=>{map.hidden=false;panel.hidden=true};
  map.onclick=e=>{
    const plan=city.plan;if(!plan)return;
    const x=(2*e.offsetX/map.clientWidth-1)*plan.bounds.halfWidth,z=(2*e.offsetY/map.clientHeight-1)*plan.bounds.halfDepth;
    const nearest=Object.values(plan.buildings).filter(b=>!b.archived).sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z))[0];
    if(nearest && Math.hypot(x-nearest.x,z-nearest.z)<19)go(nearest.appId);
    else{mode("fly");city.visit(x,z)}
  };
  setInterval(()=>{
    const plan=city.plan;
    if(!plan||map.hidden||paused)return;
    const g=map.getContext("2d")!,sx=180/plan.bounds.halfWidth,sz=83/plan.bounds.halfDepth;
    g.setTransform(sx,0,0,sz,180,83);g.clearRect(-180/sx,-83/sz,360/sx,166/sz);
    g.strokeStyle="#355777";g.lineWidth=3;g.beginPath();
    for(const r of plan.roads){g.moveTo(r.start.x,r.start.z);g.lineTo(r.end.x,r.end.z)}g.stroke();
    for(const b of Object.values(plan.buildings))if(!b.archived){
      g.fillStyle=b.appId===selectedId?"#ffae42":"#61bacf";g.fillRect(b.x-6,b.z-6,12,12);
    }
    const a=city.eye;g.fillStyle="#44ffab";g.fillRect(a.x-10,a.z-10,20,20);
    const b=selectedId && plan.buildings[selectedId];
    if(b){g.strokeStyle="#ffb952";g.lineWidth=5;g.beginPath();g.moveTo(a.x,a.z);for(const p of city.directions(b.appId))g.lineTo(p.x,p.z);g.lineTo(b.x,b.z);g.stroke()}
  },220);
  const photo=async(on:boolean,wall=false)=>{
    document.body.classList.toggle("photo",on);panel.hidden=true;
    if(on)required("city-canvas").focus();
    try{
      if(wall||backdrop){
        if(wall && !settings.reducedMotion){mode("fly");city.startTour()}
        await appWindow.setAlwaysOnBottom(wall);backdrop=wall;
        await appWindow.setFullscreen(wall);city.backdrop=wall;
        if(!wall)city.stopTour();
      }
    }catch(e){city.backdrop=false;backdrop=false;document.body.classList.remove("photo");await appWindow.setAlwaysOnBottom(false);showNotice(String(e),"warning")}
    window.dispatchEvent(new Event("resize"));
  };
  required("photo").onclick=()=>void photo(true);
  required("wall").onclick=()=>void photo(true,true);
  document.addEventListener("keydown",e=>{
    if(e.key!=="Escape")return;
    if(!required("timeline").hidden)required("history-toggle").click();
    if(document.body.classList.contains("photo")){e.stopImmediatePropagation();void photo(false)}
    else if(city.driving)mode("fly");
    panel.hidden=map.hidden=true;
  },true);
  const coords=required<HTMLInputElement>("solar");
  coords.onchange=()=>{
    const pair=coords.value.split(",").map(s=>s.trim()?Number(s):NaN);
    const coordinates:[number,number]|undefined=pair.length===2 && Math.abs(pair[0])<=90 && Math.abs(pair[1])<=180?[pair[0],pair[1]]:undefined;
    city.setCoordinates(coordinates);
    required("sun-note").textContent=coordinates?"Solar lighting enabled in Local time.":"Using 6 am / 6 pm · enter two decimal coordinates.";
  };
  const weather=required<HTMLSelectElement>("weather");
  weather.onchange=()=>city.weather=weather.value;
  const ctx=rain.getContext("2d")!;
  rain.width=960;rain.height=600;
  setInterval(()=>{
    rain.hidden=!(["rain","storm"].includes(city.weather))||settings.reducedMotion||paused||city.eye.y>2200;
    if(rain.hidden)return;
    const t=performance.now();
    ctx.clearRect(0,0,960,600);
    ctx.fillStyle=city.weather==="storm" && t%14700<155?"#d6eeff50":"#0a203321";ctx.fillRect(0,0,960,600);
    ctx.strokeStyle="#c5eaff69";ctx.beginPath();
    for(let i=0;i<220;i++){
      const x=(i*421.5-t*0.17)%980,y=(i*129.43+t*(0.7+0.08*(i%4)))%625;
      ctx.moveTo(x<0?x+980:x,y);ctx.lineTo((x<0?x+980:x)-3,y+15);
    }ctx.stroke();
  },40);
}

function bindControls(): void {
  required<HTMLInputElement>("search").addEventListener("input", renderAppList);
  required<HTMLSelectElement>("category-filter").addEventListener("change", renderAppList);
  required<HTMLInputElement>("active-only").addEventListener("change", renderAppList);
  required<HTMLButtonElement>("refresh").addEventListener("click", () => void refreshInventory());
  required<HTMLButtonElement>("close-details").addEventListener("click", () => city.select(null));
  required<HTMLButtonElement>("open-help").addEventListener("click", openOnboarding);
  required<HTMLButtonElement>("backup-city").addEventListener("click", () => void exportLocalFile("backup"));
  required<HTMLButtonElement>("export-diagnostics").addEventListener("click", () => void exportLocalFile("diagnostics"));
  required<HTMLButtonElement>("regenerate-city").addEventListener("click", () => void regenerateCity("separated"));
  required<HTMLButtonElement>("finish-onboarding").addEventListener("click", () => {
    settings.onboarded = true;
    saveSettings();
    required<HTMLDialogElement>("onboarding").close();
    required<HTMLCanvasElement>("city-canvas").focus();
  });

  const quality = required<HTMLSelectElement>("quality");
  quality.value = settings.quality;
  quality.addEventListener("change", () => {
    settings.quality = quality.value as QualityMode;
    settings.qualityManual = true;
    qualityGovernor = null;
    city.setQuality(settings.quality);
    saveSettings();
    updateQualitySource();
  });

  const renderScale = required<HTMLSelectElement>("render-scale");
  renderScale.value = settings.renderScale;
  renderScale.addEventListener("change", () => {
    settings.renderScale = renderScale.value as RenderScaleMode;
    city.setRenderScale(settings.renderScale);
    qualityGovernor = settings.renderScale === "auto" || settings.qualityManual
      ? null
      : new AdaptiveQualityGovernor(hardwareProfile?.suggestedQuality ?? settings.quality);
    saveSettings();
  });

  const frameRate = required<HTMLSelectElement>("frame-rate");
  frameRate.value = settings.frameRate;
  frameRate.addEventListener("change", () => {
    settings.frameRate = frameRate.value as FrameRateMode;
    city.setFrameRate(settings.frameRate);
    saveSettings();
    if (settings.frameRate === "unlimited") {
      showNotice("Unlimited mode can increase heat and power use; WebView rendering may still follow display refresh.", "warning");
    }
  });

  const sky = required<HTMLSelectElement>("sky");
  sky.onchange = () => city.sky = sky.value;
  required("overview").onclick = () => { setCameraMode("fly"); city.overview(); };

  const privacy = required<HTMLSelectElement>("privacy");
  privacy.value = settings.privacy;
  required("name-toggle").onclick=()=>{
    privacy.value=settings.privacy==="full"?"generic":"full";
    privacy.dispatchEvent(new Event("change"));
  };
  required("process-search").oninput=renderProcesses;
  privacy.addEventListener("change", () => {
    required("reply").textContent="Ask about your PC.";
    settings.privacy = privacy.value as PrivacyMode;rank40();
    refreshNames();
    required("trips").replaceChildren();
    saveSettings();
    renderAppList();
    renderDetails();
  });

  const tourButton = required<HTMLButtonElement>("tour-mode");
  const motion = required<HTMLInputElement>("reduced-motion");
  motion.checked = settings.reducedMotion;
  tourButton.disabled = settings.reducedMotion;
  motion.addEventListener("change", () => {
    settings.reducedMotion = motion.checked;
    city.setReducedMotion(settings.reducedMotion);
    tourButton.disabled = settings.reducedMotion;
    saveSettings();
  });

  for(const button of document.querySelectorAll<HTMLButtonElement>("#walk-pad button"))
    button.onclick=()=>city.walkStep(button.dataset.step!);
  const cameraButton = required<HTMLButtonElement>("camera-mode");
  const setCameraMode = (mode: CameraMode) => {
    cameraMode = mode;
    city.setCameraMode(mode);
    const walking = mode === "walk";
    required("walk-pad").hidden=!walking;
    cameraButton.textContent = walking ? "Exit walk" : "Walk";
    cameraButton.dataset.mode = mode;
    cameraButton.setAttribute("aria-pressed", String(walking));
    required("navigation-hint").textContent = walking
      ? "WASD WALK · DRAG LOOK · ESC EXIT WALK"
      : "WASD MOVE · DRAG LOOK · CLICK INSPECT · ESC CLOSE";
  };
  wire40();
  updateInsights=insights(routeName,id=>{required("home").click();city.select(id,true)},()=>settings.privacy==="full",()=>!settings.reducedMotion);
  tools30(setCameraMode);
  cameraButton.addEventListener("click", () => setCameraMode(cameraMode === "walk" ? "fly" : "walk"));
  setCameraMode("fly");
  city.inspect=target=>openSubject(target);
  trackSubject=target=>{
    setCameraMode("fly");
    if(typeof target==="string")city.visitPerson(target);
    else if(target.mesh.metadata?.trip===target)city.follow(target);
  };
  followRoute=t=>openSubject(t,true);
  required("airport").onclick=()=>{setCameraMode("fly");city.follow(null);};
  required("home").onclick=()=>setCameraMode("fly");
  const watch=required<HTMLSelectElement>("watch");
  const watchLabel=()=>required("watch-switch").textContent=watch.value==="on"?"Downloads + Chrome · On":"Enable Downloads + Chrome";
  watch.value=localStorage.getItem(monitorKey)==="on"?"on":"off";
  watchLabel();
  const syncWatch=()=>{
    if(replay)required("live40").click();
    localStorage.setItem(monitorKey,watch.value);
    previousDownloads=null;
    monitorSince=Date.now();
    required("download-feed").hidden=true;
    required("download-feed").replaceChildren();
    required("flight-notice").hidden=true;
    watchLabel();
    void refreshActivity();
  };
  watch.onchange=syncWatch;
  required("watch-switch").onclick=()=>{watch.value=watch.value==="on"?"off":"on";syncWatch();};
  for(const tab of ["apps","process","settings"]) required(tab+"-tab").onclick=()=>{
    for(const section of document.querySelectorAll(".control-rail section"))
      section.toggleAttribute("hidden",(section.classList.contains("settings-section")?"settings":section.classList.contains("process-section")?"process":"apps")!==tab);
    for(const id of ["apps","process","settings"]) required(id+"-tab").classList.toggle("chosen",id===tab);
    if(tab==="process") renderProcesses();
    document.querySelector(".control-rail")!.scrollTop=0;
  };

  tourButton.addEventListener("click", () => {
    if (tourButton.getAttribute("aria-pressed") === "true") {
      city.stopTour();
      return;
    }
    if (cameraMode === "walk" || city.driving) setCameraMode("fly");
    if (!city.startTour()) showNotice("City tour is disabled while Reduced motion is enabled.");
  });
  updateTourControl(false);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (cameraMode === "walk") setCameraMode("fly");
      else city.select(null);
      return;
    }
    const action = shortcutAction(
      event.key,
      event.target instanceof HTMLElement && event.target.matches("input, select, textarea"),
      event.ctrlKey || event.altKey || event.metaKey,
    );
    if (!action) return;
    event.preventDefault();
    if (action === "search") {required("apps-tab").click(); required<HTMLInputElement>("search").focus();}
    else if (action === "refresh") void refreshInventory();
    else openOnboarding();
  });
}

async function start(): Promise<void> {
  const persistenceNotice = await loadPersistentState();
  await applyHardwareQuality();
  if (!settings.qualityManual && settings.renderScale !== "auto") {
    qualityGovernor = new AdaptiveQualityGovernor(hardwareProfile?.suggestedQuality ?? settings.quality);
  }
  const displayRefreshRate = await detectDisplayRefreshRate();
  const canvas = required<HTMLCanvasElement>("city-canvas");
  city = new CityRenderer(
    canvas,
    (id) => {
      subject=null;
      selectedId = id;
      renderAppList();
      renderDetails();
    },
    (stats) => {
      latestRenderStats = stats;
      required("fps").textContent = String(stats.currentFps);
      if(city.backdrop)return;
      const renderScaleAdapted = city.adaptRenderScale(stats.averageFps);
      if (renderScaleAdapted) {
        showNotice(`Auto render scale adjusted for sustained ${stats.averageFps} FPS performance.`);
      }
      const adapted = renderScaleAdapted ? null : qualityGovernor?.sample(stats.averageFps, settings.quality);
      if (adapted && adapted !== settings.quality) {
        const previous = settings.quality;
        settings.quality = adapted;
        required<HTMLSelectElement>("quality").value = adapted;
        city.setQuality(adapted);
        saveSettings();
        updateQualitySource();
        console.info(
          `[AI City] Adaptive quality ${previous} -> ${adapted}; average ${stats.averageFps} FPS, ${stats.frameTimeMs} ms frame time.`,
        );
        showNotice(`Adaptive performance changed graphics quality to ${adapted}.`);
      }
    },
    updateTourControl,
    layoutDocument.activeEngine === "separated"
      ? layoutDocument.separatedLayout
      : layoutDocument.activeEngine === "organized"
        ? layoutDocument.organizedLayout
        : null,
    displayRefreshRate,
  );
  city.setQuality(settings.quality);
  city.setRenderScale(settings.renderScale);
  city.setFrameRate(settings.frameRate);
  city.setReducedMotion(settings.reducedMotion);
  bindControls();
  if (!settings.onboarded) openOnboarding();
  await bindWindowState();
  await refreshInventory();
  window.setInterval(()=>{if(!paused && !sampleInFlight)void refreshInventory(true)},120000);
  if (persistenceNotice) showNotice(persistenceNotice, "warning");
  window.setTimeout(() => void activityLoop(), 3000);
}

window.addEventListener("DOMContentLoaded", () => {
  void start().catch((error) => showNotice(`AI City could not start: ${String(error)}`, "error"));
});
