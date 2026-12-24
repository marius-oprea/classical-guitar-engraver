import { GuitarString, Pitch } from '../model/score.model';

export const STANDARD_TUNING_MIDI = Array.of(64, 59, 55, 50, 45, 40) as [
  number,
  number,
  number,
  number,
  number,
  number,
];
export const MAX_FRET = 20;

export interface TuningPreset {
  id: string;
  name: string;
  midi: [number, number, number, number, number, number];
}

export const GUITAR_TUNING_PRESETS: TuningPreset[] = Array.of(
  { id: 'standard', name: 'Standard (E A D G B E)', midi: STANDARD_TUNING_MIDI },
  {
    id: 'drop-d',
    name: 'Drop D (D A D G B E)',
    midi: Array.of(64, 59, 55, 50, 45, 38) as [number, number, number, number, number, number],
  },
  {
    id: 'dadgad',
    name: 'DADGAD (D A D G A D)',
    midi: Array.of(62, 57, 55, 50, 45, 38) as [number, number, number, number, number, number],
  },
  {
    id: 'open-d',
    name: 'Open D (D A D F# A D)',
    midi: Array.of(62, 57, 54, 50, 45, 38) as [number, number, number, number, number, number],
  },
  {
    id: 'open-g',
    name: 'Open G (D G D G B D)',
    midi: Array.of(62, 59, 55, 50, 43, 38) as [number, number, number, number, number, number],
  },
  {
    id: 'lute',
    name: 'Renaissance Lute (3rd = F#3)',
    midi: Array.of(64, 59, 54, 50, 45, 40) as [number, number, number, number, number, number],
  }
);

const STEP_SEMITONES: Record<Pitch['step'], number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const MIDI_TO_STEP_ALTER: Array<{ step: Pitch['step']; alter: -1 | 0 | 1 }> = Array.of(
  { step: 'C', alter: 0 },
  { step: 'C', alter: 1 },
  { step: 'D', alter: 0 },
  { step: 'D', alter: 1 },
  { step: 'E', alter: 0 },
  { step: 'F', alter: 0 },
  { step: 'F', alter: 1 },
  { step: 'G', alter: 0 },
  { step: 'G', alter: 1 },
  { step: 'A', alter: 0 },
  { step: 'A', alter: 1 },
  { step: 'B', alter: 0 }
);

export function pitchToMidi(pitch: Pitch): number {
  const base = (pitch.octave + 1) * 12 + STEP_SEMITONES[pitch.step];
  return base + (pitch.alter ?? 0);
}

export function getStepAndAlterFromMidi(midi: number): { step: Pitch['step']; alter: -1 | 0 | 1; octave: number } {
  const normalized = ((Math.round(midi) % 12) + 12) % 12;
  const entry = MIDI_TO_STEP_ALTER.at(normalized) ?? { step: 'C', alter: 0 };
  const octave = Math.floor(Math.round(midi) / 12) - 1;
  return { step: entry.step, alter: entry.alter, octave };
}

export function calculateFret(
  pitch: Pitch,
  stringNum: GuitarString,
  tuning: readonly number[] = STANDARD_TUNING_MIDI
): number | null {
  const openMidi = tuning.at(stringNum - 1);
  if (openMidi === undefined) return null;
  const targetMidi = pitchToMidi(pitch);
  const fret = targetMidi - openMidi;
  if (fret < 0 || fret > MAX_FRET) return null;
  return fret;
}

export function findBestStringForPitch(
  pitch: Pitch,
  preferredString?: GuitarString,
  tuning: readonly number[] = STANDARD_TUNING_MIDI
): GuitarString | null {
  if (preferredString && calculateFret(pitch, preferredString, tuning) !== null) {
    return preferredString;
  }
  const strings: GuitarString[] = Array.of(1, 2, 3, 4, 5, 6);
  let bestString: GuitarString | null = null;
  let lowestFret = Number.POSITIVE_INFINITY;
  for (const s of strings) {
    const fret = calculateFret(pitch, s, tuning);
    if (fret !== null && fret < lowestFret) {
      lowestFret = fret;
      bestString = s;
    }
  }
  return bestString;
}
