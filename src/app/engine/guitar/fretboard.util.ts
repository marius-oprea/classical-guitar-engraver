import { GuitarString, Pitch } from '../model/score.model';

// Standard Guitar Sounding MIDI Tuning (Strings 1 to 6: E4, B3, G3, D3, A2, E2)
export const STANDARD_TUNING_MIDI: [number, number, number, number, number, number] = [
  64, // String 1: E4 (top space on Treble 8vb)
  59, // String 2: B3
  55, // String 3: G3
  50, // String 4: D3
  45, // String 5: A2
  40, // String 6: E2 (3 ledger lines below Treble 8vb)
];

const STEP_SEMITONES: Record<Pitch['step'], number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export const MAX_CLASSICAL_GUITAR_FRET = 20;

/**
 * Converts a sounding Classical Guitar pitch to MIDI note number.
 * MEI 5.0 encodes sounding pitch directly; Verovio's Treble 8vb clef
 * shifts the visual notation up by 1 octave automatically.
 */
export function pitchToMidi(pitch: Pitch): number {
  return (pitch.octave + 1) * 12 + STEP_SEMITONES[pitch.step] + (pitch.alter ?? 0);
}

export function calculateFret(
  pitch: Pitch,
  stringNumber: GuitarString,
  tuning: [number, number, number, number, number, number] = STANDARD_TUNING_MIDI
): number | null {
  const soundingMidi = pitchToMidi(pitch);
  const openStringMidi = tuning[stringNumber - 1];
  const fret = soundingMidi - openStringMidi;
  return fret >= 0 ? fret : null;
}

export function findBestStringForPitch(
  pitch: Pitch,
  preferredString: GuitarString,
  tuning: [number, number, number, number, number, number] = STANDARD_TUNING_MIDI
): GuitarString | null {
  const prefFret = calculateFret(pitch, preferredString, tuning);
  if (prefFret !== null && prefFret >= 0 && prefFret <= 7) {
    return preferredString;
  }
  const order: GuitarString[] = preferredString >= 4 ? [6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6];
  for (const s of order) {
    const f = calculateFret(pitch, s, tuning);
    if (f !== null && f >= 0 && f <= MAX_CLASSICAL_GUITAR_FRET) {
      return s;
    }
  }
  return null;
}

export interface GuitarTuningPreset {
  id: string;
  label: string;
  midi: [number, number, number, number, number, number];
}

export const GUITAR_TUNING_PRESETS: GuitarTuningPreset[] = [
  { id: 'standard', label: 'Tuning: Standard (E A D G B E)', midi: [64, 59, 55, 50, 45, 40] },
  { id: 'drop-d', label: 'Tuning: Drop D (D A D G B E)', midi: [64, 59, 55, 50, 45, 38] },
  { id: 'dadgad', label: 'Tuning: DADGAD (D A D G A D)', midi: [62, 57, 55, 50, 45, 38] },
  { id: 'open-d', label: 'Tuning: Open D (D A D F# A D)', midi: [62, 57, 54, 50, 45, 38] },
  { id: 'open-g', label: 'Tuning: Open G (D G D G B D)', midi: [62, 59, 55, 50, 43, 38] },
  { id: 'lute', label: 'Tuning: Lute (3rd = F#3)', midi: [64, 59, 54, 50, 45, 40] },
];

export function midiToMeiCourse(midi: number): { pname: string; oct: number; accid?: string } {
  const names = ['c', 'c', 'd', 'd', 'e', 'f', 'f', 'g', 'g', 'a', 'a', 'b'];
  const sharps = [false, true, false, true, false, false, true, false, true, false, true, false];
  const semitone = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 1;
  return {
    pname: names[semitone],
    oct,
    accid: sharps[semitone] ? 's' : undefined,
  };
}

