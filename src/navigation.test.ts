import { cinematicPose } from "./navigation.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

const start = cinematicPose(0);
const repeated = cinematicPose(30_000);
check(JSON.stringify(start) === JSON.stringify(repeated), "the local tour should loop deterministically");
check(start.x === 105 && start.y === 38 && start.z === 0, "the tour should start at the safe orbit");
check(cinematicPose(7_500).z === 105, "a quarter tour should reach the opposite axis");

console.log("cinematic tour path check passed");
