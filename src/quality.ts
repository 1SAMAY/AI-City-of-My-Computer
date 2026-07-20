export type QualityName = "eco" | "balanced" | "high";

export function initialQuality(
  saved: QualityName,
  manual: boolean,
  suggested: QualityName,
): QualityName {
  return manual ? saved : suggested;
}
