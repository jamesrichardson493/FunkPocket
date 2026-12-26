import type {
  FunkMeasure,
  FunkStep,
  GuitarString,
  StepTechnique,
  TabNote,
} from '../types/funk';
import { getChordVoicing } from './chords';

const LIGHT_CHUCK_NOTES: TabNote[] = [
  { string: 1, fret: 'x' },
  { string: 2, fret: 'x' },
  { string: 3, fret: 'x' },
];

const HEAVY_CHUCK_NOTES: TabNote[] = [
  { string: 1, fret: 'x' },
  { string: 2, fret: 'x' },
  { string: 3, fret: 'x' },
  { string: 4, fret: 'x' },
];

function parseExplicitNotes(spec: string): TabNote[] {
  // Format: "4:5" or "2:8,3:7"
  const parts = spec.split(',').filter(Boolean);
  if (parts.length === 0) {
    throw new Error(`Invalid empty note spec: "n(${spec})"`);
  }
  return parts.map((pair) => {
    const [sStr, fStr] = pair.split(':');
    const s = Number(sStr);
    if (!Number.isInteger(s) || s < 1 || s > 6) {
      throw new Error(`Invalid guitar string "${sStr}" in "${spec}"`);
    }
    if (fStr === 'x') {
      return { string: s as GuitarString, fret: 'x' as const };
    }
    const f = Number(fStr);
    if (!Number.isInteger(f) || f < 0 || f > 24) {
      throw new Error(`Invalid fret "${fStr}" in "${spec}"`);
    }
    return { string: s as GuitarString, fret: f };
  });
}

/**
 * Parses a compact 16-slot funk rhythm string into a validated FunkMeasure.
 *
 * Barline `|` separators are ignored so patterns read cleanly in 4 beats:
 *   "C>. x X T | x C> ~ x | . T. x C | X x T> x"
 *
 * Tokens:
 *   .          -> rest
 *   ~          -> tie continuation (extends preceding struck step's duration16ths)
 *   x          -> light 3-string chuck (ghost scratch)
 *   X, X>      -> 4-string chuck (accented with >)
 *   C, T, B, A -> full chord / top-3 triad / bass root / altChord (or hammerAlt)
 *   n(s:f,...) -> explicit single note(s) / double-stop, e.g. n(4:5) or n(2:8,3:7)
 *
 * Modifiers on chord/note tokens:
 *   leading `/` = slide-up, `\` = slide-down, `h` = hammer, `p` = pull
 *   trailing `>` = accent, `.` = staccato (can combine, e.g. /C>.)
 */
export function buildMeasure(
  chord: string,
  pattern16: string,
  options?: { voicingLabel?: string; altChord?: string }
): FunkMeasure {
  const voicing = getChordVoicing(chord);
  const altVoicing = options?.altChord ? getChordVoicing(options.altChord) : null;

  const rawTokens = pattern16
    .trim()
    .split(/\s+/)
    .filter((tok) => tok !== '' && tok !== '|');

  if (rawTokens.length !== 16) {
    throw new Error(
      `FunkMeasure for "${chord}" expected 16 tokens, got ${rawTokens.length}: "${pattern16}"`
    );
  }

  const steps: FunkStep[] = [];

  for (let slot = 0; slot < 16; slot++) {
    const token = rawTokens[slot];
    const strum = slot % 2 === 0 ? 'D' : 'U';

    if (token === '.') {
      steps.push({
        slot,
        kind: 'rest',
        notes: [],
        strum,
        duration16ths: 0,
      });
      continue;
    }

    if (token === '~') {
      if (steps.length === 0) {
        throw new Error(`Tie "~" cannot appear at slot 0 in "${chord}": "${pattern16}"`);
      }
      // Find preceding non-tie step
      let prevIdx = steps.length - 1;
      while (prevIdx >= 0 && steps[prevIdx].kind === 'tie') {
        prevIdx--;
      }
      if (prevIdx < 0 || steps[prevIdx].kind === 'rest') {
        throw new Error(
          `Tie "~" at slot ${slot} has no preceding struck note in "${chord}": "${pattern16}"`
        );
      }
      steps[prevIdx].duration16ths += 1;
      steps.push({
        slot,
        kind: 'tie',
        notes: [],
        strum,
        duration16ths: 0,
      });
      continue;
    }

    if (token === 'x' || token === 'X' || token === 'X>') {
      steps.push({
        slot,
        kind: 'chuck',
        notes: token === 'x' ? LIGHT_CHUCK_NOTES.map((n) => ({ ...n })) : HEAVY_CHUCK_NOTES.map((n) => ({ ...n })),
        strum,
        accent: token === 'X>' ? true : undefined,
        staccato: true,
        duration16ths: 1,
      });
      continue;
    }

    // Parse modifiers on chord or explicit note token
    let restTok = token;
    let technique: StepTechnique | undefined;
    if (restTok.startsWith('/')) {
      technique = 'slide-up';
      restTok = restTok.slice(1);
    } else if (restTok.startsWith('\\')) {
      technique = 'slide-down';
      restTok = restTok.slice(1);
    } else if (restTok.startsWith('h')) {
      technique = 'hammer';
      restTok = restTok.slice(1);
    } else if (restTok.startsWith('p')) {
      technique = 'pull';
      restTok = restTok.slice(1);
    }

    let accent = false;
    let staccato = false;
    while (restTok.endsWith('>') || restTok.endsWith('.')) {
      if (restTok.endsWith('>')) {
        accent = true;
        restTok = restTok.slice(0, -1);
      } else if (restTok.endsWith('.')) {
        staccato = true;
        restTok = restTok.slice(0, -1);
      }
    }

    let notes: TabNote[];
    if (restTok === 'C') {
      notes = voicing.full.map((n) => ({ ...n }));
    } else if (restTok === 'T') {
      notes = voicing.triad.map((n) => ({ ...n }));
    } else if (restTok === 'B') {
      notes = voicing.bass.map((n) => ({ ...n }));
    } else if (restTok === 'A') {
      const alt = altVoicing ? altVoicing.full : voicing.hammerAlt ?? voicing.triad;
      notes = alt.map((n) => ({ ...n }));
    } else if (restTok.startsWith('n(') && restTok.endsWith(')')) {
      notes = parseExplicitNotes(restTok.slice(2, -1));
    } else {
      throw new Error(
        `Unknown token "${token}" at slot ${slot} in "${chord}": "${pattern16}"`
      );
    }

    steps.push({
      slot,
      kind: 'chord',
      notes,
      strum,
      accent: accent || undefined,
      staccato: staccato || undefined,
      technique,
      duration16ths: 1,
    });
  }

  return {
    chord,
    voicingLabel: options?.voicingLabel ?? voicing.voicingLabel,
    steps,
  };
}
