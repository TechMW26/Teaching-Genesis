"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import katex from "katex";
import { chalkDisplayEquation } from "@/lib/blackboard/chalk";
import {ChalkText} from "./chalk-text";
import {BoardShapes} from "./board-shapes";
import {ChalkWrite} from "./chalk-write";
import "katex/dist/katex.min.css";
import type { BoardPage } from "@/lib/blackboard/protocol";
import {TeachingQuestion} from "./teaching-question";
import type {TeachingQuestion as Question} from "@/lib/blackboard/protocol";
import { BoardAnnotations } from "./board-annotations";

function Diagram({ page, compact }: { page: BoardPage; compact: boolean }) {
  const [png, setPng] = useState("");
  useEffect(() => {
    let stopped = false;
    void Promise.resolve().then(async () => {
      await Promise.all([document.fonts.load('21px "Guruji Chalk"'),document.fonts.load('21px "Guruji Hindi Chalk"')]).catch(()=>{});
      if(stopped)return;
      const c = document.createElement("canvas");
      c.width = compact ? 600 : 1200;
      c.height = 650;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      const point = (id: string) => {
        const n = page.nodes.find((n) => n.id === id);
        return n
          ? { x: compact ? 90 + n.x * 4.2 : 80 + n.x * 10.4, y: 70 + n.y * 5.1 }
          : null;
      };
      const label = (text: string, x: number, y: number, width: number) => {
        const words = text.split(/\s+/),
          lines: string[] = [];
        let line = "";
        for (const word of words) {
          for (const part of word.match(/.{1,17}/g) || []) {
            const next = line ? line + " " + part : part;
            if (ctx.measureText(next).width > width && line) {
              lines.push(line);
              line = part;
            } else line = next;
          }
        }
        if (line) lines.push(line);
        lines.forEach((l, i) =>
          ctx.fillText(l, x, y + (i - (lines.length - 1) / 2) * 23),
        );
      };
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '21px "Guruji Chalk", "Guruji Hindi Chalk", cursive';
      ctx.strokeStyle = "#d5e8c0";
      ctx.fillStyle = "#fff8dd";
      ctx.lineWidth = 3;
      for (const e of page.edges) {
        const a = point(e.from),
          b = point(e.to);
        if (!a || !b) continue;
        const angle = Math.atan2(b.y - a.y, b.x - a.x),
          ex = b.x - Math.cos(angle) * 88,
          ey = b.y - Math.sin(angle) * 48;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(
          ex - 13 * Math.cos(angle - 0.4),
          ey - 13 * Math.sin(angle - 0.4),
        );
        ctx.moveTo(ex, ey);
        ctx.lineTo(
          ex - 13 * Math.cos(angle + 0.4),
          ey - 13 * Math.sin(angle + 0.4),
        );
        ctx.stroke();
        label(e.label, (a.x + b.x) / 2, (a.y + b.y) / 2 - 25, 190);
      }
      for (const n of page.nodes) {
        const p = point(n.id)!;
        ctx.clearRect(p.x - 88, p.y - 55, 176, 110);
        ctx.beginPath();
        ctx.roundRect(p.x - 88, p.y - 55, 176, 110, 20);
        ctx.stroke();
        label(n.label, p.x, p.y, 164);
      }
      if (!stopped) setPng(c.toDataURL("image/png"));
    });
    return () => {
      stopped = true;
    };
  }, [page, compact]);
  return png ? (
    <img
      className="chalk-diagram"
      src={png}
      alt={
        page.title +
        " labelled diagram: " +
        page.nodes.map((n) => n.label).join(", ")
      }
    />
  ) : (
    <span className="sr-only">{page.nodes.map((n) => n.label).join(", ")}</span>
  );
}
function PngImage({ url, title }: { url: string; title: string }) {
  const [png, setPng] = useState("");
  useEffect(() => {
    let stopped = false;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const c = document.createElement("canvas");
        const ratio = Math.min(1, 1600 / image.width);
        c.width = image.width * ratio;
        c.height = image.height * ratio;
        c.getContext("2d")?.drawImage(image, 0, 0, c.width, c.height);
        if (!stopped) setPng(c.toDataURL("image/png"));
      } catch {}
    };
    image.src = url;
    return () => {
      stopped = true;
      image.onload = null;
    };
  }, [url]);
  return png ? <img className="chalk-diagram" src={png} alt={title} /> : null;
}
export function TeachingBoard({
  page,
  busy,
  onClose,
  onMediaPlaying,
  canAnswer=false,
  onAnswer=()=>{},
}: {
  page: BoardPage | null;
  busy: boolean;
  canAnswer?:boolean;
  onAnswer?:(question:Question,answer:string)=>void;
  onClose: () => void;
  onMediaPlaying: (playing: boolean) => void;
}) {
  const [held, setHeld] = useState<{ page: BoardPage | null } | null>(null);
  const shown = held ? held.page : page;
  const videoRef = useRef<HTMLVideoElement>(null);
  const viewport = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const v = viewport.current,
      c = content.current;
    if (!v || !c) return;
    const fit = () => {
      setCompact(v.clientWidth < 600);
      setScale(
        Math.min(
          v.clientWidth / Math.max(c.offsetWidth, c.scrollWidth),
          v.clientHeight / Math.max(1, c.scrollHeight),
          1,
        ),
      );
    };
    const observer = new ResizeObserver(fit);
    observer.observe(v);
    observer.observe(c);
    fit();
    return () => observer.disconnect();
  }, []);
  const media = shown?.media?.[0];
  return (
    <section className="teaching-board" aria-label="Digital blackboard">
      <div className="sr-only" role="status">
        {busy ? "Preparing teaching visuals" : shown?.error || ""}
      </div>
      <div className="chalk-viewport" ref={viewport}>
        <div
          className={`chalk-content ${compact ? "is-compact" : ""}`}
          ref={content}
          style={{ width: compact ? 600 : 1000, transform: `scale(${scale})` }}
        >
          {shown?.mode==='question'&&shown.question&&<TeachingQuestion key={shown.question.id+shown.question.prompt} question={shown.question} canAnswer={canAnswer&&!held} onAnswer={onAnswer}/>}
          {shown?.mode!=='question'&&shown?.title && shown.title !== "Blackboard" && (
            <h2><ChalkText value={shown.title} inline/></h2>
          )}
          {shown?.text && (
            <div className="chalk-notes"><ChalkText value={shown.text} delay={180}/></div>
          )}
          {shown?.equations.map((equation, i) => (
            <ChalkWrite key={equation+i} value={equation} delay={280+i*220}><div
              className="chalk-equation"
              dangerouslySetInnerHTML={{
                __html: katex.renderToString(chalkDisplayEquation(equation), {
                  displayMode: true,
                  throwOnError: false,
                  trust: false,
                  strict: "ignore",
                  maxExpand: 100,
                  output: "htmlAndMathml",
                }),
              }}
            /></ChalkWrite>
          ))}
          {!!shown?.shapes?.length ? <BoardShapes key={JSON.stringify(shown.shapes)} shapes={shown.shapes} title={shown.title}/> : !!shown?.nodes.length && <Diagram page={shown} compact={compact} />}
          {shown?.mode!=='question'&&shown?.question&&<TeachingQuestion key={shown.question.id+shown.question.prompt} question={shown.question} canAnswer={canAnswer&&!held} onAnswer={onAnswer}/>}
          {media && (
            <figure>
              {media.kind === "image" ? (
                <PngImage key={media.url} url={media.url} title={media.title} />
              ) : (
                <video
                  ref={videoRef}
                  src={media.url}
                  controls
                  playsInline
                  preload="metadata"
                  onPlay={() => onMediaPlaying(true)}
                  onPause={() => onMediaPlaying(false)}
                  onEnded={() => onMediaPlaying(false)}
                  onError={() => onMediaPlaying(false)}
                />
              )}
              <figcaption>
                <a href={media.source} target="_blank" rel="noreferrer">
                  Source · {media.credit}
                </a>
              </figcaption>
            </figure>
          )}
        </div>
      </div>
      <BoardAnnotations
        onHold={() => {
          videoRef.current?.pause();
          setHeld((current) => current || { page });
          onMediaPlaying(false);
        }}
        onResume={() => setHeld(null)}
      />
      <button
        className="board-dismiss"
        aria-label="Close blackboard"
        onClick={onClose}
      >
        ×
      </button>
    </section>
  );
}
