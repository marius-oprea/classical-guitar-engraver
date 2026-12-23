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
} from '../engine/model/score.model';
import { GuitarStaffData } from '../engine/model/score.model';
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
export type DynamicCode = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff' | 'cresc' | 'dim';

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
    kept.push({
      id: createId('rest'),
      duration: '1',
      isRest: true,
      notes: [],
    });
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

    // Complete fractional beat first (32nd -> 16th -> 8th)
    if (beatOffset > 0.001) {
      const remInBeat = Math.min(rem, 1 - beatOffset);
      if (remInBeat >= 0.5 - 0.001) { pushRest('8'); continue; }
      if (remInBeat >= 0.25 - 0.001) { pushRest('16'); continue; }
      pushRest('32');
      continue;
    }

    // Standard engraving grouping: combine beats 1+2 or 3+4 into a half rest in 4/4 or 2/2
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
            events: [
              { id: 'rest-init-1', duration: '1', isRest: true, notes: [] },
            ],
          },
          {
            voiceNumber: 2,
            events: [
              { id: 'rest-init-b1', duration: '1', isRest: true, notes: [] },
            ],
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
  readonly caret = signal<CaretPosition>({
    measureIndex: 0,
    voiceNumber: 1,
    eventIndex: 0,
  });
  readonly selectedElementId = signal<string | null>('rest-init-1');

  readonly popoverMode = signal<PopoverMode>(null);

  readonly helpOpen = signal<boolean>(false);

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
      for (const v of measure.voices) {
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

  readonly preferredOctave = signal<number | null>(null);

  toggleStringNumbers(): void {
    this.commit((draft) => {
      draft.showStringNumbers = !draft.showStringNumbers;
    });
  }

  setPreferredOctave(oct: number | null): void {
    this.preferredOctave.set(oct);
  }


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
    this.commit((draft) => {
      draft.showTablature = !draft.showTablature;
    });
  }

  toggleTabStems(): void {
    this.commit((draft) => {
      draft.showTabStems = !draft.showTabStems;
    });
  }

  setDuration(dur: DurationCode): void {
    this.activeDuration.set(dur);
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

      if (requestedBeats <= remainingBeats + 0.001) {
        target.duration = dur;
      } else if (remainingBeats >= 3 - 0.001) {
        target.duration = '2';
        target.dots = 1;
      } else if (remainingBeats >= 2 - 0.001) {
        target.duration = '2';
        target.dots = undefined;
      } else if (remainingBeats >= 1.5 - 0.001) {
        target.duration = '4';
        target.dots = 1;
      } else if (remainingBeats >= 1 - 0.001) {
        target.duration = '4';
        target.dots = undefined;
      } else if (remainingBeats >= 0.5 - 0.001) {
        target.duration = '8';
        target.dots = undefined;
      } else {
        target.duration = '16';
        target.dots = undefined;
      }

      normalizeVoiceToMeter(v, ts);
    });
  }


  toggleDot(): void {
    const nextDots: 0 | 1 = this.activeDots() === 0 ? 1 : 0;
    this.activeDots.set(nextDots);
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

  selectElement(rawSvgId: string): void {
    const cleanId = rawSvgId.replace(new RegExp('-tab$'), '');
    const s = this.score();

    for (let mIdx = 0; mIdx < s.measures.length; mIdx++) {
      const m = s.measures[mIdx];
      const staves: Array<{ gIdx: 1 | 2; data: GuitarStaffData }> = [{ gIdx: 1, data: m }];
      if (s.isDuet && m.guitar2) {
        staves.push({ gIdx: 2, data: m.guitar2 });
      }

      for (const st of staves) {
        for (const v of st.data.voices) {
          for (let eIdx = 0; eIdx < v.events.length; eIdx++) {
            const ev = v.events[eIdx];
            if (ev.id === cleanId || ev.notes.some((n) => n.id === cleanId)) {
              this.selectedElementId.set(cleanId);
              this.caret.set({
                measureIndex: mIdx,
                voiceNumber: v.voiceNumber,
                eventIndex: eIdx,
                guitarIndex: st.gIdx,
              });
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
    const voice = measure.voices.find((v) => v.voiceNumber === c.voiceNumber);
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
        const prevVoice = s.measures[nextMeasure].voices.find((v) => v.voiceNumber === c.voiceNumber);
        nextEvent = prevVoice ? Math.max(0, prevVoice.events.length - 1) : 0;
      } else {
        nextEvent = 0;
      }
    }

    this.caret.set({ measureIndex: nextMeasure, voiceNumber: c.voiceNumber, eventIndex: nextEvent });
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
      const newNote: GuitarNote = {
        id: createId('note'),
        pitch,
        string: bestStr,
      };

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

      if (c.eventIndex < voice.events.length) {
        voice.events[c.eventIndex] = newEvent;
      } else {
        voice.events.push(newEvent);
      }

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

    if (shouldAdvance) {
      this.moveCaret(1);
    }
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

      if (c.eventIndex < voice.events.length) {
        voice.events[c.eventIndex] = restEvent;
      } else {
        voice.events.push(restEvent);
      }

      const ts = draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
      normalizeVoiceToMeter(voice, ts);
    });

    this.moveCaret(1);
  }
  
  setAccidental(alter: -1 | 0 | 1): void {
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
                  if (newFret !== null) {
                    note.fret = newFret;
                  } else {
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

              if (semitoneOrStep === 'octaveUp') {
                candidate.octave += 1;
              } else if (semitoneOrStep === 'octaveDown') {
                candidate.octave -= 1;
              } else if (semitoneOrStep === 'sharp') {
                candidate.alter = candidate.alter === 1 ? 0 : 1;
              } else if (semitoneOrStep === 'flat') {
                candidate.alter = candidate.alter === -1 ? 0 : -1;
              } else if (semitoneOrStep === 'up') {
                const idx = steps.indexOf(candidate.step);
                if (idx === 6) {
                  candidate.step = 'C';
                  candidate.octave += 1;
                } else {
                  candidate.step = steps[idx + 1];
                }
              } else if (semitoneOrStep === 'down') {
                const idx = steps.indexOf(candidate.step);
                if (idx === 0) {
                  candidate.step = 'B';
                  candidate.octave -= 1;
                } else {
                  candidate.step = steps[idx - 1];
                }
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

    if (nextSelectedId) {
      this.selectedElementId.set(nextSelectedId);
    }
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

    if (this.score().isDuet) {
      measure.guitar2 = {
        voices: makeVoices(),
        barres: [],
        slurs: [],
      };
    }

    return measure;
  }

  insertMeasureBefore(): void {
    const c = this.caret();
    const targetIdx = Math.max(0, c.measureIndex);

    this.commit((draft) => {
      const refTs = draft.measures[targetIdx]?.timeSignature ?? draft.measures.at(0)?.timeSignature;
      const blank = this.createBlankMeasure(targetIdx + 1, refTs);
      draft.measures.splice(targetIdx, 0, blank);
      draft.measures.forEach((m, idx) => {
        m.number = idx + 1;
      });
    });

    this.caret.set({ measureIndex: targetIdx, voiceNumber: c.voiceNumber, eventIndex: 0 });
    this.syncSelectionToCaret();
  }

  insertMeasureAfter(): void {
    const c = this.caret();
    const insertIdx = Math.min(this.score().measures.length, c.measureIndex + 1);

    this.commit((draft) => {
      const refTs = draft.measures[c.measureIndex]?.timeSignature ?? draft.measures.at(0)?.timeSignature;
      const blank = this.createBlankMeasure(insertIdx + 1, refTs);
      draft.measures.splice(insertIdx, 0, blank);
      draft.measures.forEach((m, idx) => {
        m.number = idx + 1;
      });
    });

    this.caret.set({ measureIndex: insertIdx, voiceNumber: c.voiceNumber, eventIndex: 0 });
    this.syncSelectionToCaret();
  }

  addMeasure(): void {
    this.insertMeasureAfter();
  }

  deleteCurrentMeasure(): void {
    const s = this.score();
    const c = this.caret();
    if (s.measures.length <= 1) {
      this.resetScore();
      return;
    }

    const targetIdx = Math.min(c.measureIndex, s.measures.length - 1);
    this.commit((draft) => {
      draft.measures.splice(targetIdx, 1);
      draft.measures.forEach((m, idx) => {
        m.number = idx + 1;
      });
    });

    const nextIdx = Math.max(0, targetIdx - 1);
    this.caret.set({ measureIndex: nextIdx, voiceNumber: c.voiceNumber, eventIndex: 0 });
    this.syncSelectionToCaret();
  }

    setRightBarline(barline: BarlineType): void {
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures[c.measureIndex];
      if (!m) return;
      m.rightBarline = barline;
    });
  }

  toggleLeftRepeat(): void {
    const c = this.caret();
    this.commit((draft) => {
      const m = draft.measures[c.measureIndex];
      if (!m) return;
      m.leftBarline = m.leftBarline === 'rptstart' ? undefined : 'rptstart';
    });
  }

  resetScore(): void {
    this.commit((draft) => {
      const fresh = createInitialScore();
      draft.title = fresh.title;
      draft.composer = fresh.composer;
      draft.showTablature = fresh.showTablature;
      draft.showTabStems = fresh.showTabStems;
      draft.showStringNumbers = fresh.showStringNumbers;
      draft.tuning = fresh.tuning;
      draft.measures = fresh.measures;
      delete (draft as Score & { keySignature?: string }).keySignature;
    });
    this.caret.set({ measureIndex: 0, voiceNumber: 1, eventIndex: 0 });
    this.selectedElementId.set('rest-init-1');
  }

    applyFingeringPopover(rawInput: string): void {
    const selId = this.selectedElementId();
    if (!selId) {
      this.popoverMode.set(null);
      return;
    }

    const tokens = rawInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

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
                  delete targetNote.lhFinger;
                  delete targetNote.rhFinger;
                  targetNote.guideFinger = false;
                  targetNote.showString = false;
                } else if (lower === 's0') {
                  targetNote.showString = false;
                } else if (lower.startsWith('s') && ['1', '2', '3', '4', '5', '6'].includes(lower.slice(1))) {
                  const newStr = Number(lower.slice(1)) as GuitarString;
                  const newFret = calculateFret(targetNote.pitch, newStr, draft.tuning ?? STANDARD_TUNING_MIDI);
                  if (newFret !== null) {
                    targetNote.string = newStr;
                    targetNote.fret = newFret;
                    targetNote.showString = true;
                  }
                } else if (['p', 'i', 'm', 'a', 'c'].includes(lower)) {
                  targetNote.rhFinger = lower as RightHandFinger;
                } else if (tok.startsWith('-') && ['1', '2', '3', '4'].includes(tok.slice(1))) {
                  targetNote.lhFinger = Number(tok.slice(1)) as LeftHandFinger;
                  targetNote.guideFinger = true;
                } else if (['0', '1', '2', '3', '4'].includes(tok)) {
                  targetNote.lhFinger = Number(tok) as LeftHandFinger;
                  targetNote.guideFinger = false;
                }
              }
            }
          }
        }
      }
    });

    this.popoverMode.set(null);
  }

  shiftSelectedString(delta: -1 | 1): void {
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
              const note = ev.notes.find((n) => n.id === selId) ?? (ev.id === selId ? ev.notes.at(0) : undefined);
              if (!note) continue;
              const curStr = note.string ?? 1;
              let candidate = curStr + delta;
              while (candidate >= 1 && candidate <= 6) {
                const fret = calculateFret(note.pitch, candidate as GuitarString, tuning);
                if (fret !== null) {
                  note.string = candidate as GuitarString;
                  note.fret = fret;
                  note.showString = true;
                  return;
                }
                candidate += delta;
              }
            }
          }
        }
      }
    });
  }

  applyBarrePopover(rawInput: string): void {
    const c = this.caret();
    const cleaned = rawInput.trim().toUpperCase();

    this.commit((draft) => {
      const measure = draft.measures[c.measureIndex];
      if (!measure) return;
      const voice = measure.voices.find((v) => v.voiceNumber === c.voiceNumber);
      const startEv = voice?.events[c.eventIndex];
      if (!startEv) return;

      const startXmlId = startEv.notes.at(0)?.id ?? startEv.id;

      // Remove any existing barre starting on this note (prevents stacking & supports clearing)
      measure.barres = measure.barres.filter((b) => b.startEventId !== startXmlId);

      // If input is empty, '0', 'NONE', or 'CLEAR', leave it removed
      if (!cleaned || cleaned === '0' || cleaned === 'NONE' || cleaned === 'CLEAR') {
        return;
      }

      const isHalf = cleaned.includes('2C') || cleaned.startsWith('½');
      const afterC = cleaned.includes('C') ? (cleaned.split('C').at(-1) ?? '') : cleaned;
      const digitsOnly = afterC.replace(new RegExp('\\D', 'g'), '');
      const parsedFret = digitsOnly ? Number(digitsOnly) : 1;
      const fret = Number.isFinite(parsedFret)
        ? Math.min(MAX_CLASSICAL_GUITAR_FRET, Math.max(1, parsedFret))
        : 1;

      const pitchedEvents = (voice?.events ?? []).filter((ev) => !ev.isRest && ev.notes.length > 0);
      const lastPitchedEv = pitchedEvents.at(-1) ?? startEv;
      const endXmlId = lastPitchedEv.notes.at(0)?.id ?? startXmlId;

      measure.barres.push({
        id: createId('barre'),
        fret,
        type: isHalf ? 'half' : 'full',
        startEventId: startXmlId,
        endEventId: endXmlId,
      });
    });

    this.popoverMode.set(null);
  }

  updateMetadata(title: string, composer: string, subtitle?: string): void {
    this.commit((draft) => {
      draft.title = title.trim() || 'Untitled Classical Guitar Piece';
      draft.composer = composer.trim();
      if (subtitle !== undefined) {
        draft.subtitle = subtitle.trim();
      }
    });
  }

  setPageNumberPosition(position: PageNumberPosition): void {
    this.commit((draft) => {
      draft.pageNumberPosition = position;
    });
  }

  toggleHarmonic(): void {
    const targetId = this.selectedElementId();
    if (!targetId) return;

    this.commit((draft) => {
      for (const m of draft.measures) {
        for (const v of m.voices) {
          for (const ev of v.events) {
            const note = ev.notes.find((n) => n.id === targetId);
            if (note) {
              note.harmonic = note.harmonic ? undefined : { type: 'natural', nodeFret: 12 };
              return;
            }
          }
        }
      }
    });
  }

  toggleSlurToNext(): void {
    const c = this.caret();
    const targetId = this.selectedElementId();
    if (!targetId) return;

    this.commit((draft) => {
      const measure = draft.measures[c.measureIndex];
      if (!measure) return;
      const voice = measure.voices.find((v) => v.voiceNumber === c.voiceNumber);
      if (!voice) return;

      const currentEv = voice.events[c.eventIndex];
      const nextEv = voice.events[c.eventIndex + 1];
      const startNote = currentEv?.notes.find((n) => n.id === targetId) ?? currentEv?.notes.at(0);
      const endNote = nextEv?.notes.at(0);
      if (!startNote || !endNote) return;

      const existingIdx = measure.slurs.findIndex(
        (s) => s.startNoteId === startNote.id && s.endNoteId === endNote.id
      );
      if (existingIdx >= 0) {
        measure.slurs.splice(existingIdx, 1);
      } else {
        measure.slurs.push({
          id: createId('slur'),
          type: 'slur',
          startNoteId: startNote.id,
          endNoteId: endNote.id,
        });
      }
    });
  }

  applyMeterPopover(rawInput: string): void {
    const match = rawInput.trim().match(new RegExp('^(\\d+)\\s*/\\s*(\\d+)$'));
    if (match) {
      const beats = Math.min(12, Math.max(1, Number(match.at(1))));
      const parsedUnit = Number(match.at(2));
      const beatType = [2, 4, 8, 16].includes(parsedUnit) ? parsedUnit : 4;
      this.commit((draft) => {
        for (const m of draft.measures) {
          m.timeSignature = { beats, beatType };
          for (const v of m.voices) {
            normalizeVoiceToMeter(v, { beats, beatType });
          }
        }
      });
    }
    this.popoverMode.set(null);
  }

  applyKeyPopover(rawInput: string): void {
    const keyMap: Record<string, string> = {
      c: '0',
      am: '0',
      g: '1s',
      em: '1s',
      d: '2s',
      bm: '2s',
      a: '3s',
      'f#m': '3s',
      e: '4s',
      'c#m': '4s',
      b: '5s',
      f: '1f',
      dm: '1f',
      bb: '2f',
      gm: '2f',
      eb: '3f',
      cm: '3f',
    };
    const normalized = rawInput.trim().toLowerCase();
    const sig = keyMap[normalized];
    if (sig !== undefined) {
      this.commit((draft) => {
        (draft as Score & { keySignature?: string }).keySignature = sig;
      });
    }
    this.popoverMode.set(null);
  }

  applyDynamicPopover(rawInput: string): void {
    const c = this.caret();
    const cleaned = rawInput.trim().toLowerCase();
    const valid = ['pp', 'p', 'mp', 'mf', 'f', 'ff', 'cresc', 'dim'] as const;

    this.commit((draft) => {
      const m = draft.measures[c.measureIndex];
      if (!m) return;
      const staff = this.getStaffData(m, c.guitarIndex);
      const v = staff.voices.find((voice) => voice.voiceNumber === c.voiceNumber);
      const ev = v?.events[c.eventIndex];
      if (!ev) return;

      if (!cleaned || cleaned === 'clear' || cleaned === 'none' || cleaned === '0') {
        delete ev.dynamic;
        return;
      }

      const match = valid.find((d) => d === cleaned);
      if (match) {
        ev.dynamic = match;
      }
    });

    this.popoverMode.set(null);
  }


  toggleDuet(): void {
    this.commit((draft) => {
      draft.isDuet = !draft.isDuet;
      if (draft.isDuet) {
        const ts = draft.measures.at(0)?.timeSignature ?? { beats: 4, beatType: 4 };
        for (const m of draft.measures) {
          if (!m.guitar2) {
            const blank = this.createBlankMeasure(m.number, ts);
            m.guitar2 = { voices: blank.voices, barres: [], slurs: [] };
          }
        }
      }
    });
    if (!this.score().isDuet) {
      this.caret.update((c) => ({ ...c, guitarIndex: 1 }));
    }
  }

  cycleGuitar(): void {
    if (!this.score().isDuet) return;
    this.caret.update((c) => ({
      ...c,
      guitarIndex: c.guitarIndex === 2 ? 1 : 2,
      eventIndex: 0,
    }));
    this.syncSelectionToCaret();
  }

  private computeNearestOctave(step: Pitch['step'], c: CaretPosition): number {
    const locked = this.preferredOctave();
    if (locked !== null && this.isPitchPlayableOnGuitar({ step, octave: locked })) {
      return locked;
    }
    const s = this.score();
    const stepOrder: Record<Pitch['step'], number> = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
    const defaultOctave = c.voiceNumber === 2 ? 2 : 4;

    let refPitch: Pitch | null = null;
    for (let m = c.measureIndex; m >= 0 && !refPitch; m--) {
      const v = s.measures[m]?.voices.find((x) => x.voiceNumber === c.voiceNumber);
      if (!v) continue;
      const startIdx = m === c.measureIndex ? Math.min(c.eventIndex, v.events.length - 1) : v.events.length - 1;
      for (let e = startIdx; e >= 0; e--) {
        const firstNote = v.events[e].notes.at(0);
        if (!v.events[e].isRest && firstNote) {
          refPitch = firstNote.pitch;
          break;
        }
      }
    }

    if (!refPitch) return defaultOctave;

    const refIndex = refPitch.octave * 7 + stepOrder[refPitch.step];
    let bestOctave = refPitch.octave;
    let bestDist = 999;

    for (const candidateOct of [refPitch.octave - 1, refPitch.octave, refPitch.octave + 1]) {
      if (!this.isPitchPlayableOnGuitar({ step, octave: candidateOct })) continue;
      const dist = Math.abs(candidateOct * 7 + stepOrder[step] - refIndex);
      if (dist < bestDist) {
        bestDist = dist;
        bestOctave = candidateOct;
      }
    }
    return bestOctave;
  }

  private guessGuitarString(step: Pitch['step'], octave: number): GuitarString {
    const approxMidi = pitchToMidi({ step, octave });
    if (approxMidi >= 64) return 1;
    if (approxMidi >= 59) return 2;
    if (approxMidi >= 55) return 3;
    if (approxMidi >= 50) return 4;
    if (approxMidi >= 45) return 5;
    return 6;
  }

  readonly selectedAnnotationId = signal<string | null>(null);

  selectAnnotation(annId: string): void {
    this.selectedAnnotationId.set(annId);
  }

  deleteSelectedAnnotation(): boolean {
    const annId = this.selectedAnnotationId();
    if (!annId) return false;

    this.commit((draft) => {
      for (const m of draft.measures) {
        const staves: GuitarStaffData[] = [m];
        if (draft.isDuet && m.guitar2) staves.push(m.guitar2);
        for (const st of staves) {
          if (annId.startsWith('barre-')) {
            const targetBarreId = annId.slice('barre-'.length);
            st.barres = st.barres.filter((b) => b.id !== targetBarreId);
          } else if (annId.startsWith('slur-')) {
            const targetSlurId = annId.slice('slur-'.length);
            st.slurs = st.slurs.filter((s) => s.id !== targetSlurId);
          } else if (annId.startsWith('dyn-')) {
            const targetEvId = annId.slice('dyn-'.length);
            for (const v of st.voices) {
              const ev = v.events.find((e) => e.id === targetEvId);
              if (ev) delete ev.dynamic;
            }
          } else if (annId.startsWith('fing-') || annId.startsWith('str-')) {
            const noteId = annId.replace(/^(fing|str)-/, '');
            for (const v of st.voices) {
              for (const ev of v.events) {
                const note = ev.notes.find((n) => n.id === noteId);
                if (!note) continue;
                if (annId.startsWith('fing-')) {
                  delete note.lhFinger;
                  delete note.rhFinger;
                  note.guideFinger = false;
                } else {
                  note.showString = false;
                }
              }
            }
          }
        }
      }
    });

    this.selectedAnnotationId.set(null);
    return true;
  }

  loadScore(incoming: Score): void {
    this.commit((draft) => {
      draft.title = incoming.title || 'Untitled Classical Guitar Piece';
      draft.subtitle = incoming.subtitle;
      draft.composer = incoming.composer ?? '';
      draft.pageNumberPosition = incoming.pageNumberPosition ?? 'top-right';
      draft.tempoBpm = incoming.tempoBpm ?? 96;
      draft.tuning = incoming.tuning ?? [...STANDARD_TUNING_MIDI];
      draft.showTablature = Boolean(incoming.showTablature);
      draft.showTabStems = Boolean(incoming.showTabStems);
      draft.showStringNumbers = Boolean(incoming.showStringNumbers);
      draft.isDuet = Boolean(incoming.isDuet);
      if (incoming.keySignature) {
        draft.keySignature = incoming.keySignature;
      } else {
        delete draft.keySignature;
      }
      draft.measures = structuredClone(incoming.measures);
    });
    this.caret.set({ measureIndex: 0, voiceNumber: 1, eventIndex: 0 });
    this.syncSelectionToCaret();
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
                if (currentFret !== null) {
                  note.fret = currentFret;
                } else {
                  const bestStr = findBestStringForPitch(note.pitch, preferred, newTuning);
                  if (bestStr) {
                    note.string = bestStr;
                    note.fret = calculateFret(note.pitch, bestStr, newTuning) ?? 0;
                  }
                }
              }
            }
          }
        }
      }
    });
  }

}
