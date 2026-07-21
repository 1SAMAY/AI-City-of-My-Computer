import type { QualityName } from "../quality.js";

export interface RenderQualityProfile {
  hardwareScaling: number;
  autoRenderScale: number;
  glowEnabled: boolean;
  glowKernel: number;
  glowIntensity: number;
  fogDensity: number;
  streetlightDistance: number;
  realLightLimit: number;
  shadowEnabled: boolean;
  shadowMapSize: number;
  buildingDetail: "low" | "medium" | "high";
}

export const RENDER_QUALITY_PROFILES: Record<QualityName, RenderQualityProfile> = {
  eco: {
    hardwareScaling: 1.65,
    autoRenderScale: 0.6,
    glowEnabled: false,
    glowKernel: 16,
    glowIntensity: 0,
    fogDensity: 0.0005,
    streetlightDistance: 90,
    realLightLimit: 0,
    shadowEnabled: false,
    shadowMapSize: 0,
    buildingDetail: "low",
  },
  balanced: {
    hardwareScaling: 1.2,
    autoRenderScale: 0.83,
    glowEnabled: true,
    glowKernel: 20,
    glowIntensity: 0.65,
    fogDensity: 0.0007,
    streetlightDistance: 150,
    realLightLimit: 4,
    shadowEnabled: false,
    shadowMapSize: 0,
    buildingDetail: "medium",
  },
  high: {
    hardwareScaling: 1,
    autoRenderScale: 1,
    glowEnabled: true,
    glowKernel: 32,
    glowIntensity: 0.72,
    fogDensity: 0.0009,
    streetlightDistance: 240,
    realLightLimit: 8,
    shadowEnabled: true,
    shadowMapSize: 1024,
    buildingDetail: "high",
  },
};
