import type { QualityName } from "./quality";

const MODES: QualityName[] = ["eco", "balanced", "high"];

export class AdaptiveQualityGovernor {
  private slowSamples = 0;
  private healthySamples = 0;
  private cooldown = 0;

  constructor(private readonly ceiling: QualityName) {}

  sample(fps: number, current: QualityName): QualityName {
    if (this.cooldown > 0) {
      this.cooldown -= 1;
      return current;
    }

    this.slowSamples = fps < 45 ? this.slowSamples + 1 : 0;
    this.healthySamples = fps >= 55 ? this.healthySamples + 1 : 0;
    const index = MODES.indexOf(current);

    if (this.slowSamples >= 8 && index > 0) {
      this.reset();
      return MODES[index - 1];
    }
    if (this.healthySamples >= 30 && index < MODES.indexOf(this.ceiling)) {
      this.reset();
      return MODES[index + 1];
    }
    return current;
  }

  private reset(): void {
    this.slowSamples = 0;
    this.healthySamples = 0;
    this.cooldown = 15;
  }
}
