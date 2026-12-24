import { Injectable, inject, signal } from '@angular/core';
import { CaretPosition, ScoreStore } from '../state/score.store';
import { ChordEvent, GuitarStaffData, Pitch } from './model/score.model';

export interface PlayheadFrame {
  eventId: string;
  nextEventId: string | null;
  ratio: number;
}

@Injectable({ providedIn: 'root' })
export class AudioPlaybackService {
  private readonly store = inject(ScoreStore);

  readonly isPlaying = signal(false);
  readonly playbackCursorId = signal<string | null>(null);
  readonly playheadFrame = signal<PlayheadFrame | null>(null);
  readonly countInBeat = signal<number | null>(null);
  readonly countInOn = signal(false);
  readonly tempoBpm = signal(96);
  readonly metronomeOn = signal(false);
  readonly referencePitchHz = signal(440);

  private ctx: AudioContext | null = null;
  private timerIds: number[] = [];
  private activeOscs = new Set<OscillatorNode>();
  private rafId: number | null = null;
  private runId = 0;
  private originCaret: CaretPosition | null = null;
  private originSelectedId: string | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  togglePlayback(): void {
    if (this.isPlaying()) {
      this.stop();
    } else {
      this.play();
    }
  }

  stop(): void {
    this.runId += 1;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    for (const id of this.timerIds) {
      window.clearTimeout(id);
    }
    this.timerIds = [];
    for (const osc of this.activeOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeOscs.clear();
    this.playbackCursorId.set(null);
    this.playheadFrame.set(null);
    this.countInBeat.set(null);
    this.isPlaying.set(false);

    if (this.originCaret) {
      this.store.caret.set(this.originCaret);
      this.store.selectedElementId.set(this.originSelectedId);
      this.originCaret = null;
      this.originSelectedId = null;
    }
  }
  playMetronomeClick(accent = false): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1200 : 880, now);
    gain.gain.setValueAtTime(accent ? 0.24 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  private pitchToFreq(p: Pitch): number {
    const semis: Record<Pitch['step'], number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const midi = (p.octave + 1) * 12 + semis[p.step] + (p.alter ?? 0);
    return this.referencePitchHz() * Math.pow(2, (midi - 69) / 12);
  }

  private eventDurationBeats(ev: ChordEvent): number {
    const base = 4 / Number(ev.duration);
    const dotMult = ev.dots === 2 ? 1.75 : ev.dots === 1 ? 1.5 : 1;
    if (!ev.tuplet) return base * dotMult;
    const [num, numbase] = ev.tuplet.split(':').map(Number);
    return base * dotMult * (numbase / num);
  }

  private pluckNylonString(freq: number, durSec: number): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    sub.frequency.setValueAtTime(freq * 2, now);
    const ringSec = Math.min(2.4, Math.max(0.28, durSec * 1.15));
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + ringSec);
    osc.connect(gain);
    sub.connect(gain);
    gain.connect(ctx.destination);
    this.activeOscs.add(osc);
    this.activeOscs.add(sub);
    osc.onended = () => { this.activeOscs.delete(osc); this.activeOscs.delete(sub); };
    osc.start(now);
    sub.start(now);
    osc.stop(now + ringSec + 0.02);
    sub.stop(now + ringSec + 0.02);
  }

  private scheduleStaffEvents(
    st: GuitarStaffData,
    mIdx: number,
    baseMs: number,
    secPerBeat: number,
    token: number,
    timeline: Array<{ startMs: number; endMs: number; eventId: string }>
  ): number {
    let maxStaffMs = 0;
    for (const v of st.voices) {
      let voiceMs = 0;
      for (let eIdx = 0; eIdx < v.events.length; eIdx++) {
        const ev = v.events[eIdx];
        const evDurSec = this.eventDurationBeats(ev) * secPerBeat;
        const atMs = baseMs + voiceMs;
        const endMs = atMs + evDurSec * 1000;
        const targetId = ev.notes[0]?.id ?? ev.id;
        if (v.voiceNumber === 1) timeline.push({ startMs: atMs, endMs, eventId: targetId });
        const tid = window.setTimeout(() => {
          if (this.runId !== token) return;
          if (v.voiceNumber === 1) {
            this.playbackCursorId.set(targetId);
            this.store.selectedElementId.set(targetId);
            this.store.caret.set({ measureIndex: mIdx, voiceNumber: 1, eventIndex: eIdx, guitarIndex: 1 });
            document.querySelector(`[id="${targetId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
          }
          if (!ev.isRest) {
            for (const n of ev.notes) this.pluckNylonString(this.pitchToFreq(n.pitch), evDurSec);
          }
        }, atMs);
        this.timerIds.push(tid);
        voiceMs = endMs - baseMs;
      }
      if (voiceMs > maxStaffMs) maxStaffMs = voiceMs;
    }
    return maxStaffMs;
  }

  play(): void {
    if (this.isPlaying()) this.stop();
    this.originCaret = { ...this.store.caret() };
    this.originSelectedId = this.store.selectedElementId();

    const token = this.runId;
    const score = this.store.score();
    const startMeasure = this.originCaret.measureIndex;
    const secPerBeat = 60 / this.tempoBpm();
    this.isPlaying.set(true);

    let elapsedMs = 0;
    const firstBeats = score.measures[startMeasure]?.timeSignature?.beats ?? 4;
    if (this.countInOn()) {
      for (let b = 0; b < firstBeats; b++) {
        const tid = window.setTimeout(() => {
          if (this.runId !== token) return;
          this.countInBeat.set(b + 1);
          this.playMetronomeClick(b === 0);
        }, b * secPerBeat * 1000);
        this.timerIds.push(tid);
      }
      elapsedMs = firstBeats * secPerBeat * 1000;
      const clearTid = window.setTimeout(() => {
        if (this.runId === token) this.countInBeat.set(null);
      }, elapsedMs);
      this.timerIds.push(clearTid);
    }

    const timeline: Array<{ startMs: number; endMs: number; eventId: string }> = [];
    for (let mIdx = startMeasure; mIdx < score.measures.length; mIdx++) {
      const m = score.measures[mIdx];
      const beatsInBar = m.timeSignature?.beats ?? 4;
      if (this.metronomeOn()) {
        for (let b = 0; b < beatsInBar; b++) {
          const tid = window.setTimeout(() => {
            if (this.runId === token) this.playMetronomeClick(b === 0);
          }, elapsedMs + b * secPerBeat * 1000);
          this.timerIds.push(tid);
        }
      }
      const g1Ms = this.scheduleStaffEvents(m, mIdx, elapsedMs, secPerBeat, token, timeline);
      const g2Ms = score.isDuet && m.guitar2 ? this.scheduleStaffEvents(m.guitar2, mIdx, elapsedMs, secPerBeat, token, []) : 0;
      elapsedMs += Math.max(g1Ms, g2Ms, beatsInBar * secPerBeat * 1000);
    }

    const startPerf = performance.now();
    const tickRaf = (now: number) => {
      if (this.runId !== token) return;
      const dt = now - startPerf;
      const idx = timeline.findIndex((seg) => dt >= seg.startMs && dt < seg.endMs);
      if (idx >= 0) {
        const seg = timeline[idx];
        const nextSeg = timeline[idx + 1] ?? null;
        const ratio = Math.min(1, Math.max(0, (dt - seg.startMs) / Math.max(1, seg.endMs - seg.startMs)));
        this.playheadFrame.set({ eventId: seg.eventId, nextEventId: nextSeg?.eventId ?? null, ratio });
      }
      this.rafId = window.requestAnimationFrame(tickRaf);
    };
    this.rafId = window.requestAnimationFrame(tickRaf);

    const endTid = window.setTimeout(() => {
      if (this.runId === token) this.stop();
    }, elapsedMs + 140);
    this.timerIds.push(endTid);
  }
}
