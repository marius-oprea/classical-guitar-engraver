import { Injectable, computed, signal } from '@angular/core';
import {
  Accidental,
  ArticulationType,
  BarlineType,
  ChordDiagramSpec,
  ChordEvent,
  GuitarNote,
  GuitarStaffData,
  GuitarString,
  LeftHandFinger,
  Measure,
  MeasureNumberMode,
  OrnamentType,
  PageNumberPosition,
  Pitch,
  RightHandFinger,
  Score,
  TupletRatio,
  Voice,
} from '../engine/model/score.model';
import { scoreToMei } from '../engine/serializer/mei.serializer';
import {
  STANDARD_TUNING_MIDI,
  calculateFret,
  findBestStringForPitch,
  pitchToMidi,
} from '../engine/guitar/fretboard.util';

export type DurationCode = '1' | '2' | '4' | '8' | '16' | '32' | '64';
export type PopoverMode = 'fingering' | 'barre' | 'meter' | 'key' | 'dynamic' | null;

export interface CaretPosition {
  measureIndex: number;
  voiceNumber: 1 | 2;
  eventIndex: number;
  guitarIndex?: 1 | 2;
}

const STORAGE_KEY = 'classical_guitar_engraver_autosave_v1';
const DURATIONS_DESC: DurationCode[] = Array.of<DurationCode>('1', '2', '4', '8', '16', '32', '64');

function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function getMaxQuarterBeats(ts?: { beats: number; beatType: number }): number {
  const beats = ts?.beats ?? 4;
  const beatType = ts?.beatType ?? 4;
  return beats * (4 / beatType);
}

function getEventQuarterBeats(ev: ChordEvent): number {
  const base = 4 / Number(ev.duration);
  const dotMult = ev.dots === 2 ? 1.75 : ev.dots === 1 ? 1.5 : 1;
  if (!ev.tuplet) return base * dotMult;
  const [num, numbase] = ev.tuplet.split(':').map(Number);
  return base * dotMult * (numbase / num);
}

function decomposeBeatsToRests(quarterBeats: number): ChordEvent[] {
  const rests: ChordEvent[] = Array.of<ChordEvent>();
  let rem = Math.round(quarterBeats * 64) / 64;
  for (const dur of DURATIONS_DESC) {
    const unit = 4 / Number(dur);
    while (rem >= unit - 0.001) {
      rests.push({ id: createId('rest'), duration: dur, isRest: true, notes: Array.of<GuitarNote>() });
      rem = Math.round((rem - unit) * 64) / 64;
    }
  }
  return rests;
}

function normalizeVoiceToMeter(voice: Voice, ts?: { beats: number; beatType: number }): void {
  const maxBeats = getMaxQuarterBeats(ts);
  const kept: ChordEvent[] = Array.of<ChordEvent>();
  let used = 0;

  for (const ev of voice.events) {
    const dur = getEventQuarterBeats(ev);
    if (used + dur <= maxBeats + 0.001) {
      kept.push(ev);
      used = Math.round((used + dur) * 64) / 64;
    } else if (!ev.isRest && maxBeats - used >= 0.125) {
      const rem = maxBeats - used;
      const fit = DURATIONS_DESC.find((d) => 4 / Number(d) <= rem + 0.001);
      if (fit) {
        ev.duration = fit;
        ev.dots = undefined;
        kept.push(ev);
        used = Math.round((used + 4 / Number(fit)) * 64) / 64;
      }
    }
  }

  const gap = Math.round((maxBeats - used) * 64) / 64;
  if (gap >= 0.0625) {
    kept.push(...decomposeBeatsToRests(gap));
  }
  voice.events = kept;
}

const KEY_ACCIDENTALS: Record<string, Partial<Record<Pitch['step'], Accidental>>> = {
  G: { F: 1 },
  D: { F: 1, C: 1 },
  A: { F: 1, C: 1, G: 1 },
  E: { F: 1, C: 1, G: 1, D: 1 },
  B: { F: 1, C: 1, G: 1, D: 1, A: 1 },
  F: { B: -1 },
  Bb: { B: -1, E: -1 },
  Eb: { B: -1, E: -1, A: -1 },
  Ab: { B: -1, E: -1, A: -1, D: -1 },
};

function createInitialScore(): Score {
  const v1: Voice = { voiceNumber: 1, events: Array.of<ChordEvent>() };
  const v2: Voice = { voiceNumber: 2, events: Array.of<ChordEvent>() };
  const ts = { beats: 4, beatType: 4 };
  normalizeVoiceToMeter(v1, ts);
  normalizeVoiceToMeter(v2, ts);
  const firstV1 = v1.events.at(0);
  if (firstV1) firstV1.id = 'rest-init-1';
  return {
    title: 'Estudio en Mi Menor',
    subtitle: 'Op. 60, No. 7',
    composer: 'Francisco Tárrega',
    keySignature: 'C',
    pageNumberPosition: 'top-right',
    measureNumberMode: 'system',
    tempoBpm: 96,
    showTablature: false,
    showTabStems: false,
    showStringNumbers: false,
    showScordaturaBadge: false,
    isDuet: false,
    tuning: [...STANDARD_TUNING_MIDI] as [number, number, number, number, number, number],
    measures: Array.of<Measure>({
      number: 1,
      timeSignature: ts,
      voices: Array.of(v1, v2),
      barres: Array.of(),
      slurs: Array.of(),
    }),
  };
}

@Injectable({ providedIn: 'root' })
export class ScoreStore {
  readonly score = signal<Score>(this.loadInitialScore());
  readonly caret = signal<CaretPosition>({ measureIndex: 0, voiceNumber: 1, eventIndex: 0, guitarIndex: 1 });
  readonly selectedElementId = signal<string | null>(
    this.score().measures.at(0)?.voices.at(0)?.events.at(0)?.id ?? null
  );
  readonly selectedAnnotationId = signal<string | null>(null);
  readonly writeMode = signal(true);
  readonly activeDuration = signal<DurationCode>('4');
  readonly activeDots = signal<0 | 1>(0);
  readonly activeAccidental = signal<Accidental | null>(null);
  readonly preferredOctave = signal<number | null>(null);
  readonly popoverMode = signal<PopoverMode>(null);
  readonly helpOpen = signal(false);
  readonly currentPage = signal<number>(1);
  readonly totalPages = signal<number>(1);
  readonly zoomPercent = signal<number>(100);

  private undoStack: Score[] = Array.of<Score>();
  private redoStack: Score[] = Array.of<Score>();

  readonly meiXml = computed(() => scoreToMei(this.score()));

  readonly activeVoiceLabel = computed(() =>
    this.caret().voiceNumber === 1 ? 'V1 (Melody ↑)' : 'V2 (Bass ↓)'
  );

  readonly selectedMeasureRightBarline = computed<BarlineType>(() => {
    const s = this.score();
    const c = this.caret();
    return s.measures.at(c.measureIndex)?.rightBarline ?? 'single';
  });

  readonly selectedSummary = computed(() => {
    const s = this.score();
    const id = this.selectedElementId();
    if (!id) return { pitchLabel: 'Ready', string: null as GuitarString | null, fret: null as number | null };

    for (const m of s.measures) {
      const staves: GuitarStaffData[] = Array.of<GuitarStaffData>(m);
      if (s.isDuet && m.guitar2) staves.push(m.guitar2);
      for (const st of staves) {
        for (const v of st.voices) {
          for (const ev of v.events) {
            if (ev.id === id && ev.isRest) {
              return { pitchLabel: `Rest (1/${ev.duration})`, string: null, fret: null };
            }
            for (const n of ev.notes) {
              if (n.id === id) {
                const alt =
                  n.pitch.alter === 2 ? '𝄪' :
                  n.pitch.alter === 1 ? '♯' :
                  n.pitch.alter === -2 ? '𝄫' :
                  n.pitch.alter === -1 ? '♭' : '';
                return {
                  pitchLabel: `${n.pitch.step}${alt}${n.pitch.octave}`,
                  string: n.string ?? null,
                  fret: n.fret ?? null,
                };
              }
            }
          }
        }
      }
    }
    return { pitchLabel: 'Ready', string: null, fret: null };
  });

  private loadInitialScore(): Score {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Score;
        if (parsed && Array.isArray(parsed.measures) && parsed.measures.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return createInitialScore();
  }

  private persist(next: Score): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }

  private commit(mutator: (draft: Score) => void): void {
    const current = this.score();
    this.undoStack.push(structuredClone(current));
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack = Array.of<Score>();
    const next = structuredClone(current);
    mutator(next);
    this.score.set(next);
    this.persist(next);
  }

  private getStaffData(m: Measure, guitarIndex?: 1 | 2): GuitarStaffData {
    if (this.score().isDuet && guitarIndex === 2 && m.guitar2) return m.guitar2;
    return m;
  }

  private getCurrentBarMaxBeats(): number {
    const s = this.score();
    const c = this.caret();
    const ts = s.measures.at(c.measureIndex)?.timeSignature ?? s.measures.at(0)?.timeSignature;
    return getMaxQuarterBeats(ts);
  }

  prevPage(): void { this.currentPage.update((p) => Math.max(1, p - 1)); }
  nextPage(): void { this.currentPage.update((p) => Math.min(this.totalPages(), p + 1)); }
  zoomIn(): void { this.zoomPercent.update((z) => Math.min(150, z + 10)); }
  zoomOut(): void { this.zoomPercent.update((z) => Math.max(70, z - 10)); }
  resetZoom(): void { this.zoomPercent.set(100); }

  toggleWriteMode(): void {
    this.writeMode.update((v) => !v);
    this.popoverMode.set(null);
  }

  toggleHelp(): void {
    this.helpOpen.update((v) => !v);
  }

  setDuration(dur: DurationCode): void {
    this.activeDuration.set(dur);
    const maxBeats = this.getCurrentBarMaxBeats();
    const baseBeats = 4 / Number(dur);
    if (this.activeDots() === 1 && baseBeats * 1.5 > maxBeats + 0.001) {
      this.activeDots.set(0);
    }
    if (!this.writeMode()) return;
    const targetId = this.selectedElementId();
    if (!targetId) return;

    this.commit((draft) => {
      const ts = draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
      for (const m of draft.measures) {
        const mTs = m.timeSignature ?? ts;
        const mMax = getMaxQuarterBeats(mTs);
        const staves: GuitarStaffData[] = Array.of<GuitarStaffData>(m);
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          for (const v of st.voices) {
            const evIdx = v.events.findIndex((e) => e.id === targetId || e.notes.some((n) => n.id === targetId));
            if (evIdx >= 0) {
              const ev = v.events.at(evIdx)!;
              const usedBefore = v.events.slice(0, evIdx).reduce((sum, e) => sum + getEventQuarterBeats(e), 0);
              const remBeats = Math.round((mMax - usedBefore) * 64) / 64;
              const reqBeats = 4 / Number(dur);

              if (ev.isRest && reqBeats < getEventQuarterBeats(ev) - 0.001) {
                const count = Math.max(1, Math.floor(getEventQuarterBeats(ev) / reqBeats));
                const subRests: ChordEvent[] = Array.from({ length: count }, (_, idx) => ({
                  id: idx === 0 ? ev.id : createId('rest'),
                  duration: dur,
                  isRest: true,
                  notes: Array.of<GuitarNote>(),
                }));
                v.events.splice(evIdx, 1, ...subRests);
              } else if (!ev.isRest && reqBeats > remBeats + 0.001) {
                if (Math.abs(remBeats - 3) < 0.01) {
                  ev.duration = '2';
                  ev.dots = 1;
                } else {
                  ev.duration = DURATIONS_DESC.find((d) => 4 / Number(d) <= remBeats + 0.001) ?? '4';
                  ev.dots = undefined;
                }
              } else {
                ev.duration = dur;
                if (ev.dots === 1 && reqBeats * 1.5 > mMax + 0.001) ev.dots = undefined;
              }
              normalizeVoiceToMeter(v, mTs);
              return;
            }
          }
        }
      }
    });
  }

  toggleDot(): void {
    const maxBeats = this.getCurrentBarMaxBeats();
    const baseBeats = 4 / Number(this.activeDuration());
    if (this.activeDots() === 0 && baseBeats * 1.5 > maxBeats + 0.001) {
      const fitDur = DURATIONS_DESC.find((d) => (4 / Number(d)) * 1.5 <= maxBeats + 0.001) ?? '2';
      this.activeDuration.set(fitDur);
      this.activeDots.set(1);
    } else {
      this.activeDots.update((d) => (d === 1 ? 0 : 1));
    }

    if (!this.writeMode()) return;
    const targetId = this.selectedElementId();
    if (!targetId) return;

    this.commit((draft) => {
      const ts = draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
      for (const m of draft.measures) {
        const mMax = getMaxQuarterBeats(m.timeSignature ?? ts);
        for (const v of m.voices) {
          const ev = v.events.find((e) => e.id === targetId || e.notes.some((n) => n.id === targetId));
          if (ev) {
            if (!ev.dots && (4 / Number(ev.duration)) * 1.5 > mMax + 0.001) {
              ev.duration = DURATIONS_DESC.find((d) => (4 / Number(d)) * 1.5 <= mMax + 0.001) ?? '2';
              ev.dots = 1;
            } else {
              ev.dots = ev.dots ? undefined : 1;
            }
            normalizeVoiceToMeter(v, m.timeSignature ?? ts);
            return;
          }
        }
      }
    });
  }

  setPreferredOctave(oct: number | null): void { this.preferredOctave.set(oct); }
  setVoice(voiceNumber: 1 | 2): void {
    this.caret.update((c) => ({ ...c, voiceNumber, eventIndex: 0 }));
    this.syncSelectionToCaret();
  }
  cycleVoice(): void { this.setVoice(this.caret().voiceNumber === 1 ? 2 : 1); }

  private isPitchPlayableOnGuitar(p: Pitch): boolean {
    const tuning = this.score().tuning ?? STANDARD_TUNING_MIDI;
    const minMidi = Math.min(...tuning);
    const maxMidi = Math.max(...tuning) + 20;
    const m = pitchToMidi(p);
    return m >= minMidi && m <= maxMidi;
  }

  private resolveTargetOctave(step: Pitch['step'], voiceNumber: 1 | 2, alter?: Accidental): number {
    const pref = this.preferredOctave();
    if (pref !== null) {
      const candidate: Pitch = { step, octave: pref, alter };
      if (this.isPitchPlayableOnGuitar(candidate)) return pref;
      if (pref < 3 && this.isPitchPlayableOnGuitar({ step, octave: 3, alter })) return 3;
      if (pref > 5 && this.isPitchPlayableOnGuitar({ step, octave: 5, alter })) return 5;
    }
    if (voiceNumber === 2) {
      return this.isPitchPlayableOnGuitar({ step, octave: 2, alter }) ? 2 : 3;
    }
    return 4;
  }

  insertPitch(step: Pitch['step'], addToChord = false): void {
    if (!this.writeMode()) return;
    const s = this.score();
    const c = this.caret();
    const keySig = s.keySignature ?? 'C';
    const keyAlter = KEY_ACCIDENTALS[keySig]?.[step];
    const armed = this.activeAccidental();
    const alter = armed !== null ? armed : keyAlter;
    const octave = this.resolveTargetOctave(step, c.voiceNumber, alter);
    const pitch: Pitch = { step, octave, alter };
    if (!this.isPitchPlayableOnGuitar(pitch)) return;

    const tuning = s.tuning ?? STANDARD_TUNING_MIDI;
    const prefStr: GuitarString = c.voiceNumber === 2 ? 6 : 1;
    const str = findBestStringForPitch(pitch, prefStr, tuning) ?? prefStr;
    const fret = calculateFret(pitch, str, tuning) ?? 0;
    const newNote: GuitarNote = { id: createId('note'), pitch, string: str, fret };

    let nextSelectedId = newNote.id;
    let nextCaret = { ...c };

    this.commit((draft) => {
      const m = draft.measures.at(c.measureIndex);
      if (!m) return;
      const ts = m.timeSignature ?? draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
      const maxBeats = getMaxQuarterBeats(ts);
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      if (!v) return;

      const dur = this.activeDuration();
      const baseBeats = 4 / Number(dur);
      const rawDots = this.activeDots();
      const effectiveDots: 1 | undefined =
        rawDots === 1 && baseBeats * 1.5 <= maxBeats + 0.001 ? 1 : undefined;

      const targetEv = v.events.at(c.eventIndex);
      if (addToChord && targetEv && !targetEv.isRest) {
        if (!targetEv.notes.some((n) => pitchToMidi(n.pitch) === pitchToMidi(pitch))) {
          targetEv.notes.push(newNote);
        }
        nextSelectedId = newNote.id;
        return;
      }

      if (targetEv) {
        targetEv.isRest = false;
        targetEv.duration = dur;
        targetEv.dots = effectiveDots;
        targetEv.notes = Array.of(newNote);
      } else {
        v.events.push({ id: createId('ev'), duration: dur, dots: effectiveDots, isRest: false, notes: Array.of(newNote) });
      }

      normalizeVoiceToMeter(v, ts);
      const insertedIdx = v.events.findIndex((e) => e.notes.some((n) => n.id === newNote.id));
      const nextIdx = insertedIdx >= 0 ? insertedIdx + 1 : c.eventIndex + 1;

      if (nextIdx < v.events.length) {
        nextCaret = { ...c, eventIndex: nextIdx };
      } else {
        if (c.measureIndex + 1 >= draft.measures.length) {
          draft.measures.push(this.createBlankMeasure(draft.measures.length + 1, ts));
        }
        nextCaret = { ...c, measureIndex: c.measureIndex + 1, eventIndex: 0 };
      }
    });

    if (armed !== null) this.activeAccidental.set(null);
    this.caret.set(nextCaret);
    this.selectedElementId.set(nextSelectedId);
  }

  insertRest(): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    let nextCaret = { ...c };

    this.commit((draft) => {
      const m = draft.measures.at(c.measureIndex);
      if (!m) return;
      const ts = m.timeSignature ?? draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
      const maxBeats = getMaxQuarterBeats(ts);
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      if (!v) return;

      const dur = this.activeDuration();
      const baseBeats = 4 / Number(dur);
      const effectiveDots: 1 | undefined =
        this.activeDots() === 1 && baseBeats * 1.5 <= maxBeats + 0.001 ? 1 : undefined;
      const targetEv = v.events.at(c.eventIndex);
      if (targetEv) {
        targetEv.isRest = true;
        targetEv.duration = dur;
        targetEv.dots = effectiveDots;
        targetEv.notes = Array.of<GuitarNote>();
      }
      normalizeVoiceToMeter(v, ts);
      const nextIdx = Math.min(v.events.length - 1, c.eventIndex + 1);
      nextCaret = { ...c, eventIndex: Math.max(0, nextIdx) };
    });

    this.caret.set(nextCaret);
    this.syncSelectionToCaret();
  }

  moveCaret(delta: -1 | 1): void {
    const s = this.score();
    const c = this.caret();
    const m = s.measures.at(c.measureIndex);
    if (!m) return;
    const st = this.getStaffData(m, c.guitarIndex);
    const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
    if (!v) return;

    const nextEvIdx = c.eventIndex + delta;
    if (nextEvIdx >= 0 && nextEvIdx < v.events.length) {
      this.caret.set({ ...c, eventIndex: nextEvIdx });
      this.syncSelectionToCaret();
      return;
    }

    if (delta === 1 && c.measureIndex + 1 < s.measures.length) {
      this.caret.set({ ...c, measureIndex: c.measureIndex + 1, eventIndex: 0 });
      this.syncSelectionToCaret();
    } else if (delta === -1 && c.measureIndex > 0) {
      const prevM = s.measures.at(c.measureIndex - 1)!;
      const prevSt = this.getStaffData(prevM, c.guitarIndex);
      const prevV = prevSt.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      const lastIdx = Math.max(0, (prevV?.events.length ?? 1) - 1);
      this.caret.set({ ...c, measureIndex: c.measureIndex - 1, eventIndex: lastIdx });
      this.syncSelectionToCaret();
    }
  }

  private syncSelectionToCaret(): void {
    const s = this.score();
    const c = this.caret();
    const m = s.measures.at(c.measureIndex);
    if (!m) return;
    const st = this.getStaffData(m, c.guitarIndex);
    const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
    const ev = v?.events.at(c.eventIndex);
    if (!ev) return;
    this.selectedAnnotationId.set(null);
    this.selectedElementId.set(ev.notes.at(0)?.id ?? ev.id);
  }

  selectElement(id: string): void {
    this.selectedAnnotationId.set(null);
    this.selectedElementId.set(id);
    const s = this.score();
    for (let mIdx = 0; mIdx < s.measures.length; mIdx++) {
      const m = s.measures.at(mIdx)!;
      const staves: Array<{ gIdx: 1 | 2; data: GuitarStaffData }> = Array.of({ gIdx: 1 as const, data: m });
      if (s.isDuet && m.guitar2) staves.push({ gIdx: 2, data: m.guitar2 });
      for (const st of staves) {
        for (const v of st.data.voices) {
          for (let eIdx = 0; eIdx < v.events.length; eIdx++) {
            const ev = v.events.at(eIdx)!;
            if (ev.id === id || ev.notes.some((n) => n.id === id)) {
              this.caret.set({ measureIndex: mIdx, voiceNumber: v.voiceNumber as 1 | 2, eventIndex: eIdx, guitarIndex: st.gIdx });
              return;
            }
          }
        }
      }
    }
  }

  selectAnnotation(id: string): void { this.selectedAnnotationId.set(id); }

  private deleteSelectedAnnotation(): boolean {
    const annId = this.selectedAnnotationId();
    if (!annId) return false;
    this.commit((draft) => {
      for (const m of draft.measures) {
        const staves: GuitarStaffData[] = Array.of<GuitarStaffData>(m);
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          st.barres = st.barres.filter((b) => b.id !== annId);
          st.slurs = st.slurs.filter((sl) => sl.id !== annId);
          for (const v of st.voices) {
            for (const ev of v.events) {
              if (ev.dynamic && (annId.includes('dynam') || annId.startsWith('d'))) {
                ev.dynamic = undefined;
              }
              if (ev.id === annId || ev.notes.some((n) => n.id === annId)) {
                ev.dynamic = undefined;
                ev.hairpin = undefined;
                ev.articulation = undefined;
                ev.ornament = undefined;
                ev.techniqueText = undefined;
              }
            }
          }
        }
      }
    });
    this.selectedAnnotationId.set(null);
    return true;
  }

  private isSelectedNoteCurrentlySelected(): boolean {
    const targetId = this.selectedElementId();
    if (!targetId) return false;
    for (const m of this.score().measures) {
      for (const v of m.voices) {
        for (const ev of v.events) {
          if (ev.notes.some((n) => n.id === targetId)) return true;
        }
      }
    }
    return false;
  }

  setAccidental(alter: -2 | -1 | 0 | 1 | 2): void {
    if (!this.writeMode()) return;
    if (!this.isSelectedNoteCurrentlySelected()) {
      this.activeAccidental.update((cur) => (cur === alter ? null : alter));
      return;
    }

    const targetId = this.selectedElementId();
    if (!targetId) return;
    const tuning = this.score().tuning ?? STANDARD_TUNING_MIDI;

    this.commit((draft) => {
      for (const m of draft.measures) {
        for (const v of m.voices) {
          for (const ev of v.events) {
            for (const note of ev.notes) {
              if (note.id === targetId) {
                const candidate: Pitch = { ...note.pitch, alter };
                if (this.isPitchPlayableOnGuitar(candidate)) {
                  note.pitch.alter = alter;
                  const str = note.string ?? 1;
                  const newFret = calculateFret(note.pitch, str, tuning);
                  if (newFret !== null) note.fret = newFret;
                  else {
                    const bestStr = findBestStringForPitch(note.pitch, str, tuning);
                    if (bestStr) {
                      note.string = bestStr;
                      note.fret = calculateFret(note.pitch, bestStr, tuning) ?? 0;
                    }
                  }
                }
              }
            }
          }
        }
      }
    });
  }

  transposeSelected(semitoneOrStep: 'up' | 'down' | 'octaveUp' | 'octaveDown' | 'sharp' | 'flat'): void {
    if (!this.writeMode()) return;
    const targetId = this.selectedElementId();
    if (!targetId) return;
    const tuning = this.score().tuning ?? STANDARD_TUNING_MIDI;
    const steps: Array<Pitch['step']> = Array.of<Pitch['step']>('C', 'D', 'E', 'F', 'G', 'A', 'B');

    this.commit((draft) => {
      for (const m of draft.measures) {
        for (const v of m.voices) {
          for (const ev of v.events) {
            for (const note of ev.notes) {
              if (note.id !== targetId) continue;
              const candidate: Pitch = { ...note.pitch };

              if (semitoneOrStep === 'octaveUp') candidate.octave += 1;
              else if (semitoneOrStep === 'octaveDown') candidate.octave -= 1;
              else if (semitoneOrStep === 'sharp') candidate.alter = candidate.alter === 1 ? 0 : 1;
              else if (semitoneOrStep === 'flat') candidate.alter = candidate.alter === -1 ? 0 : -1;
              else if (semitoneOrStep === 'up') {
                const idx = steps.indexOf(candidate.step);
                if (idx === 6) { candidate.step = 'C'; candidate.octave += 1; }
                else { candidate.step = steps.at(idx + 1)!; }
              } else if (semitoneOrStep === 'down') {
                const idx = steps.indexOf(candidate.step);
                if (idx === 0) { candidate.step = 'B'; candidate.octave -= 1; }
                else { candidate.step = steps.at(idx - 1)!; }
              }

              if (this.isPitchPlayableOnGuitar(candidate)) {
                note.pitch = candidate;
                const preferred = note.string ?? (v.voiceNumber === 2 ? 6 : 1);
                const sameStrFret = calculateFret(note.pitch, preferred, tuning);
                if (sameStrFret !== null) {
                  note.string = preferred;
                  note.fret = sameStrFret;
                } else {
                  const bestStr = findBestStringForPitch(note.pitch, preferred, tuning) ?? preferred;
                  note.string = bestStr;
                  note.fret = calculateFret(note.pitch, bestStr, tuning) ?? 0;
                }
              }
            }
          }
        }
      }
    });
  }

  deleteSelected(stepBackIfEmpty = false): void {
    if (!this.writeMode()) return;
    if (this.deleteSelectedAnnotation()) return;
    const targetId = this.selectedElementId();
    if (!targetId) return;

    const s = this.score();
    const c = this.caret();
    const currentVoice = s.measures.at(c.measureIndex)?.voices.find((v) => v.voiceNumber === c.voiceNumber);
    const currentEv = currentVoice?.events.at(c.eventIndex);

    if (stepBackIfEmpty && currentEv?.isRest && (c.eventIndex > 0 || c.measureIndex > 0)) {
      this.moveCaret(-1);
      this.deleteSelected(false);
      return;
    }

    let nextSelectedId: string | null = null;
    this.commit((draft) => {
      for (const m of draft.measures) {
        for (const v of m.voices) {
          const ts = draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
          normalizeVoiceToMeter(v, ts);
          for (const ev of v.events) {
            const noteIdx = ev.notes.findIndex((n) => n.id === targetId);
            if (noteIdx >= 0 && ev.notes.length > 1) {
              ev.notes.splice(noteIdx, 1);
              const remaining = ev.notes.at(Math.max(0, noteIdx - 1));
              nextSelectedId = remaining ? remaining.id : ev.id;
              return;
            }
            if (ev.id === targetId || noteIdx >= 0) {
              ev.isRest = true;
              ev.notes = Array.of<GuitarNote>();
              nextSelectedId = ev.id;
              return;
            }
          }
        }
      }
    });
    if (nextSelectedId) this.selectedElementId.set(nextSelectedId);
  }

  private createBlankMeasure(measureNumber: number, ts?: { beats: number; beatType: number }): Measure {
    const activeTs = ts ?? this.score().measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
    const makeVoices = (): Voice[] => {
      const v1: Voice = { voiceNumber: 1, events: Array.of<ChordEvent>() };
      const v2: Voice = { voiceNumber: 2, events: Array.of<ChordEvent>() };
      normalizeVoiceToMeter(v1, activeTs);
      normalizeVoiceToMeter(v2, activeTs);
      return Array.of(v1, v2);
    };
    const measure: Measure = {
      number: measureNumber,
      timeSignature: { ...activeTs },
      voices: makeVoices(),
      barres: Array.of(),
      slurs: Array.of(),
    };
    if (this.score().isDuet) measure.guitar2 = { voices: makeVoices(), barres: Array.of(), slurs: Array.of() };
    return measure;
  }

  insertMeasureBefore(): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    const targetIdx = Math.max(0, c.measureIndex);
    this.commit((draft) => {
      const refTs = draft.measures.at(targetIdx)?.timeSignature ?? draft.measures.at(0)?.timeSignature;
      const blank = this.createBlankMeasure(targetIdx + 1, refTs);
      draft.measures.splice(targetIdx, 0, blank);
      draft.measures.forEach((m, idx) => { m.number = idx + 1; });
    });
    this.caret.set({ measureIndex: targetIdx, voiceNumber: c.voiceNumber, eventIndex: 0 });
    this.syncSelectionToCaret();
  }

  insertMeasureAfter(): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    const insertIdx = Math.min(this.score().measures.length, c.measureIndex + 1);
    this.commit((draft) => {
      const refTs = draft.measures.at(c.measureIndex)?.timeSignature ?? draft.measures.at(0)?.timeSignature;
      const blank = this.createBlankMeasure(insertIdx + 1, refTs);
      draft.measures.splice(insertIdx, 0, blank);
      draft.measures.forEach((m, idx) => { m.number = idx + 1; });
    });
    this.caret.set({ measureIndex: insertIdx, voiceNumber: c.voiceNumber, eventIndex: 0 });
    this.syncSelectionToCaret();
  }

  addMeasure(): void { this.insertMeasureAfter(); }

  deleteCurrentMeasure(): void {
    if (!this.writeMode()) return;
    const s = this.score();
    const c = this.caret();
    if (s.measures.length <= 1) { this.resetScore(); return; }
    const targetIdx = Math.min(c.measureIndex, s.measures.length - 1);
    this.commit((draft) => {
      draft.measures.splice(targetIdx, 1);
      draft.measures.forEach((m, idx) => { m.number = idx + 1; });
    });
    const nextIdx = Math.max(0, targetIdx - 1);
    this.caret.set({ measureIndex: nextIdx, voiceNumber: c.voiceNumber, eventIndex: 0 });
    this.syncSelectionToCaret();
  }

  setRightBarline(barline: BarlineType): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => { const m = draft.measures.at(c.measureIndex); if (m) m.rightBarline = barline; });
  }

  toggleLeftRepeat(): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures.at(c.measureIndex);
      if (m) m.leftBarline = m.leftBarline === 'rptstart' ? undefined : 'rptstart';
    });
  }

  toggleVolta(ending: 1 | 2): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures.at(c.measureIndex);
      if (m) m.volta = m.volta === ending ? undefined : ending;
    });
  }
  toggleDuet(): void {
    this.commit((draft) => {
      draft.isDuet = !draft.isDuet;
      if (draft.isDuet) {
        for (const m of draft.measures) {
          if (!m.guitar2) {
            const ts = m.timeSignature ?? { beats: 4, beatType: 4 };
            const v1: Voice = { voiceNumber: 1, events: Array.of<ChordEvent>() };
            const v2: Voice = { voiceNumber: 2, events: Array.of<ChordEvent>() };
            normalizeVoiceToMeter(v1, ts);
            normalizeVoiceToMeter(v2, ts);
            m.guitar2 = { voices: Array.of(v1, v2), barres: Array.of(), slurs: Array.of() };
          }
        }
      }
    });
    this.caret.update((c) => ({ ...c, guitarIndex: 1 }));
  }

  cycleGuitar(): void {
    if (!this.score().isDuet) return;
    this.caret.update((c) => ({ ...c, guitarIndex: c.guitarIndex === 2 ? 1 : 2, eventIndex: 0 }));
    this.syncSelectionToCaret();
  }

  toggleSlurToNext(): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures.at(c.measureIndex);
      if (!m) return;
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      const ev1 = v?.events.at(c.eventIndex);
      const ev2 = v?.events.at(c.eventIndex + 1);
      if (!ev1 || !ev2 || ev1.isRest || ev2.isRest) return;
      const startId = ev1.notes.at(0)?.id ?? ev1.id;
      const endId = ev2.notes.at(0)?.id ?? ev2.id;
      const existingIdx = st.slurs.findIndex((sl) => sl.startEventId === startId);
      if (existingIdx >= 0) st.slurs.splice(existingIdx, 1);
      else st.slurs.push({ id: createId('slur'), startEventId: startId, endEventId: endId });
    });
  }

  toggleHarmonic(kind: 'natural' | 'artificial' | 'touch4' = 'natural'): void {
    if (!this.writeMode()) return;
    const targetId = this.selectedElementId();
    if (!targetId) return;
    this.commit((draft) => {
      for (const m of draft.measures) {
        const staves: GuitarStaffData[] = Array.of<GuitarStaffData>(m);
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          for (const v of st.voices) {
            for (const ev of v.events) {
              for (const n of ev.notes) {
                if (n.id === targetId || ev.id === targetId) n.harmonic = n.harmonic === kind ? undefined : kind;
              }
            }
          }
        }
      }
    });
  }

  setEventChordDiagram(spec: ChordDiagramSpec | undefined): void {
    if (!this.writeMode()) return;
    this.mutateSelectedEvent((ev) => {
      ev.chordDiagram = spec && ev.chordDiagram?.name === spec.name ? undefined : spec;
    });
  }

  createCustomChordDiagram(name: string, baseFret: number, fretsRaw: string, fingersRaw?: string): void {
    if (!this.writeMode()) return;
    const tokens = fretsRaw.trim().split(new RegExp('[\\s,]+')).slice(0, 6);
    while (tokens.length < 6) tokens.push('x');
    const frets = tokens.map((t) => (t.toLowerCase() === 'x' ? 'x' : Math.max(0, Math.min(19, Number(t) || 0)))) as ChordDiagramSpec['frets'];
    const fTokens = (fingersRaw ?? '').trim().split(new RegExp('[\\s,]+')).slice(0, 6);
    while (fTokens.length < 6) fTokens.push('0');
    const fingers = fTokens.map((t) => Math.max(0, Math.min(4, Number(t) || 0))) as [number, number, number, number, number, number];
    const spec: ChordDiagramSpec = {
      name: name.trim() || 'Custom',
      baseFret: Math.max(1, Math.min(15, Math.floor(baseFret) || 1)),
      frets,
      fingers,
    };
    this.mutateSelectedEvent((ev) => { ev.chordDiagram = spec; });
  }

  toggleOctaveLine(kind: '8va' | '8vb' | '15ma'): void {
    if (!this.writeMode()) return;
    this.mutateSelectedEvent((ev) => { ev.octaveLine = ev.octaveLine === kind ? undefined : kind; });
  }

  toggleArpeggioDir(dir: 'up' | 'down'): void {
    if (!this.writeMode()) return;
    this.mutateSelectedEvent((ev) => {
      ev.arpeggioDir = ev.arpeggioDir === dir ? undefined : dir;
      if (ev.arpeggioDir) { ev.arpeggio = undefined; ev.nonArpeggiato = undefined; }
    });
  }

  toggleNonArpeggiato(): void {
    if (!this.writeMode()) return;
    this.mutateSelectedEvent((ev) => {
      ev.nonArpeggiato = !ev.nonArpeggiato;
      if (ev.nonArpeggiato) { ev.arpeggio = undefined; ev.arpeggioDir = undefined; }
    });
  }

  toggleStrumDir(dir: 'up' | 'down'): void {
    if (!this.writeMode()) return;
    this.mutateSelectedEvent((ev) => { ev.strumDir = ev.strumDir === dir ? undefined : dir; });
  }

  toggleGolpeSymbol(): void { this.mutateSelectedEvent((ev) => { ev.golpeSymbol = !ev.golpeSymbol; }); }
  toggleOpenStringCircle(): void { this.mutateSelectedEvent((ev) => { const n = ev.notes.at(0); if (n) n.openStringCircle = !n.openStringCircle; }); }
  toggleDeadNote(): void { this.mutateSelectedEvent((ev) => { const n = ev.notes.at(0); if (n) n.deadNote = !n.deadNote; }); }
  toggleWavyGliss(): void { this.mutateSelectedEvent((ev) => { const n = ev.notes.at(0); if (n) n.wavyGliss = !n.wavyGliss; }); }
  toggleStringExtender(): void { this.mutateSelectedEvent((ev) => { const n = ev.notes.at(0); if (n) { n.showString = true; n.stringExtender = !n.stringExtender; } }); }
  toggleCautionaryFinger(): void { this.mutateSelectedEvent((ev) => { const n = ev.notes.at(0); if (n && n.lhFinger !== undefined) n.cautionaryFinger = !n.cautionaryFinger; }); }
  setRightHandAlternate(label: string): void { this.mutateSelectedEvent((ev) => { const n = ev.notes.at(0); if (n) n.rhAlternate = n.rhAlternate === label ? undefined : label; }); }
  toggleSegno(): void {
    if (!this.writeMode()) return;
    const mIdx = this.caret().measureIndex;
    this.commit((draft) => { const m = draft.measures.at(mIdx); if (m) m.segno = !m.segno; });
  }

  toggleCoda(): void {
    if (!this.writeMode()) return;
    const mIdx = this.caret().measureIndex;
    this.commit((draft) => { const m = draft.measures.at(mIdx); if (m) m.coda = !m.coda; });
  }

  toggleToCoda(): void {
    if (!this.writeMode()) return;
    const mIdx = this.caret().measureIndex;
    this.commit((draft) => { const m = draft.measures.at(mIdx); if (m) m.toCoda = !m.toCoda; });
  }

  setMeasureMetricModulation(mod: string): void {
    if (!this.writeMode()) return;
    const mIdx = this.caret().measureIndex;
    this.commit((draft) => { const m = draft.measures.at(mIdx); if (m) m.metricModulation = m.metricModulation === mod ? undefined : mod; });
  }

  toggleScordaturaBadge(): void { this.commit((draft) => { draft.showScordaturaBadge = !draft.showScordaturaBadge; }); }

  setMeasureTempoBpmMark(bpm: number): void {
    if (!this.writeMode()) return;
    const mIdx = this.caret().measureIndex;
    this.commit((draft) => { const m = draft.measures.at(mIdx); if (m) m.tempoBpmMark = m.tempoBpmMark === bpm ? undefined : bpm; });
  }

  setQuickTimeSignature(beats: number, beatType: number, symbol?: 'common' | 'cut'): void {
    if (!this.writeMode()) return;
    const mIdx = this.caret().measureIndex;
    this.commit((draft) => { const m = draft.measures.at(mIdx); if (m) m.timeSignature = { beats, beatType, symbol }; });
  }

  setQuickKeySignature(fifths: number): void {
    if (!this.writeMode()) return;
    const mIdx = this.caret().measureIndex;
    this.commit((draft) => { const m = draft.measures.at(mIdx); if (m) m.keySignature = { fifths }; });
  }

  toggleSystemBreak(): void {
    if (!this.writeMode()) return;
    const mIdx = this.caret().measureIndex;
    this.commit((draft) => { const m = draft.measures.at(mIdx); if (m) m.systemBreak = !m.systemBreak; });
  }

  togglePageBreak(): void {
    if (!this.writeMode()) return;
    const mIdx = this.caret().measureIndex;
    this.commit((draft) => { const m = draft.measures.at(mIdx); if (m) m.pageBreak = !m.pageBreak; });
  }

  private mutateSelectedEvent(mutator: (ev: ChordEvent, m: Measure) => void): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures.at(c.measureIndex);
      if (!m) return;
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      const ev = v?.events.at(c.eventIndex);
      if (!ev || ev.isRest) return;
      mutator(ev, m);
    });
  }

  toggleArticulation(art: ArticulationType): void { this.mutateSelectedEvent((ev) => { ev.articulation = ev.articulation === art ? undefined : art; }); }
  toggleOrnament(orn: OrnamentType): void { this.mutateSelectedEvent((ev) => { ev.ornament = ev.ornament === orn ? undefined : orn; }); }
  toggleFermata(): void { this.mutateSelectedEvent((ev) => { ev.fermata = !ev.fermata; }); }
  toggleArpeggio(): void { this.mutateSelectedEvent((ev) => { ev.arpeggio = !ev.arpeggio; if (ev.arpeggio) { ev.arpeggioDir = undefined; ev.nonArpeggiato = undefined; } }); }
  toggleTremolo(slashes: '1' | '2' | '3' = '3'): void { this.mutateSelectedEvent((ev) => { ev.tremolo = ev.tremolo === slashes ? undefined : slashes; }); }
  toggleGraceNote(): void { this.mutateSelectedEvent((ev) => { ev.isGrace = !ev.isGrace; }); }
  toggleLetRing(): void { this.mutateSelectedEvent((ev) => { ev.letRing = !ev.letRing; }); }
  toggleVibrato(): void { this.mutateSelectedEvent((ev) => { ev.vibrato = !ev.vibrato; }); }
  toggleTechniqueText(label: string): void { this.mutateSelectedEvent((ev) => { ev.techniqueText = ev.techniqueText === label ? undefined : label; }); }
  toggleBreathAfter(): void { this.mutateSelectedEvent((ev) => { ev.breathAfter = !ev.breathAfter; }); }
  toggleGlissToNext(): void { this.mutateSelectedEvent((ev) => { const n = ev.notes.at(0); if (n) n.glissToNext = !n.glissToNext; }); }
  toggleTuplet(ratio: TupletRatio = '3:2'): void { this.mutateSelectedEvent((ev) => { ev.tuplet = ev.tuplet === ratio ? undefined : ratio; }); }
  toggleTieToNext(): void { this.mutateSelectedEvent((ev) => { const n = ev.notes.at(0); if (n) n.tieToNext = !n.tieToNext; }); }
  toggleHairpin(form: 'cres' | 'dim'): void { this.mutateSelectedEvent((ev) => { ev.hairpin = ev.hairpin === form ? undefined : form; }); }
  setEventDynamic(dyn: string): void { this.mutateSelectedEvent((ev) => { ev.dynamic = ev.dynamic === dyn ? undefined : dyn; }); }

  setMeasureTempoText(tempo: string): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => { const m = draft.measures.at(c.measureIndex); if (m) m.tempoText = m.tempoText === tempo ? undefined : tempo; });
  }

  setMeasureRehearsalMark(mark: string): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => { const m = draft.measures.at(c.measureIndex); if (m) m.rehearsalMark = m.rehearsalMark === mark ? undefined : mark; });
  }

  setMeasureNavigation(nav: string): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => { const m = draft.measures.at(c.measureIndex); if (m) m.navigationText = m.navigationText === nav ? undefined : nav; });
  }
  applyFingeringPopover(raw: string): void {
    this.popoverMode.set(null);
    const trimmed = raw.trim();
    if (!trimmed) return;
    const targetId = this.selectedElementId();
    if (!targetId) return;
    const tuning = this.score().tuning ?? STANDARD_TUNING_MIDI;

    this.commit((draft) => {
      for (const m of draft.measures) {
        const staves: GuitarStaffData[] = Array.of<GuitarStaffData>(m);
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          for (const v of st.voices) {
            for (const ev of v.events) {
              for (const n of ev.notes) {
                if (n.id !== targetId) continue;
                const tokens = trimmed.split(new RegExp('[\\s,]+')).filter(Boolean);
                for (const tok of tokens) {
                  if (tok === 's0') {
                    n.showString = false;
                  } else if (new RegExp('^s[1-6]$', 'i').test(tok)) {
                    const sNum = Number(tok.slice(1)) as GuitarString;
                    const f = calculateFret(n.pitch, sNum, tuning);
                    if (f !== null) { n.string = sNum; n.fret = f; n.showString = true; }
                  } else if (new RegExp('^-[0-4]$').test(tok)) {
                    n.lhFinger = Number(tok.slice(1)) as LeftHandFinger;
                    n.guideFinger = true;
                  } else if (new RegExp('^[0-4]$').test(tok)) {
                    n.lhFinger = Number(tok) as LeftHandFinger;
                    n.guideFinger = false;
                  } else if (tok.toUpperCase() === 'T') {
                    n.lhFinger = 'T';
                    n.guideFinger = false;
                  } else if (new RegExp('^[pimac]$', 'i').test(tok)) {
                    n.rhFinger = tok.toLowerCase() as RightHandFinger;
                  }
                }
              }
            }
          }
        }
      }
    });
  }

  applyBarrePopover(raw: string): void {
    this.popoverMode.set(null);
    const trimmed = raw.trim();
    if (!trimmed) return;
    const c = this.caret();
    const isHalf = trimmed.startsWith('1/2') || trimmed.startsWith('½');
    const cleaned = trimmed.replace(new RegExp('^(1/2|½)\\s*'), '');
    const parts = cleaned.split(new RegExp('[\\s,]+')).filter(Boolean);
    const romanMap: Record<string, number> = {
      I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12,
    };
    const fretTok = parts.at(0)?.toUpperCase() ?? 'V';
    const fret = romanMap[fretTok] ?? Math.max(1, Math.min(19, Number(fretTok) || 5));
    const span = Math.max(1, Number(parts.at(1)) || 1);
    const topStrRaw = Number(parts.at(2));
    const topString = topStrRaw >= 2 && topStrRaw <= 5 ? (topStrRaw as GuitarString) : undefined;

    this.commit((draft) => {
      const m = draft.measures.at(c.measureIndex);
      if (!m) return;
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      if (!v) return;
      const startEv = v.events.at(c.eventIndex);
      const endEv = v.events.at(Math.min(v.events.length - 1, c.eventIndex + span - 1));
      if (!startEv || !endEv) return;
      const startId = startEv.notes.at(0)?.id ?? startEv.id;
      const endId = endEv.notes.at(0)?.id ?? endEv.id;
      st.barres.push({ id: createId('barre'), fret, type: isHalf ? 'half' : 'full', startEventId: startId, endEventId: endId, topString });
    });
  }

  applyMeterPopover(raw: string): void { this.popoverMode.set(null); this.setTimeSignature(raw); }
  applyKeyPopover(raw: string): void { this.popoverMode.set(null); this.setKeySignature(raw); }
  applyDynamicPopover(raw: string): void {
    this.popoverMode.set(null);
    const cleaned = raw.trim();
    if (cleaned) this.setEventDynamic(cleaned);
  }

  shiftSelectedString(delta: -1 | 1): void {
    const targetId = this.selectedElementId();
    if (!targetId) return;
    const tuning = this.score().tuning ?? STANDARD_TUNING_MIDI;
    this.commit((draft) => {
      for (const m of draft.measures) {
        for (const v of m.voices) {
          for (const ev of v.events) {
            for (const n of ev.notes) {
              if (n.id !== targetId) continue;
              const cur = n.string ?? 1;
              let cand = cur + delta;
              while (cand >= 1 && cand <= 6) {
                const f = calculateFret(n.pitch, cand as GuitarString, tuning);
                if (f !== null) { n.string = cand as GuitarString; n.fret = f; n.showString = true; return; }
                cand += delta;
              }
            }
          }
        }
      }
    });
  }

  setTimeSignature(raw: string): void {
    const parts = raw.trim().split('/');
    const beats = Math.max(1, Math.min(12, Number(parts.at(0)) || 4));
    const parsedType = Number(parts.at(1));
    const beatType = Array.of(2, 4, 8, 16).includes(parsedType) ? parsedType : 4;
    this.commit((draft) => {
      for (const m of draft.measures) {
        m.timeSignature = { beats, beatType };
        for (const v of m.voices) normalizeVoiceToMeter(v, m.timeSignature);
        if (m.guitar2) for (const v of m.guitar2.voices) normalizeVoiceToMeter(v, m.timeSignature);
      }
    });
  }

  setKeySignature(raw: string): void {
    const cleaned = raw.trim();
    if (!cleaned) return;
    this.commit((draft) => { draft.keySignature = cleaned; });
  }

  setPageNumberPosition(pos: PageNumberPosition): void { this.commit((draft) => { draft.pageNumberPosition = pos; }); }
  setMeasureNumberMode(mode: MeasureNumberMode): void { this.commit((draft) => { draft.measureNumberMode = mode; }); }
  toggleTablature(): void { this.commit((draft) => { draft.showTablature = !draft.showTablature; }); }
  toggleTabStems(): void { this.commit((draft) => { draft.showTabStems = !draft.showTabStems; }); }
  toggleStringNumbers(): void { this.commit((draft) => { draft.showStringNumbers = !draft.showStringNumbers; }); }

  setTuning(tuning: [number, number, number, number, number, number]): void {
    this.commit((draft) => {
      draft.tuning = [...tuning] as [number, number, number, number, number, number];
      for (const m of draft.measures) {
        for (const v of m.voices) {
          for (const ev of v.events) {
            for (const n of ev.notes) {
              const sNum = n.string ?? 1;
              const f = calculateFret(n.pitch, sNum, tuning);
              if (f !== null) n.fret = f;
              else {
                const best = findBestStringForPitch(n.pitch, sNum, tuning);
                if (best) { n.string = best; n.fret = calculateFret(n.pitch, best, tuning) ?? 0; }
              }
            }
          }
        }
      }
    });
  }

  updateMetadata(title: string, composer?: string, subtitle?: string): void {
    this.commit((draft) => {
      draft.title = title.trim() || 'Untitled Classical Guitar Piece';
      draft.composer = composer?.trim() ?? '';
      draft.subtitle = subtitle?.trim() ?? '';
    });
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(structuredClone(this.score()));
    this.score.set(prev);
    this.persist(prev);
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(structuredClone(this.score()));
    this.score.set(next);
    this.persist(next);
  }

  resetScore(): void {
    const fresh = createInitialScore();
    this.undoStack.push(structuredClone(this.score()));
    this.redoStack = Array.of<Score>();
    this.score.set(fresh);
    this.persist(fresh);
    this.currentPage.set(1);
    this.caret.set({ measureIndex: 0, voiceNumber: 1, eventIndex: 0, guitarIndex: 1 });
    this.selectedElementId.set(fresh.measures.at(0)?.voices.at(0)?.events.at(0)?.id ?? null);
  }

  loadScore(incoming: Score): void {
    this.undoStack.push(structuredClone(this.score()));
    this.redoStack = Array.of<Score>();
    this.score.set(incoming);
    this.persist(incoming);
    this.currentPage.set(1);
    this.caret.set({ measureIndex: 0, voiceNumber: 1, eventIndex: 0, guitarIndex: 1 });
    this.selectedElementId.set(incoming.measures.at(0)?.voices.at(0)?.events.at(0)?.id ?? null);
  }
}
