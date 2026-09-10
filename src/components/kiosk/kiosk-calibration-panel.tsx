"use client";

import { CircleDot, RotateCcw, Save, ScanFace, Settings2, X } from "lucide-react";
import { useState } from "react";

import { FACE_FILTER_OPTIONS, type FaceFilterKind } from "@/lib/face-filters";
import { DEFAULT_KIOSK_CALIBRATION } from "@/lib/kiosk-calibration";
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
  initialCalibration,
  activeFilter,
  onPreview,
  onOpenChange,
}: {
  kioskId: string;
  initialCalibration: KioskCalibration;
  activeFilter: FaceFilterKind | null;
  onPreview: (calibration: KioskCalibration) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(initialCalibration);
  const [draft, setDraft] = useState(initialCalibration);
  const [saving, setSaving] = useState(false);
  const [choiceSaving, setChoiceSaving] = useState<ChoiceCalibrationKey | null>(null);
  const [message, setMessage] = useState("");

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
    setMessage("Defaults previewed. Save to lock them globally.");
  };

  const save = async () => {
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

  const saveChoice = async <Key extends ChoiceCalibrationKey>(field: Key, value: KioskCalibration[Key]) => {
    const previous = saved;
    const next = { ...saved, [field]: value };
    setSaved(next);
    setDraft(next);
    setChoiceSaving(field);
    setMessage("");
    onPreview(next);
    try {
      const response = await fetch(`/api/kiosks/${kioskId}/calibration`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; calibration?: KioskCalibration };
      if (!response.ok) throw new Error(body.error || "Could not save the kiosk appearance");
      const calibration = body.calibration || next;
      setSaved(calibration);
      setDraft(calibration);
      onPreview(calibration);
    } catch (error) {
      setSaved(previous);
      setDraft(previous);
      onPreview(previous);
      setMessage(error instanceof Error ? error.message : "Could not save the kiosk appearance");
    } finally {
      setChoiceSaving(null);
    }
  };

  return <>
    <div className="kiosk-admin-controls">
      <label className="kiosk-filter-selector">
        <ScanFace size={18} />
        <span className="sr-only">Face AR filter</span>
        <select
          aria-label="Face AR filter"
          value={saved.faceFilter}
          disabled={choiceSaving !== null}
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
          value={saved.loadingOrb}
          disabled={choiceSaving !== null}
          onChange={(event) => void saveChoice("loadingOrb", event.target.value as LoadingOrbPreset)}
        >
          {LOADING_ORB_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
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
        <span>Calibrate</span>
      </button>
    </div>

    {open && <aside className="kiosk-calibration-panel" aria-label="Avatar calibration panel">
      <header>
        <div><p>Admin controls</p><h2>Avatar calibration</h2></div>
        <button type="button" aria-label="Close calibration" onClick={close}><X size={18} /></button>
      </header>
      <p className="kiosk-calibration-note">Portrait 9:16 · saved values apply globally to this agent.</p>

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
        <h3>PNG top fade</h3>
        <CalibrationSlider field="pngFadeHeight" label="Fade height" min={0} max={70} value={draft.pngFadeHeight} onChange={update} />
        <CalibrationSlider field="pngFadeSpread" label="Fade spread" min={1} max={50} value={draft.pngFadeSpread} onChange={update} />
        <CalibrationSlider field="pngFadeIntensity" label="Fade intensity" min={0} max={100} value={draft.pngFadeIntensity} onChange={update} />
      </section>

      {activeFilter === "sandipani" && <section>
        <h3>Tracked hair</h3>
        <CalibrationSlider field="hairScaleX" label="Hair width" min={50} max={250} value={draft.hairScaleX} onChange={update} />
        <CalibrationSlider field="hairScaleY" label="Hair height" min={50} max={250} value={draft.hairScaleY} onChange={update} />
        <CalibrationSlider field="hairOffsetX" label="Move left / right" min={-50} max={50} value={draft.hairOffsetX} onChange={update} />
        <CalibrationSlider field="hairOffsetY" label="Move up / down" min={-50} max={50} value={draft.hairOffsetY} onChange={update} />
      </section>}

      {activeFilter === "sandipani" && <section>
        <h3>Tracked moustache</h3>
        <CalibrationSlider field="moustacheScaleX" label="Moustache width" min={50} max={250} value={draft.moustacheScaleX} onChange={update} />
        <CalibrationSlider field="moustacheScaleY" label="Moustache height" min={50} max={250} value={draft.moustacheScaleY} onChange={update} />
        <CalibrationSlider field="moustacheOffsetX" label="Move left / right" min={-50} max={50} value={draft.moustacheOffsetX} onChange={update} />
        <CalibrationSlider field="moustacheOffsetY" label="Move up / down" min={-50} max={50} value={draft.moustacheOffsetY} onChange={update} />
      </section>}

      <section>
        <h3>Tracked beard</h3>
        <CalibrationSlider field="beardScaleX" label="Beard width" min={50} max={250} value={draft.beardScaleX} onChange={update} />
        <CalibrationSlider field="beardScaleY" label="Beard height" min={50} max={250} value={draft.beardScaleY} onChange={update} />
        <CalibrationSlider field="beardOffsetX" label="Move left / right" min={-50} max={50} value={draft.beardOffsetX} onChange={update} />
        <CalibrationSlider field="beardOffsetY" label="Move up / down" min={-50} max={50} value={draft.beardOffsetY} onChange={update} />
      </section>

      {message && <p className="kiosk-calibration-message" role="status">{message}</p>}
      <footer>
        <button type="button" onClick={reset}><RotateCcw size={16} /> Reset</button>
        <button type="button" className="is-primary" disabled={saving} onClick={() => void save()}><Save size={16} /> {saving ? "Saving…" : "Save globally"}</button>
      </footer>
    </aside>}
  </>;
}
