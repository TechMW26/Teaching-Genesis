"use client";

import { FaceLandmarker, FilesetResolver, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import { useEffect, useRef } from "react";

import type { FaceFilterKind } from "@/lib/face-filters";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";
import type { KioskCalibration } from "@/lib/types";

type FilterPart = {
  imageUrl: string;
  width: number;
  height: number;
  yAnchor: number;
};

type FilterProfile = {
  head?: FilterPart;
  moustache?: FilterPart;
  beard: FilterPart;
};

export const FILTER_PROFILES: Record<FaceFilterKind, FilterProfile> = {
  shivaji: {
    beard: {
      imageUrl: "/face-filters/shivaji-beard.png",
      width: 1.02,
      height: 0.58,
      yAnchor: 0.34,
    },
  },
  sandipani: {
    head: {
      imageUrl: "/face-filters/sandipani-hair-bun.png",
      width: 1.38,
      height: 0.84,
      yAnchor: 0.18,
    },
    moustache: {
      imageUrl: "/face-filters/sandipani-moustache.png",
      width: 0.83,
      height: 0.15,
      yAnchor: -0.02,
    },
    beard: {
      imageUrl: "/face-filters/sandipani-beard.png",
      width: 1.08,
      height: 1.48,
      yAnchor: 0.42,
    },
  },
};

export type FacePose = {
  centerX: number;
  faceTopY: number;
  faceWidth: number;
  faceHeight: number;
  mouthX: number;
  mouthY: number;
  mouthWidth: number;
  mouthWidthRatio: number;
  chinX: number;
  chinY: number;
  jawWidth: number;
  jawOpenRatio: number;
  roll: number;
  yaw: number;
};

type PositionedFilterPart = FilterPart & {
  centerX: number;
  centerY: number;
  renderedWidth: number;
  renderedHeight: number;
  rotation: number;
};

type FilterLayout = {
  head?: PositionedFilterPart;
  moustache?: PositionedFilterPart;
  beard: PositionedFilterPart;
};

type FilterTextures = {
  head?: HTMLImageElement;
  moustache?: HTMLImageElement;
  beard: HTMLImageElement;
};

type FaceFilterCalibration = Pick<
  KioskCalibration,
  | "hairScaleX"
  | "hairScaleY"
  | "hairOffsetX"
  | "hairOffsetY"
  | "moustacheScaleX"
  | "moustacheScaleY"
  | "moustacheOffsetX"
  | "moustacheOffsetY"
  | "beardScaleX"
  | "beardScaleY"
  | "beardOffsetX"
  | "beardOffsetY"
>;

const point = (landmarks: NormalizedLandmark[], index: number, width: number, height: number) => ({
  x: landmarks[index].x * width,
  y: landmarks[index].y * height,
});

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function calculateFacePose(landmarks: NormalizedLandmark[], width: number, height: number): FacePose | null {
  if (landmarks.length < 455) return null;
  const leftTemple = point(landmarks, 234, width, height);
  const rightTemple = point(landmarks, 454, width, height);
  const forehead = point(landmarks, 10, width, height);
  const chin = point(landmarks, 152, width, height);
  const leftEye = point(landmarks, 33, width, height);
  const rightEye = point(landmarks, 263, width, height);
  const mouthLeft = point(landmarks, 61, width, height);
  const mouthRight = point(landmarks, 291, width, height);
  const upperLip = point(landmarks, 13, width, height);
  const lowerLip = point(landmarks, 14, width, height);
  const leftJaw = point(landmarks, 172, width, height);
  const rightJaw = point(landmarks, 397, width, height);
  const nose = point(landmarks, 1, width, height);
  const centerX = (leftTemple.x + rightTemple.x) / 2;
  const faceWidth = Math.max(1, distance(leftTemple, rightTemple));
  const faceHeight = Math.max(1, distance(forehead, chin));
  const mouthWidth = distance(mouthLeft, mouthRight);

  return {
    centerX,
    faceTopY: forehead.y,
    faceWidth,
    faceHeight,
    mouthX: (mouthLeft.x + mouthRight.x) / 2,
    mouthY: (upperLip.y + lowerLip.y) / 2,
    mouthWidth,
    mouthWidthRatio: clamp(mouthWidth / faceWidth, 0.18, 0.62),
    chinX: chin.x,
    chinY: chin.y,
    jawWidth: clamp(distance(leftJaw, rightJaw), faceWidth * 0.52, faceWidth * 0.94),
    jawOpenRatio: clamp(distance(upperLip, lowerLip) / faceHeight, 0, 0.22),
    roll: Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x),
    yaw: clamp((nose.x - centerX) / faceWidth, -0.22, 0.22),
  };
}

export function stabilizeFacePose(previous: FacePose | null, next: FacePose): FacePose {
  if (!previous) return next;

  const follow = (from: number, to: number, reference: number) => {
    const delta = to - from;
    const safeReference = Math.max(Math.abs(reference), 0.001);
    const motionRatio = Math.abs(delta) / safeReference;
    const response = clamp(0.28 + motionRatio * 6, 0.28, 0.85);
    const boundedDelta = clamp(delta, -safeReference * 0.04, safeReference * 0.04);
    return from + boundedDelta * response;
  };

  const centerX = follow(previous.centerX, next.centerX, previous.faceWidth);
  const faceTopY = follow(previous.faceTopY, next.faceTopY, previous.faceHeight);
  const translationX = centerX - previous.centerX;
  const translationY = faceTopY - previous.faceTopY;

  return {
    ...next,
    centerX,
    faceTopY,
    faceWidth: previous.faceWidth,
    faceHeight: previous.faceHeight,
    // Move every attachment by one shared head translation. Keeping their
    // initial relative geometry prevents expression landmarks from pulling
    // individual textures away from the face.
    mouthX: previous.mouthX + translationX,
    mouthY: previous.mouthY + translationY,
    mouthWidth: previous.mouthWidth,
    mouthWidthRatio: previous.mouthWidthRatio,
    chinX: previous.chinX + translationX,
    chinY: previous.chinY + translationY,
    jawWidth: previous.jawWidth,
    jawOpenRatio: follow(previous.jawOpenRatio, next.jawOpenRatio, 0.22),
    roll: follow(previous.roll, next.roll, 0.35),
    yaw: follow(previous.yaw, next.yaw, 0.22),
  };
}

export function rescaleLockedFacePose(
  pose: FacePose | null,
  previousWidth: number,
  previousHeight: number,
  nextWidth: number,
  nextHeight: number,
): FacePose | null {
  if (!pose || previousWidth <= 0 || previousHeight <= 0) return pose;
  const scaleX = nextWidth / previousWidth;
  const scaleY = nextHeight / previousHeight;

  return {
    ...pose,
    centerX: pose.centerX * scaleX,
    faceTopY: pose.faceTopY * scaleY,
    faceWidth: pose.faceWidth * scaleX,
    faceHeight: pose.faceHeight * scaleY,
    mouthX: pose.mouthX * scaleX,
    mouthY: pose.mouthY * scaleY,
    mouthWidth: pose.mouthWidth * scaleX,
    chinX: pose.chinX * scaleX,
    chinY: pose.chinY * scaleY,
    jawWidth: pose.jawWidth * scaleX,
  };
}

function loadFilterTexture(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load face filter texture"));
    image.src = url;
  });
}

function drawRotatedImage(
  context: CanvasRenderingContext2D,
  texture: HTMLImageElement,
  centerX: number,
  centerY: number,
  width: number,
  height: number,
  rotation: number,
  pivot: "center" | "top" = "center",
) {
  context.save();
  context.translate(centerX, pivot === "top" ? centerY - height / 2 : centerY);
  context.rotate(rotation);
  context.drawImage(texture, -width / 2, pivot === "top" ? 0 : -height / 2, width, height);
  context.restore();
}

export function calculateFilterLayout(
  filter: FaceFilterKind,
  pose: FacePose,
  calibration: FaceFilterCalibration = DEFAULT_KIOSK_CALIBRATION,
): FilterLayout {
  const profile = FILTER_PROFILES[filter];
  const yawShift = pose.yaw * pose.faceWidth * 0.36;
  const head = profile.head ? {
    ...profile.head,
    centerX: pose.centerX + yawShift + pose.faceWidth * (calibration.hairOffsetX / 100),
    centerY: pose.faceTopY
      + pose.faceHeight * profile.head.yAnchor
      - pose.faceHeight * profile.head.height * (calibration.hairScaleY / 100) / 2
      + pose.faceHeight * (calibration.hairOffsetY / 100),
    renderedWidth: pose.faceWidth * profile.head.width * (calibration.hairScaleX / 100),
    renderedHeight: pose.faceHeight * profile.head.height * (calibration.hairScaleY / 100),
    rotation: pose.roll,
  } : undefined;

  const moustache = profile.moustache ? {
    ...profile.moustache,
    centerX: pose.mouthX + yawShift * 0.28 + pose.faceWidth * (calibration.moustacheOffsetX / 100),
    centerY: pose.mouthY
      + pose.faceHeight * profile.moustache.yAnchor
      + pose.faceHeight * (calibration.moustacheOffsetY / 100),
    renderedWidth: Math.max(
      pose.faceWidth * profile.moustache.width,
      pose.mouthWidth * 1.9,
    ) * (calibration.moustacheScaleX / 100),
    renderedHeight: pose.faceHeight * profile.moustache.height * (calibration.moustacheScaleY / 100),
    rotation: pose.roll,
  } : undefined;

  const beardWidth = Math.max(
    pose.faceWidth * profile.beard.width,
    pose.jawWidth * 1.22,
  ) * (calibration.beardScaleX / 100);
  const baseBeardHeight = pose.faceHeight * profile.beard.height;
  const beardHeight = baseBeardHeight * (calibration.beardScaleY / 100);
  const beardTopY = pose.mouthY
    + baseBeardHeight * (profile.beard.yAnchor - 0.5)
    + pose.faceHeight * (calibration.beardOffsetY / 100);
  const beard = {
    ...profile.beard,
    // Long beard textures attach at their top root. Do not blend in chin or
    // yaw landmarks: those move independently during speech and make the
    // beard appear to float around the face.
    centerX: pose.mouthX + pose.faceWidth * (calibration.beardOffsetX / 100),
    centerY: beardTopY + beardHeight / 2,
    renderedWidth: beardWidth,
    renderedHeight: beardHeight,
    rotation: pose.roll,
  };

  return { head, moustache, beard };
}

function drawFilter(
  context: CanvasRenderingContext2D,
  textures: FilterTextures,
  layout: FilterLayout,
) {
  if (layout.head && textures.head) {
    drawRotatedImage(
      context,
      textures.head,
      layout.head.centerX,
      layout.head.centerY,
      layout.head.renderedWidth,
      layout.head.renderedHeight,
      layout.head.rotation,
    );
  }
  if (layout.moustache && textures.moustache) {
    drawRotatedImage(
      context,
      textures.moustache,
      layout.moustache.centerX,
      layout.moustache.centerY,
      layout.moustache.renderedWidth,
      layout.moustache.renderedHeight,
      layout.moustache.rotation,
    );
  }
  drawRotatedImage(
    context,
    textures.beard,
    layout.beard.centerX,
    layout.beard.centerY,
    layout.beard.renderedWidth,
    layout.beard.renderedHeight,
    layout.beard.rotation,
    "top",
  );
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const calibrationRef = useRef(calibration);
  const onReadyChangeRef = useRef(onReadyChange);

  useEffect(() => {
    calibrationRef.current = calibration;
  }, [calibration]);

  useEffect(() => {
    onReadyChangeRef.current = onReadyChange;
  }, [onReadyChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    onReadyChangeRef.current?.(false);
    if (!canvas || !video || !filter) return;
    let cancelled = false;
    let ready = false;
    let animationFrame = 0;
    let lastInferenceAt = 0;
    let lastVideoTime = -1;
    let landmarker: FaceLandmarker | null = null;
    let stabilizedPose: FacePose | null = null;
    const profile = FILTER_PROFILES[filter];
    const publishReady = (next: boolean) => {
      if (ready === next) return;
      ready = next;
      onReadyChangeRef.current?.(next);
    };

    const start = async () => {
      const [head, moustache, beard, vision] = await Promise.all([
        profile.head ? loadFilterTexture(profile.head.imageUrl) : Promise.resolve(undefined),
        profile.moustache ? loadFilterTexture(profile.moustache.imageUrl) : Promise.resolve(undefined),
        loadFilterTexture(profile.beard.imageUrl),
        FilesetResolver.forVisionTasks("/mediapipe/wasm"),
      ]);
      const textures = { head, moustache, beard };
      if (cancelled) return;
      landmarker = await FaceLandmarker.createFromOptions(vision, {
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
      const context = canvas.getContext("2d", { alpha: true });
      if (!context || cancelled) return;

      const render = (timestamp: number) => {
        if (cancelled) return;
        if (
          video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
          && video.videoWidth > 0
          && video.videoHeight > 0
          && video.currentTime !== lastVideoTime
          && timestamp - lastInferenceAt >= 30
        ) {
          lastInferenceAt = timestamp;
          lastVideoTime = video.currentTime;
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            stabilizedPose = rescaleLockedFacePose(
              stabilizedPose,
              canvas.width,
              canvas.height,
              video.videoWidth,
              video.videoHeight,
            );
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }
          const result = landmarker?.detectForVideo(video, timestamp);
          const landmarks = result?.faceLandmarks[0];
          if (landmarks) {
            const pose = calculateFacePose(landmarks, canvas.width, canvas.height);
            if (pose) {
              stabilizedPose = stabilizeFacePose(stabilizedPose, pose);
              context.clearRect(0, 0, canvas.width, canvas.height);
              drawFilter(context, textures, calculateFilterLayout(filter, stabilizedPose, calibrationRef.current));
              publishReady(true);
            } else {
              context.clearRect(0, 0, canvas.width, canvas.height);
              publishReady(false);
            }
          } else {
            context.clearRect(0, 0, canvas.width, canvas.height);
            publishReady(false);
          }
        }
        animationFrame = requestAnimationFrame(render);
      };
      animationFrame = requestAnimationFrame(render);
    };

    void start().catch(() => {
      const context = canvas.getContext("2d");
      context?.clearRect(0, 0, canvas.width, canvas.height);
      publishReady(false);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);
      landmarker?.close();
      canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      publishReady(false);
    };
  }, [filter, video]);

  return <canvas ref={canvasRef} className="kiosk-face-ar-filter" aria-hidden="true" />;
}
