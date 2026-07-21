import { CITY_DIMENSIONS as city } from "../config/cityDimensions.js";
import type { BuildingPlot, OrganizedApp } from "./organizedCity.js";

export interface BuildingDesign {
  height: number;
  width: number;
  depth: number;
  style: number;
  normalizedSize: number;
  sizeSource: "installed" | "default";
}

const DEFAULT_SIZE_BYTES = 256 * 1024 * 1024;
const MIN_REFERENCE_BYTES = 1024 * 1024;
const MAX_REFERENCE_BYTES = 100 * 1024 * 1024 * 1024;

const HEIGHT_MULTIPLIER: Record<string, number> = {
  Development: 1.12,
  Gaming: 1.06,
  Communication: 1.08,
  Creative: 1,
  Media: 0.96,
  Productivity: 0.92,
  Utilities: 0.76,
  Other: 0.88,
};

const CATEGORY_STYLES: Record<string, readonly number[]> = {
  Development: [0, 2, 3],
  Gaming: [1, 3],
  Communication: [3, 1],
  Creative: [1, 2],
  Media: [0, 3],
  Productivity: [0, 2],
  Utilities: [0, 1],
  Other: [0, 1, 2, 3],
};

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function hash32(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function normalizedInstalledSize(bytes: number | null | undefined): number {
  const reliable = Number.isFinite(bytes) && (bytes ?? 0) > 0 ? bytes! : DEFAULT_SIZE_BYTES;
  const logarithmic = (
    Math.log10(clamp(reliable, MIN_REFERENCE_BYTES, MAX_REFERENCE_BYTES))
    - Math.log10(MIN_REFERENCE_BYTES)
  ) / (Math.log10(MAX_REFERENCE_BYTES) - Math.log10(MIN_REFERENCE_BYTES));
  return clamp(logarithmic, 0, 1);
}

export function resolveBuildingDesign(app: OrganizedApp, plot: BuildingPlot): BuildingDesign {
  const normalizedSize = normalizedInstalledSize(app.installedSizeBytes);
  const maximumWidth = plot.width - city.buildingSetback * 2;
  const maximumDepth = plot.depth - city.buildingSetback * 2;
  const seed = hash32(app.id);
  const footprintScale = 0.5 + normalizedSize * 0.42;
  const widthVariation = 0.92 + ((seed >>> 8) % 17) / 100;
  const depthVariation = 0.92 + ((seed >>> 16) % 17) / 100;
  const minimumHeight = city.minimumBuildingHeight;
  const maximumHeight = Math.min(city.maximumBuildingHeight, plot.maximumHeight);
  const multiplier = HEIGHT_MULTIPLIER[app.category] ?? HEIGHT_MULTIPLIER.Other;
  const height = clamp(
    minimumHeight + normalizedSize * (maximumHeight - minimumHeight) * multiplier,
    minimumHeight,
    maximumHeight,
  );
  const styles = CATEGORY_STYLES[app.category] ?? CATEGORY_STYLES.Other;

  return {
    height: Math.round(height * 10) / 10,
    width: Math.round(clamp(
      maximumWidth * footprintScale * widthVariation,
      city.minimumBuildingWidth,
      Math.min(city.maximumBuildingWidth, maximumWidth),
    ) * 10) / 10,
    depth: Math.round(clamp(
      maximumDepth * footprintScale * depthVariation,
      city.minimumBuildingDepth,
      Math.min(city.maximumBuildingDepth, maximumDepth),
    ) * 10) / 10,
    style: styles[seed % styles.length],
    normalizedSize: Math.round(normalizedSize * 1000) / 1000,
    sizeSource: Number.isFinite(app.installedSizeBytes) && (app.installedSizeBytes ?? 0) > 0
      ? "installed"
      : "default",
  };
}
