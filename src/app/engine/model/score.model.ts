export type PitchStep = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
export type Accidental = -2 | -1 | 0 | 1 | 2;
export type GuitarString = 1 | 2 | 3 | 4 | 5 | 6;
export type LeftHandFinger = 0 | 1 | 2 | 3 | 4 | 'T';
export type RightHandFinger = 'p' | 'i' | 'm' | 'a' | 'c';
export type BarlineType = 'single' | 'dbl' | 'end' | 'rptstart' | 'rptend' | 'rptboth';
export type PageNumberPosition = 'top-right' | 'bottom-center' | 'bottom-right' | 'hidden';
export type MeasureNumberMode = 'system' | 'every' | 'none';
export type ArticulationType = 'stacc' | 'acc' | 'ten' | 'marc' | 'snap';
export type OrnamentType = 'trill' | 'mordent' | 'turn';
export type TupletRatio = '3:2' | '5:4' | '6:4';

export interface ChordDiagramSpec {
  name: string;
  baseFret: number;
  frets: [number | 'x', number | 'x', number | 'x', number | 'x', number | 'x', number | 'x'];
  fingers?: [number, number, number, number, number, number];
  barreFret?: number;
}

export interface Pitch {
  step: PitchStep;
  alter?: Accidental;
  octave: number;
}

export interface GuitarNote {
  id: string;
  pitch: Pitch;
  string?: GuitarString;
  fret?: number;
  showString?: boolean;
  stringExtender?: boolean;
  openStringCircle?: boolean;
  lhFinger?: LeftHandFinger;
  cautionaryFinger?: boolean;
  rhFinger?: RightHandFinger;
  rhAlternate?: string;
  guideFinger?: boolean;
  harmonic?: 'natural' | 'artificial' | 'touch4';
  deadNote?: boolean;
  tieToNext?: boolean;
  glissToNext?: boolean;
  wavyGliss?: boolean;
}

export interface BarreAnnotation {
  id: string;
  fret: number;
  type: 'full' | 'half';
  startEventId: string;
  endEventId: string;
  topString?: GuitarString;
}

export interface SlurAnnotation {
  id: string;
  startEventId: string;
  endEventId: string;
  type?: 'hammer-on' | 'pull-off' | 'legato';
}

export interface ChordEvent {
  id: string;
  duration: '1' | '2' | '4' | '8' | '16' | '32' | '64';
  dots?: 1 | 2;
  tuplet?: TupletRatio;
  isRest?: boolean;
  isGrace?: boolean;
  notes: GuitarNote[];
  dynamic?: string;
  hairpin?: 'cres' | 'dim';
  articulation?: ArticulationType;
  ornament?: OrnamentType;
  fermata?: boolean;
  arpeggio?: boolean;
  arpeggioDir?: 'up' | 'down';
  nonArpeggiato?: boolean;
  strumDir?: 'up' | 'down';
  golpeSymbol?: boolean;
  chordDiagram?: ChordDiagramSpec;
  octaveLine?: '8va' | '8vb' | '15ma';
  tremolo?: '1' | '2' | '3';
  letRing?: boolean;
  vibrato?: boolean;
  techniqueText?: string;
  breathAfter?: boolean;
}

export interface Voice {
  voiceNumber: 1 | 2 | 3 | 4;
  events: ChordEvent[];
}

export interface GuitarStaffData {
  voices: Voice[];
  barres: BarreAnnotation[];
  slurs: SlurAnnotation[];
}

export interface Measure extends GuitarStaffData {
  number: number;
  timeSignature?: { beats: number; beatType: number; symbol?: 'common' | 'cut' };
  keySignature?: { fifths: number };
  leftBarline?: BarlineType;
  rightBarline?: BarlineType;
  volta?: 1 | 2;
  tempoText?: string;
  tempoBpmMark?: number;
  metricModulation?: string;
  rehearsalMark?: string;
  navigationText?: string;
  segno?: boolean;
  coda?: boolean;
  toCoda?: boolean;
  systemBreak?: boolean;
  pageBreak?: boolean;
  guitar2?: GuitarStaffData;
}

export interface Score {
  id?: string;
  title: string;
  subtitle?: string;
  composer?: string;
  keySignature?: string;
  pageNumberPosition?: PageNumberPosition;
  measureNumberMode?: MeasureNumberMode;
  tempoBpm?: number;
  showTablature: boolean;
  showTabStems?: boolean;
  showStringNumbers?: boolean;
  showScordaturaBadge?: boolean;
  isDuet?: boolean;
  tuning: [number, number, number, number, number, number];
  measures: Measure[];
}
