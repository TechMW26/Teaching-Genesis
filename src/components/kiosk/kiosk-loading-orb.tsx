"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import { LOADING_ORB_MATERIALS } from "@/lib/loading-orbs";
import type { LoadingOrbPreset } from "@/lib/types";

/*
 * Visual concept adapted from "Chronoplasm Clock - WebGL".
 * Copyright 2026 Luke Steuber. MIT License. Credit retained as requested by
 * the original source. Guruji uses a purpose-built transparent, low-cost
 * shader instead of embedding the CodePen or its full-screen clock renderer.
 */

const VERTEX_SHADER = `#version 300 es
  layout(location = 0) in vec2 position;
  out vec2 uv;
  void main() {
    uv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  in vec2 uv;
  out vec4 outputColor;
  uniform vec2 resolution;
  uniform vec2 pointer;
  uniform float time;
  uniform float energy;
  uniform vec3 colorA;
  uniform vec3 colorB;
  uniform vec3 glowColor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int octave = 0; octave < 3; octave++) {
      value += noise(p) * amplitude;
      p = p * 2.03 + 7.1;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 p = (uv - 0.5) * 2.0;
    p.x *= resolution.x / max(resolution.y, 1.0);
    p -= pointer * 0.055;
    float angle = atan(p.y, p.x);
    float flowTime = time * (1.0 + energy * 0.16);
    float organic = sin(angle * 3.0 + flowTime * 2.2) * 0.018;
    organic += sin(angle * 5.0 - flowTime * 2.8) * 0.011;
    organic += (fbm(vec2(angle * 1.25, flowTime * 0.58)) - 0.5) * 0.025;
    float pulse = sin(flowTime * 4.8) * (0.006 + energy * 0.005);
    float radius = 0.635 + organic * (0.62 + energy * 0.28) + pulse;
    float radial = length(p);
    float signedDistance = radial - radius;
    float body = 1.0 - smoothstep(-0.008, 0.018, signedDistance);
    float halo = exp(-max(signedDistance, 0.0) * 7.0) * (0.3 + energy * 0.2);
    float rim = exp(-abs(signedDistance) * 32.0);

    float sphereZ = sqrt(max(radius * radius - radial * radial, 0.0));
    vec3 normal = normalize(vec3(p, sphereZ + 0.001));
    float fresnel = pow(1.0 - max(normal.z, 0.0), 2.6);
    vec2 liquidUv = p * 2.35;
    liquidUv += vec2(fbm(p * 2.0 + flowTime * 0.22), fbm(p.yx * 2.1 - flowTime * 0.18)) * 1.15;
    float liquid = fbm(liquidUv + flowTime * 0.35);
    float filament = pow(1.0 - abs(liquid * 2.0 - 1.0), 5.0);
    vec3 glass = mix(colorB, colorA, smoothstep(0.14, 0.88, liquid));
    glass *= 0.38 + liquid * 0.82;
    glass += mix(colorA, colorB, 0.5 + 0.5 * sin(angle * 2.0 + flowTime)) * filament * (0.8 + energy * 0.5);
    glass += vec3(1.0) * pow(max(dot(normal, normalize(vec3(-0.48, 0.72, 0.82))), 0.0), 52.0) * 1.7;
    glass += mix(colorB, colorA, normal.x * 0.5 + 0.5) * fresnel * 1.25;
    vec3 finalColor = glass * body + glowColor * (halo * 0.72 + rim * 0.62);
    float alpha = clamp(body * 0.9 + halo * 0.36 + rim * 0.28, 0.0, 0.96);
    outputColor = vec4(finalColor * alpha, alpha);
  }
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Could not create orb shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || "Could not compile orb shader";
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

export function KioskLoadingOrb({
  preset,
  visible,
  reactive,
}: {
  preset: LoadingOrbPreset;
  visible: boolean;
  reactive: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reactiveRef = useRef(reactive);
  const enabled = preset !== "off";

  useEffect(() => {
    reactiveRef.current = reactive;
  }, [reactive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled || !visible) return;
    const material = LOADING_ORB_MATERIALS[preset];
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!gl) return;

    let animationFrame = 0;
    let disposed = false;
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    let program: WebGLProgram | null = null;
    let vertex: WebGLShader | null = null;
    let fragment: WebGLShader | null = null;
    let buffer: WebGLBuffer | null = null;

    try {
      vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      program = gl.createProgram();
      if (!program) throw new Error("Could not create orb program");
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || "Could not link orb program");
      }
      buffer = gl.createBuffer();
      if (!buffer) throw new Error("Could not create orb buffer");
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.useProgram(program);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      canvas.classList.add("is-ready");

      const uniform = (name: string) => gl.getUniformLocation(program as WebGLProgram, name);
      const uniforms = {
        resolution: uniform("resolution"),
        pointer: uniform("pointer"),
        time: uniform("time"),
        energy: uniform("energy"),
        colorA: uniform("colorA"),
        colorB: uniform("colorB"),
        glowColor: uniform("glowColor"),
      };

      const resize = () => {
        const bounds = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        const width = Math.max(1, Math.floor(bounds.width * dpr));
        const height = Math.max(1, Math.floor(bounds.height * dpr));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
          gl.viewport(0, 0, width, height);
        }
      };
      const move = (event: PointerEvent) => {
        pointer.targetX = (event.clientX / window.innerWidth - 0.5) * 2;
        pointer.targetY = (0.5 - event.clientY / window.innerHeight) * 2;
      };
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("resize", resize, { passive: true });
      resize();

      const draw = (now: number) => {
        if (disposed) return;
        pointer.x += (pointer.targetX - pointer.x) * 0.035;
        pointer.y += (pointer.targetY - pointer.y) * 0.035;
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.003);
        const isReactive = reactiveRef.current;
        const energy = (isReactive ? 0.56 : 0.36) + pulse * (isReactive ? 0.14 : 0.08);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
        gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
        gl.uniform1f(uniforms.time, now * 0.00135);
        gl.uniform1f(uniforms.energy, energy);
        gl.uniform3fv(uniforms.colorA, material.colorA);
        gl.uniform3fv(uniforms.colorB, material.colorB);
        gl.uniform3fv(uniforms.glowColor, material.glow);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        animationFrame = requestAnimationFrame(draw);
      };
      animationFrame = requestAnimationFrame(draw);

      return () => {
        disposed = true;
        cancelAnimationFrame(animationFrame);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("resize", resize);
        canvas.classList.remove("is-ready");
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
      };
    } catch {
      canvas.classList.remove("is-ready");
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      if (vertex) gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
      return;
    }
  }, [enabled, preset, visible]);

  if (!enabled) return null;
  const material = LOADING_ORB_MATERIALS[preset as Exclude<LoadingOrbPreset, "off">];
  return <div className={`kiosk-loading-orb ${visible ? "is-visible" : ""}`} role="status" aria-live="polite">
    <canvas ref={canvasRef} className="kiosk-loading-orb-canvas" aria-hidden="true" />
    <span
      className="kiosk-loading-orb-fallback"
      style={{ "--orb-a": `rgb(${material.colorA.map((value) => Math.round(value * 255)).join(" ")})`, "--orb-b": `rgb(${material.colorB.map((value) => Math.round(value * 255)).join(" ")})` } as CSSProperties}
      aria-hidden="true"
    />
    <span className="sr-only">Loading Guruji live video</span>
  </div>;
}
