"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type DisplayPresence = {
  faceDetected: boolean;
  faceCount: number;
  facePresenceDurationMs: number;
  lastFaceSeenAt: number | null;
  isReady: boolean;
  error: string | null;
  sentAt: number;
};

export type SharedVisualSession = {
  conversationUrl: string;
  meetingToken?: string;
  conversationId: string;
};

type DisplayMessage =
  | { type: "presence"; payload: DisplayPresence }
  | { type: "visual-session"; payload: SharedVisualSession | null }
  | { type: "sync-request" };

const REMOTE_STALE_MS = 4_000;

function openChannel(slug: string): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  return new BroadcastChannel(`genesis-kiosk-display-v1:${slug}`);
}

export function useFrontDisplayBridge(slug: string, enabled = true) {
  const channelRef = useRef<BroadcastChannel | null>(null);
  const visualSessionRef = useRef<SharedVisualSession | null>(null);
  const lastRemotePresenceAtRef = useRef(0);
  const [remotePresence, setRemotePresence] = useState<DisplayPresence | null>(null);

  const publishVisualSession = useCallback((session: SharedVisualSession | null) => {
    visualSessionRef.current = session;
    channelRef.current?.postMessage({ type: "visual-session", payload: session } satisfies DisplayMessage);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const channel = openChannel(slug);
    if (!channel) return;
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent<DisplayMessage>) => {
      if (event.data?.type === "presence") {
        lastRemotePresenceAtRef.current = Date.now();
        setRemotePresence(event.data.payload);
      } else if (event.data?.type === "sync-request") {
        channel.postMessage({ type: "visual-session", payload: visualSessionRef.current } satisfies DisplayMessage);
      }
    };
    const heartbeat = window.setInterval(() => {
      channel.postMessage({ type: "visual-session", payload: visualSessionRef.current } satisfies DisplayMessage);
      if (lastRemotePresenceAtRef.current && Date.now() - lastRemotePresenceAtRef.current > REMOTE_STALE_MS) {
        setRemotePresence(null);
      }
    }, 750);
    return () => {
      window.clearInterval(heartbeat);
      channelRef.current = null;
      channel.close();
    };
  }, [slug, enabled]);

  return { remotePresence, publishVisualSession };
}

export function useRearDisplayBridge(slug: string, presence: Omit<DisplayPresence, "sentAt">) {
  const channelRef = useRef<BroadcastChannel | null>(null);
  const presenceRef = useRef(presence);
  const [visualSession, setVisualSession] = useState<SharedVisualSession | null>(null);

  useEffect(() => {
    presenceRef.current = presence;
  }, [presence]);

  useEffect(() => {
    const channel = openChannel(slug);
    if (!channel) return;
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent<DisplayMessage>) => {
      if (event.data?.type === "visual-session") {
        const incoming = event.data.payload;
        setVisualSession((current) => {
          if (current?.conversationId === incoming?.conversationId) return current;
          return incoming;
        });
      }
    };
    const publishPresence = () => channel.postMessage({
      type: "presence",
      payload: { ...presenceRef.current, sentAt: Date.now() },
    } satisfies DisplayMessage);
    channel.postMessage({ type: "sync-request" } satisfies DisplayMessage);
    publishPresence();
    const heartbeat = window.setInterval(publishPresence, 750);
    return () => {
      window.clearInterval(heartbeat);
      channelRef.current = null;
      channel.close();
    };
  }, [slug]);

  useEffect(() => {
    channelRef.current?.postMessage({
      type: "presence",
      payload: { ...presence, sentAt: Date.now() },
    } satisfies DisplayMessage);
  }, [presence]);

  return { visualSession };
}
