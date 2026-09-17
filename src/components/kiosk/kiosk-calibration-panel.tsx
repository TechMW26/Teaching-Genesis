"use client";

import { CircleDot, RotateCcw, Save, ScanFace, Settings2, X } from "lucide-react";
import { useEffect, useState } from "react";

import { FACE_FILTER_OPTIONS, type FaceFilterKind } from "@/lib/face-filters";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";
import {kioskCalibrationSchema} from "@/lib/schemas";
import { LOADING_ORB_OPTIONS } from "@/lib/loading-orbs";
import type { FaceFilterChoice, KioskCalibration, LoadingOrbPreset } from "@/lib/types";

type NumericCalibrationKey = Exclude<keyof KioskCalibration, "faceFilter" | "loadingOrb">;
type ChoiceCalibrationKey = "faceFilter" | "loadingOrb";

type SliderProps = {
  field: NumericCalibrationKey;
  label: string;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  value: number;
  onChange: (field: NumericCalibrationKey, value: number) => void;
};

function CalibrationSlider({ field, label, min, max, step = 0.1, suffix = "%", value, onChange }: SliderProps) {
  return <label className="kiosk-calibration-control">
    <span><b>{label}</b><output>{value}{suffix}</output></span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(field, Number(event.target.value))}
    />
  </label>;
}

export function KioskCalibrationPanel({
  kioskId,
  canSaveGlobally=true,
  initialCalibration,
  activeFilter,
  onPreview,
  onOpenChange,
}: {
  kioskId: string;
  canSaveGlobally?:boolean;
  initialCalibration: KioskCalibration;
  activeFilter: FaceFilterKind | null;
  onPreview: (calibration: KioskCalibration) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(initialCalibration);
  const [draft, setDraft] = useState(initialCalibration);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const storageKey=`guruji:preview-calibration:${kioskId}`;
  useEffect(()=>{if(canSaveGlobally)return;let cancelled=false;void Promise.resolve().then(()=>{try{const raw=localStorage.getItem(storageKey);if(!raw||cancelled)return;const parsed=kioskCalibrationSchema.safeParse({...DEFAULT_KIOSK_CALIBRATION,...JSON.parse(raw)});if(parsed.success){setSaved(parsed.data);setDraft(parsed.data);onPreview(parsed.data)}}catch{/* Ignore unavailable storage or obsolete local settings. */}});return()=>{cancelled=true}},[canSaveGlobally,storageKey,onPreview]);

  const update = (field: NumericCalibrationKey, value: number) => {
    const next = { ...draft, [field]: value };
    setDraft(next);
    setMessage("");
    onPreview(next);
  };

  const close = () => {
    setDraft(saved);
    onPreview(saved);
    setMessage("");
    setOpen(false);
    onOpenChange?.(false);
  };

  const reset = () => {
    setDraft(DEFAULT_KIOSK_CALIBRATION);
    onPreview(DEFAULT_KIOSK_CALIBRATION);
    setMessage(canSaveGlobally?"Defaults previewed. Save to apply globally.":"Defaults previewed. Save to keep on this device.");
  };

  const save = async () => {
    if(!canSaveGlobally){try{localStorage.setItem(storageKey,JSON.stringify(draft));setSaved(draft);setMessage("Saved on this device only.")}catch{setMessage("Device storage is unavailable. Adjustments still apply until you leave this preview.")}return}

    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/kiosks/${kioskId}/calibration`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; calibration?: KioskCalibration };
      if (!response.ok) throw new Error(body.error || "Could not save the kiosk calibration");
      const calibration = body.calibration || draft;
      setSaved(calibration);
      setDraft(calibration);
      onPreview(calibration);
      setMessage("Saved globally for this kiosk.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the kiosk calibration");
    } finally {
      setSaving(false);
    }
  };

  const saveChoice = <Key extends ChoiceCalibrationKey>(field: Key, value: KioskCalibration[Key]) => {
    const next={...draft,[field]:value};
    setDraft(next);
    onPreview(next);
    setMessage(canSaveGlobally?"Previewing changes. Save to apply globally.":"Previewing changes. Save to keep them on this device.");
  };

  const choices=<>
      <label className="kiosk-filter-selector">
        <ScanFace size={18} />
        <span className="sr-only">Face AR filter</span>
        <select
          aria-label="Face AR filter"
          value={draft.faceFilter}
          disabled={saving}
          onChange={(event) => void saveChoice("faceFilter", event.target.value as FaceFilterChoice)}
        >
          {FACE_FILTER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className="kiosk-filter-selector">
        <CircleDot size={18} />
        <span className="sr-only">Loading orb</span>
        <select
          aria-label="Loading orb"
          value={draft.loadingOrb}
          disabled={saving}
          onChange={(event) => void saveChoice("loadingOrb", event.target.value as LoadingOrbPreset)}
        >
          {LOADING_ORB_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
  </>;
  return <>
    <div className="kiosk-admin-controls">
      <button
        type="button"
        className="kiosk-calibration-trigger"
        aria-label="Open avatar calibration"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
          onOpenChange?.(true);
        }}
      >
        <Settings2 size={18} />
        <span>Adjust appearance</span>
      </button>
    </div>

    {open && <aside className="kiosk-calibration-panel" aria-label="Avatar calibration panel">
      <header>
        <div><p>{canSaveGlobally?"Manager controls":"Preview adjustments"}</p><h2>Avatar calibration</h2></div>
        <button type="button" aria-label="Close calibration" onClick={close}><X size={18} /></button>
      </header>
      <p className="kiosk-calibration-note">{canSaveGlobally?"Saved values apply globally to this agent.":"Adjust your preview here. Saved changes stay on this device only."}</p>

      <div className="calibration-choices">{choices}</div>
      <section>
        <h3>Bound model</h3>
        <CalibrationSlider field="modelHeight" label="Model height" min={60} max={110} value={draft.modelHeight} onChange={update} />
      </section>

      <section>
        <h3>Loading orb</h3>
        <CalibrationSlider field="orbScale" label="Orb size" min={40} max={250} value={draft.orbScale} onChange={update} />
        <CalibrationSlider field="orbOffsetX" label="Move left / right" min={-50} max={50} value={draft.orbOffsetX} onChange={update} />
        <CalibrationSlider field="orbOffsetY" label="Move up / down" min={-50} max={50} value={draft.orbOffsetY} onChange={update} />
        <CalibrationSlider field="orbOpacity" label="Orb opacity" min={0} max={100} value={draft.orbOpacity} onChange={update} />
      </section>

      <section>
        <h3>Live video placement</h3>
        <CalibrationSlider field="videoScale" label="Video size" min={15} max={100} value={draft.videoScale} onChange={update} />
        <CalibrationSlider field="videoOffsetX" label="Move left / right" min={-50} max={50} value={draft.videoOffsetX} onChange={update} />
        <CalibrationSlider field="videoOffsetY" label="Move up / down" min={-30} max={50} value={draft.videoOffsetY} onChange={update} />
      </section>

      <section>
        <h3>Video bottom fade</h3>
        <CalibrationSlider field="videoFadeHeight" label="Fade height" min={0} max={100} value={draft.videoFadeHeight} onChange={update} />
        <CalibrationSlider field="videoFadeSpread" label="Fade spread" min={1} max={60} value={draft.videoFadeSpread} onChange={update} />
        <CalibrationSlider field="videoFadeIntensity" label="Fade intensity" min={0} max={100} value={draft.videoFadeIntensity} onChange={update} />
      </section>

      <section>
        <h3>Background portrait placement</h3>
        <CalibrationSlider field="pngScale" label="Portrait size" min={50} max={200} value={draft.pngScale} onChange={update}/>
        <CalibrationSlider field="pngOffsetX" label="Portrait left / right" min={-50} max={50} value={draft.pngOffsetX} onChange={update}/>
        <CalibrationSlider field="pngOffsetY" label="Portrait up / down" min={-50} max={50} value={draft.pngOffsetY} onChange={update}/>
      </section>
      <section>
        <h3>PNG top fade</h3>
        <CalibrationSlider field="pngFadeHeight" label="Fade height" min={0} max={70} value={draft.pngFadeHeight} onChange={update} />
        <CalibrationSlider field="pngFadeSpread" label="Fade spread" min={1} max={50} value={draft.pngFadeSpread} onChange={update} />
        <CalibrationSlider field="pngFadeIntensity" label="Fade intensity" min={0} max={100} value={draft.pngFadeIntensity} onChange={update} />
      </section>

      {activeFilter === "glasses" && <section>
        <h3>Tracked glasses</h3>
        <p>Glasses follow the teacher’s eyes. Adjust their fit during a live session.</p>
        <CalibrationSlider field="glassesScaleX" label="Frame width" min={50} max={200} value={draft.glassesScaleX} onChange={update} />
        <CalibrationSlider field="glassesScaleY" label="Frame height" min={50} max={200} value={draft.glassesScaleY} onChange={update} />
        <CalibrationSlider field="glassesOffsetX" label="Move left / right" min={-50} max={50} value={draft.glassesOffsetX} onChange={update} />
        <CalibrationSlider field="glassesOffsetY" label="Move up / down" min={-50} max={50} value={draft.glassesOffsetY} onChange={update} />
      </section>}

      {message && <p className="kiosk-calibration-message" role="status">{message}</p>}
      <footer>
        <button type="button" onClick={reset}><RotateCcw size={16} /> Reset</button>
        <button type="button" className="is-primary" disabled={saving} onClick={() => void save()}><Save size={16} /> {saving ? "Saving…" : canSaveGlobally?"Save globally":"Save on this device"}</button>
      </footer>
    </aside>}
  </>;
}
