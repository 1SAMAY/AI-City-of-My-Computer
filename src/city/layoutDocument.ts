import { buildingForm, type BuildingLayout } from "../layout.js";
import {
  validateOrganizedCity,
  type OrganizedLayoutEngineVersion,
  type OrganizedCityPlan,
} from "./organizedCity.js";

export type CityLayoutEngine = "legacy" | "organized" | "separated";

export interface LayoutDocumentV2 {
  schemaVersion: 2;
  layoutEngineVersion: OrganizedLayoutEngineVersion;
  activeEngine: CityLayoutEngine;
  legacyLayout: Record<string, BuildingLayout>;
  organizedLayout: OrganizedCityPlan | null;
  separatedLayout: OrganizedCityPlan | null;
}

export interface ParsedLayoutDocument {
  document: LayoutDocumentV2;
  source: "empty" | "legacy-v1" | "v2";
  warnings: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseLegacyLayout(value: unknown): Record<string, BuildingLayout> {
  if (!isRecord(value)) return {};
  const layout: Record<string, BuildingLayout> = {};
  for (const [id, item] of Object.entries(value).slice(0, 5000)) {
    if (!id.startsWith("app-") || !isRecord(item)) continue;
    if (
      !finite(item.x)
      || !finite(item.z)
      || !finite(item.height)
      || !finite(item.rotation)
      || !finite(item.style)
      || typeof item.district !== "string"
    ) continue;
    const fallback = buildingForm(id);
    const width = finite(item.width) && item.width > 0 ? item.width : fallback.width;
    const depth = finite(item.depth) && item.depth > 0 ? item.depth : fallback.depth;
    if (item.height <= 0 || Math.abs(item.x) > 10_000 || Math.abs(item.z) > 10_000) continue;
    layout[id] = {
      x: item.x,
      z: item.z,
      height: item.height,
      width,
      depth,
      rotation: item.rotation,
      style: item.style,
      district: item.district,
    };
  }
  return layout;
}

export function createLayoutDocument(
  legacyLayout: Record<string, BuildingLayout>,
  organizedLayout: OrganizedCityPlan | null,
  activeEngine: CityLayoutEngine,
  separatedLayout: OrganizedCityPlan | null = null,
): LayoutDocumentV2 {
  if (organizedLayout) {
    const errors = validateOrganizedCity(organizedLayout);
    if (organizedLayout.layoutEngineVersion !== "organized-grid-v1") errors.unshift("wrong organized engine version");
    if (errors.length) throw new Error(`Organized layout is invalid: ${errors.slice(0, 5).join("; ")}`);
  }
  if (separatedLayout) {
    const errors = validateOrganizedCity(separatedLayout);
    if (separatedLayout.layoutEngineVersion !== "separated-square-plots-v1") {
      errors.unshift("wrong separated engine version");
    }
    if (errors.length) throw new Error(`Separated layout is invalid: ${errors.slice(0, 5).join("; ")}`);
  }
  const resolvedEngine = activeEngine === "separated" && separatedLayout
    ? "separated"
    : activeEngine === "organized" && organizedLayout
      ? "organized"
      : "legacy";
  return {
    schemaVersion: 2,
    layoutEngineVersion: separatedLayout ? "separated-square-plots-v1" : "organized-grid-v1",
    activeEngine: resolvedEngine,
    legacyLayout,
    organizedLayout,
    separatedLayout,
  };
}

export function parseLayoutDocument(raw: string | null): ParsedLayoutDocument {
  if (!raw?.trim()) {
    return { document: createLayoutDocument({}, null, "legacy"), source: "empty", warnings: [] };
  }

  try {
    const value = JSON.parse(raw) as unknown;
    if (isRecord(value) && value.schemaVersion === 2) {
      const warnings: string[] = [];
      const legacyLayout = parseLegacyLayout(value.legacyLayout);
      let organizedLayout: OrganizedCityPlan | null = null;
      if (isRecord(value.organizedLayout)) {
        try {
          const candidate = value.organizedLayout as unknown as OrganizedCityPlan;
          const errors = validateOrganizedCity(candidate);
          if (candidate.layoutEngineVersion !== "organized-grid-v1") errors.unshift("wrong engine version");
          if (errors.length) warnings.push(`Organized layout was rejected: ${errors.slice(0, 5).join("; ")}`);
          else organizedLayout = candidate;
        } catch (error) {
          warnings.push(`Organized layout was rejected: ${String(error)}`);
        }
      }
      let separatedLayout: OrganizedCityPlan | null = null;
      if (isRecord(value.separatedLayout)) {
        try {
          const candidate = value.separatedLayout as unknown as OrganizedCityPlan;
          const errors = validateOrganizedCity(candidate);
          if (candidate.layoutEngineVersion !== "separated-square-plots-v1") errors.unshift("wrong engine version");
          if (errors.length) warnings.push(`Separated layout was rejected: ${errors.slice(0, 5).join("; ")}`);
          else separatedLayout = candidate;
        } catch (error) {
          warnings.push(`Separated layout was rejected: ${String(error)}`);
        }
      }
      let requestedEngine: CityLayoutEngine = value.activeEngine === "separated"
        ? "separated"
        : value.activeEngine === "organized"
          ? "organized"
          : "legacy";
      if (requestedEngine === "organized" && !organizedLayout) {
        warnings.push("Organized layout is unavailable; the legacy renderer will be used.");
      }
      if (requestedEngine === "separated" && !separatedLayout) {
        requestedEngine = organizedLayout ? "organized" : "legacy";
        warnings.push(`Separated layout is unavailable; the ${requestedEngine} renderer will be used.`);
      }
      return {
        document: createLayoutDocument(legacyLayout, organizedLayout, requestedEngine, separatedLayout),
        source: "v2",
        warnings,
      };
    }

    return {
      document: createLayoutDocument(parseLegacyLayout(value), null, "legacy"),
      source: "legacy-v1",
      warnings: [],
    };
  } catch (error) {
    return {
      document: createLayoutDocument({}, null, "legacy"),
      source: "empty",
      warnings: [`Saved layout could not be read; the safe legacy renderer will be used. ${String(error)}`],
    };
  }
}

export function serializeLayoutDocument(document: LayoutDocumentV2): string {
  return JSON.stringify(createLayoutDocument(
    document.legacyLayout,
    document.organizedLayout,
    document.activeEngine,
    document.separatedLayout,
  ));
}
