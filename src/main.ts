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
    state.textContent=p?"RUNNING":monitoringFailed?"UNAVAILABLE":"ENDED";
    if(p){
      appId=p.appId??undefined;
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

  const reveal = settings.privacy !== "generic";
  required("detail-name").textContent = privacyName(app, true);
  required("detail-category").textContent = app.category;
  required("detail-state").textContent = app.active ? "ACTIVE NOW" : "STANDBY";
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
        version: "0.2.4",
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

async function refreshInventory(): Promise<void> {
  if (inventoryBusy) return;
  inventoryBusy = true;
  const refresh = required<HTMLButtonElement>("refresh");
  refresh.disabled = true;
  refresh.textContent = "SCANNING…";
  showNotice("Reading installed application metadata. Nothing on your computer is changed.");
  try {
    const result = await invoke<InventoryResult>("refresh_inventory");
    hiddenComponentCount = result.hiddenCount;
    inventoryWarnings = result.warnings;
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
    refresh.disabled = false;
    refresh.textContent = "REFRESH CITY";
  }
}

let followRoute:(t:Trip)=>void=()=>{};
function showRoutes(sample:Traffic,trips:Trip[]) {
  const label=(id:string)=>{
    const app=apps.find(a=>a.id===id);
    return app ? privacyName(app) : id==="core" ? "System core" : id==="downloads" ? "Downloads" : "Internet";
  };
  const volume=(n:number)=>n>=1048576?(n/1048576).toFixed(1)+" MiB":Math.round(n/1024)+" KiB";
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

async function refreshActivity(): Promise<void> {
  if (sampleInFlight) return;
  sampleInFlight = true;
  try {
    const watch = required<HTMLSelectElement>("watch").value === "on";
    const result = await invoke<ActivityResult>("sample_activity", { watch });
    city.syncPeople(result.processes);
    processes=result.processes.sort((a,b)=>b.cpu-a.cpu || b.memory-a.memory);
    renderProcesses();
    const t = result.traffic;
    if(watch && required<HTMLSelectElement>("watch").value==="on") downloadFeed(t);
    else { t.files=[]; t.chrome=null; }
    showRoutes(t,city.dispatch(t,result.updates));
    required("traffic").textContent = (t.io/1048576).toFixed(1) + " MiB I/O since last sample" +
      (watch ? t.watching ? " · " + t.files.length + " new/growing files (max 12)" : " · Downloads unavailable" : "");
    unknownProcessCount = result.unknownProcessCount;
    const recovered = monitoringFailed;
    monitoringFailed = false;
    city.updateActivity(applyActivity(apps, result.updates));
    required("unknown-count").textContent = String(result.unknownProcessCount);
    required("last-sample").textContent = formatTime(result.sampledAt);
    updateSummary();
    renderAppList();
    renderDetails();
    if (recovered) showNotice("Activity monitoring recovered; live building state is current.");
  } catch (error) {
    unknownProcessCount = null;
    monitoringFailed = true;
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
  required("render-state").textContent = paused ? "RENDER PAUSED" : "RENDER LIVE";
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
    settings.privacy = privacy.value as PrivacyMode;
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
    if (cameraMode === "walk") setCameraMode("fly");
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
  if (persistenceNotice) showNotice(persistenceNotice, "warning");
  window.setTimeout(() => void activityLoop(), 3000);
}

window.addEventListener("DOMContentLoaded", () => {
  void start().catch((error) => showNotice(`AI City could not start: ${String(error)}`, "error"));
});
