"use client";

import { Check, ChevronDown, LoaderCircle, Search } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";

export type VoiceOption = {
  voice_id: string;
  name: string;
  category?: string;
  labels?: Record<string, string>;
};

type VoiceComboboxProps = {
  disabled?: boolean;
  error?: string;
  initialHasMore?: boolean;
  initialNextPageToken?: string;
  initialSelectedVoice?: VoiceOption;
  initialVoices: VoiceOption[];
  onSelect: (voice?: VoiceOption) => void;
  searchEndpoint?: string;
};

export function VoiceCombobox({
  disabled = false,
  error = "",
  initialHasMore = false,
  initialNextPageToken = "",
  initialSelectedVoice,
  initialVoices,
  onSelect,
  searchEndpoint = "/api/catalog/elevenlabs/voices",
}: VoiceComboboxProps) {
  const [voices, setVoices] = useState(() => initialSelectedVoice
    ? [...new Map([initialSelectedVoice, ...initialVoices].map((voice) => [voice.voice_id, voice])).values()]
    : initialVoices);
  const [selected, setSelected] = useState<VoiceOption | undefined>(initialSelectedVoice);
  const [query, setQuery] = useState(initialSelectedVoice?.name || "");
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [nextPageToken, setNextPageToken] = useState(initialNextPageToken);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const requestSequence = useRef(0);

  useEffect(() => () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
  }, []);

  async function fetchVoices(search: string, pageToken = "", append = false) {
    const requestId = ++requestSequence.current;
    try {
      const params = new URLSearchParams({ search });
      if (pageToken) params.set("nextPageToken", pageToken);
      const response = await fetch(`${searchEndpoint}?${params.toString()}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Voice search failed");
      if (requestId !== requestSequence.current) return;
      setVoices((current) => {
        const next = append ? [...current, ...(body.voices || [])] : body.voices || [];
        return [...new Map(next.map((voice: VoiceOption) => [voice.voice_id, voice])).values()] as VoiceOption[];
      });
      setHasMore(Boolean(body.hasMore));
      setNextPageToken(body.nextPageToken || "");
      setSearchError("");
      setActiveIndex(-1);
    } catch (reason) {
      if (requestId !== requestSequence.current) return;
      setSearchError(reason instanceof Error ? reason.message : "Voice search failed");
    } finally {
      if (requestId === requestSequence.current) setSearching(false);
    }
  }

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value;
    setQuery(value);
    setSelected(undefined);
    onSelect(undefined);
    setOpen(true);
    setSearching(true);
    setSearchError("");
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => void fetchVoices(value), 300);
  }

  function choose(voice: VoiceOption) {
    setSelected(voice);
    setQuery(voice.name);
    setOpen(false);
    setActiveIndex(-1);
    onSelect(voice);
  }

  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => Math.min(current + 1, voices.length - 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
      return;
    }
    if (event.key === "Enter" && open && activeIndex >= 0 && voices[activeIndex]) {
      event.preventDefault();
      choose(voices[activeIndex]);
    }
  }

  if (error) {
    return <div><span className="label">Voice</span><input className="field" defaultValue={initialSelectedVoice?.voice_id} name="voiceId" placeholder="Voice API ID" required /></div>;
  }

  return <div>
    <span className="label">Voice</span>
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-black/30" size={16} />
      <input
        aria-autocomplete="list"
        aria-controls="voice-options"
        aria-expanded={open}
        aria-label="Voice"
        autoComplete="off"
        className="field !px-10"
        disabled={disabled}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onChange={changeQuery}
        onFocus={() => setOpen(true)}
        onKeyDown={keyDown}
        placeholder={disabled ? "Loading live voices…" : "Search and choose a voice"}
        role="combobox"
        value={query}
      />
      {searching ? <LoaderCircle className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-black/35" size={16} /> : <ChevronDown className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-black/35 transition ${open ? "rotate-180" : ""}`} size={17} />}
      <input type="hidden" name="voiceId" value={selected?.voice_id || ""} />

      {open && !disabled && <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 overflow-hidden rounded-2xl border border-black/10 bg-[#fffef9] shadow-2xl">
        <div className="max-h-72 overflow-y-auto p-2" id="voice-options" role="listbox">
          {voices.length ? voices.map((voice, index) => <button
            aria-selected={selected?.voice_id === voice.voice_id}
            className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${activeIndex === index ? "bg-[#e7ffc0]" : "hover:bg-black/5"}`}
            key={voice.voice_id}
            onMouseEnter={() => setActiveIndex(index)}
            onClick={() => choose(voice)}
            role="option"
            type="button"
          ><span className="min-w-0"><span className="block truncate text-sm font-bold">{voice.name}</span><span className="mt-0.5 block truncate font-mono text-[10px] text-black/40">{voice.voice_id}{voice.category ? ` · ${voice.category}` : ""}</span></span>{selected?.voice_id === voice.voice_id && <Check className="shrink-0 text-[#5f8500]" size={16} />}</button>) : <p className="px-3 py-5 text-center text-sm text-black/45">No voices match this search.</p>}
        </div>
        {(hasMore || searchError) && <div className="border-t border-black/8 p-2">{searchError ? <p className="px-2 py-1 text-xs font-semibold text-red-700">{searchError}</p> : <button className="w-full rounded-xl px-3 py-2 text-xs font-black hover:bg-black/5" disabled={searching} onClick={() => { setSearching(true); void fetchVoices(query, nextPageToken, true); }} type="button">Load more voices</button>}</div>}
      </div>}
    </div>
    {selected && <p className="mt-2 truncate text-xs text-black/40">Selected API ID: <span className="font-mono">{selected.voice_id}</span></p>}
  </div>;
}
