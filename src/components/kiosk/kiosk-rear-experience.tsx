"use client";

/* Portraits are user uploads served by Vercel Blob. */
/* eslint-disable @next/next/no-img-element */

import DailyIframe, { type DailyCall } from "@daily-co/daily-js";
import { useEffect, useRef, useState } from "react";

import { ChromaKeyVideo } from "@/components/kiosk/chroma-key-video";
import { useFacePresence } from "@/hooks/use-face-presence";
import { useRearDisplayBridge } from "@/hooks/use-kiosk-display-bridge";
import { getDisplayCameraSelector } from "@/lib/camera-devices";
import type { PublicKioskAgent } from "@/lib/types";

export function KioskRearExperience({ kiosk }: { kiosk: PublicKioskAgent }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const callRef = useRef<DailyCall | null>(null);
  const [visualConnected, setVisualConnected] = useState(false);
  const {
    videoRef: cameraVideoRef,
    faceDetected,
    faceCount,
    facePresenceDurationMs,
    lastFaceSeenAt,
    isReady,
    error,
  } = useFacePresence({ cameraSelector: getDisplayCameraSelector("rear") });
  const { visualSession } = useRearDisplayBridge(kiosk.slug, {
    faceDetected,
    faceCount,
    facePresenceDurationMs,
    lastFaceSeenAt,
    isReady,
    error,
  });

  useEffect(() => {
    let cancelled = false;

    async function join() {
      await callRef.current?.destroy();
      if (cancelled) return;
      callRef.current = null;
      setVisualConnected(false);
      if (!visualSession) return;

      const call = DailyIframe.createCallObject({ audioSource: false, videoSource: false });
      callRef.current = call;
      const attachRemote = () => {
        const remote = Object.values(call.participants())
          .find((participant) => !participant.local && participant.tracks.video.persistentTrack);
        const track = remote?.tracks.video.persistentTrack;
        if (!videoRef.current || !track || cancelled) return;
        videoRef.current.srcObject = new MediaStream([track]);
        void videoRef.current.play()
          .then(() => !cancelled && setVisualConnected(true))
          .catch(() => !cancelled && setVisualConnected(false));
      };
      call.on("participant-updated", attachRemote);
      call.on("participant-joined", attachRemote);
      call.on("track-started", attachRemote);
      call.on("participant-left", attachRemote);
      try {
        await call.join({ url: visualSession.conversationUrl, token: visualSession.meetingToken });
        attachRemote();
      } catch {
        if (!cancelled) setVisualConnected(false);
      }
    }

    void join();
    return () => {
      cancelled = true;
      const call = callRef.current;
      if (call) {
        callRef.current = null;
        void call.destroy();
      }
    };
  }, [visualSession]);

  return <main
    className="avatar-kiosk-stage"
    data-display="rear"
    data-vision-ready={isReady}
    data-face-detected={faceDetected}
    data-visual-connected={visualConnected}
  >
    <video ref={cameraVideoRef} autoPlay playsInline muted className="avatar-kiosk-camera" aria-hidden="true" />
    <div className="avatar-kiosk-vignette" aria-hidden="true" />
    <div className="avatar-kiosk-agent-layer">
      <ChromaKeyVideo ref={videoRef} muted className={visualConnected ? "is-visible" : ""} />
      {!visualConnected && kiosk.visual.imageUrl && <img className="avatar-kiosk-portrait" src={kiosk.visual.imageUrl} alt="" />}
    </div>
    {error && <div className="avatar-kiosk-camera-error">CV camera: {error}</div>}
  </main>;
}
