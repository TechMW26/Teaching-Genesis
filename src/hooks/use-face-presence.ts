"use client";

import { FaceDetector, FilesetResolver } from "@mediapipe/tasks-vision";
import { useCallback, useEffect, useRef, useState } from "react";

import { resolveCameraDeviceId } from "@/lib/camera-devices";

const VISION_WASM_ROOT = "/mediapipe/wasm";
const FACE_MODEL_PATH = "/mediapipe/models/blaze_face_short_range.tflite";
const DETECTION_INTERVAL_MS = 130;
const FACE_ACQUIRE_FRAMES = 2;
const FACE_LOSS_FRAMES = 4;
const FACE_LOSS_GRACE_MS = 2_500;
const UI_UPDATE_INTERVAL_MS = 200;

export type FacePresenceState = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  faceDetected: boolean;
  faceCount: number;
  facePresenceDurationMs: number;
  lastFaceSeenAt: number | null;
  isReady: boolean;
  error: string | null;
  cleanup: () => void;
};

function cameraErrorMessage(reason: unknown): string {
  if (reason instanceof DOMException) {
    if (reason.name === "NotAllowedError" || reason.name === "SecurityError") {
      return "Camera access is blocked. Allow camera access to continue.";
    }
    if (reason.name === "NotFoundError" || reason.name === "DevicesNotFoundError") {
      return "No camera was found. Connect a camera to continue.";
    }
  }
  return reason instanceof Error
    ? reason.message
    : "Camera detection could not start.";
}

export function useFacePresence(options?: {
  enabled?: boolean;
  cameraSelector?: string | null;
}): FacePresenceState {
  const enabled = options?.enabled ?? true;
  const cameraSelector = options?.cameraSelector ?? null;
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<FaceDetector | null>(null);
  const rafRef = useRef(0);
  const mountedRef = useRef(true);

  const [faceDetected, setFaceDetected] = useState(false);
  const [faceCount, setFaceCount] = useState(0);
  const [facePresenceDurationMs, setFacePresenceDurationMs] = useState(0);
  const [lastFaceSeenAt, setLastFaceSeenAt] = useState<number | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanup = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    detectorRef.current?.close();
    detectorRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    if (!enabled) return;
    mountedRef.current = true;
    let cancelled = false;
    let stableFaceDetected = false;
    let faceSeenStreak = 0;
    let faceMissStreak = 0;
    let lastRawFaceAt = 0;
    let faceStartAt: number | null = null;
    let lastDetectionAt = 0;
    let lastUiUpdateAt = 0;
    let lastVideoTimestamp = 0;

    const detect = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const detector = detectorRef.current;
      if (!video || !detector || video.readyState < 2) {
        rafRef.current = requestAnimationFrame(detect);
        return;
      }

      const now = performance.now();
      if (now - lastDetectionAt < DETECTION_INTERVAL_MS) {
        rafRef.current = requestAnimationFrame(detect);
        return;
      }
      lastDetectionAt = now;
      const safeTimestamp = Math.max(now, lastVideoTimestamp + 1);
      lastVideoTimestamp = safeTimestamp;

      let detectedFaces = 0;
      try {
        detectedFaces = detector.detectForVideo(video, safeTimestamp).detections.length;
      } catch {
        rafRef.current = requestAnimationFrame(detect);
        return;
      }

      if (detectedFaces > 0) {
        faceSeenStreak += 1;
        faceMissStreak = 0;
        lastRawFaceAt = safeTimestamp;
        setLastFaceSeenAt(Date.now());
      } else {
        faceSeenStreak = 0;
        faceMissStreak += 1;
      }

      let nextStableState = stableFaceDetected;
      if (!nextStableState && faceSeenStreak >= FACE_ACQUIRE_FRAMES) {
        nextStableState = true;
      } else if (
        nextStableState
        && safeTimestamp - lastRawFaceAt > FACE_LOSS_GRACE_MS
        && faceMissStreak >= FACE_LOSS_FRAMES
      ) {
        nextStableState = false;
      }

      if (nextStableState !== stableFaceDetected) {
        stableFaceDetected = nextStableState;
        setFaceDetected(nextStableState);
        if (!nextStableState) setFacePresenceDurationMs(0);
      }

      setFaceCount(nextStableState ? Math.max(1, detectedFaces) : 0);
      if (nextStableState) {
        if (faceStartAt === null) faceStartAt = safeTimestamp;
        if (safeTimestamp - lastUiUpdateAt >= UI_UPDATE_INTERVAL_MS) {
          lastUiUpdateAt = safeTimestamp;
          setFacePresenceDurationMs(safeTimestamp - faceStartAt);
        }
      } else {
        faceStartAt = null;
      }

      rafRef.current = requestAnimationFrame(detect);
    };

    async function initialize() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("This browser does not support camera access.");
        }

        const preferredId = await resolveCameraDeviceId(cameraSelector);
        const attempts: MediaStreamConstraints[] = [
          ...(preferredId ? [{ video: { deviceId: { exact: preferredId }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 24 } }, audio: false }] : []),
          ...(preferredId ? [{ video: { deviceId: { exact: preferredId } }, audio: false }] : []),
          { video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 24 } }, audio: false },
          { video: true, audio: false },
        ];
        const cameraTask = (async () => {
          let lastError: unknown = null;
          for (const constraints of attempts) {
            try {
              return await navigator.mediaDevices.getUserMedia(constraints);
            } catch (reason) {
              lastError = reason;
              if (reason instanceof DOMException && (reason.name === "NotAllowedError" || reason.name === "SecurityError")) throw reason;
            }
          }
          throw lastError instanceof Error ? lastError : new Error("No camera was found.");
        })().then((stream) => {
          if (cancelled) {
            stream.getTracks().forEach((track) => track.stop());
            throw new Error("Camera setup was cancelled.");
          }
          streamRef.current = stream;
          return stream;
        });
        const modelTask = (async () => {
          const vision = await FilesetResolver.forVisionTasks(VISION_WASM_ROOT);
          try {
            return await FaceDetector.createFromOptions(vision, {
              baseOptions: { modelAssetPath: FACE_MODEL_PATH, delegate: "GPU" },
              runningMode: "VIDEO",
              minDetectionConfidence: 0.32,
            });
          } catch {
            return FaceDetector.createFromOptions(vision, {
              baseOptions: { modelAssetPath: FACE_MODEL_PATH, delegate: "CPU" },
              runningMode: "VIDEO",
              minDetectionConfidence: 0.32,
            });
          }
        })().then((detector) => {
          if (cancelled) {
            detector.close();
            throw new Error("Face detection setup was cancelled.");
          }
          detectorRef.current = detector;
          return detector;
        });

        const [stream] = await Promise.all([cameraTask, modelTask]);
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          detectorRef.current?.close();
          detectorRef.current = null;
          return;
        }

        const video = videoRef.current;
        if (!video) throw new Error("Camera preview could not be attached.");
        video.srcObject = stream;
        video.muted = true;
        await video.play().catch(() => undefined);
        if (!mountedRef.current) return;
        setError(null);
        setIsReady(true);
        rafRef.current = requestAnimationFrame(detect);
      } catch (reason) {
        if (cancelled || !mountedRef.current) return;
        cleanup();
        setIsReady(false);
        setError(cameraErrorMessage(reason));
      }
    }

    void initialize();
    return () => {
      cancelled = true;
      mountedRef.current = false;
      cleanup();
    };
  }, [cameraSelector, cleanup, enabled]);

  return {
    videoRef,
    faceDetected,
    faceCount,
    facePresenceDurationMs,
    lastFaceSeenAt,
    isReady,
    error,
    cleanup,
  };
}
