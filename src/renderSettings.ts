import type { QualityMode } from "./city.js";
import { RENDER_QUALITY_PROFILES } from "./config/renderQualityProfiles.js";

export type RenderScaleMode = "auto" | "50" | "67" | "75" | "85" | "100" | "native";
export type FrameRateMode = "30" | "60" | "90" | "120" | "144" | "165" | "240" | "display" | "unlimited";

const FIXED_SCALE: Partial<Record<RenderScaleMode, number>> = {
  "50": 0.5,
  "67": 0.67,
  "75": 0.75,
  "85": 0.85,
  "100": 1,
};
const AUTO_PRESSURE = [1, 0.85, 0.7] as const;

export function resolveRenderScale(
  mode: RenderScaleMode,
  quality: QualityMode,
  width: number,
  height: number,
  devicePixelRatio: number,
  pressureLevel = 0,
): { hardwareScaling: number; percent: number } {
  const dpr = Math.max(1, Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1);
  const cappedDpr = mode === "native" ? dpr : Math.min(dpr, 2);
  const physicalPixels = Math.max(1, width) * Math.max(1, height) * cappedDpr ** 2;
  let ratio = mode === "native" ? 1 : FIXED_SCALE[mode];
  if (mode === "auto") {
    const resolutionFactor = physicalPixels >= 7_000_000 ? 0.8 : physicalPixels >= 3_500_000 ? 0.9 : 1;
    ratio = RENDER_QUALITY_PROFILES[quality].autoRenderScale
      * resolutionFactor
      * AUTO_PRESSURE[Math.max(0, Math.min(AUTO_PRESSURE.length - 1, pressureLevel))];
  }
  ratio ??= 1;
  return {
    hardwareScaling: 1 / Math.max(0.25, ratio * cappedDpr),
    percent: Math.round(ratio * 100),
  };
}

export function frameRateCap(mode: FrameRateMode, displayRefreshRate: number): number | null {
  if (mode === "unlimited") return null;
  if (mode === "display") return Math.max(30, Math.round(displayRefreshRate || 60));
  return Number(mode);
}

export async function detectDisplayRefreshRate(sampleCount = 24): Promise<number> {
  const durations: number[] = [];
  let previous = performance.now();
  await new Promise<void>((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      resolve();
    };
    const timeout = setTimeout(finish, 750);
    const sample = (now: number) => {
      if (finished) return;
      const duration = now - previous;
      previous = now;
      if (duration > 1 && duration < 100) durations.push(duration);
      if (durations.length >= sampleCount) finish();
      else requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  const median = [...durations].sort((left, right) => left - right)[Math.floor(durations.length / 2)];
  const measured = median ? 1000 / median : 60;
  return [30, 60, 75, 90, 120, 144, 165, 240]
    .reduce((nearest, value) => Math.abs(value - measured) < Math.abs(nearest - measured) ? value : nearest, 60);
}

export function onePercentLowFps(frameDurations: number[]): number {
  if (!frameDurations.length) return 0;
  const sorted = frameDurations
    .filter((duration) => duration > 0 && Number.isFinite(duration))
    .map((duration) => 1000 / duration)
    .sort((left, right) => left - right);
  if (!sorted.length) return 0;
  const sampleCount = Math.max(1, Math.ceil(sorted.length * 0.01));
  return Math.round(sorted.slice(0, sampleCount).reduce((sum, fps) => sum + fps, 0) / sampleCount);
}

export class FrameLimiter {
  private lastFrameAt = 0;

  shouldRender(now: number, cap: number | null): boolean {
    if (!cap) {
      this.lastFrameAt = now;
      return true;
    }
    const interval = 1000 / cap;
    if (this.lastFrameAt && now - this.lastFrameAt < interval - 0.5) return false;
    this.lastFrameAt = this.lastFrameAt
      ? this.lastFrameAt + Math.floor((now - this.lastFrameAt + 0.5) / interval) * interval
      : now;
    return true;
  }

  reset(): void {
    this.lastFrameAt = 0;
  }
}

export class AdaptiveRenderScaleGovernor {
  private slowSamples = 0;
  private healthySamples = 0;
  private cooldown = 0;
  private level = 0;

  sample(fps: number, targetFps = 60): number | null {
    if (this.cooldown > 0) {
      this.cooldown -= 1;
      return null;
    }
    this.slowSamples = fps < targetFps * 0.87 ? this.slowSamples + 1 : 0;
    this.healthySamples = fps >= targetFps * 0.97 ? this.healthySamples + 1 : 0;
    if (this.slowSamples >= 8 && this.level < AUTO_PRESSURE.length - 1) {
      this.level += 1;
      this.resetSamples();
      return this.level;
    }
    if (this.healthySamples >= 30 && this.level > 0) {
      this.level -= 1;
      this.resetSamples();
      return this.level;
    }
    return null;
  }

  currentLevel(): number {
    return this.level;
  }

  reset(): void {
    this.level = 0;
    this.slowSamples = 0;
    this.healthySamples = 0;
    this.cooldown = 0;
  }

  private resetSamples(): void {
    this.slowSamples = 0;
    this.healthySamples = 0;
    this.cooldown = 15;
  }
}
