"use client";

import { useEffect, useRef, useState } from "react";

import { resolveCameraDeviceId } from "@/lib/camera-devices";

export function useCameraFeed(options?: { enabled?: boolean; cameraSelector?: string | null }) {
  const enabled = options?.enabled ?? true;
  const cameraSelector = options?.cameraSelector ?? null;
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const video = videoRef.current;

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access is unavailable.");
        const preferredId = await resolveCameraDeviceId(cameraSelector);
        const attempts: MediaStreamConstraints[] = [
          ...(preferredId ? [{ video: { deviceId: { exact: preferredId }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } }, audio: false }] : []),
          ...(preferredId ? [{ video: { deviceId: { exact: preferredId } }, audio: false }] : []),
          { video: { facingMode: "user" }, audio: false },
          { video: true, audio: false },
        ];

        let stream: MediaStream | null = null;
        for (const constraints of attempts) {
          try {
            stream = await navigator.mediaDevices.getUserMedia(constraints);
            break;
          } catch (reason) {
            if (reason instanceof DOMException && (reason.name === "NotAllowedError" || reason.name === "SecurityError")) throw reason;
          }
        }
        if (!stream) throw new Error("No camera is available.");
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (video) {
          video.srcObject = stream;
          video.muted = true;
          await video.play().catch(() => undefined);
        }
        setIsReady(true);
        setError(null);
      } catch (reason) {
        if (cancelled) return;
        setIsReady(false);
        setError(reason instanceof Error ? reason.message : "Unable to open camera.");
      }
    }

    void start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (video) video.srcObject = null;
    };
  }, [cameraSelector, enabled]);

  return { videoRef, isReady, error };
}
