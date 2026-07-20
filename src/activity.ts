export interface ActivityUpdate {
  id: string;
  active: boolean;
  matchedProcessCount: number;
}

export function applyActivity(
  apps: ActivityUpdate[],
  updates: ActivityUpdate[],
): ActivityUpdate[] {
  const byId = new Map(updates.map((update) => [update.id, update]));
  return apps.map((app) => {
    const update = byId.get(app.id);
    app.active = update?.active ?? false;
    app.matchedProcessCount = update?.matchedProcessCount ?? 0;
    return {
      id: app.id,
      active: app.active,
      matchedProcessCount: app.matchedProcessCount,
    };
  });
}
