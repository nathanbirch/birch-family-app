type Wave = "sine" | "triangle";
type Song = {
  name: string;
  stepMs: number;
  wave: Wave;
  melody: readonly number[];
  bass: readonly number[];
  bassEvery: number;
  gate: number;
};

// Original short arcade themes. MIDI numbers are notes, 0 is a rest.
// Different keys, syncopation, tempos and bass patterns give every minute its
// own sound without downloading any media or masking the game's sound cues.
export const ARCADE_SONGS = [
  { name: "Bubble Parade", stepMs: 244, wave: "sine", bassEvery: 4, gate: .87,
    melody: [72, 0, 76, 79, 81, 79, 76, 0, 74, 0, 77, 81, 84, 81, 77, 0, 76, 79, 84, 0, 83, 79, 76, 0, 74, 0, 77, 79, 72, 0, 0, 0], bass: [48, 53, 57, 55] },
  { name: "Kite Strings", stepMs: 282, wave: "triangle", bassEvery: 6, gate: .76,
    melody: [74, 78, 81, 0, 83, 81, 76, 0, 73, 76, 81, 85, 83, 0, 81, 76, 74, 0, 78, 81, 86, 81, 78, 0], bass: [50, 47, 45, 50] },
  { name: "Sprinkle Sprint", stepMs: 193, wave: "sine", bassEvery: 4, gate: .53,
    melody: [79, 79, 0, 83, 86, 0, 84, 83, 81, 0, 81, 86, 88, 86, 0, 81, 79, 83, 86, 91, 86, 84, 83, 0, 81, 0, 84, 81, 79, 0, 0, 0], bass: [55, 50, 52, 48] },
  { name: "Moon Marble", stepMs: 312, wave: "sine", bassEvery: 8, gate: .97,
    melody: [69, 0, 76, 0, 79, 76, 72, 0, 77, 0, 81, 84, 83, 0, 79, 76, 74, 0, 77, 81, 76, 0, 72, 0], bass: [45, 53, 50] },
  { name: "Carrot Rocket", stepMs: 213, wave: "triangle", bassEvery: 4, gate: .57,
    melody: [77, 0, 77, 81, 79, 0, 84, 0, 88, 84, 0, 81, 82, 84, 81, 0, 79, 79, 82, 0, 86, 84, 82, 79, 77, 0, 81, 84, 77, 0, 0, 0], bass: [53, 48, 55, 50, 53, 46, 48, 53] },
  { name: "Rainbow Steps", stepMs: 254, wave: "sine", bassEvery: 6, gate: .83,
    melody: [76, 78, 80, 83, 0, 80, 78, 83, 85, 88, 0, 85, 83, 80, 78, 0, 80, 85, 83, 0, 80, 78, 76, 0], bass: [52, 57, 54, 59] },
  { name: "Puddle Hop", stepMs: 228, wave: "triangle", bassEvery: 4, gate: .65,
    melody: [72, 0, 75, 72, 79, 0, 77, 0, 70, 0, 74, 77, 82, 0, 77, 74, 75, 0, 79, 84, 82, 79, 0, 75, 77, 74, 0, 70, 72, 0, 0, 0], bass: [48, 55, 46, 53, 51, 55, 46, 48] },
  { name: "Pocket Comet", stepMs: 216, wave: "sine", bassEvery: 8, gate: .79,
    melody: [78, 81, 85, 0, 88, 0, 83, 81, 74, 78, 81, 0, 86, 85, 81, 0, 76, 0, 80, 83, 88, 85, 83, 0, 78, 81, 0, 85, 90, 85, 78, 0], bass: [54, 50, 52, 54] },
  { name: "Marshmallow March", stepMs: 267, wave: "triangle", bassEvery: 4, gate: .58,
    melody: [70, 0, 70, 74, 77, 0, 74, 0, 75, 0, 79, 82, 81, 0, 77, 0, 79, 82, 0, 79, 75, 0, 74, 0, 72, 75, 77, 0, 70, 0, 0, 0], bass: [46, 53, 51, 53, 55, 51, 53, 46] },
  { name: "Dozy Dinosaur", stepMs: 297, wave: "sine", bassEvery: 8, gate: .92,
    melody: [67, 71, 74, 0, 76, 74, 71, 0, 69, 0, 74, 78, 81, 0, 78, 74, 72, 0, 76, 79, 83, 79, 76, 0, 74, 0, 78, 81, 79, 74, 67, 0], bass: [43, 50, 48, 50] },
  { name: "Confetti Skates", stepMs: 201, wave: "triangle", bassEvery: 4, gate: .50,
    melody: [75, 79, 82, 0, 84, 82, 79, 75, 77, 0, 80, 84, 87, 0, 84, 80, 79, 82, 87, 0, 89, 87, 82, 79, 77, 0, 80, 82, 75, 0, 0, 0], bass: [51, 58, 53, 56, 55, 58, 56, 51] },
  { name: "Jellyfish Waltz", stepMs: 241, wave: "sine", bassEvery: 6, gate: .9,
    melody: [71, 74, 78, 83, 78, 74, 67, 71, 74, 79, 74, 71, 69, 73, 76, 81, 76, 73, 78, 74, 71, 0, 71, 0], bass: [47, 43, 45, 47] },
  { name: "Starfish Soda", stepMs: 226, wave: "sine", bassEvery: 4, gate: .69,
    melody: [81, 0, 76, 73, 76, 81, 0, 83, 78, 0, 74, 71, 74, 78, 0, 81, 76, 79, 83, 0, 86, 0, 83, 79, 78, 76, 73, 0, 69, 0, 0, 0], bass: [45, 52, 47, 50, 52, 55, 52, 45] },
  { name: "Cloud Carousel", stepMs: 306, wave: "triangle", bassEvery: 6, gate: .84,
    melody: [73, 77, 80, 0, 82, 80, 78, 77, 73, 0, 77, 78, 80, 84, 87, 0, 85, 84, 82, 80, 77, 0, 73, 0], bass: [49, 54, 56, 49] },
  { name: "Sunbeam Bingo", stepMs: 210, wave: "sine", bassEvery: 4, gate: .61,
    melody: [76, 0, 79, 84, 88, 0, 86, 84, 81, 0, 77, 74, 77, 81, 84, 0, 83, 79, 74, 0, 76, 79, 83, 0, 84, 88, 91, 88, 84, 0, 0, 0], bass: [48, 55, 53, 50, 55, 50, 48, 55] },
] as const satisfies readonly Song[];

export const ARCADE_SONG_SECONDS = 60;

export function musicFrame(elapsed: number) {
  const minute = Math.floor(elapsed / ARCADE_SONG_SECONDS);
  const trackIndex = minute % ARCADE_SONGS.length;
  const song: Song = ARCADE_SONGS[trackIndex]!;
  const localSeconds = elapsed - minute * ARCADE_SONG_SECONDS;
  const step = Math.floor((localSeconds * 1000 + 1e-7) / song.stepMs);
  return {
    trackIndex,
    step,
    key: `${minute}:${step}`,
    lead: song.melody[step % song.melody.length]!,
    bass: step % song.bassEvery === 0 ? song.bass[Math.floor(step / song.bassEvery) % song.bass.length]! : 0,
    wave: song.wave,
    duration: song.stepMs * song.gate / 1000,
    remaining: ARCADE_SONG_SECONDS - localSeconds,
  };
}

/** Uses Web Audio time only while the music is actually eligible to play. */
export class MusicTransport {
  private elapsedAtPause = 0;
  private anchor: number | null = null;
  private played: string | null = null;

  pause(audioTime: number) {
    if (this.anchor === null) return;
    this.elapsedAtPause += Math.max(0, audioTime - this.anchor);
    this.anchor = null;
  }

  next(audioTime: number) {
    this.anchor ??= audioTime;
    const elapsed = this.elapsedAtPause + Math.max(0, audioTime - this.anchor);
    const frame = musicFrame(elapsed);
    if (frame.key === this.played) return null;
    // Deliberately play only the present step, never a queue of missed notes.
    this.played = frame.key;
    return frame;
  }
}
