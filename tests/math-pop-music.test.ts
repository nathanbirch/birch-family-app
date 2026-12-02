import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useArcadeAudio } from "@/components/math/arcadeAudio";
import { ARCADE_SONGS, ARCADE_SONG_SECONDS, MusicTransport, musicFrame } from "@/components/math/arcadeMusic";

describe("Pop the Answer playlist", () => {
  it("has at least 15 genuinely different listenable melodies", () => {
    expect(ARCADE_SONGS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(ARCADE_SONGS.map((song) => song.name)).size).toBe(ARCADE_SONGS.length);
    // Transposing one pattern would still yield the same relative motif.
    const contours = ARCADE_SONGS.map((song) => {
      const first = song.melody.find((note) => note > 0)!;
      return song.melody.map((note) => note ? note - first : "rest").join(",");
    });
    expect(new Set(contours).size).toBe(ARCADE_SONGS.length);
    expect(new Set(ARCADE_SONGS.map((song) => song.stepMs)).size).toBeGreaterThan(5);
    for (const song of ARCADE_SONGS) {
      expect(song.melody.filter(Boolean).length).toBeGreaterThan(12);
      expect(song.melody.every((note) => note === 0 || (note >= 60 && note <= 96))).toBe(true);
      expect(song.bass.every((note) => note >= 40 && note <= 60)).toBe(true);
    }
  });

  it("advances exactly every minute, starts each at its downbeat, then wraps", () => {
    for (const [index, song] of ARCADE_SONGS.entries()) {
      const startsAt = index * ARCADE_SONG_SECONDS;
      expect(musicFrame(startsAt)).toMatchObject({ trackIndex: index, step: 0, lead: song.melody[0], bass: song.bass[0] });
      expect(musicFrame(startsAt + 59.999).trackIndex).toBe(index);
    }
    expect(musicFrame(ARCADE_SONGS.length * ARCADE_SONG_SECONDS).trackIndex).toBe(0);
  });

  it("doesn't count hidden or muted time and resumes the same motif", () => {
    const transport = new MusicTransport();
    expect(transport.next(100)).toMatchObject({ trackIndex: 0, step: 0 });
    expect(transport.next(100.05)).toBeNull();
    expect(transport.next(100.25)).toMatchObject({ step: 1 });
    transport.pause(139);
    transport.pause(200);
    expect(transport.next(500)).toMatchObject({ trackIndex: 0 });
    expect(transport.next(520.999)).toMatchObject({ trackIndex: 0 });
    expect(transport.next(521)).toMatchObject({ trackIndex: 1, step: 0 });
  });

  it("plays only the present step after a delayed tick", () => {
    const transport = new MusicTransport();
    expect(transport.next(0)).toMatchObject({ step: 0 });
    expect(transport.next(16)).toEqual(musicFrame(16));
    expect(transport.next(16.01)).toBeNull();
  });
});

it("rotates the hook's actual synthesized notes and ignores time with the tab hidden", () => {
  const started: number[] = [];
  const gain = () => ({
    gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    connect() { return this; },
    disconnect() {},
  });
  class TestContext {
    currentTime = 0;
    state = "running";
    destination = {};
    createGain = gain;
    createOscillator() {
      return {
        frequency: { value: 0 },
        connect: gain,
        disconnect() {},
        start() {
          started.push(Math.round(69 + 12 * Math.log2(this.frequency.value / 440)));
        },
        stop() {},
      };
    }
    close() { return Promise.resolve(); }
  }

  class CapturedContext extends TestContext {
    static current: TestContext;
    constructor() { super(); CapturedContext.current = this; }
  }
  vi.useFakeTimers();
  vi.stubGlobal("AudioContext", CapturedContext);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const hook = renderHook(({ active }) => useArcadeAudio(active), { initialProps: { active: true } });
  const setAudioTime = (seconds: number) => {
    CapturedContext.current.currentTime = seconds;
    act(() => vi.advanceTimersByTime(36));
  };

  try {
    expect(started).toEqual([]);
    act(() => hook.result.current.activate());
    setAudioTime(1);
    expect(started).toEqual([72, 48]);

    // 20 audible seconds, then 160 seconds in the background.
    setAudioTime(21);
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    const beforeHidden = started.length;
    setAudioTime(181);
    expect(started).toHaveLength(beforeHidden);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    setAudioTime(181);
    setAudioTime(220.999);
    const beforeRotate = started.length;
    setAudioTime(221);
    expect(started.slice(beforeRotate)).toEqual([74, 50]);
  } finally {
    hook.unmount();
    hidden.mockRestore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
