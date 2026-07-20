import { LANDMARKS } from "./landmarks.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

check(LANDMARKS.length === 2, "Day 9 should define exactly two premium landmarks");
check(new Set(LANDMARKS.map((item) => item.id)).size === 2, "landmark identities should be distinct");
check(new Set(LANDMARKS.map((item) => item.kind)).size === 2, "landmark forms should be distinct");
check(
  LANDMARKS.every((item) => Math.abs(item.x) < 170 && Math.abs(item.z) < 170),
  "landmarks should remain inside the collision-bounded city",
);

console.log("procedural landmark specification check passed");
