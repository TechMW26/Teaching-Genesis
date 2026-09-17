"use client";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { useEffect, useRef } from "react";
import type { FaceFilterKind } from "@/lib/face-filters";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";
import type { KioskCalibration } from "@/lib/types";
import {
  calculateGlassesPose,
  smoothGlassesPose,
  glassesGeometry,
  type GlassesPose,
} from "@/lib/glasses-tracking";

export function drawGlasses(
  context: CanvasRenderingContext2D,
  pose: GlassesPose,
  calibration: KioskCalibration,
) {
  const g = glassesGeometry(pose, calibration);
  context.save();
  context.strokeStyle = "#24232b";
  context.lineWidth = g.stroke;
  context.lineCap = "round";
  const edge = (lens: typeof g.left, side: number) => ({
    x: lens.center.x + Math.cos(lens.rotation) * lens.width * 0.5 * side,
    y: lens.center.y + Math.sin(lens.rotation) * lens.width * 0.5 * side,
  });
  const leftBridge = edge(g.left, 1),
    rightBridge = edge(g.right, -1);
  context.beginPath();
  context.moveTo(leftBridge.x, leftBridge.y);
  context.quadraticCurveTo(
    (leftBridge.x + rightBridge.x) / 2,
    (leftBridge.y + rightBridge.y) / 2 - g.stroke * 2,
    rightBridge.x,
    rightBridge.y,
  );
  context.stroke();
  for (const [lens, temple, side] of [
    [g.left, g.leftTemple, -1],
    [g.right, g.rightTemple, 1],
  ] as const) {
    const outer = edge(lens, side);
    context.beginPath();
    context.moveTo(outer.x, outer.y);
    context.lineTo(temple.x, temple.y);
    context.stroke();
    context.save();
    context.translate(lens.center.x, lens.center.y);
    context.rotate(lens.rotation);
    context.beginPath();
    context.roundRect(
      -lens.width / 2,
      -lens.height / 2,
      lens.width,
      lens.height,
      Math.min(lens.width, lens.height) * 0.25,
    );
    context.fillStyle = "rgba(178,208,222,0.035)";
    context.fill();
    context.stroke();
    context.restore();
  }
  context.restore();
}

export function FaceArFilterCanvas({
  video,
  filter,
  calibration = DEFAULT_KIOSK_CALIBRATION,
  onReadyChange,
}: {
  video: HTMLVideoElement | null;
  filter: FaceFilterKind | null;
  calibration?: KioskCalibration;
  onReadyChange?: (ready: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null),
    calibrationRef = useRef(calibration),
    readyRef = useRef(onReadyChange);
  useEffect(() => {
    calibrationRef.current = calibration;
  }, [calibration]);
  useEffect(() => {
    readyRef.current = onReadyChange;
  }, [onReadyChange]);
  useEffect(() => {
    const canvas = canvasRef.current;
    readyRef.current?.(false);
    if (!canvas || !video || !filter) return;
    let cancelled = false,
      frame = 0,
      lastTime = -1,
      lastInference = 0,
      lastSeen = 0,
      landmarker: FaceLandmarker | null = null,
      pose: GlassesPose | null = null;
    const context = canvas.getContext("2d");
    if (!context) return;
    const input = document.createElement("canvas"),
      inputContext = input.getContext("2d");
    if (!inputContext) return;
    const clear = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      pose = null;
      readyRef.current?.(false);
    };
    const start = async () => {
      const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      if (cancelled) return;
      const tracker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "/mediapipe/models/face_landmarker.task",
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numFaces: 1,
        minFaceDetectionConfidence: 0.55,
        minFacePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
      if (cancelled) {
        tracker.close();
        return;
      }
      landmarker = tracker;
      const render = (now: number) => {
        if (cancelled) return;
        if (
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          video.currentTime !== lastTime &&
          now - lastInference >= 40
        ) {
          const elapsed = now - lastInference;
          lastInference = now;
          lastTime = video.currentTime;
          if (
            canvas.width !== video.videoWidth ||
            canvas.height !== video.videoHeight
          ) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            pose = null;
            input.width = Math.min(640, video.videoWidth);
            input.height = Math.round(
              (video.videoHeight * input.width) / video.videoWidth,
            );
          }
          try {
            inputContext.drawImage(video, 0, 0, input.width, input.height);
            const landmarks = tracker.detectForVideo(input, now)
              .faceLandmarks[0];
            const next = landmarks
              ? calculateGlassesPose(landmarks, canvas.width, canvas.height)
              : null;
            context.clearRect(0, 0, canvas.width, canvas.height);
            if (next) {
              pose = smoothGlassesPose(pose, next, elapsed);
              drawGlasses(context, pose, calibrationRef.current);
              lastSeen = now;
              readyRef.current?.(true);
            } else {
              pose = null;
              readyRef.current?.(false);
            }
          } catch {
            clear();
          }
        }
        // Never leave floating glasses on a stalled or missing face.
        if (now - lastSeen > 200) clear();
        frame = requestAnimationFrame(render);
      };
      frame = requestAnimationFrame(render);
    };
    void start().catch(clear);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      landmarker?.close();
      clear();
    };
  }, [video, filter]);
  return (
    <canvas
      ref={canvasRef}
      className="kiosk-face-ar-filter"
      aria-hidden="true"
    />
  );
}
