import type { CSSProperties } from "react";

import type { KioskCalibration } from "@/lib/types";

export const DEFAULT_KIOSK_CALIBRATION: KioskCalibration = {
  faceFilter: "auto",
  glassesScaleX:100, glassesScaleY:100, glassesOffsetX:0, glassesOffsetY:0,
  loadingOrb: "aurora",
  orbScale: 100,
  orbOffsetX: 0,
  orbOffsetY: 0,
  orbOpacity: 100,
  modelHeight: 95,
  pngScale:100, pngOffsetX:0, pngOffsetY:0,
  videoScale: 42,
  videoOffsetX: 0,
  videoOffsetY: 2,
  videoFadeHeight: 62,
  videoFadeSpread: 26,
  videoFadeIntensity: 100,
  pngFadeHeight: 27,
  pngFadeSpread: 17,
  pngFadeIntensity: 100,
  hairScaleX: 100,
  hairScaleY: 100,
  hairOffsetX: 0,
  hairOffsetY: 0,
  moustacheScaleX: 100,
  moustacheScaleY: 100,
  moustacheOffsetX: 0,
  moustacheOffsetY: 0,
  beardScaleX: 100,
  beardScaleY: 100,
  beardOffsetX: 0,
  beardOffsetY: 0,
};

type CalibrationStyle = CSSProperties & Record<`--${string}`, string>;

function alpha(intensity: number, amount: number) {
  return String(Math.max(0, Math.min(1, 1 - (intensity / 100) * amount)));
}

export function calibrationStyle(calibration: KioskCalibration): CalibrationStyle {
  const videoStart = Math.max(0, 100 - calibration.videoFadeHeight);
  const videoEnd = Math.min(100, videoStart + calibration.videoFadeSpread);
  const pngStart = Math.max(0, calibration.pngFadeHeight - calibration.pngFadeSpread);
  const pngEnd = calibration.pngFadeHeight;

  return {
    "--orb-scale": String(calibration.orbScale / 100),
    "--orb-x": `${calibration.orbOffsetX}%`,
    "--orb-y": `${calibration.orbOffsetY}%`,
    "--orb-opacity": String(calibration.orbOpacity / 100),
    "--png-scale":String(calibration.pngScale/100),
    "--png-x":`${calibration.pngOffsetX}%`,
    "--png-y":`${calibration.pngOffsetY}%`,
    "--model-height-number": String(calibration.modelHeight),
    "--model-height": `${calibration.modelHeight}%`,
    "--video-scale": String(calibration.videoScale / 100),
    "--video-x": `${calibration.videoOffsetX}%`,
    "--video-y": `${calibration.videoOffsetY}%`,
    "--video-fade-start": `${videoStart}%`,
    "--video-fade-mid": `${videoStart + (videoEnd - videoStart) * 0.45}%`,
    "--video-fade-end": `${videoEnd}%`,
    "--video-fade-mid-alpha": alpha(calibration.videoFadeIntensity, 0.55),
    "--video-fade-end-alpha": alpha(calibration.videoFadeIntensity, 1),
    "--png-fade-start": `${pngStart}%`,
    "--png-fade-mid": `${pngStart + (pngEnd - pngStart) * 0.55}%`,
    "--png-fade-end": `${pngEnd}%`,
    "--png-fade-start-alpha": alpha(calibration.pngFadeIntensity, 1),
    "--png-fade-mid-alpha": alpha(calibration.pngFadeIntensity, 0.45),
  };
}
