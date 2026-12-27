export interface ActivityUpdate {
  id: string;
  active: boolean;
  matchedProcessCount: number;
  memory?: number;
  cpu?: number;
  io?: number;
  launchedBy?: string|null;
}

export function applyActivity(
  apps: ActivityUpdate[],
  updates: ActivityUpdate[],
): ActivityUpdate[] {
  const byId = new Map(updates.map((update) => [update.id, update]));
  return apps.map((app) => {
    const update = byId.get(app.id);
    app.cpu = update?.cpu ?? 0;
    app.memory = update?.memory ?? 0;
    app.active = update?.active ?? false;
    app.matchedProcessCount = update?.matchedProcessCount ?? 0;
    return {
      id: app.id, cpu: app.cpu, memory: app.memory,
      active: app.active,
      matchedProcessCount: app.matchedProcessCount,
    };
  });
}
