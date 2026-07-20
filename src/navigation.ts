export interface TourPose {
  x: number;
  y: number;
  z: number;
  targetY: number;
}

export function cinematicPose(elapsedMs: number): TourPose {
  const phase = ((elapsedMs % 30_000) / 30_000) * Math.PI * 2;
  return {
    x: Math.cos(phase) * 105,
    y: 38 + Math.sin(phase * 2) * 8,
    z: Math.sin(phase) * 105,
    targetY: 8,
  };
}
