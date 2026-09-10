export const FACE_START_DELAY_MS = 1_500;
export const FACE_REARM_DELAY_MS = 2_000;
export const FACE_DEPARTURE_TIMEOUT_MS = 10_000;

type AutoStartInput = {
  armed: boolean;
  connected: boolean;
  connecting: boolean;
  faceDetected: boolean;
  facePresenceDurationMs: number;
};

export function shouldAutoStart({
  armed,
  connected,
  connecting,
  faceDetected,
  facePresenceDurationMs,
}: AutoStartInput): boolean {
  return armed
    && !connected
    && !connecting
    && faceDetected
    && facePresenceDurationMs >= FACE_START_DELAY_MS;
}

export function shouldAutoEnd({
  connected,
  faceDetected,
  lastFaceSeenAt,
  now,
}: {
  connected: boolean;
  faceDetected: boolean;
  lastFaceSeenAt: number | null;
  now: number;
}): boolean {
  return connected
    && !faceDetected
    && lastFaceSeenAt !== null
    && now - lastFaceSeenAt >= FACE_DEPARTURE_TIMEOUT_MS;
}

export function faceStartCountdown(facePresenceDurationMs: number): number {
  return Math.max(0, FACE_START_DELAY_MS - facePresenceDurationMs);
}
