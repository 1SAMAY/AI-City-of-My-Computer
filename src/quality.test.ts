import { initialQuality } from "./quality.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

check(
  initialQuality("balanced", false, "eco") === "eco",
  "automatic settings should accept the safe local recommendation",
);
check(
  initialQuality("high", true, "eco") === "high",
  "a manual override must always win over automatic selection",
);

console.log("initial quality selection check passed");
