import type { LoadingOrbPreset } from "@/lib/types";

export type LoadingOrbMaterial = {
  label: string;
  colorA: readonly [number, number, number];
  colorB: readonly [number, number, number];
  glow: readonly [number, number, number];
};

export const LOADING_ORB_OPTIONS: ReadonlyArray<{ value: LoadingOrbPreset; label: string }> = [
  { value: "off", label: "Loading orb off" },
  { value: "aurora", label: "Aurora orb" },
  { value: "ember", label: "Ember orb" },
  { value: "toxic", label: "Toxic orb" },
  { value: "ice", label: "Ice orb" },
  { value: "plasma", label: "Plasma orb" },
  { value: "ghost", label: "Ghost orb" },
  { value: "daylight", label: "Daylight orb" },
];

export const LOADING_ORB_MATERIALS: Record<Exclude<LoadingOrbPreset, "off">, LoadingOrbMaterial> = {
  aurora: { label: "Aurora", colorA: [0.25, 0.6, 1], colorB: [0.9, 0.2, 0.75], glow: [0.2, 0.72, 1] },
  ember: { label: "Ember", colorA: [1, 0.62, 0.18], colorB: [1, 0.16, 0.28], glow: [1, 0.38, 0.08] },
  toxic: { label: "Toxic", colorA: [0.58, 1, 0.3], colorB: [0, 0.92, 0.62], glow: [0.28, 1, 0.34] },
  ice: { label: "Ice", colorA: [0.44, 0.82, 1], colorB: [0.82, 0.96, 1], glow: [0.42, 0.82, 1] },
  plasma: { label: "Plasma", colorA: [0.7, 0.3, 1], colorB: [1, 0.18, 0.66], glow: [0.62, 0.34, 1] },
  ghost: { label: "Ghost", colorA: [0.76, 0.8, 0.9], colorB: [0.45, 0.49, 0.64], glow: [0.68, 0.72, 0.86] },
  daylight: { label: "Daylight", colorA: [0.2, 0.5, 1], colorB: [0.66, 0.3, 1], glow: [0.38, 0.72, 1] },
};
