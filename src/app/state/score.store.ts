import { Injectable, computed, signal } from '@angular/core';
import {
  Score,
  Measure,
  Voice,
  Pitch,
  ChordEvent,
  GuitarNote,
  GuitarString,
  RightHandFinger,
  LeftHandFinger,
  BarlineType,
  PageNumberPosition,
  MeasureNumberMode,
  ArticulationType,
  OrnamentType,
  TupletRatio,
  GuitarStaffData,
} from '../engine/model/score.model';
import {
  calculateFret,
  findBestStringForPitch,
  pitchToMidi,
  STANDARD_TUNING_MIDI,
  MAX_CLASSICAL_GUITAR_FRET,
} from '../engine/guitar/fretboard.util';
import { scoreToMei } from '../engine/serializer/mei.serializer';

export type DurationCode = '1' | '2' | '4' | '8' | '16' | '32' | '64';
export type PopoverMode = 'fingering' | 'barre' | 'meter' | 'key' | 'dynamic' | null;

export interface CaretPosition {
  measureIndex: number;
  voiceNumber: 1 | 2 | 3 | 4;
  eventIndex: number;
  guitarIndex?: 1 | 2;
}

export interface SelectedNoteSummary {
  measureNumber: number;
  voiceNumber: number;
  isRest: boolean;
  pitchLabel: string;
  string?: GuitarString;
  fret?: number;
  lhFinger?: LeftHandFinger;
  rhFinger?: RightHandFinger;
}

function createId(prefix = 'el'): string {
  return prefix + '-' + Math.random().toString(36).substring(2, 9);
}

function durationInQuarterBeats(dur: DurationCode, dots = 0): number {
  const base = 4 / Number(dur);
  return dots === 1 ? base * 1.5 : base;
}

function normalizeVoiceToMeter(voice: Voice, ts: { beats: number; beatType: number }): void {
  const maxBeats = ts.beats * (4 / ts.beatType);
  const kept: ChordEvent[] = [];
  let used = 0;

  for (const ev of voice.events) {
    if (ev.isRest) continue;
    const durVal = durationInQuarterBeats(ev.duration as DurationCode, ev.dots ?? 0);
    if (used + durVal <= maxBeats + 0.001) {
      kept.push(ev);
      used += durVal;
    }
  }

  if (kept.length === 0) {
    kept.push({ id: createId('rest'), duration: '1', isRest: true, notes: [] });
    voice.events = kept;
    return;
  }
  const pushRest = (dur: DurationCode) => {
    kept.push({ id: createId('rest'), duration: dur, isRest: true, notes: [] });
    used += durationInQuarterBeats(dur, 0);
  };

  while (used < maxBeats - 0.001) {
    const rem = maxBeats - used;
    const beatOffset = used % 1;

    if (beatOffset > 0.001) {
      const remInBeat = Math.min(rem, 1 - beatOffset);
      if (remInBeat >= 0.5 - 0.001) { pushRest('8'); continue; }
      if (remInBeat >= 0.25 - 0.001) { pushRest('16'); continue; }
      pushRest('32');
      continue;
    }

    const onHalfBarBoundary = Math.abs(used % 2) < 0.001;
    if ((ts.beats === 4 || ts.beats === 2) && ts.beatType === 4 && onHalfBarBoundary && rem >= 2 - 0.001) {
      pushRest('2');
    } else if (rem >= 1 - 0.001) {
      pushRest('4');
    } else if (rem >= 0.5 - 0.001) {
      pushRest('8');
    } else if (rem >= 0.25 - 0.001) {
      pushRest('16');
    } else {
      pushRest('32');
    }
  }

  voice.events = kept;
}

function createInitialScore(): Score {
  return {
    title: 'Untitled Classical Guitar Piece',
    composer: 'Composer',
    pageNumberPosition: 'top-right',
    measureNumberMode: 'system',
    showTablature: false,
    showTabStems: false,
    showStringNumbers: false,
    tuning: [...STANDARD_TUNING_MIDI],
    measures: [
      {
        number: 1,
        timeSignature: { beats: 4, beatType: 4 },
        voices: [
          {
            voiceNumber: 1,
            events: [{ id: 'rest-init-1', duration: '1', isRest: true, notes: [] }],
          },
          {
            voiceNumber: 2,
            events: [{ id: 'rest-init-b1', duration: '1', isRest: true, notes: [] }],
          },
        ],
        barres: [],
        slurs: [],
      },
    ],
  };
}
@Injectable({ providedIn: 'root' })
export class ScoreStore {
  private undoStack: Score[] = [];
  private redoStack: Score[] = [];

  readonly score = signal<Score>(createInitialScore());
  readonly writeMode = signal<boolean>(true);
  readonly activeDuration = signal<DurationCode>('4');
  readonly activeDots = signal<0 | 1>(0);
  readonly caret = signal<CaretPosition>({ measureIndex: 0, voiceNumber: 1, eventIndex: 0 });
  readonly selectedElementId = signal<string | null>('rest-init-1');
  readonly selectedAnnotationId = signal<string | null>(null);
  readonly popoverMode = signal<PopoverMode>(null);
  readonly helpOpen = signal<boolean>(false);
  readonly preferredOctave = signal<number | null>(null);

  toggleHelp(): void {
    this.helpOpen.update((v) => !v);
  }

  readonly meiXml = computed(() => scoreToMei(this.score()));

  readonly activeVoiceLabel = computed(() => {
    const v = this.caret().voiceNumber;
    return v === 1 ? 'V1 (Melody ↑)' : v === 2 ? 'V2 (Bass ↓)' : 'V' + v;
  });

  readonly selectedMeasureRightBarline = computed<BarlineType>(() => {
    const c = this.caret();
    const m = this.score().measures[c.measureIndex];
    return m?.rightBarline ?? 'single';
  });

  private getStaffData(measure: Measure, guitarIndex?: 1 | 2): GuitarStaffData {
    return guitarIndex === 2 && measure.guitar2 ? measure.guitar2 : measure;
  }

  readonly selectedSummary = computed<SelectedNoteSummary>(() => {
    const s = this.score();
    const c = this.caret();
    const targetId = this.selectedElementId();
    const measure = s.measures[c.measureIndex];
    const tuning = s.tuning ?? STANDARD_TUNING_MIDI;

    if (measure) {
      const staff = this.getStaffData(measure, c.guitarIndex);
      for (const v of staff.voices) {
        for (const ev of v.events) {
          const matchedNote = ev.notes.find((n) => n.id === targetId);
          if (matchedNote) {
            const acc = matchedNote.pitch.alter === 1 ? '♯' : matchedNote.pitch.alter === -1 ? '♭' : '';
            const str = matchedNote.string ?? 1;
            const fret = matchedNote.fret ?? calculateFret(matchedNote.pitch, str, tuning) ?? 0;
            return {
              measureNumber: measure.number,
              voiceNumber: v.voiceNumber,
              isRest: false,
              pitchLabel: `${matchedNote.pitch.step}${acc}${matchedNote.pitch.octave}`,
              string: str,
              fret,
              lhFinger: matchedNote.lhFinger,
              rhFinger: matchedNote.rhFinger,
            };
          }
          if (ev.id === targetId) {
            return {
              measureNumber: measure.number,
              voiceNumber: v.voiceNumber,
              isRest: true,
              pitchLabel: `Rest (1/${ev.duration})`,
            };
          }
        }
      }
    }

    return {
      measureNumber: c.measureIndex + 1,
      voiceNumber: c.voiceNumber,
      isRest: true,
      pitchLabel: 'Ready',
    };
  });
  private getGuitarMidiBounds(): { minMidi: number; maxMidi: number } {
    const tuning = this.score().tuning ?? STANDARD_TUNING_MIDI;
    const minMidi = Math.min(...tuning);
    const maxMidi = Math.max(...tuning) + MAX_CLASSICAL_GUITAR_FRET;
    return { minMidi, maxMidi };
  }

  private isPitchPlayableOnGuitar(pitch: Pitch): boolean {
    const midi = pitchToMidi(pitch);
    const { minMidi, maxMidi } = this.getGuitarMidiBounds();
    return midi >= minMidi && midi <= maxMidi;
  }

  private commit(updater: (draft: Score) => void): void {
    const current = this.score();
    this.undoStack.push(structuredClone(current));
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.redoStack = [];
    const next = structuredClone(current);
    updater(next);
    this.score.set(next);
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(structuredClone(this.score()));
    this.score.set(prev);
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(structuredClone(this.score()));
    this.score.set(next);
  }

  toggleWriteMode(): void {
    this.writeMode.update((v) => !v);
    this.popoverMode.set(null);
  }

  toggleTablature(): void {
    this.commit((draft) => { draft.showTablature = !draft.showTablature; });
  }

  toggleTabStems(): void {
    this.commit((draft) => { draft.showTabStems = !draft.showTabStems; });
  }

  toggleStringNumbers(): void {
    this.commit((draft) => { draft.showStringNumbers = !draft.showStringNumbers; });
  }

  setPreferredOctave(oct: number | null): void {
    this.preferredOctave.set(oct);
  }

  setMeasureNumberMode(mode: MeasureNumberMode): void {
    this.commit((draft) => { draft.measureNumberMode = mode; });
  }

  setPageNumberPosition(pos: PageNumberPosition): void {
    this.commit((draft) => { draft.pageNumberPosition = pos; });
  }

  updateMetadata(title: string, composer?: string, subtitle?: string): void {
    this.commit((draft) => {
      draft.title = title.trim() || 'Untitled Classical Guitar Piece';
      draft.composer = (composer ?? '').trim();
      draft.subtitle = (subtitle ?? '').trim() || undefined;
    });
  }
  setDuration(dur: DurationCode): void {
    this.activeDuration.set(dur);
    if (!this.writeMode()) return;
    const c = this.caret();
    const measure = this.score().measures[c.measureIndex];
    if (!measure) return;
    const staff = this.getStaffData(measure, c.guitarIndex);
    const voice = staff.voices.find((v) => v.voiceNumber === c.voiceNumber);
    const ev = voice?.events[c.eventIndex];
    if (!ev) return;

    this.commit((draft) => {
      const m = draft.measures[c.measureIndex];
      if (!m) return;
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      const target = v?.events[c.eventIndex];
      if (!v || !target) return;

      const ts = m.timeSignature ?? draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };

      if (target.isRest) {
        const oldBeats = durationInQuarterBeats(target.duration as DurationCode, target.dots ?? 0);
        const unitBeats = durationInQuarterBeats(dur, this.activeDots());

        if (unitBeats > 0 && unitBeats < oldBeats - 0.001) {
          const count = Math.floor((oldBeats + 0.001) / unitBeats);
          const replacements: ChordEvent[] = [];
          for (let i = 0; i < count; i++) {
            replacements.push({
              id: i === 0 ? target.id : createId('rest'),
              duration: dur,
              dots: this.activeDots() === 1 ? 1 : undefined,
              isRest: true,
              notes: [],
            });
          }
          v.events.splice(c.eventIndex, 1, ...replacements);
          this.selectedElementId.set(replacements[0].id);
        } else {
          target.duration = dur;
          target.dots = this.activeDots() === 1 ? 1 : undefined;
          normalizeVoiceToMeter(v, ts);
        }
        return;
      }

      const maxBeats = ts.beats * (4 / ts.beatType);
      const usedBefore = v.events
        .slice(0, c.eventIndex)
        .reduce((sum, item) => sum + durationInQuarterBeats(item.duration as DurationCode, item.dots ?? 0), 0);
      const remainingBeats = Math.max(0.125, maxBeats - usedBefore);
      const requestedBeats = durationInQuarterBeats(dur, target.dots ?? 0);

      if (requestedBeats <= remainingBeats + 0.001) target.duration = dur;
      else if (remainingBeats >= 3 - 0.001) { target.duration = '2'; target.dots = 1; }
      else if (remainingBeats >= 2 - 0.001) { target.duration = '2'; target.dots = undefined; }
      else if (remainingBeats >= 1.5 - 0.001) { target.duration = '4'; target.dots = 1; }
      else if (remainingBeats >= 1 - 0.001) { target.duration = '4'; target.dots = undefined; }
      else if (remainingBeats >= 0.5 - 0.001) { target.duration = '8'; target.dots = undefined; }
      else { target.duration = '16'; target.dots = undefined; }

      normalizeVoiceToMeter(v, ts);
    });
  }

  toggleDot(): void {
    const nextDots: 0 | 1 = this.activeDots() === 0 ? 1 : 0;
    this.activeDots.set(nextDots);
    if (!this.writeMode()) return;
    const targetId = this.selectedElementId();
    if (!targetId) return;

    this.commit((draft) => {
      const ts = draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
      const maxBeats = ts.beats * (4 / ts.beatType);
      for (const m of draft.measures) {
        for (const v of m.voices) {
          let usedBefore = 0;
          for (const ev of v.events) {
            if (ev.id === targetId || ev.notes.some((n) => n.id === targetId)) {
              if (nextDots === 0) {
                ev.dots = undefined;
                normalizeVoiceToMeter(v, ts);
              } else {
                const dottedBeats = durationInQuarterBeats(ev.duration as DurationCode, 1);
                if (usedBefore + dottedBeats <= maxBeats + 0.001) {
                  ev.dots = 1;
                  normalizeVoiceToMeter(v, ts);
                } else {
                  this.activeDots.set(0);
                }
              }
              return;
            }
            usedBefore += durationInQuarterBeats(ev.duration as DurationCode, ev.dots ?? 0);
          }
        }
      }
    });
  }

  cycleVoice(): void {
    this.caret.update((c) => {
      const nextVoice = c.voiceNumber === 1 ? 2 : 1;
      return { ...c, voiceNumber: nextVoice, eventIndex: 0 };
    });
    this.syncSelectionToCaret();
  }

  selectAnnotation(id: string | null): void {
    this.selectedAnnotationId.set(id);
  }

  deleteSelectedAnnotation(): boolean {
    if (!this.writeMode()) return false;
    const annId = this.selectedAnnotationId();
    if (!annId) return false;
    this.commit((draft) => {
      for (const m of draft.measures) {
        const staves: GuitarStaffData[] = [m];
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          st.barres = st.barres.filter((b) => `barre-${b.id}` !== annId && b.id !== annId);
          st.slurs = st.slurs.filter((sl) => `slur-${sl.id}` !== annId && sl.id !== annId);
          for (const v of st.voices) {
            for (const ev of v.events) {
              delete ev.dynamic;
              delete ev.hairpin;
              for (const n of ev.notes) {
                if (`str-${n.id}` === annId) n.showString = false;
                delete n.lhFinger;
                delete n.rhFinger;
              }
            }
          }
        }
      }
    });
    this.selectedAnnotationId.set(null);
    return true;
  }

  selectElement(rawSvgId: string): void {
    this.selectedAnnotationId.set(null);
    const cleanId = rawSvgId.replace(new RegExp('-tab$'), '');
    const s = this.score();
    for (let mIdx = 0; mIdx < s.measures.length; mIdx++) {
      const m = s.measures[mIdx];
      const staves: Array<{ gIdx: 1 | 2; data: GuitarStaffData }> = [{ gIdx: 1, data: m }];
      if (s.isDuet && m.guitar2) staves.push({ gIdx: 2, data: m.guitar2 });
      for (const st of staves) {
        for (const v of st.data.voices) {
          for (let eIdx = 0; eIdx < v.events.length; eIdx++) {
            const ev = v.events[eIdx];
            if (ev.id === cleanId || ev.notes.some((n) => n.id === cleanId)) {
              this.selectedElementId.set(cleanId);
              this.caret.set({ measureIndex: mIdx, voiceNumber: v.voiceNumber, eventIndex: eIdx, guitarIndex: st.gIdx });
              return;
            }
          }
        }
      }
    }
  }

  selectElementById(id: string): void {
    this.selectElement(id);
  }
  moveCaret(delta: -1 | 1): void {
    const s = this.score();
    const c = this.caret();
    const measure = s.measures[c.measureIndex];
    if (!measure) return;
    const staff = this.getStaffData(measure, c.guitarIndex);
    const voice = staff.voices.find((v) => v.voiceNumber === c.voiceNumber);
    if (!voice) return;

    let nextEvent = c.eventIndex + delta;
    let nextMeasure = c.measureIndex;

    if (nextEvent >= voice.events.length) {
      if (nextMeasure + 1 < s.measures.length) {
        nextMeasure++;
        nextEvent = 0;
      } else {
        nextEvent = voice.events.length - 1;
      }
    } else if (nextEvent < 0) {
      if (nextMeasure > 0) {
        nextMeasure--;
        const prevStaff = this.getStaffData(s.measures[nextMeasure], c.guitarIndex);
        const prevVoice = prevStaff.voices.find((v) => v.voiceNumber === c.voiceNumber);
        nextEvent = prevVoice ? Math.max(0, prevVoice.events.length - 1) : 0;
      } else {
        nextEvent = 0;
      }
    }

    this.caret.set({ measureIndex: nextMeasure, voiceNumber: c.voiceNumber, eventIndex: nextEvent, guitarIndex: c.guitarIndex });
    this.syncSelectionToCaret();
  }

  private syncSelectionToCaret(): void {
    const c = this.caret();
    const m = this.score().measures[c.measureIndex];
    if (!m) return;
    const staff = this.getStaffData(m, c.guitarIndex);
    const v = staff.voices.find((voice) => voice.voiceNumber === c.voiceNumber);
    const ev = v?.events[c.eventIndex];
    if (!ev) return;
    this.selectedElementId.set(ev.notes.at(0)?.id ?? ev.id);
  }

  private computeNearestOctave(step: Pitch['step'], c: CaretPosition): number {
    const forced = this.preferredOctave();
    if (forced !== null) return forced;
    if (c.voiceNumber === 2) return 2;

    const s = this.score();
    const m = s.measures[c.measureIndex];
    const staff = m ? this.getStaffData(m, c.guitarIndex) : undefined;
    const v = staff?.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
    const prevEv = v?.events[Math.max(0, c.eventIndex - 1)];
    const prevNote = prevEv?.notes.at(0);
    if (!prevNote) return 4;

    const stepOrder: Array<Pitch['step']> = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
    const prevIdx = stepOrder.indexOf(prevNote.pitch.step);
    const nextIdx = stepOrder.indexOf(step);
    let oct = prevNote.pitch.octave;
    if (nextIdx - prevIdx > 3) oct -= 1;
    else if (prevIdx - nextIdx > 3) oct += 1;
    return Math.max(2, Math.min(5, oct));
  }

  insertPitch(step: Pitch['step'], stackChord = false): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    const tuning = this.score().tuning ?? STANDARD_TUNING_MIDI;
    const dur = this.activeDuration();
    const dots = this.activeDots();
    const octave = this.computeNearestOctave(step, c);
    const pitch: Pitch = { step, octave, alter: 0 };
    if (!this.isPitchPlayableOnGuitar(pitch)) return;

    let shouldAdvance = false;
    this.commit((draft) => {
      const measure = draft.measures[c.measureIndex];
      if (!measure) return;
      const staff = this.getStaffData(measure, c.guitarIndex);
      const voice = staff.voices.find((v) => v.voiceNumber === c.voiceNumber);
      if (!voice) return;

      const defaultStr: GuitarString = c.voiceNumber === 2 ? 6 : 1;
      const bestStr = findBestStringForPitch(pitch, defaultStr, tuning) ?? defaultStr;
      const newNote: GuitarNote = { id: createId('note'), pitch, string: bestStr };

      const targetEvent = voice.events[c.eventIndex];
      if (stackChord && targetEvent && !targetEvent.isRest) {
        const exists = targetEvent.notes.some(
          (n) => n.pitch.step === pitch.step && n.pitch.octave === pitch.octave && (n.pitch.alter ?? 0) === (pitch.alter ?? 0)
        );
        if (!exists) {
          targetEvent.notes.push(newNote);
          this.selectedElementId.set(newNote.id);
        }
        return;
      }

      const newEvent: ChordEvent = {
        id: createId('ev'),
        duration: dur,
        dots: dots === 1 ? 1 : undefined,
        isRest: false,
        notes: [newNote],
      };

      if (c.eventIndex < voice.events.length) voice.events[c.eventIndex] = newEvent;
      else voice.events.push(newEvent);

      const ts = draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
      const maxQuarterBeats = ts.beats * (4 / ts.beatType);
      const enteredBeats = voice.events
        .slice(0, c.eventIndex + 1)
        .reduce((sum, ev) => sum + durationInQuarterBeats(ev.duration as DurationCode, ev.dots ?? 0), 0);

      normalizeVoiceToMeter(voice, ts);
      if (enteredBeats >= maxQuarterBeats - 0.001 && c.measureIndex + 1 >= draft.measures.length) {
        draft.measures.push(this.createBlankMeasure(draft.measures.length + 1, ts));
      }
      shouldAdvance = true;
    });

    if (shouldAdvance) this.moveCaret(1);
  }

  insertRest(): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    const dur = this.activeDuration();
    const dots = this.activeDots();

    this.commit((draft) => {
      const measure = draft.measures[c.measureIndex];
      if (!measure) return;
      const staff = this.getStaffData(measure, c.guitarIndex);
      const voice = staff.voices.find((v) => v.voiceNumber === c.voiceNumber);
      if (!voice) return;

      const restEvent: ChordEvent = {
        id: createId('rest'),
        duration: dur,
        dots: dots === 1 ? 1 : undefined,
        isRest: true,
        notes: [],
      };

      if (c.eventIndex < voice.events.length) voice.events[c.eventIndex] = restEvent;
      else voice.events.push(restEvent);

      const ts = draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
      normalizeVoiceToMeter(voice, ts);
    });

    this.moveCaret(1);
  }
  

    setAccidental(alter: -2 | -1 | 0 | 1 | 2): void {
    if (!this.writeMode()) return;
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
    const steps: Array<Pitch['step']> = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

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
                else { candidate.step = steps[idx + 1]; }
              } else if (semitoneOrStep === 'down') {
                const idx = steps.indexOf(candidate.step);
                if (idx === 0) { candidate.step = 'B'; candidate.octave -= 1; }
                else { candidate.step = steps[idx - 1]; }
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
    const currentVoice = s.measures[c.measureIndex]?.voices.find((v) => v.voiceNumber === c.voiceNumber);
    const currentEv = currentVoice?.events[c.eventIndex];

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
              ev.notes = [];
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
      const v1: Voice = { voiceNumber: 1, events: [] };
      const v2: Voice = { voiceNumber: 2, events: [] };
      normalizeVoiceToMeter(v1, activeTs);
      normalizeVoiceToMeter(v2, activeTs);
      return [v1, v2];
    };
    const measure: Measure = {
      number: measureNumber,
      timeSignature: { ...activeTs },
      voices: makeVoices(),
      barres: [],
      slurs: [],
    };
    if (this.score().isDuet) measure.guitar2 = { voices: makeVoices(), barres: [], slurs: [] };
    return measure;
  }

  insertMeasureBefore(): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    const targetIdx = Math.max(0, c.measureIndex);
    this.commit((draft) => {
      const refTs = draft.measures[targetIdx]?.timeSignature ?? draft.measures.at(0)?.timeSignature;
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
      const refTs = draft.measures[c.measureIndex]?.timeSignature ?? draft.measures.at(0)?.timeSignature;
      const blank = this.createBlankMeasure(insertIdx + 1, refTs);
      draft.measures.splice(insertIdx, 0, blank);
      draft.measures.forEach((m, idx) => { m.number = idx + 1; });
    });
    this.caret.set({ measureIndex: insertIdx, voiceNumber: c.voiceNumber, eventIndex: 0 });
    this.syncSelectionToCaret();
  }

  addMeasure(): void {
    this.insertMeasureAfter();
  }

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
    this.commit((draft) => { const m = draft.measures[c.measureIndex]; if (m) m.rightBarline = barline; });
  }

  toggleLeftRepeat(): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures[c.measureIndex];
      if (m) m.leftBarline = m.leftBarline === 'rptstart' ? undefined : 'rptstart';
    });
  }

  toggleVolta(ending: 1 | 2): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures[c.measureIndex];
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
            const v1: Voice = { voiceNumber: 1, events: [] };
            const v2: Voice = { voiceNumber: 2, events: [] };
            normalizeVoiceToMeter(v1, ts);
            normalizeVoiceToMeter(v2, ts);
            m.guitar2 = { voices: [v1, v2], barres: [], slurs: [] };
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
      const m = draft.measures[c.measureIndex];
      if (!m) return;
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      const ev1 = v?.events[c.eventIndex];
      const ev2 = v?.events[c.eventIndex + 1];
      if (!ev1 || !ev2 || ev1.isRest || ev2.isRest) return;
      const startId = ev1.notes[0]?.id ?? ev1.id;
      const endId = ev2.notes[0]?.id ?? ev2.id;
      const existingIdx = st.slurs.findIndex((sl) => sl.startEventId === startId);
      if (existingIdx >= 0) st.slurs.splice(existingIdx, 1);
      else st.slurs.push({ id: createId('slur'), startEventId: startId, endEventId: endId });
    });
  }

  toggleHarmonic(kind: 'natural' | 'artificial' = 'natural'): void {
    if (!this.writeMode()) return;
    const targetId = this.selectedElementId();
    if (!targetId) return;
    this.commit((draft) => {
      for (const m of draft.measures) {
        const staves: GuitarStaffData[] = [m];
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          for (const v of st.voices) {
            for (const ev of v.events) {
              for (const n of ev.notes) {
                if (n.id === targetId || ev.id === targetId) {
                  n.harmonic = n.harmonic === kind ? undefined : kind;
                }
              }
            }
          }
        }
      }
    });
  }

  private mutateSelectedEvent(mutator: (ev: ChordEvent, m: Measure) => void): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures[c.measureIndex];
      if (!m) return;
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      const ev = v?.events[c.eventIndex];
      if (!ev || ev.isRest) return;
      mutator(ev, m);
    });
  }

  toggleArticulation(art: ArticulationType): void { this.mutateSelectedEvent((ev) => { ev.articulation = ev.articulation === art ? undefined : art; }); }
  toggleOrnament(orn: OrnamentType): void { this.mutateSelectedEvent((ev) => { ev.ornament = ev.ornament === orn ? undefined : orn; }); }
  toggleFermata(): void { this.mutateSelectedEvent((ev) => { ev.fermata = !ev.fermata; }); }
  toggleArpeggio(): void { this.mutateSelectedEvent((ev) => { ev.arpeggio = !ev.arpeggio; }); }
  toggleTremolo(slashes: '1' | '2' | '3' = '3'): void { this.mutateSelectedEvent((ev) => { ev.tremolo = ev.tremolo === slashes ? undefined : slashes; }); }
  toggleGraceNote(): void { this.mutateSelectedEvent((ev) => { ev.isGrace = !ev.isGrace; }); }
  toggleLetRing(): void { this.mutateSelectedEvent((ev) => { ev.letRing = !ev.letRing; }); }
  toggleVibrato(): void { this.mutateSelectedEvent((ev) => { ev.vibrato = !ev.vibrato; }); }
  toggleTechniqueText(label: string): void { this.mutateSelectedEvent((ev) => { ev.techniqueText = ev.techniqueText === label ? undefined : label; }); }
  toggleBreathAfter(): void { this.mutateSelectedEvent((ev) => { ev.breathAfter = !ev.breathAfter; }); }
  toggleGlissToNext(): void { this.mutateSelectedEvent((ev) => { const n = ev.notes[0]; if (n) n.glissToNext = !n.glissToNext; }); }
  toggleTuplet(ratio: TupletRatio = '3:2'): void { this.mutateSelectedEvent((ev) => { ev.tuplet = ev.tuplet === ratio ? undefined : ratio; }); }
  toggleTieToNext(): void { this.mutateSelectedEvent((ev) => { const n = ev.notes[0]; if (n) n.tieToNext = !n.tieToNext; }); }
  toggleHairpin(form: 'cres' | 'dim'): void { this.mutateSelectedEvent((ev) => { ev.hairpin = ev.hairpin === form ? undefined : form; }); }
  setEventDynamic(dyn: string): void { this.mutateSelectedEvent((ev) => { ev.dynamic = ev.dynamic === dyn ? undefined : dyn; }); }

  setMeasureTempoText(tempo: string): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => { const m = draft.measures[c.measureIndex]; if (m) m.tempoText = m.tempoText === tempo ? undefined : tempo; });
  }

  setMeasureRehearsalMark(mark: string): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => { const m = draft.measures[c.measureIndex]; if (m) m.rehearsalMark = m.rehearsalMark === mark ? undefined : mark; });
  }

  setMeasureNavigation(nav: string): void {
    if (!this.writeMode()) return;
    const c = this.caret();
    this.commit((draft) => { const m = draft.measures[c.measureIndex]; if (m) m.navigationText = m.navigationText === nav ? undefined : nav; });
  }


  applyFingeringPopover(rawInput: string): void {
    if (!this.writeMode()) { this.popoverMode.set(null); return; }
    const selId = this.selectedElementId();
    if (!selId) { this.popoverMode.set(null); return; }
    const tokens = rawInput.split(',').map((t) => t.trim()).filter(Boolean);
    this.commit((draft) => {
      for (const m of draft.measures) {
        const staves: GuitarStaffData[] = [m];
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          for (const v of st.voices) {
            for (const ev of v.events) {
              const targetNote = ev.notes.find((n) => n.id === selId) ?? (ev.id === selId ? ev.notes.at(0) : undefined);
              if (!targetNote) continue;
              for (const tok of tokens) {
                const lower = tok.toLowerCase();
                if (lower === 'clear' || lower === 'none') {
                  delete targetNote.lhFinger; delete targetNote.rhFinger;
                  targetNote.guideFinger = false; targetNote.showString = false;
                } else if (lower === 's0') {
                  targetNote.showString = false;
                } else if (lower.startsWith('s') && ['1', '2', '3', '4', '5', '6'].includes(lower.slice(1))) {
                  const newStr = Number(lower.slice(1)) as GuitarString;
                  const newFret = calculateFret(targetNote.pitch, newStr, draft.tuning ?? STANDARD_TUNING_MIDI);
                  if (newFret !== null) { targetNote.string = newStr; targetNote.fret = newFret; targetNote.showString = true; }
                } else if (['p', 'i', 'm', 'a', 'c'].includes(lower)) {
                  targetNote.rhFinger = lower as RightHandFinger;
                } else if (tok.startsWith('-') && ['1', '2', '3', '4'].includes(tok.slice(1))) {
                  targetNote.lhFinger = Number(tok.slice(1)) as LeftHandFinger; targetNote.guideFinger = true;
                } else if (['0', '1', '2', '3', '4'].includes(tok)) {
                  targetNote.lhFinger = Number(tok) as LeftHandFinger; targetNote.guideFinger = false;
                }
              }
            }
          }
        }
      }
    });
    this.popoverMode.set(null);
  }

  applyBarrePopover(rawInput: string): void {
    if (!this.writeMode()) { this.popoverMode.set(null); return; }
    const c = this.caret();
    const parts = rawInput.split(',').map((p) => p.trim()).filter(Boolean);
    const fretToken = (parts[0] ?? 'I').toUpperCase();
    const span = Math.max(1, Number(parts[1] ?? '2') || 2);
    const romanMap: Record<string, number> = {
      I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12,
    };
    const isHalf = fretToken.startsWith('1/2') || fretToken.startsWith('½');
    const cleanRoman = fretToken.replace(/^(1\/2|½)\s*/, '');
    const fret = romanMap[cleanRoman] ?? (Number(cleanRoman) || 1);
    this.commit((draft) => {
      const m = draft.measures[c.measureIndex];
      if (!m) return;
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      const ev1 = v?.events[c.eventIndex];
      const ev2 = v?.events[Math.min((v?.events.length ?? 1) - 1, c.eventIndex + span - 1)];
      if (!ev1 || !ev2) return;
      st.barres.push({
        id: createId('barre'), fret, type: isHalf ? 'half' : 'full',
        startEventId: ev1.notes[0]?.id ?? ev1.id, endEventId: ev2.notes[0]?.id ?? ev2.id,
      });
    });
    this.popoverMode.set(null);
  }

  applyMeterPopover(rawInput: string): void {
    if (!this.writeMode()) { this.popoverMode.set(null); return; }
    const match = rawInput.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    if (!match) { this.popoverMode.set(null); return; }
    const beats = Math.max(1, Math.min(16, Number(match[1])));
    const beatType = [2, 4, 8, 16].includes(Number(match[2])) ? Number(match[2]) : 4;
    this.commit((draft) => {
      for (const m of draft.measures) {
        m.timeSignature = { beats, beatType };
        for (const v of m.voices) normalizeVoiceToMeter(v, m.timeSignature);
        if (m.guitar2) for (const v of m.guitar2.voices) normalizeVoiceToMeter(v, m.timeSignature);
      }
    });
    this.popoverMode.set(null);
  }

  applyKeyPopover(rawInput: string): void {
    if (!this.writeMode()) { this.popoverMode.set(null); return; }
    const key = rawInput.trim();
    this.commit((draft) => {
      if (!key || key.toLowerCase() === 'c' || key.toLowerCase() === 'am') delete draft.keySignature;
      else draft.keySignature = key;
    });
    this.popoverMode.set(null);
  }

  applyDynamicPopover(rawInput: string): void {
    if (!this.writeMode()) { this.popoverMode.set(null); return; }
    const dyn = rawInput.trim();
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures[c.measureIndex];
      if (!m) return;
      const st = this.getStaffData(m, c.guitarIndex);
      const v = st.voices.find((vo) => vo.voiceNumber === c.voiceNumber);
      const ev = v?.events[c.eventIndex];
      if (!ev) return;
      if (!dyn) delete ev.dynamic;
      else ev.dynamic = dyn;
    });
    this.popoverMode.set(null);
  }

  shiftSelectedString(delta: -1 | 1): void {
    if (!this.writeMode()) return;
    const selId = this.selectedElementId();
    if (!selId) return;
    const tuning = this.score().tuning ?? STANDARD_TUNING_MIDI;
    this.commit((draft) => {
      for (const m of draft.measures) {
        const staves: GuitarStaffData[] = [m];
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          for (const v of st.voices) {
            for (const ev of v.events) {
              for (const n of ev.notes) {
                if (n.id !== selId) continue;
                const cur = n.string ?? 1;
                const next = (cur + delta) as GuitarString;
                if (next < 1 || next > 6) continue;
                const fret = calculateFret(n.pitch, next, tuning);
                if (fret !== null) { n.string = next; n.fret = fret; n.showString = true; }
              }
            }
          }
        }
      }
    });
  }

  setTuning(newTuning: [number, number, number, number, number, number]): void {
    this.commit((draft) => {
      draft.tuning = [...newTuning];
      for (const m of draft.measures) {
        const staves: GuitarStaffData[] = [m];
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          for (const v of st.voices) {
            for (const ev of v.events) {
              for (const note of ev.notes) {
                const preferred = note.string ?? (v.voiceNumber === 2 ? 6 : 1);
                const currentFret = calculateFret(note.pitch, preferred, newTuning);
                if (currentFret !== null) note.fret = currentFret;
                else {
                  const bestStr = findBestStringForPitch(note.pitch, preferred, newTuning);
                  if (bestStr) { note.string = bestStr; note.fret = calculateFret(note.pitch, bestStr, newTuning) ?? 0; }
                }
              }
            }
          }
        }
      }
    });
  }

  resetScore(): void {
    this.commit((draft) => {
      const fresh = createInitialScore();
      draft.title = fresh.title; delete draft.subtitle;
      draft.composer = fresh.composer;
      draft.pageNumberPosition = fresh.pageNumberPosition;
      draft.measureNumberMode = fresh.measureNumberMode;
      draft.showTablature = fresh.showTablature;
      draft.showTabStems = fresh.showTabStems;
      draft.showStringNumbers = fresh.showStringNumbers;
      draft.isDuet = false;
      draft.tuning = fresh.tuning;
      draft.measures = fresh.measures;
      delete draft.keySignature;
    });
    this.caret.set({ measureIndex: 0, voiceNumber: 1, eventIndex: 0 });
    this.selectedElementId.set('rest-init-1');
  }

  loadScore(incoming: Score): void {
    this.commit((draft) => {
      draft.title = incoming.title || 'Untitled Classical Guitar Piece';
      draft.subtitle = incoming.subtitle;
      draft.composer = incoming.composer ?? '';
      draft.pageNumberPosition = incoming.pageNumberPosition ?? 'top-right';
      draft.measureNumberMode = incoming.measureNumberMode ?? 'system';
      draft.tempoBpm = incoming.tempoBpm ?? 96;
      draft.tuning = incoming.tuning ?? [...STANDARD_TUNING_MIDI];
      draft.showTablature = Boolean(incoming.showTablature);
      draft.showTabStems = Boolean(incoming.showTabStems);
      draft.showStringNumbers = Boolean(incoming.showStringNumbers);
      draft.isDuet = Boolean(incoming.isDuet);
      if (incoming.keySignature) draft.keySignature = incoming.keySignature;
      else delete draft.keySignature;
      draft.measures = structuredClone(incoming.measures);
    });
    this.caret.set({ measureIndex: 0, voiceNumber: 1, eventIndex: 0 });
    this.syncSelectionToCaret();
  }
}
