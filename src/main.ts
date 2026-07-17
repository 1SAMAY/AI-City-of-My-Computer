import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { BuildingLayout, CityRenderer, QualityMode } from "./city";
import "./styles.css";

interface AppInfo {
  id: string;
  displayName: string;
  publisher: string;
  version: string;
  sourceType: string;
  category: string;
}

interface AppView extends AppInfo {
  active: boolean;
  matchedProcessCount: number;
}

interface InventoryResult {
  apps: AppInfo[];
  hiddenCount: number;
  warnings: string[];
  scannedAt: number;
}

interface ActivityResult {
  updates: Array<{ id: string; active: boolean; matchedProcessCount: number }>;
  unknownProcessCount: number;
  sampledAt: number;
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

type PrivacyMode = "full" | "selected" | "generic";

interface Settings {
  privacy: PrivacyMode;
  quality: QualityMode;
  reducedMotion: boolean;
}

const SETTINGS_KEY = "ai-city-settings-v1";
const LAYOUT_KEY = "ai-city-layout-v1";
const DEFAULT_SETTINGS: Settings = {
  privacy: "full",
  quality: "balanced",
  reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
};
const DISTRICT_CENTERS: Record<string, { x: number; z: number }> = {
  Gaming: { x: -62, z: -62 },
  Development: { x: 62, z: -62 },
  Creative: { x: -62, z: 62 },
  Media: { x: 62, z: 62 },
  Communication: { x: 0, z: 105 },
  Productivity: { x: 0, z: -105 },
  Utilities: { x: -112, z: 0 },
  Other: { x: 112, z: 0 },
};

let apps: AppView[] = [];
let layout: Record<string, BuildingLayout> = {};
let settings: Settings = { ...DEFAULT_SETTINGS };
let city: CityRenderer;
let selectedId: string | null = null;
let paused = false;
let sampleInFlight = false;
let inventoryBusy = false;

const required = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Required UI element #${id} is missing`);
  return element as T;
};

function parseSettings(raw: string | null): Settings {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<Settings> | null;
    return {
      privacy: ["full", "selected", "generic"].includes(value?.privacy ?? "")
        ? (value?.privacy as PrivacyMode)
        : DEFAULT_SETTINGS.privacy,
      quality: ["eco", "balanced", "high"].includes(value?.quality ?? "")
        ? (value?.quality as QualityMode)
        : DEFAULT_SETTINGS.quality,
      reducedMotion:
        typeof value?.reducedMotion === "boolean"
          ? value.reducedMotion
          : DEFAULT_SETTINGS.reducedMotion,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function parseLayout(raw: string | null): Record<string, BuildingLayout> {
  try {
    const value = JSON.parse(raw ?? "{}") as Record<
      string,
      Partial<BuildingLayout>
    >;
    const valid: Record<string, BuildingLayout> = {};
    for (const [id, item] of Object.entries(value).slice(0, 5000)) {
      if (
        id.startsWith("app-") &&
        [item.x, item.z, item.height, item.rotation, item.style].every(Number.isFinite) &&
        typeof item.district === "string"
      ) {
        valid[id] = item as BuildingLayout;
      }
    }
    return valid;
  } catch {
    return {};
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
  saveWithFallback("layout", JSON.stringify(layout));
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
    layout = parseLayout(legacyLayout);
    return `SQLite persistence is unavailable; this session is using the local browser fallback. ${String(error)}`;
  }

  settings = parseSettings(persisted.settings);
  layout = parseLayout(persisted.layout);
  try {
    await writePersistentState("settings", JSON.stringify(settings));
    await writePersistentState("layout", JSON.stringify(layout));
    if (persisted.migrated) {
      localStorage.removeItem(SETTINGS_KEY);
      localStorage.removeItem(LAYOUT_KEY);
    }
  } catch (error) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
    return `The local database was read, but its normalized state could not be saved. A browser fallback was retained. ${String(error)}`;
  }

  if (persisted.recovered) {
    return persisted.recoveryArchive
      ? "Corrupt local data was quarantined and a fresh SQLite database was created."
      : "Invalid legacy data was archived locally and safe defaults were restored.";
  }
  return persisted.migrated
    ? "Local persistence was initialized in SQLite; any existing browser data was migrated once."
    : "";
}

function hash32(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function ensureLayout(inventory: AppInfo[]): void {
  const occupied = new Set(Object.values(layout).map((item) => `${item.x.toFixed(1)},${item.z.toFixed(1)}`));
  let changed = false;

  for (const app of inventory) {
    if (layout[app.id]) continue;
    const district = DISTRICT_CENTERS[app.category] ? app.category : "Other";
    const center = DISTRICT_CENTERS[district];
    const hash = hash32(app.id);
    const width = 19;
    const slots = width * width;
    let placed = false;

    for (let probe = 0; probe < slots; probe += 1) {
      const slot = (hash + probe * 37) % slots;
      const x = center.x + ((slot % width) - 9) * 5.2;
      const z = center.z + (Math.floor(slot / width) - 9) * 5.2;
      const key = `${x.toFixed(1)},${z.toFixed(1)}`;
      if (occupied.has(key)) continue;
      occupied.add(key);
      layout[app.id] = {
        x,
        z,
        height: 5 + ((hash >>> 8) % 18),
        rotation: ((hash >>> 20) % 4) * (Math.PI / 2),
        style: (hash >>> 28) % 3,
        district,
      };
      placed = true;
      changed = true;
      break;
    }

    if (!placed) {
      const overflow = Object.keys(layout).length;
      const x = 180 + (overflow % 20) * 5.2;
      const z = -50 + Math.floor(overflow / 20) * 5.2;
      layout[app.id] = {
        x,
        z,
        height: 5 + ((hash >>> 8) % 18),
        rotation: 0,
        style: hash % 3,
        district,
      };
      changed = true;
    }
  }
  if (changed) saveLayout();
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

function renderDetails(): void {
  const panel = required("details-panel");
  const app = apps.find((item) => item.id === selectedId);
  panel.classList.toggle("empty", !app);
  required("details-empty").toggleAttribute("hidden", Boolean(app));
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

async function refreshInventory(): Promise<void> {
  if (inventoryBusy) return;
  inventoryBusy = true;
  const refresh = required<HTMLButtonElement>("refresh");
  refresh.disabled = true;
  refresh.textContent = "SCANNING…";
  showNotice("Reading installed application metadata. Nothing on your computer is changed.");
  try {
    const result = await invoke<InventoryResult>("refresh_inventory");
    apps = result.apps.map((app) => ({ ...app, active: false, matchedProcessCount: 0 }));
    ensureLayout(result.apps);
    city.setApps(apps, layout);
    renderCategories();
    renderAppList();
    updateSummary();
    required("last-scan").textContent = formatTime(result.scannedAt);
    required("hidden-count").textContent = String(result.hiddenCount);
    showNotice(
      result.warnings.length ? result.warnings.join(" ") : `${apps.length} applications mapped into the local city.`,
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

async function refreshActivity(): Promise<void> {
  if (!apps.length || sampleInFlight) return;
  sampleInFlight = true;
  try {
    const result = await invoke<ActivityResult>("sample_activity");
    const updates = new Map(result.updates.map((update) => [update.id, update]));
    for (const app of apps) {
      const update = updates.get(app.id);
      app.active = update?.active ?? false;
      app.matchedProcessCount = update?.matchedProcessCount ?? 0;
    }
    city.updateActivity(result.updates);
    required("unknown-count").textContent = String(result.unknownProcessCount);
    required("last-sample").textContent = formatTime(result.sampledAt);
    updateSummary();
    renderAppList();
    renderDetails();
  } catch (error) {
    showNotice(`Activity monitoring failed; the static city is still available. ${String(error)}`, "warning");
  } finally {
    sampleInFlight = false;
  }
}

async function activityLoop(): Promise<void> {
  await refreshActivity();
  window.setTimeout(() => void activityLoop(), paused ? 30_000 : 5_000);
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

  const quality = required<HTMLSelectElement>("quality");
  quality.value = settings.quality;
  quality.addEventListener("change", () => {
    settings.quality = quality.value as QualityMode;
    city.setQuality(settings.quality);
    saveSettings();
  });

  const privacy = required<HTMLSelectElement>("privacy");
  privacy.value = settings.privacy;
  privacy.addEventListener("change", () => {
    settings.privacy = privacy.value as PrivacyMode;
    saveSettings();
    renderAppList();
    renderDetails();
  });

  const motion = required<HTMLInputElement>("reduced-motion");
  motion.checked = settings.reducedMotion;
  motion.addEventListener("change", () => {
    settings.reducedMotion = motion.checked;
    city.setReducedMotion(settings.reducedMotion);
    saveSettings();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") city.select(null);
  });
}

async function start(): Promise<void> {
  const persistenceNotice = await loadPersistentState();
  const canvas = required<HTMLCanvasElement>("city-canvas");
  city = new CityRenderer(
    canvas,
    (id) => {
      selectedId = id;
      renderAppList();
      renderDetails();
    },
    (fps) => {
      required("fps").textContent = String(fps);
    },
  );
  city.setQuality(settings.quality);
  city.setReducedMotion(settings.reducedMotion);
  bindControls();
  await bindWindowState();
  await refreshInventory();
  if (persistenceNotice) showNotice(persistenceNotice, "warning");
  void activityLoop();
}

window.addEventListener("DOMContentLoaded", () => {
  void start().catch((error) => showNotice(`AI City could not start: ${String(error)}`, "error"));
});
