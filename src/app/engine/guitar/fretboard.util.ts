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

