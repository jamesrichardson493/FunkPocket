import type { GuitarString, TabNote } from '../types/funk';

export const STRING_LABELS: Record<GuitarString, string> = {
  1: 'e',
  2: 'B',
  3: 'G',
  4: 'D',
  5: 'A',
  6: 'E',
};

export const OPEN_STRING_MIDI: Record<GuitarString, number> = {
  1: 64, // E4
  2: 59, // B3
  3: 55, // G3
  4: 50, // D3
  5: 45, // A2
  6: 40, // E2
};

export function noteToMidi(stringNum: GuitarString, fret: number): number {
  return OPEN_STRING_MIDI[stringNum] + fret;
}

export interface ChordVoicing {
  name: string;
  voicingLabel: string;
  full: TabNote[];
  triad: TabNote[];
  bass: TabNote[];
  chuck: TabNote[];
  hammerAlt?: TabNote[];
}

function makeChuck(strings: GuitarString[] = [1, 2, 3, 4]): TabNote[] {
  return strings.map((s) => ({ string: s, fret: 'x' as const }));
}

export const CHORD_VOICINGS: Record<string, ChordVoicing> = {
  // === Dominant 9th voicings (classic James Brown / Funk staple) ===
  E9: {
    name: 'E9',
    voicingLabel: 'x 7 6 7 7 7',
    full: [
      { string: 5, fret: 7 },
      { string: 4, fret: 6 },
      { string: 3, fret: 7 },
      { string: 2, fret: 7 },
      { string: 1, fret: 7 },
    ],
    triad: [
      { string: 3, fret: 7 },
      { string: 2, fret: 7 },
      { string: 1, fret: 7 },
    ],
    bass: [{ string: 5, fret: 7 }],
    chuck: makeChuck([1, 2, 3, 4]),
    hammerAlt: [
      { string: 3, fret: 9 },
      { string: 2, fret: 9 },
      { string: 1, fret: 7 },
    ],
  },
  Eb9: {
    name: 'Eb9',
    voicingLabel: 'x 6 5 6 6 6',
    full: [
      { string: 5, fret: 6 },
      { string: 4, fret: 5 },
      { string: 3, fret: 6 },
      { string: 2, fret: 6 },
      { string: 1, fret: 6 },
    ],
    triad: [
      { string: 3, fret: 6 },
      { string: 2, fret: 6 },
      { string: 1, fret: 6 },
    ],
    bass: [{ string: 5, fret: 6 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  D9: {
    name: 'D9',
    voicingLabel: 'x 5 4 5 5 5',
    full: [
      { string: 5, fret: 5 },
      { string: 4, fret: 4 },
      { string: 3, fret: 5 },
      { string: 2, fret: 5 },
      { string: 1, fret: 5 },
    ],
    triad: [
      { string: 3, fret: 5 },
      { string: 2, fret: 5 },
      { string: 1, fret: 5 },
    ],
    bass: [{ string: 5, fret: 5 }],
    chuck: makeChuck([1, 2, 3, 4]),
    hammerAlt: [
      { string: 3, fret: 7 },
      { string: 2, fret: 7 },
      { string: 1, fret: 5 },
    ],
  },
  C9: {
    name: 'C9',
    voicingLabel: 'x 3 2 3 3 3',
    full: [
      { string: 5, fret: 3 },
      { string: 4, fret: 2 },
      { string: 3, fret: 3 },
      { string: 2, fret: 3 },
      { string: 1, fret: 3 },
    ],
    triad: [
      { string: 3, fret: 3 },
      { string: 2, fret: 3 },
      { string: 1, fret: 3 },
    ],
    bass: [{ string: 5, fret: 3 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  B9: {
    name: 'B9',
    voicingLabel: 'x 2 1 2 2 2',
    full: [
      { string: 5, fret: 2 },
      { string: 4, fret: 1 },
      { string: 3, fret: 2 },
      { string: 2, fret: 2 },
      { string: 1, fret: 2 },
    ],
    triad: [
      { string: 3, fret: 2 },
      { string: 2, fret: 2 },
      { string: 1, fret: 2 },
    ],
    bass: [{ string: 5, fret: 2 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  Bb9: {
    name: 'Bb9',
    voicingLabel: 'x 13 12 13 13 x',
    full: [
      { string: 4, fret: 12 },
      { string: 3, fret: 13 },
      { string: 2, fret: 13 },
      { string: 1, fret: 13 },
    ],
    triad: [
      { string: 3, fret: 13 },
      { string: 2, fret: 13 },
      { string: 1, fret: 13 },
    ],
    bass: [{ string: 6, fret: 6 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  A9: {
    name: 'A9',
    voicingLabel: 'x 12 11 12 12 x',
    full: [
      { string: 4, fret: 11 },
      { string: 3, fret: 12 },
      { string: 2, fret: 12 },
      { string: 1, fret: 12 },
    ],
    triad: [
      { string: 3, fret: 12 },
      { string: 2, fret: 12 },
      { string: 1, fret: 12 },
    ],
    bass: [{ string: 5, fret: 12 }],
    chuck: makeChuck([1, 2, 3, 4]),
    hammerAlt: [
      { string: 3, fret: 14 },
      { string: 2, fret: 14 },
      { string: 1, fret: 12 },
    ],
  },
  G9: {
    name: 'G9',
    voicingLabel: 'x 10 9 10 10 10',
    full: [
      { string: 5, fret: 10 },
      { string: 4, fret: 9 },
      { string: 3, fret: 10 },
      { string: 2, fret: 10 },
      { string: 1, fret: 10 },
    ],
    triad: [
      { string: 3, fret: 10 },
      { string: 2, fret: 10 },
      { string: 1, fret: 10 },
    ],
    bass: [{ string: 5, fret: 10 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  F9: {
    name: 'F9',
    voicingLabel: 'x 8 7 8 8 8',
    full: [
      { string: 5, fret: 8 },
      { string: 4, fret: 7 },
      { string: 3, fret: 8 },
      { string: 2, fret: 8 },
      { string: 1, fret: 8 },
    ],
    triad: [
      { string: 3, fret: 8 },
      { string: 2, fret: 8 },
      { string: 1, fret: 8 },
    ],
    bass: [{ string: 5, fret: 8 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },

  // === Minor 7th & Minor 9th voicings (classic Nile Rodgers / Wah / Neo-Soul grips) ===
  Am7: {
    name: 'Am7',
    voicingLabel: 'x x 5 5 5 5',
    full: [
      { string: 4, fret: 5 },
      { string: 3, fret: 5 },
      { string: 2, fret: 5 },
      { string: 1, fret: 5 },
    ],
    triad: [
      { string: 3, fret: 5 },
      { string: 2, fret: 5 },
      { string: 1, fret: 5 },
    ],
    bass: [{ string: 6, fret: 5 }],
    chuck: makeChuck([1, 2, 3, 4]),
    hammerAlt: [
      { string: 4, fret: 7 },
      { string: 3, fret: 5 },
      { string: 2, fret: 8 },
      { string: 1, fret: 5 },
    ],
  },
  Am9: {
    name: 'Am9',
    voicingLabel: 'x x 5 5 5 7',
    full: [
      { string: 4, fret: 5 },
      { string: 3, fret: 5 },
      { string: 2, fret: 5 },
      { string: 1, fret: 7 },
    ],
    triad: [
      { string: 3, fret: 5 },
      { string: 2, fret: 5 },
      { string: 1, fret: 7 },
    ],
    bass: [{ string: 6, fret: 5 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  Em7: {
    name: 'Em7',
    voicingLabel: 'x 7 9 7 8 7',
    full: [
      { string: 4, fret: 9 },
      { string: 3, fret: 7 },
      { string: 2, fret: 8 },
      { string: 1, fret: 7 },
    ],
    triad: [
      { string: 3, fret: 7 },
      { string: 2, fret: 8 },
      { string: 1, fret: 7 },
    ],
    bass: [{ string: 5, fret: 7 }],
    chuck: makeChuck([1, 2, 3, 4]),
    hammerAlt: [
      { string: 4, fret: 9 },
      { string: 3, fret: 9 },
      { string: 2, fret: 8 },
      { string: 1, fret: 7 },
    ],
  },
  Em9: {
    name: 'Em9',
    voicingLabel: 'x 7 5 7 7 x',
    full: [
      { string: 5, fret: 7 },
      { string: 4, fret: 5 },
      { string: 3, fret: 7 },
      { string: 2, fret: 7 },
    ],
    triad: [
      { string: 4, fret: 5 },
      { string: 3, fret: 7 },
      { string: 2, fret: 7 },
    ],
    bass: [{ string: 5, fret: 7 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  Dm7: {
    name: 'Dm7',
    voicingLabel: 'x 5 7 5 6 5',
    full: [
      { string: 4, fret: 7 },
      { string: 3, fret: 5 },
      { string: 2, fret: 6 },
      { string: 1, fret: 5 },
    ],
    triad: [
      { string: 3, fret: 5 },
      { string: 2, fret: 6 },
      { string: 1, fret: 5 },
    ],
    bass: [{ string: 5, fret: 5 }],
    chuck: makeChuck([1, 2, 3, 4]),
    hammerAlt: [
      { string: 4, fret: 7 },
      { string: 3, fret: 7 },
      { string: 2, fret: 6 },
      { string: 1, fret: 5 },
    ],
  },
  Dm9: {
    name: 'Dm9',
    voicingLabel: 'x 5 3 5 5 x',
    full: [
      { string: 5, fret: 5 },
      { string: 4, fret: 3 },
      { string: 3, fret: 5 },
      { string: 2, fret: 5 },
    ],
    triad: [
      { string: 4, fret: 3 },
      { string: 3, fret: 5 },
      { string: 2, fret: 5 },
    ],
    bass: [{ string: 5, fret: 5 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  Gm7: {
    name: 'Gm7',
    voicingLabel: 'x x 8 7 8 6',
    full: [
      { string: 4, fret: 8 },
      { string: 3, fret: 7 },
      { string: 2, fret: 8 },
      { string: 1, fret: 6 },
    ],
    triad: [
      { string: 3, fret: 7 },
      { string: 2, fret: 8 },
      { string: 1, fret: 6 },
    ],
    bass: [{ string: 6, fret: 3 }],
    chuck: makeChuck([1, 2, 3, 4]),
    hammerAlt: [
      { string: 4, fret: 8 },
      { string: 3, fret: 7 },
      { string: 2, fret: 8 },
      { string: 1, fret: 10 },
    ],
  },
  Gm9: {
    name: 'Gm9',
    voicingLabel: 'x 10 8 10 10 x',
    full: [
      { string: 5, fret: 10 },
      { string: 4, fret: 8 },
      { string: 3, fret: 10 },
      { string: 2, fret: 10 },
    ],
    triad: [
      { string: 4, fret: 8 },
      { string: 3, fret: 10 },
      { string: 2, fret: 10 },
    ],
    bass: [{ string: 5, fret: 10 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  Cm7: {
    name: 'Cm7',
    voicingLabel: 'x x 8 8 8 8',
    full: [
      { string: 4, fret: 8 },
      { string: 3, fret: 8 },
      { string: 2, fret: 8 },
      { string: 1, fret: 8 },
    ],
    triad: [
      { string: 3, fret: 8 },
      { string: 2, fret: 8 },
      { string: 1, fret: 8 },
    ],
    bass: [{ string: 6, fret: 8 }],
    chuck: makeChuck([1, 2, 3, 4]),
    hammerAlt: [
      { string: 4, fret: 10 },
      { string: 3, fret: 8 },
      { string: 2, fret: 8 },
      { string: 1, fret: 11 },
    ],
  },
  Cm9: {
    name: 'Cm9',
    voicingLabel: 'x x 8 8 8 10',
    full: [
      { string: 4, fret: 8 },
      { string: 3, fret: 8 },
      { string: 2, fret: 8 },
      { string: 1, fret: 10 },
    ],
    triad: [
      { string: 3, fret: 8 },
      { string: 2, fret: 8 },
      { string: 1, fret: 10 },
    ],
    bass: [{ string: 6, fret: 8 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  Bm7: {
    name: 'Bm7',
    voicingLabel: 'x x 7 7 7 7',
    full: [
      { string: 4, fret: 7 },
      { string: 3, fret: 7 },
      { string: 2, fret: 7 },
      { string: 1, fret: 7 },
    ],
    triad: [
      { string: 3, fret: 7 },
      { string: 2, fret: 7 },
      { string: 1, fret: 7 },
    ],
    bass: [{ string: 6, fret: 7 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  Fm7: {
    name: 'Fm7',
    voicingLabel: 'x 8 10 8 9 8',
    full: [
      { string: 4, fret: 10 },
      { string: 3, fret: 8 },
      { string: 2, fret: 9 },
      { string: 1, fret: 8 },
    ],
    triad: [
      { string: 3, fret: 8 },
      { string: 2, fret: 9 },
      { string: 1, fret: 8 },
    ],
    bass: [{ string: 5, fret: 8 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  'F#m7': {
    name: 'F#m7',
    voicingLabel: 'x 9 11 9 10 9',
    full: [
      { string: 4, fret: 11 },
      { string: 3, fret: 9 },
      { string: 2, fret: 10 },
      { string: 1, fret: 9 },
    ],
    triad: [
      { string: 3, fret: 9 },
      { string: 2, fret: 10 },
      { string: 1, fret: 9 },
    ],
    bass: [{ string: 5, fret: 9 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },

  // === Dominant 13th voicings (glossy upper-register pocket chords) ===
  G13: {
    name: 'G13',
    voicingLabel: 'x x 3 4 5 5',
    full: [
      { string: 4, fret: 3 },
      { string: 3, fret: 4 },
      { string: 2, fret: 5 },
      { string: 1, fret: 5 },
    ],
    triad: [
      { string: 3, fret: 4 },
      { string: 2, fret: 5 },
      { string: 1, fret: 5 },
    ],
    bass: [{ string: 6, fret: 3 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  C13: {
    name: 'C13',
    voicingLabel: 'x x 8 9 10 10',
    full: [
      { string: 4, fret: 8 },
      { string: 3, fret: 9 },
      { string: 2, fret: 10 },
      { string: 1, fret: 10 },
    ],
    triad: [
      { string: 3, fret: 9 },
      { string: 2, fret: 10 },
      { string: 1, fret: 10 },
    ],
    bass: [{ string: 6, fret: 8 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  A13: {
    name: 'A13',
    voicingLabel: 'x x 5 6 7 7',
    full: [
      { string: 4, fret: 5 },
      { string: 3, fret: 6 },
      { string: 2, fret: 7 },
      { string: 1, fret: 7 },
    ],
    triad: [
      { string: 3, fret: 6 },
      { string: 2, fret: 7 },
      { string: 1, fret: 7 },
    ],
    bass: [{ string: 6, fret: 5 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  D13: {
    name: 'D13',
    voicingLabel: 'x x 10 11 12 12',
    full: [
      { string: 4, fret: 10 },
      { string: 3, fret: 11 },
      { string: 2, fret: 12 },
      { string: 1, fret: 12 },
    ],
    triad: [
      { string: 3, fret: 11 },
      { string: 2, fret: 12 },
      { string: 1, fret: 12 },
    ],
    bass: [{ string: 6, fret: 10 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  F13: {
    name: 'F13',
    voicingLabel: 'x x 1 2 3 3',
    full: [
      { string: 4, fret: 1 },
      { string: 3, fret: 2 },
      { string: 2, fret: 3 },
      { string: 1, fret: 3 },
    ],
    triad: [
      { string: 3, fret: 2 },
      { string: 2, fret: 3 },
      { string: 1, fret: 3 },
    ],
    bass: [{ string: 6, fret: 1 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },

  // === Dominant 7th & 7#9 voicings ===
  'E7#9': {
    name: 'E7#9',
    voicingLabel: 'x 7 6 7 8 x',
    full: [
      { string: 5, fret: 7 },
      { string: 4, fret: 6 },
      { string: 3, fret: 7 },
      { string: 2, fret: 8 },
    ],
    triad: [
      { string: 4, fret: 6 },
      { string: 3, fret: 7 },
      { string: 2, fret: 8 },
    ],
    bass: [{ string: 5, fret: 7 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  'G7#9': {
    name: 'G7#9',
    voicingLabel: 'x 10 9 10 11 x',
    full: [
      { string: 5, fret: 10 },
      { string: 4, fret: 9 },
      { string: 3, fret: 10 },
      { string: 2, fret: 11 },
    ],
    triad: [
      { string: 4, fret: 9 },
      { string: 3, fret: 10 },
      { string: 2, fret: 11 },
    ],
    bass: [{ string: 5, fret: 10 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  C7: {
    name: 'C7',
    voicingLabel: 'x x 8 9 8 8',
    full: [
      { string: 4, fret: 8 },
      { string: 3, fret: 9 },
      { string: 2, fret: 8 },
      { string: 1, fret: 8 },
    ],
    triad: [
      { string: 3, fret: 9 },
      { string: 2, fret: 8 },
      { string: 1, fret: 8 },
    ],
    bass: [{ string: 6, fret: 8 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  F7: {
    name: 'F7',
    voicingLabel: 'x 8 7 8 6 x',
    full: [
      { string: 5, fret: 8 },
      { string: 4, fret: 7 },
      { string: 3, fret: 8 },
      { string: 2, fret: 6 },
    ],
    triad: [
      { string: 4, fret: 7 },
      { string: 3, fret: 8 },
      { string: 2, fret: 6 },
    ],
    bass: [{ string: 5, fret: 8 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  E7: {
    name: 'E7',
    voicingLabel: 'x 7 9 7 9 7',
    full: [
      { string: 4, fret: 9 },
      { string: 3, fret: 7 },
      { string: 2, fret: 9 },
      { string: 1, fret: 7 },
    ],
    triad: [
      { string: 3, fret: 7 },
      { string: 2, fret: 9 },
      { string: 1, fret: 7 },
    ],
    bass: [{ string: 5, fret: 7 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  A7: {
    name: 'A7',
    voicingLabel: 'x x 5 6 5 5',
    full: [
      { string: 4, fret: 5 },
      { string: 3, fret: 6 },
      { string: 2, fret: 5 },
      { string: 1, fret: 5 },
    ],
    triad: [
      { string: 3, fret: 6 },
      { string: 2, fret: 5 },
      { string: 1, fret: 5 },
    ],
    bass: [{ string: 6, fret: 5 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  D7: {
    name: 'D7',
    voicingLabel: 'x 5 7 5 7 5',
    full: [
      { string: 4, fret: 7 },
      { string: 3, fret: 5 },
      { string: 2, fret: 7 },
      { string: 1, fret: 5 },
    ],
    triad: [
      { string: 3, fret: 5 },
      { string: 2, fret: 7 },
      { string: 1, fret: 5 },
    ],
    bass: [{ string: 5, fret: 5 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  G7: {
    name: 'G7',
    voicingLabel: 'x x 3 4 3 3',
    full: [
      { string: 4, fret: 3 },
      { string: 3, fret: 4 },
      { string: 2, fret: 3 },
      { string: 1, fret: 3 },
    ],
    triad: [
      { string: 3, fret: 4 },
      { string: 2, fret: 3 },
      { string: 1, fret: 3 },
    ],
    bass: [{ string: 6, fret: 3 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },

  // === Major 7th & Major triad voicings ===
  Fmaj7: {
    name: 'Fmaj7',
    voicingLabel: 'x x 7 5 6 5',
    full: [
      { string: 4, fret: 7 },
      { string: 3, fret: 5 },
      { string: 2, fret: 6 },
      { string: 1, fret: 5 },
    ],
    triad: [
      { string: 3, fret: 5 },
      { string: 2, fret: 6 },
      { string: 1, fret: 5 },
    ],
    bass: [{ string: 5, fret: 8 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  Bbmaj7: {
    name: 'Bbmaj7',
    voicingLabel: 'x x 8 7 6 5',
    full: [
      { string: 4, fret: 8 },
      { string: 3, fret: 7 },
      { string: 2, fret: 6 },
      { string: 1, fret: 5 },
    ],
    triad: [
      { string: 3, fret: 7 },
      { string: 2, fret: 6 },
      { string: 1, fret: 5 },
    ],
    bass: [{ string: 6, fret: 6 }],
    chuck: makeChuck([1, 2, 3, 4]),
  },
  G: {
    name: 'G',
    voicingLabel: 'x x 5 4 3 3',
    full: [
      { string: 4, fret: 5 },
      { string: 3, fret: 4 },
      { string: 2, fret: 3 },
      { string: 1, fret: 3 },
    ],
    triad: [
      { string: 3, fret: 4 },
      { string: 2, fret: 3 },
      { string: 1, fret: 3 },
    ],
    bass: [{ string: 6, fret: 3 }],
    chuck: makeChuck([1, 2, 3, 4]),
    hammerAlt: [
      { string: 4, fret: 7 },
      { string: 3, fret: 4 },
      { string: 2, fret: 5 },
      { string: 1, fret: 3 },
    ],
  },
};

export function getChordVoicing(name: string): ChordVoicing {
  const found = CHORD_VOICINGS[name];
  if (!found) {
    throw new Error(`Unknown chord voicing: "${name}"`);
  }
  return found;
}
