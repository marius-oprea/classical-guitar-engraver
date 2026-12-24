import { Injectable, inject, signal } from '@angular/core';
import { ScoreStore } from '../state/score.store';
import { pitchToMidi } from './guitar/fretboard.util';
import { ChordEvent, GuitarStaffData } from './model/score.model';

interface ScheduledNote {
  timeSec: number;
  durationSec: number;
  midi: number;
  elementId: string;
}

@Injectable({ providedIn: 'root' })
export class AudioPlaybackService {
  private store = inject(ScoreStore);
  private ctx: AudioContext | null = null;
  private timers: number[] = [];

  readonly isPlaying = signal(false);
  readonly tempoBpm = signal(96);
  readonly metronomeOn = signal(false);
  readonly referencePitchHz = signal(440);

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private midiToFreq(midi: number): number {
    return this.referencePitchHz() * Math.pow(2, (midi - 69) / 12);
  }

  playMetronomeClick(accent = false): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1100 : 780, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(accent ? 0.28 : 0.18, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  private scheduleClick(ctx: AudioContext, startTime: number, accent: boolean): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1100 : 780, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(accent ? 0.26 : 0.16, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.065);
  }
  private schedulePluck(ctx: AudioContext, freq: number, startTime: number, durationSec: number): void {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3400, freq * 6), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.6), startTime + Math.min(durationSec, 1.4));

    const ringTime = Math.max(0.28, Math.min(durationSec * 1.15, 2.4));
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.22, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + ringTime);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + ringTime + 0.02);
    osc2.stop(startTime + ringTime + 0.02);
  }

  togglePlayback(): void {
    if (this.isPlaying()) this.stopPlayback();
    else this.startPlayback();
  }

  startPlayback(): void {
    this.stopPlayback();
    const ctx = this.ensureContext();
    const score = this.store.score();
    const secPerQuarter = 60 / this.tempoBpm();
    const notes: ScheduledNote[] = [];
    const caretSteps: Array<{ timeSec: number; elementId: string }> = [];
    let cursorSec = 0.06;

    for (const m of score.measures) {
      const ts = m.timeSignature ?? { beats: 4, beatType: 4 };
      const beatSec = secPerQuarter * (4 / ts.beatType);
      const barSec = ts.beats * beatSec;

      if (this.metronomeOn()) {
        for (let b = 0; b < ts.beats; b++) {
          this.scheduleClick(ctx, ctx.currentTime + cursorSec + b * beatSec, b === 0);
        }
      }

      const staves: GuitarStaffData[] = [m];
      if (score.isDuet && m.guitar2) staves.push(m.guitar2);

      staves.forEach((st, stIdx) => {
        for (const v of st.voices) {
          let voiceSec = cursorSec;
          for (const ev of v.events) {
            const evBeats = (4 / Number(ev.duration)) * (ev.dots ? 1.5 : 1);
            const evSec = evBeats * secPerQuarter;
            const targetId = ev.notes.at(0)?.id ?? ev.id;
            if (stIdx === 0 && v.voiceNumber === 1) {
              caretSteps.push({ timeSec: voiceSec, elementId: targetId });
            }
            if (!ev.isRest) {
              for (const n of ev.notes) {
                const midi = pitchToMidi(n.pitch) + (n.harmonic ? 12 : 0);
                notes.push({ timeSec: voiceSec, durationSec: evSec, midi, elementId: n.id });
              }
            }
            voiceSec += evSec;
          }
        }
      });

      cursorSec += barSec;
    }

    const baseTime = ctx.currentTime;
    for (const item of notes) {
      this.schedulePluck(ctx, this.midiToFreq(item.midi), baseTime + item.timeSec, item.durationSec);
    }

    for (const step of caretSteps) {
      const id = window.setTimeout(() => {
        this.store.selectElement(step.elementId);
        const domEl = document.querySelector(`[id="${step.elementId}"]`);
        domEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }, Math.max(0, step.timeSec * 1000));
      this.timers.push(id);
    }

    this.isPlaying.set(true);
    const endTimer = window.setTimeout(() => this.stopPlayback(), Math.max(200, cursorSec * 1000 + 80));
    this.timers.push(endTimer);
  }

  stopPlayback(): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    this.isPlaying.set(false);
  }
}
