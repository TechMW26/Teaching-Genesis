"use client";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Maximize, Pause, Play } from "lucide-react";
const phases = ["Recap", "Teach", "Check", "Practice", "Wrap"];
export function ClassBoard({
  title,
  content,
}: {
  title: string;
  content: string;
}) {
  const [phase, setPhase] = useState(0),
    [paused, setPaused] = useState(false);
  return (
    <div className="class-board">
      <header>
        <div className="eyebrow">GURUJI · CLASS LIVE</div>
        <h1>{title}</h1>
      </header>
      <nav className="flex flex-wrap gap-3 my-8">
        {phases.map((p, i) => (
          <button
            key={p}
            onClick={() => setPhase(i)}
            className={phase === i ? "primary-button" : "date-chip"}
          >
            {i + 1}. {p}
          </button>
        ))}
      </nav>
      <section className="panel min-h-[45vh]">
        <span className="badge">
          {paused ? "Paused by teacher" : phases[phase]}
        </span>
        <p className="text-2xl leading-relaxed whitespace-pre-wrap mt-8">
          {content}
        </p>
      </section>
      <footer className="flex justify-between mt-7 gap-3">
        <button
          className="primary-button"
          disabled={!phase}
          onClick={() => setPhase((p) => p - 1)}
        >
          <ArrowLeft size={16} />
          Previous
        </button>
        <button className="date-chip" onClick={() => setPaused(!paused)}>
          {paused ? <Play size={16} /> : <Pause size={16} />}Teacher{" "}
          {paused ? "resume" : "override"}
        </button>
        <button
          className="date-chip"
          onClick={() => document.documentElement.requestFullscreen?.()}
          aria-label="Fullscreen"
        >
          <Maximize size={17} />
        </button>
        <button
          className="primary-button"
          disabled={phase === 4}
          onClick={() => setPhase((p) => p + 1)}
        >
          Next
          <ArrowRight size={16} />
        </button>
      </footer>
    </div>
  );
}
