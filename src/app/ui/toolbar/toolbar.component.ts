import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ScoreStore, DurationCode } from '../../state/score.store';
import { FileSystemService } from '../../state/file-system.service';
import { AudioPlaybackService } from '../../engine/audio-playback.service';
import { CLASSICAL_CHORD_PRESETS } from '../../engine/guitar/chord-diagrams.util';
import { GUITAR_TUNING_PRESETS, pitchToMidi } from '../../engine/guitar/fretboard.util';
import {
  BarlineType,
  ChordDiagramSpec,
  GuitarString,
  LeftHandFinger,
  MeasureNumberMode,
  OrnamentType,
  PageNumberPosition,
  PitchStep,
  RightHandFinger,
  TupletRatio,
} from '../../engine/model/score.model';

export type InspectorCategory = 'guitar' | 'articulations' | 'measures' | 'concert' | 'layout' | null;

@Component({
  selector: 'app-toolbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toolbar.component.html',
  styleUrl: './toolbar.component.scss',
})
export class ToolbarComponent {
  readonly store = inject(ScoreStore);
  readonly fileSystem = inject(FileSystemService);
  readonly audio = inject(AudioPlaybackService);
  protected readonly String = String;

  readonly theme = signal<'ivory' | 'rosewood' | 'slate'>('ivory');
  readonly leftCollapsed = signal(false);
  readonly activeInspectorTab = signal<InspectorCategory>('guitar');
  readonly fileMenuOpen = signal(false);
  readonly themeMenuOpen = signal(false);
  readonly audioSettingsOpen = signal(false);
  readonly collapsedCards = signal<Record<string, boolean>>({});
  readonly customChordOpen = signal(false);

  readonly isPlaying = this.audio.isPlaying;
  readonly tempoBpm = this.audio.tempoBpm;
  readonly metronomeOn = this.audio.metronomeOn;
  readonly countInOn = this.audio.countInOn;
  readonly referencePitchHz = this.audio.referencePitchHz;

  readonly durations: Array<{ code: DurationCode; label: string; shortcut: string }> = [
    { code: '1', label: 'Whole Note', shortcut: '7' },
    { code: '2', label: 'Half Note', shortcut: '6' },
    { code: '4', label: 'Quarter Note', shortcut: '5' },
    { code: '8', label: 'Eighth Note', shortcut: '4' },
    { code: '16', label: '16th Note', shortcut: '3' },
    { code: '32', label: '32nd Note', shortcut: '2' },
  ];

  readonly activeDurationLabel = computed(() => {
    const match = this.durations.find((d) => d.code === this.store.activeDuration());
    return match ? match.label.replace(' Note', '') : 'Quarter';
  });

  readonly tupletRatios: Array<{ ratio: TupletRatio; label: string; title: string }> = [
    { ratio: '3:2', label: '3', title: 'Triplet (3:2)' },
    { ratio: '5:4', label: '5', title: 'Quintuplet (5:4)' },
  ];

  readonly pitchSteps: PitchStep[] = Array.of<PitchStep>('C', 'D', 'E', 'F', 'G', 'A', 'B');

  readonly octaveOptions: Array<{ value: number | null; label: string; title: string }> = [
    { value: null, label: 'Auto', title: 'Auto Nearest Octave to Current Note (Alt+0)' },
    { value: 2, label: 'Oct 2', title: 'Lock Octave 2 — Low Bass E2–B2 (Alt+2)' },
    { value: 3, label: 'Oct 3', title: 'Lock Octave 3 — Mid-Low C3–B3 (Alt+3)' },
    { value: 4, label: 'Oct 4', title: 'Lock Octave 4 — Mid-High C4–B4 (Alt+4)' },
    { value: 5, label: 'Oct 5', title: 'Lock Octave 5 — High C5–C6 (Alt+5)' },
  ];

  constructor() {
    effect(() => {
      const write = this.store.writeMode();
      const drawerOpen = this.activeInspectorTab() !== null;
      const rightOffset = !write ? '0px' : drawerOpen ? '300px' : '52px';
      document.documentElement.style.setProperty('--right-rail-w', rightOffset);
    });
  }

  private static readonly NOTE_NAMES = Array.of('C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B');

  formatTuningNotes(midi: readonly number[]): string {
    return [...midi]
      .reverse()
      .map((m) => ToolbarComponent.NOTE_NAMES[((m % 12) + 12) % 12])
      .join(' ');
  }

  readonly lhFingers: LeftHandFinger[] = Array.of<LeftHandFinger>(0, 1, 2, 3, 4);
  readonly rhFingers: RightHandFinger[] = Array.of<RightHandFinger>('p', 'i', 'm', 'a', 'c');
  readonly chordPresets: readonly ChordDiagramSpec[] = CLASSICAL_CHORD_PRESETS;

  readonly stringMarks: Array<{ num: GuitarString; badge: string; note: string }> = [
    { num: 1, badge: '①', note: 'E4' },
    { num: 2, badge: '②', note: 'B3' },
    { num: 3, badge: '③', note: 'G3' },
    { num: 4, badge: '④', note: 'D3' },
    { num: 5, badge: '⑤', note: 'A2' },
    { num: 6, badge: '⑥', note: 'E2' },
  ];

  readonly ornaments: Array<{ code: OrnamentType; label: string }> = [
    { code: 'trill', label: 'Trill (tr~~~)' },
    { code: 'mordent', label: 'Mordent' },
    { code: 'turn', label: 'Turn' },
  ];

  readonly strokeTechniques = [
    { label: 'apoy.', title: 'Apoyando (Rest Stroke)' },
    { label: 'tir.', title: 'Tirando (Free Stroke)' },
    { label: 'rasg.', title: 'Rasgueado (Flamenco/Classical Strum)' },
    { label: 'tamb.', title: 'Tambora (Percussive Bridge Strike)' },
    { label: 'Golpe', title: 'Golpe (Soundboard Tap)' },
    { label: 'pizz.', title: 'Pizzicato / Etouffé (Palm Muted)' },
    { label: 'camp.', title: 'Campanella (Harp-Like Cross-String Ring)' },
    { label: 'pont.', title: 'Sul Ponticello (Metallic Near Bridge)' },
    { label: 'tasto', title: 'Sul Tasto (Warm Over Fingerboard)' },
  ];

  readonly positionMarks = Array.of('Pos. I', 'Pos. II', 'Pos. III', 'Pos. IV', 'Pos. V', 'Pos. VII', 'Pos. IX', 'Pos. XII', 'Pos. XIV');
  readonly tempoPresets = Array.of('Adagio', 'Andante', 'Moderato', 'Allegro', 'Rit.', 'A tempo');
  readonly extendedTempos = Array.of('Grave', 'Largo', 'Allegretto', 'Vivace', 'Presto', 'accel.', 'rall.', 'tempo primo');
  readonly dynamicPresets = Array.of('pp', 'p', 'mp', 'mf', 'f', 'ff', 'sfz');
  readonly extendedDynamics = Array.of('ppp', 'fff', 'fp', 'cresc.', 'dim.', 'morendo');
  readonly rehearsalMarks = Array.of('A', 'B', 'C', 'D');
  readonly navigationMarks = Array.of('D.C. al Fine', 'D.S. al Coda', 'Fine');

  readonly quickMeters: Array<{ label: string; beats: number; beatType: number; symbol?: 'common' | 'cut'; title: string }> = [
    { label: '2/4', beats: 2, beatType: 4, title: '2/4 Time Signature' },
    { label: '3/4', beats: 3, beatType: 4, title: '3/4 Waltz Time Signature' },
    { label: '4/4', beats: 4, beatType: 4, title: '4/4 Time Signature' },
    { label: '6/8', beats: 6, beatType: 8, title: '6/8 Compound Duple Time Signature' },
    { label: 'C', beats: 4, beatType: 4, symbol: 'common', title: 'Common Time (C)' },
    { label: '¢', beats: 2, beatType: 2, symbol: 'cut', title: 'Cut Time / Alla Breve (¢)' },
  ];

  readonly quickKeys: Array<{ label: string; fifths: number; title: string }> = [
    { label: 'C / Am', fifths: 0, title: 'C Major / A Minor (0 accidentals)' },
    { label: 'G / Em', fifths: 1, title: 'G Major / E Minor (1 sharp)' },
    { label: 'D / Bm', fifths: 2, title: 'D Major / B Minor (2 sharps)' },
    { label: 'A / F♯m', fifths: 3, title: 'A Major / F♯ Minor (3 sharps)' },
    { label: 'E / C♯m', fifths: 4, title: 'E Major / C♯ Minor (4 sharps)' },
    { label: 'F / Dm', fifths: -1, title: 'F Major / D Minor (1 flat)' },
    { label: 'B♭ / Gm', fifths: -2, title: 'B♭ Major / G Minor (2 flats)' },
    { label: 'E♭ / Cm', fifths: -3, title: 'E♭ Major / C Minor (3 flats)' },
  ];

  readonly barlineOptions: Array<{ value: BarlineType; label: string; title: string }> = [
    { value: 'single', label: '|', title: 'Single Barline' },
    { value: 'dbl', label: '||', title: 'Double Barline' },
    { value: 'end', label: '|]', title: 'Final End Barline' },
    { value: 'rptend', label: ':|', title: 'Repeat End Barline' },
    { value: 'rptboth', label: ':|:', title: 'Repeat Both Barline' },
  ];

  readonly measureNumOptions: Array<{ value: MeasureNumberMode; label: string; title: string }> = [
    { value: 'system', label: 'Line 1', title: 'Measure Numbers at Start of Each Line' },
    { value: 'every', label: 'All', title: 'Measure Numbers on Every Bar' },
    { value: 'none', label: 'Off', title: 'Hide Measure Numbers' },
  ];

  readonly pageNumOptions: Array<{ value: PageNumberPosition; label: string; title: string }> = [
    { value: 'top-right', label: 'Top R', title: 'Page Number Top Right' },
    { value: 'bottom-center', label: 'Bot C', title: 'Page Number Bottom Center' },
    { value: 'bottom-right', label: 'Bot R', title: 'Page Number Bottom Right' },
    { value: 'hidden', label: 'Off', title: 'Hide Page Number' },
  ];

  readonly themeOptions: Array<{ id: 'ivory' | 'rosewood' | 'slate'; label: string }> = [
    { id: 'ivory', label: 'Ivory Manuscript' },
    { id: 'rosewood', label: 'Rosewood Night' },
    { id: 'slate', label: 'Slate Studio' },
  ];

  readonly tuningPresets = [
    { id: 'standard', shortLabel: 'Standard', fullLabel: 'Standard (E A D G B E)', midi: GUITAR_TUNING_PRESETS.at(0)!.midi },
    { id: 'drop-d', shortLabel: 'Drop D', fullLabel: 'Drop D (D A D G B E)', midi: GUITAR_TUNING_PRESETS.at(1)!.midi },
    { id: 'dadgad', shortLabel: 'DADGAD', fullLabel: 'DADGAD (D A D G A D)', midi: GUITAR_TUNING_PRESETS.at(2)!.midi },
    { id: 'open-d', shortLabel: 'Open D', fullLabel: 'Open D (D A D F# A D)', midi: GUITAR_TUNING_PRESETS.at(3)!.midi },
    { id: 'open-g', shortLabel: 'Open G', fullLabel: 'Open G (D G D G B D)', midi: GUITAR_TUNING_PRESETS.at(4)!.midi },
    { id: 'lute', shortLabel: 'Lute F#', fullLabel: 'Lute (3rd = F#3)', midi: GUITAR_TUNING_PRESETS.at(5)!.midi },
  ];

  readonly pitchHzOptions: number[] = Array.of(440, 432, 442, 415);

  readonly activeTuningId = computed(() => {
    const current = this.store.score().tuning;
    const match = this.tuningPresets.find((p) => p.midi.every((m, idx) => m === current.at(idx)));
    return match?.id ?? 'standard';
  });

  getPitchOctaveTag(step: PitchStep): string {
    const pref = this.store.preferredOctave();
    const oct = pref ?? (this.store.caret().voiceNumber === 2 ? 3 : 4);
    const alt = this.store.activeAccidental();
    const sym = alt === 2 ? '𝄪' : alt === 1 ? '♯' : alt === -2 ? '𝄫' : alt === -1 ? '♭' : '';
    return `${sym}${oct}`;
  }

  isStepOutOfGuitarRange(step: PitchStep): boolean {
    const pref = this.store.preferredOctave();
    if (pref === null) return false;
    const tuning = this.store.score().tuning;
    const minMidi = Math.min(...tuning);
    const maxMidi = Math.max(...tuning) + 20;
    const midi = pitchToMidi({ step, octave: pref, alter: this.store.activeAccidental() ?? undefined });
    return midi < minMidi || midi > maxMidi;
  }

  isCardCollapsed(id: string): boolean { return !!this.collapsedCards()[id]; }
  toggleCard(id: string): void { this.collapsedCards.update((cur) => ({ ...cur, [id]: !cur[id] })); }
  closeAllMenus(): void { this.fileMenuOpen.set(false); this.themeMenuOpen.set(false); this.audioSettingsOpen.set(false); }
  toggleLeftPanel(): void { this.leftCollapsed.update((v) => !v); }
  toggleInspectorTab(tab: Exclude<InspectorCategory, null>): void { this.activeInspectorTab.update((cur) => (cur === tab ? null : tab)); }
  toggleFileMenu(): void { const next = !this.fileMenuOpen(); this.closeAllMenus(); this.fileMenuOpen.set(next); }
  toggleThemeMenu(): void { const next = !this.themeMenuOpen(); this.closeAllMenus(); this.themeMenuOpen.set(next); }
  toggleAudioSettings(): void { const next = !this.audioSettingsOpen(); this.closeAllMenus(); this.audioSettingsOpen.set(next); }
  setTheme(next: 'ivory' | 'rosewood' | 'slate'): void { this.theme.set(next); document.documentElement.setAttribute('data-theme', next); this.themeMenuOpen.set(false); }
  togglePlayback(): void { this.audio.togglePlayback(); }
  toggleCountIn(): void { this.countInOn.update((v) => !v); }
  toggleMetronome(): void { const next = !this.metronomeOn(); this.metronomeOn.set(next); if (next) this.audio.playMetronomeClick(true); }
  updateTempo(raw: string): void { const val = Math.max(30, Math.min(240, Number(raw) || 96)); this.audio.tempoBpm.set(val); }
  setReferencePitch(hz: number): void { this.audio.referencePitchHz.set(hz); }
  selectTuningPreset(id: string): void { const preset = this.tuningPresets.find((t) => t.id === id); if (preset) this.store.setTuning(preset.midi); }
  saveProject(): void { this.fileSystem.saveProjectJson(); }

  submitCustomChord(name: string, baseFret: string, frets: string, fingers: string): void {
    this.store.createCustomChordDiagram(name, Number(baseFret) || 1, frets, fingers);
    this.customChordOpen.set(false);
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.item(0);
    if (!file) return;
    try { await this.fileSystem.openProjectJson(file); } finally { input.value = ''; }
  }

  handleExport(format: 'MEI' | 'SVG' | 'PDF'): void {
    if (format === 'MEI') this.fileSystem.exportMei();
    else if (format === 'SVG') this.fileSystem.exportSvg();
    else if (format === 'PDF') this.fileSystem.printPdf();
  }
}

