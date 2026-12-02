"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

type Track = "music" | "effects";
type Cue = "pop" | "retry" | "round";
const PREFERENCE_EVENT = "birch-arcade-sound";
const PREFIX = "birchfam.math.";
let sessionOverrides: Partial<Record<Track, boolean>> = {};

function enabled(track: Track): boolean {
  if (sessionOverrides[track] !== undefined) return sessionOverrides[track];
  try { return window.localStorage.getItem(PREFIX + track) !== "off"; }
  catch { return true; }
}

function setEnabled(track: Track, value: boolean) {
  try {
    window.localStorage.setItem(PREFIX + track, value ? "on" : "off");
    sessionOverrides = {};
  } catch { sessionOverrides = { ...sessionOverrides, [track]: value }; }
  window.dispatchEvent(new Event(PREFERENCE_EVENT));
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(PREFERENCE_EVENT, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(PREFERENCE_EVENT, update);
  };
}

const onByDefault = () => true;
const readMusic = () => enabled("music");
const readEffects = () => enabled("effects");

// An original soft marimba-style loop. Numbers are MIDI notes; zero is a rest.
const melody = [
  72, 0, 76, 79, 81, 79, 76, 0,
  74, 0, 77, 81, 84, 81, 77, 0,
  76, 79, 84, 0, 83, 79, 76, 0,
  74, 0, 77, 79, 72, 0, 0, 0,
];
const bass = [48, 53, 57, 55];

function tone(context: AudioContext, output: AudioNode, note: number, offset: number, duration: number, gain: number, type: OscillatorType = "sine") {
  if (context.state !== "running") return;
  const at = context.currentTime + offset;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
  envelope.gain.setValueAtTime(0.001, at);
  envelope.gain.exponentialRampToValueAtTime(gain, at + 0.014);
  envelope.gain.exponentialRampToValueAtTime(0.001, at + duration);
  oscillator.connect(envelope).connect(output);
  oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  oscillator.start(at);
  oscillator.stop(at + duration + 0.015);
}

type AudioKit = { context: AudioContext; music: GainNode; effects: GainNode };

export function useArcadeAudio(active: boolean) {
  const music = useSyncExternalStore(subscribe, readMusic, onByDefault);
  const effects = useSyncExternalStore(subscribe, readEffects, onByDefault);
  const engine = useRef<AudioKit | null>(null);
  const step = useRef(0);

  // Call directly from a tap so Safari/PWA can unlock audio.
  function activate() {
    try {
      if (!engine.current) {
        const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Audio) return;
        const context = new Audio();
        const musicBus = context.createGain();
        const effectsBus = context.createGain();
        musicBus.gain.value = readMusic() && !document.hidden ? 1 : 0;
        effectsBus.gain.value = readEffects() && !document.hidden ? 1 : 0;
        musicBus.connect(context.destination);
        effectsBus.connect(context.destination);
        engine.current = { context, music: musicBus, effects: effectsBus };
      }
      const kit = engine.current;
      if (kit.context.state !== "running") void kit.context.resume().catch(() => undefined);
    } catch { /* audio is optional; no gameplay depends on it */ }
  }

  function toggle(track: Track) {
    const value = !enabled(track);
    setEnabled(track, value);
    if (value) activate();
    const kit = engine.current;
    if (kit) kit[track].gain.value = value && !document.hidden ? 1 : 0;
  }

  function cue(name: Cue) {
    const kit = engine.current;
    if (!kit || !readEffects() || document.hidden) return;
    const notes = name === "pop" ? [83, 91] : name === "retry" ? [66, 62] : [72, 76, 79, 84];
    const spacing = name === "round" ? 0.105 : 0.072;
    try { notes.forEach((note, i) => tone(kit.context, kit.effects, note, spacing * i, .18, name === "retry" ? .065 : .10, "triangle")); }
    catch { /* a suspended device can reject scheduling */ }
  }

  function leave() {
    const kit = engine.current;
    if (kit) {
      kit.music.gain.value = 0;
      kit.effects.gain.value = 0;
    }
  }

  useEffect(() => {
    const sync = () => {
      const kit = engine.current;
      if (!kit) return;
      kit.music.gain.value = active && music && !document.hidden ? 1 : 0;
      kit.effects.gain.value = active && effects && !document.hidden ? 1 : 0;
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [active, music, effects]);

  useEffect(() => {
    if (!active || !music) return;
    const tick = () => {
      const kit = engine.current;
      if (!kit || document.hidden || kit.context.state !== "running") return;
      const i = step.current++;
      const note = melody[i % melody.length]!;
      try {
        if (note) tone(kit.context, kit.music, note, 0, .22, .047);
        if (i % 4 === 0) tone(kit.context, kit.music, bass[Math.floor(i / 8) % bass.length]!, 0, .35, .053, "triangle");
      } catch { /* audio is optional */ }
    };
    tick();
    const timer = window.setInterval(tick, 244);
    return () => window.clearInterval(timer);
  }, [active, music]);

  useEffect(() => () => {
    const kit = engine.current;
    engine.current = null;
    if (kit && kit.context.state !== "closed") void kit.context.close().catch(() => undefined);
  }, []);

  return { music, effects, activate, toggle, cue, leave };
}
