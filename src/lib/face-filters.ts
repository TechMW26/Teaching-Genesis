import type { FaceFilterChoice } from "@/lib/types";

export type FaceFilterKind = Exclude<FaceFilterChoice, "auto" | "off">;

export const FACE_FILTER_OPTIONS: ReadonlyArray<{ value: FaceFilterChoice; label: string }> = [
  { value: "auto", label: "Auto identity" },
  { value: "off", label: "Filter off" },
  { value: "shivaji", label: "Shivaji beard" },
  { value: "sandipani", label: "Sandipani hair & beard" },
];

const AUTO_FILTERS: Record<string, FaceFilterKind | undefined> = {
  "shivaji-maharaj": "shivaji",
  "sage-sandipani": "sandipani",
};

export function resolveFaceFilter(slug: string, choice: FaceFilterChoice): FaceFilterKind | null {
  if (choice === "off") return null;
  if (choice !== "auto") return choice;
  return AUTO_FILTERS[slug] ?? null;
}

export function isFilteredVideoReady(
  hasVideoFrame: boolean,
  filter: FaceFilterKind | null,
  readyFilter: FaceFilterKind | null,
) {
  return hasVideoFrame && (filter === null || readyFilter === filter);
}
