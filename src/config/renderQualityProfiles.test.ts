import { RENDER_QUALITY_PROFILES as profiles } from "./renderQualityProfiles.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

check(Object.keys(profiles).join(",") === "eco,balanced,high", "v0.1.1 must not add unprofiled Ultra mode");
check(profiles.eco.realLightLimit === 0, "Eco streetlights must remain emissive-only");
check(
  profiles.eco.realLightLimit < profiles.balanced.realLightLimit
    && profiles.balanced.realLightLimit < profiles.high.realLightLimit,
  "real-light limits must increase gradually",
);
check(
  profiles.eco.streetlightDistance < profiles.balanced.streetlightDistance
    && profiles.balanced.streetlightDistance < profiles.high.streetlightDistance,
  "streetlight distance must scale with quality",
);
check(!profiles.eco.shadowEnabled && !profiles.balanced.shadowEnabled && profiles.high.shadowEnabled,
  "only High may enable the profiled shadow path");
check(profiles.eco.hardwareScaling > profiles.balanced.hardwareScaling
  && profiles.balanced.hardwareScaling > profiles.high.hardwareScaling,
  "render scale must improve gradually");

console.log("central render quality profile check passed");
