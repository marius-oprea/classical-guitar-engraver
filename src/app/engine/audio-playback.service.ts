import { Injectable, inject, signal } from '@angular/core';
import { ScoreStore, DurationCode } from '../state/score.store';
import { pitchToMidi } from './guitar/fretboard.util';
import { Measure } from './model/score.model';

interface ScheduledNote {
  startSec: number;
  durationSec: number;
  midi: number;
  elementId: string;
  isBass: boolean;
}

@Injectable({ providedIn: 'root' })
export class AudioPlaybackService {
  private readonly store = inject(ScoreStore);

  readonly isPlaying = signal<boolean>(false);
  readonly metronomeOn = signal<boolean>(false);
  readonly tempoBpm = signal<number>(96);
  readonly referencePitchHz = signal<number>(440);

  private audioCtx: AudioContext | null = null;
  private timers: number[] = [];

  private ensureContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  private midiToFrequency(midi: number): number {
    const a4 = this.referencePitchHz();
    return a4 * Math.pow(2, (midi - 69) / 12);
  }

  private durationInBeats(dur: string, dots = 0): number {
    const base = 4 / Number(dur as DurationCode || 4);
    return dots === 1 ? base * 1.5 : base;
  }

  private pluckGuitarString(ctx: AudioContext, freq: number, startTime: number, durSec: number, isBass: boolean): void {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isBass ? 1400 : 2400, startTime);
    filter.frequency.exponentialRampToValueAtTime(isBass ? 320 : 520, startTime + Math.min(durSec * 1.4, 2.2));

    const peak = isBass ? 0.24 : 0.19;
    const decay = Math.max(0.28, Math.min(durSec * 1.35, 2.6));

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + decay + 0.03);
    osc2.stop(startTime + decay + 0.03);
  }

  private triggerMetronomeClick(ctx: AudioContext, startTime: number, accent: boolean): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(accent ? 0.18 : 0.11, startTime + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.05);
  }
  private buildSchedule(measures: Measure[], isDuet: boolean): { notes: ScheduledNote[]; totalBeats: number } {
    const secPerBeat = 60 / Math.max(30, Math.min(240, this.tempoBpm()));
    const notes: ScheduledNote[] = [];
    let cursorBeats = 0;

    for (const m of measures) {
      const ts = m.timeSignature ?? { beats: 4, beatType: 4 };
      const barBeats = ts.beats * (4 / ts.beatType);

      const staves = isDuet && m.guitar2 ? [m.voices, m.guitar2.voices] : [m.voices];
      for (const voices of staves) {
        for (const v of voices) {
          let voiceBeat = cursorBeats;
          for (const ev of v.events) {
            const evBeats = this.durationInBeats(ev.duration, ev.dots ?? 0);
            if (!ev.isRest && ev.notes.length > 0) {
              for (const n of ev.notes) {
                notes.push({
                  startSec: voiceBeat * secPerBeat,
                  durationSec: evBeats * secPerBeat,
                  midi: pitchToMidi(n.pitch),
                  elementId: n.id,
                  isBass: v.voiceNumber === 2,
                });
              }
            }
            voiceBeat += evBeats;
          }
        }
      }
      cursorBeats += barBeats;
    }

    return { notes, totalBeats: cursorBeats };
  }

  togglePlayback(): void {
    if (this.isPlaying()) {
      this.stop();
    } else {
      this.play();
    }
  }

  play(): void {
    this.stop();
    const score = this.store.score();
    const ctx = this.ensureContext();
    const secPerBeat = 60 / Math.max(30, Math.min(240, this.tempoBpm()));
    const { notes, totalBeats } = this.buildSchedule(score.measures, Boolean(score.isDuet));

    if (totalBeats <= 0) return;

    this.isPlaying.set(true);
    const baseTime = ctx.currentTime + 0.05;

    for (const item of notes) {
      const freq = this.midiToFrequency(item.midi);
      this.pluckGuitarString(ctx, freq, baseTime + item.startSec, item.durationSec, item.isBass);

      const uiTimer = window.setTimeout(() => {
        if (this.isPlaying()) {
          this.store.selectElement(item.elementId);
        }
      }, Math.max(0, Math.round(item.startSec * 1000)));
      this.timers.push(uiTimer);
    }

    if (this.metronomeOn()) {
      const beatsPerBar = score.measures[0]?.timeSignature?.beats ?? 4;
      const clickCount = Math.ceil(totalBeats);
      for (let b = 0; b < clickCount; b++) {
        this.triggerMetronomeClick(ctx, baseTime + b * secPerBeat, b % beatsPerBar === 0);
      }
    }

    const endTimer = window.setTimeout(() => {
      this.stop();
    }, Math.round((totalBeats * secPerBeat + 0.25) * 1000));
    this.timers.push(endTimer);
  }

  stop(): void {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
    this.isPlaying.set(false);
  }
}
