import type { FaceFilterChoice } from "@/lib/types";
export type FaceFilterKind = "glasses";
export const FACE_FILTER_OPTIONS: ReadonlyArray<{
  value: FaceFilterChoice;
  label: string;
}> = [
  { value: "auto", label: "Auto · teacher glasses" },
  { value: "off", label: "Filter off" },
  { value: "glasses", label: "Tracked glasses" },
];
export function resolveFaceFilter(
  slug: string,
  choice: FaceFilterChoice,
): FaceFilterKind | null {
  if (choice === "glasses") return "glasses";
  if (choice === "auto" && slug === "ananya") return "glasses";
  return null;
}
// Tracking loss must never hide the teacher's live video.
export function isFilteredVideoReady(
  hasVideoFrame: boolean,
  _filter: FaceFilterKind | null,
  _readyFilter: FaceFilterKind | null,
) {
  void _filter;
  void _readyFilter;
  return hasVideoFrame;
}

export function normalizeFaceFilterChoice(value: unknown): FaceFilterChoice {
  return value === undefined
    ? "auto"
    : value === "auto" || value === "glasses"
      ? value
      : "off";
}
