export interface BuildingLayout {
  x: number;
  z: number;
  height: number;
  width: number;
  depth: number;
  rotation: number;
  style: number;
  district: string;
}

interface LayoutApp {
  id: string;
  category: string;
  legacyIds: string[];
}

export const DISTRICT_CENTERS: Record<string, { x: number; z: number }> = {
  Gaming: { x: -62, z: -62 },
  Development: { x: 62, z: -62 },
  Creative: { x: -62, z: 62 },
  Media: { x: 62, z: 62 },
  Communication: { x: 0, z: 105 },
  Productivity: { x: 0, z: -105 },
  Utilities: { x: -112, z: 0 },
  Other: { x: 112, z: 0 },
};

export interface RoadSegment {
  district: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}

export function districtRoads(): RoadSegment[] {
  const roads: RoadSegment[] = [];
  for (const [district, center] of Object.entries(DISTRICT_CENTERS)) {
    if (center.x) {
      roads.push({
        district,
        x: center.x / 2,
        z: center.z,
        width: Math.abs(center.x),
        depth: 3.2,
      });
    }
    if (center.z) {
      roads.push({
        district,
        x: 0,
        z: center.z / 2,
        width: 3.2,
        depth: Math.abs(center.z),
      });
    }
  }
  return roads;
}

function hash32(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function buildingForm(id: string): Pick<
  BuildingLayout,
  "height" | "width" | "depth" | "rotation" | "style"
> {
  const hash = hash32(id);
  return {
    height: 5 + ((hash >>> 8) % 18),
    width: 3.1 + ((hash >>> 2) % 6) * 0.28,
    depth: 3.1 + ((hash >>> 12) % 6) * 0.28,
    rotation: ((hash >>> 20) % 4) * (Math.PI / 2),
    style: (hash >>> 28) % 4,
  };
}

export function ensureLayout(
  inventory: LayoutApp[],
  layout: Record<string, BuildingLayout>,
): boolean {
  const occupied = new Set(
    Object.values(layout).map((item) => `${item.x.toFixed(1)},${item.z.toFixed(1)}`),
  );
  let changed = false;

  for (const app of inventory) {
    if (layout[app.id]) continue;
    const archived = app.legacyIds.map((id) => layout[id]).find(Boolean);
    if (archived) {
      layout[app.id] = { ...archived };
      changed = true;
      continue;
    }

    const district = DISTRICT_CENTERS[app.category] ? app.category : "Other";
    const center = DISTRICT_CENTERS[district];
    const hash = hash32(app.id);
    const gridWidth = 19;
    const slots = gridWidth * gridWidth;
    const form = buildingForm(app.id);
    let placed = false;

    for (let probe = 0; probe < slots; probe += 1) {
      const slot = (hash + probe * 37) % slots;
      const x = center.x + ((slot % gridWidth) - 9) * 5.2;
      const z = center.z + (Math.floor(slot / gridWidth) - 9) * 5.2;
      const key = `${x.toFixed(1)},${z.toFixed(1)}`;
      if (occupied.has(key)) continue;
      occupied.add(key);
      layout[app.id] = {
        x,
        z,
        ...form,
        district,
      };
      placed = true;
      changed = true;
      break;
    }

    if (!placed) {
      const overflow = Object.keys(layout).length;
      layout[app.id] = {
        x: 180 + (overflow % 20) * 5.2,
        z: -50 + Math.floor(overflow / 20) * 5.2,
        ...form,
        district,
      };
      changed = true;
    }
  }
  return changed;
}
