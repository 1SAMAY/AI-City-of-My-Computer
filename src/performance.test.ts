import { AdaptiveQualityGovernor } from "./performance.js";

function samples(governor: AdaptiveQualityGovernor, fps: number, count: number, quality: "eco" | "balanced" | "high") {
  let result = quality;
  for (let index = 0; index < count; index += 1) result = governor.sample(fps, result);
  return result;
}

const pressure = new AdaptiveQualityGovernor("balanced");
if (samples(pressure, 35, 7, "balanced") !== "balanced") throw new Error("brief pressure must not downgrade");
if (pressure.sample(35, "balanced") !== "eco") throw new Error("sustained pressure must downgrade one step");

const recovery = new AdaptiveQualityGovernor("balanced");
if (samples(recovery, 60, 29, "eco") !== "eco") throw new Error("recovery must be sustained");
if (recovery.sample(60, "eco") !== "balanced") throw new Error("stable recovery must restore one step");
if (samples(recovery, 60, 60, "balanced") !== "balanced") throw new Error("automatic quality must respect its ceiling");

console.log("adaptive quality governor check passed");
