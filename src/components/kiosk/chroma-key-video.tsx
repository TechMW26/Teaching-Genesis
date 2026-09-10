"use client";

import { forwardRef, useCallback, useEffect, useRef, useState } from "react";

import { FaceArFilterCanvas } from "@/components/kiosk/face-ar-filter-canvas";
import { isFilteredVideoReady, type FaceFilterKind } from "@/lib/face-filters";
import type { KioskCalibration } from "@/lib/types";
import { hasVisibleVideoContent } from "@/lib/video-frame";

type ChromaKeyVideoProps = {
  className?: string;
  muted?: boolean;
  faceFilter?: FaceFilterKind | null;
  calibration?: KioskCalibration;
  onAvailabilityChange?: (available: boolean) => void;
};

export const ChromaKeyVideo = forwardRef<HTMLVideoElement, ChromaKeyVideoProps>(function ChromaKeyVideo(
  { className = "", muted = false, faceFilter = null, calibration, onAvailabilityChange },
  forwardedRef,
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const [hasFrame, setHasFrame] = useState(false);
  const [readyFilter, setReadyFilter] = useState<FaceFilterKind | null>(null);
  const displayReady = isFilteredVideoReady(hasFrame, faceFilter, readyFilter);

  const setVideoRef = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video;
    setVideoElement(video);
    if (typeof forwardedRef === "function") forwardedRef(video);
    else if (forwardedRef) forwardedRef.current = video;
  }, [forwardedRef]);

  useEffect(() => {
    onAvailabilityChange?.(displayReady);
  }, [displayReady, onAvailabilityChange]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true });
    if (!gl) return;

    let available = false;
    let streamStalled = true;
    let lastVideoTime = -1;
    let lastProgressAt = performance.now();
    let lastProbeAt = 0;
    let frameHasContent = false;
    const probe = document.createElement("canvas");
    probe.width = 16;
    probe.height = 16;
    const probeContext = probe.getContext("2d", { willReadFrequently: true });
    const publishAvailability = (next: boolean) => {
      if (available === next) return;
      available = next;
      setHasFrame(next);
    };
    const clearFrame = () => {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      publishAvailability(false);
    };
    const markStreamReady = () => {
      streamStalled = false;
      lastProgressAt = performance.now();
    };
    const markStreamUnavailable = () => {
      streamStalled = true;
      clearFrame();
    };
    const readyEvents = ["playing", "canplay", "timeupdate"] as const;
    const unavailableEvents = ["waiting", "stalled", "emptied", "error", "pause", "ended"] as const;

    const vertexShader = gl.createShader(gl.VERTEX_SHADER);
    const fragmentShader = gl.createShader(gl.FRAGMENT_SHADER);
    if (!vertexShader || !fragmentShader) return;
    gl.shaderSource(vertexShader, `
      attribute vec2 position;
      varying vec2 textureCoordinate;
      void main() {
        textureCoordinate = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `);
    gl.shaderSource(fragmentShader, `
      precision mediump float;
      uniform sampler2D frame;
      varying vec2 textureCoordinate;
      void main() {
        vec4 pixel = texture2D(frame, textureCoordinate);
        float competingChannel = max(pixel.r, pixel.b);
        float greenDominance = pixel.g - competingChannel;
        float transparency = smoothstep(0.055, 0.32, greenDominance);
        float spill = smoothstep(0.015, 0.22, greenDominance);
        pixel.g = mix(pixel.g, min(pixel.g, competingChannel * 1.08), spill);
        float alpha = 1.0 - transparency;
        gl_FragColor = vec4(pixel.rgb * alpha, alpha);
      }
    `);
    gl.compileShader(vertexShader);
    gl.compileShader(fragmentShader);
    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    const texture = gl.createTexture();
    if (!buffer || !texture) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const event of readyEvents) video.addEventListener(event, markStreamReady);
    for (const event of unavailableEvents) video.addEventListener(event, markStreamUnavailable);

    let animationFrame = 0;
    const draw = (now: number) => {
      const stream = video.srcObject instanceof MediaStream ? video.srcObject : null;
      const track = stream?.getVideoTracks()[0];
      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        lastProgressAt = now;
      }
      const streamCanDraw = !streamStalled
        && now - lastProgressAt < 750
        && Boolean(track)
        && track?.readyState === "live"
        && !track.muted
        && !video.paused
        && !video.ended
        && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
        && video.videoWidth > 0
        && video.videoHeight > 0;
      if (streamCanDraw && probeContext && now - lastProbeAt >= 180) {
        lastProbeAt = now;
        try {
          probeContext.drawImage(video, 0, 0, probe.width, probe.height);
          frameHasContent = hasVisibleVideoContent(
            probeContext.getImageData(0, 0, probe.width, probe.height).data,
          );
        } catch {
          frameHasContent = false;
        }
      }
      const canDraw = streamCanDraw && frameHasContent;
      if (canDraw) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          gl.viewport(0, 0, canvas.width, canvas.height);
        }
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        publishAvailability(true);
      } else {
        clearFrame();
      }
      animationFrame = requestAnimationFrame(draw);
    };
    animationFrame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animationFrame);
      for (const event of readyEvents) video.removeEventListener(event, markStreamReady);
      for (const event of unavailableEvents) video.removeEventListener(event, markStreamUnavailable);
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
    };
  }, []);

  return <div className={`kiosk-chroma-video ${displayReady ? "has-frame" : ""} ${className}`}>
    <video ref={setVideoRef} autoPlay playsInline muted={muted} aria-hidden="true" />
    <canvas ref={canvasRef} className="kiosk-chroma-frame" aria-hidden="true" />
    <FaceArFilterCanvas
      video={videoElement}
      filter={faceFilter}
      calibration={calibration}
      onReadyChange={(ready) => setReadyFilter(ready ? faceFilter : null)}
    />
  </div>;
});
