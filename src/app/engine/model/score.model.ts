export type GuitarString = 1 | 2 | 3 | 4 | 5 | 6;
export type LeftHandFinger = 0 | 1 | 2 | 3 | 4; // 0 = open string
export type RightHandFinger = 'p' | 'i' | 'm' | 'a' | 'c';
export type HarmonicType = 'natural' | 'artificial' | 'octave';
export type TechnicalTechnique = 'hammer-on' | 'pull-off' | 'slide' | 'glissando' | 'vibrato' | 'rasgueado' | 'golpe' | 'tambora' | 'pizzicato' | 'apoyando' | 'tirando';

export interface Pitch {
  step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
  alter?: -1 | 0 | 1; // -1 = flat, 0 = natural, 1 = sharp
  octave: number;     // Written pitch (treble 8vb clef)
}

export interface GuitarNote {
  id: string;
  pitch: Pitch;
  string?: GuitarString;      // Guitar string 1..6 (used for TAB fret calculation)
  showString?: boolean;       // True only when user explicitly engraves circled string ①-⑥ on Standard Staff
  fret?: number;              // Auto-calculated from pitch + string + tuning, or overridden
  lhFinger?: LeftHandFinger;
  rhFinger?: RightHandFinger;
  guideFinger?: boolean;      // Renders slide line before left-hand finger (Parkening Vol 1/2)
  tieToNext?: boolean;
  harmonic?: {
    type: HarmonicType;
    nodeFret?: number;        // e.g. XII, VII, V
  };
  stroke?: 'apoyando' | 'tirando'; // Rest stroke vs Free stroke (Parkening Vol 1)
  technique?: TechnicalTechnique;
}


export interface GuitarStaffData {
  voices: Voice[];
  barres: BarreSpan[];
  slurs: SlurSpan[];
}

export interface ChordEvent {
  id: string;
  duration: '1' | '2' | '4' | '8' | '16' | '32' | '64';
  dots?: 1 | 2;
  isRest?: boolean;
  notes: GuitarNote[];       // Empty when isRest is true
  arpeggio?: 'up' | 'down' | 'none';
  fermata?: boolean;
  dynamic?: 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff' | 'cresc' | 'dim';
}

export interface Voice {
  voiceNumber: 1 | 2 | 3 | 4; // 1 = melody (stems up), 2 = bass (stems down)
  events: ChordEvent[];
}

export interface BarreSpan {
  id: string;
  fret: number;               // Rendered as Roman numeral (e.g., 2 -> "II")
  type: 'full' | 'half';      // "CII" vs "Â½CII" (or "BII" / "1/2BII")
  startEventId: string;
  endEventId: string;
}

export interface SlurSpan {
  id: string;
  startNoteId: string;
  endNoteId: string;
  type: 'slur' | 'hammer-on' | 'pull-off' | 'glissando';
}

export interface Measure {
  number: number;
  timeSignature?: { beats: number; beatType: number };
  keySignature?: number;      // -7 to +7 fifths
  tempoMarking?: string;      // e.g., "Andante", "Allegro"
  repeatStart?: boolean;
  repeatEnd?: boolean;
  ending?: 1 | 2;             // 1st / 2nd endings (Parkening Vol 1/2)
  voices: Voice[];
  barres: BarreSpan[];
  slurs: SlurSpan[];
  rightBarline?: BarlineType;
  leftBarline?: 'rptstart';
  guitar2?: GuitarStaffData;
}

export type BarlineType = 'single' | 'dbl' | 'end' | 'rptend' | 'rptboth';

export type PageNumberPosition = 'top-right' | 'bottom-center' | 'bottom-right' | 'hidden';

export interface Score {
  id?: string;
  title: string;
  subtitle?: string;
  composer: string;
  pageNumberPosition?: PageNumberPosition;
  tempoBpm?: number;
  tuning: [number, number, number, number, number, number];
  showTablature: boolean;
  showTabStems: boolean;
  showStringNumbers: boolean;
  isDuet?: boolean;
  keySignature?: string;
  measures: Measure[];
}



