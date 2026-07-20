export interface TourPose {
  x: number;
  y: number;
  z: number;
  targetY: number;
}

export interface TourBounds {
  radiusX: number;
  radiusZ: number;
  height: number;
  targetY: number;
}

export function cinematicPose(
  elapsedMs: number,
  bounds: TourBounds = { radiusX: 105, radiusZ: 105, height: 38, targetY: 8 },
): TourPose {
  const phase = ((elapsedMs % 30_000) / 30_000) * Math.PI * 2;
  return {
    x: Math.cos(phase) * bounds.radiusX,
    y: bounds.height + Math.sin(phase * 2) * bounds.height * 0.2,
    z: Math.sin(phase) * bounds.radiusZ,
    targetY: bounds.targetY,
  };
}
