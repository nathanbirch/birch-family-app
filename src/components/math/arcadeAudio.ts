"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { MusicTransport } from "./arcadeMusic";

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
  const transport = useRef(new MusicTransport());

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
    if (kit) {
      kit[track].gain.value = value && !document.hidden ? 1 : 0;
      if (track === "music" && !value) transport.current.pause(kit.context.currentTime);
    }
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
      transport.current.pause(kit.context.currentTime);
      kit.music.gain.value = 0;
      kit.effects.gain.value = 0;
    }
  }

  useEffect(() => {
    const sync = () => {
      const kit = engine.current;
      if (!kit) return;
      const canPlayMusic = active && music && !document.hidden;
      kit.music.gain.value = canPlayMusic ? 1 : 0;
      if (!canPlayMusic) transport.current.pause(kit.context.currentTime);
      kit.effects.gain.value = active && effects && !document.hidden ? 1 : 0;
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [active, music, effects]);

  useEffect(() => {
    if (!active || !music) return;
    const position = transport.current;
    const tick = () => {
      const kit = engine.current;
      if (!kit) return;
      const now = kit.context.currentTime;
      if (document.hidden || !readMusic() || kit.context.state !== "running") {
        position.pause(now);
        return;
      }
      const frame = position.next(now);
      if (!frame || frame.remaining < .035) return;
      // Taper the last note so the next song starts cleanly at the minute.
      try {
        if (frame.lead) tone(kit.context, kit.music, frame.lead, 0, Math.min(frame.duration, frame.remaining - .015), frame.wave === "sine" ? .047 : .037, frame.wave);
        if (frame.bass) tone(kit.context, kit.music, frame.bass, 0, Math.min(.35, frame.remaining - .015), .045, "triangle");
      } catch { /* audio is optional */ }
    };
    tick();
    const timer = window.setInterval(tick, 36);
    return () => {
      window.clearInterval(timer);
      const kit = engine.current;
      if (kit) position.pause(kit.context.currentTime);
    };
  }, [active, music]);

  useEffect(() => () => {
    const kit = engine.current;
    engine.current = null;
    if (kit && kit.context.state !== "closed") void kit.context.close().catch(() => undefined);
  }, []);

  return { music, effects, activate, toggle, cue, leave };
}
