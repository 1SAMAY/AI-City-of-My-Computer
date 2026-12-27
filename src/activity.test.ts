import { applyActivity } from "./activity.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

const apps = [
  { id: "app-one", active: true, matchedProcessCount: 2 },
  { id: "app-two", active: false, matchedProcessCount: 0 },
];

const failed = applyActivity(apps, []);
check(failed.every((app) => !app.active), "failure must clear every stale active state");
check(apps.every((app) => app.matchedProcessCount === 0), "failure must clear stale counts");

const recovered = applyActivity(apps, [
  { id: "app-one", active: false, matchedProcessCount: 0 },
  { id: "app-two", active: true, matchedProcessCount: 3, cpu: 12, memory: 1048576 },
]);
check(!apps[0].active && apps[1].active, "a later sample must restore live state");
check(recovered[1].matchedProcessCount === 3, "recovery must restore the process count");

check(recovered[1].cpu === 12 && recovered[1].memory === 1048576, "resource samples must reach buildings");
console.log("activity failure and recovery check passed");
