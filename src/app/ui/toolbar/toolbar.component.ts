import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ScoreStore, DurationCode } from '../../state/score.store';
import { FileSystemService } from '../../state/file-system.service';
import { AudioPlaybackService } from '../../engine/audio-playback.service';
import { GUITAR_TUNING_PRESETS } from '../../engine/guitar/fretboard.util';
import {
  ArticulationType,
  BarlineType,
  GuitarString,
  MeasureNumberMode,
  OrnamentType,
  PageNumberPosition,
} from '../../engine/model/score.model';

export type AccordionSection =
  | 'rhythm'
  | 'pitch'
  | 'voice'
  | 'techniques'
  | 'articulations'
  | 'measures'
  | 'page'
  | 'tuning';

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

  readonly theme = signal<'ivory' | 'rosewood' | 'slate'>('ivory');
  readonly leftCollapsed = signal(false);
  readonly rightCollapsed = signal(false);
  readonly fileMenuOpen = signal(false);
  readonly themeMenuOpen = signal(false);
  readonly audioSettingsOpen = signal(false);

  readonly openSections = signal<Record<AccordionSection, boolean>>({
    rhythm: true,
    pitch: true,
    voice: true,
    techniques: true,
    articulations: true,
    measures: true,
    page: true,
    tuning: true,
  });

  readonly isPlaying = this.audio.isPlaying;
  readonly tempoBpm = this.audio.tempoBpm;
  readonly metronomeOn = this.audio.metronomeOn;
  readonly referencePitchHz = this.audio.referencePitchHz;

  readonly durations: Array<{ code: DurationCode; label: string; shortcut: string }> = [
    { code: '1', label: 'Whole', shortcut: '7' },
    { code: '2', label: 'Half', shortcut: '6' },
    { code: '4', label: 'Quarter', shortcut: '5' },
    { code: '8', label: 'Eighth', shortcut: '4' },
    { code: '16', label: '16th', shortcut: '3' },
    { code: '32', label: '32nd', shortcut: '2' },
  ];

  readonly pitchSteps: Array<'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'> = [
    'C', 'D', 'E', 'F', 'G', 'A', 'B',
  ];

  readonly octaveOptions: Array<{ value: number | null; label: string; title: string }> = [
    { value: null, label: 'Auto', title: 'Auto Nearest Octave (Alt+0)' },
    { value: 2, label: 'Oct 2', title: 'Low Bass E2–B2 (Alt+2)' },
    { value: 3, label: 'Oct 3', title: 'Mid-Low C3–B3 (Alt+3)' },
    { value: 4, label: 'Oct 4', title: 'Mid-High C4–B4 (Alt+4)' },
    { value: 5, label: 'Oct 5', title: 'High C5–C6 (Alt+5)' },
  ];
  readonly stringMarks: Array<{ num: GuitarString; badge: string; note: string }> = [
    { num: 1, badge: '①', note: 'E4' },
    { num: 2, badge: '②', note: 'B3' },
    { num: 3, badge: '③', note: 'G3' },
    { num: 4, badge: '④', note: 'D3' },
    { num: 5, badge: '⑤', note: 'A2' },
    { num: 6, badge: '⑥', note: 'E2' },
  ];

  readonly articulations: Array<{ code: ArticulationType; label: string; title: string }> = [
    { code: 'stacc', label: 'Stacc (.)', title: 'Staccato' },
    { code: 'acc', label: 'Accent (>)', title: 'Accent' },
    { code: 'ten', label: 'Tenuto (—)', title: 'Tenuto' },
    { code: 'marc', label: 'Marcato (^)', title: 'Marcato' },
  ];

  readonly ornaments: Array<{ code: OrnamentType; label: string }> = [
    { code: 'trill', label: 'Trill (tr)' },
    { code: 'mordent', label: 'Mordent' },
    { code: 'turn', label: 'Turn' },
  ];

  readonly guitarTexts = ['rasg.', 'tamb.', 'Golpe', 'pizz.', 'pont.', 'tasto'];
  readonly tempoPresets = ['Adagio', 'Andante', 'Moderato', 'Allegro', 'Rit.', 'A tempo'];

  readonly barlineOptions: Array<{ value: BarlineType; label: string; title: string }> = [
    { value: 'single', label: '|', title: 'Single Barline' },
    { value: 'dbl', label: '||', title: 'Double Barline' },
    { value: 'end', label: '|]', title: 'Final End Barline' },
    { value: 'rptend', label: ':|', title: 'Repeat End Barline' },
    { value: 'rptboth', label: ':|:', title: 'Repeat Both Barline' },
  ];

  readonly measureNumOptions: Array<{ value: MeasureNumberMode; label: string }> = [
    { value: 'system', label: 'Line Start' },
    { value: 'every', label: 'Every Bar' },
    { value: 'none', label: 'None' },
  ];

  readonly pageNumOptions: Array<{ value: PageNumberPosition; label: string }> = [
    { value: 'top-right', label: 'Top Right' },
    { value: 'bottom-center', label: 'Bottom Ctr' },
    { value: 'bottom-right', label: 'Bottom Rt' },
    { value: 'hidden', label: 'Hidden' },
  ];

  readonly themeOptions: Array<{ id: 'ivory' | 'rosewood' | 'slate'; label: string }> = [
    { id: 'ivory', label: 'Ivory Manuscript' },
    { id: 'rosewood', label: 'Rosewood Night' },
    { id: 'slate', label: 'Slate Studio' },
  ];

  readonly tuningPresets = [
    { id: 'standard', shortLabel: 'Standard', fullLabel: 'Standard (E A D G B E)', midi: GUITAR_TUNING_PRESETS[0].midi },
    { id: 'drop-d', shortLabel: 'Drop D', fullLabel: 'Drop D (D A D G B E)', midi: GUITAR_TUNING_PRESETS[1].midi },
    { id: 'dadgad', shortLabel: 'DADGAD', fullLabel: 'DADGAD (D A D G A D)', midi: GUITAR_TUNING_PRESETS[2].midi },
    { id: 'open-d', shortLabel: 'Open D', fullLabel: 'Open D (D A D F# A D)', midi: GUITAR_TUNING_PRESETS[3].midi },
    { id: 'open-g', shortLabel: 'Open G', fullLabel: 'Open G (D G D G B D)', midi: GUITAR_TUNING_PRESETS[4].midi },
    { id: 'lute', shortLabel: 'Lute F#', fullLabel: 'Lute (3rd = F#3)', midi: GUITAR_TUNING_PRESETS[5].midi },
  ];

  readonly pitchHzOptions: number[] = Array.of(440, 432, 442, 415);

  readonly activeTuningId = computed(() => {
    const current = this.store.score().tuning;
    const match = this.tuningPresets.find((p) => p.midi.every((m, idx) => m === current[idx]));
    return match?.id ?? 'standard';
  });

  closeAllMenus(): void {
    this.fileMenuOpen.set(false);
    this.themeMenuOpen.set(false);
    this.audioSettingsOpen.set(false);
  }

  toggleLeftPanel(): void { this.leftCollapsed.update((v) => !v); }
  toggleRightPanel(): void { this.rightCollapsed.update((v) => !v); }
  toggleFileMenu(): void { const next = !this.fileMenuOpen(); this.closeAllMenus(); this.fileMenuOpen.set(next); }
  toggleThemeMenu(): void { const next = !this.themeMenuOpen(); this.closeAllMenus(); this.themeMenuOpen.set(next); }
  toggleAudioSettings(): void { const next = !this.audioSettingsOpen(); this.closeAllMenus(); this.audioSettingsOpen.set(next); }

  toggleSection(section: AccordionSection): void {
    this.openSections.update((prev) => ({ ...prev, [section]: !prev[section] }));
  }

  setTheme(next: 'ivory' | 'rosewood' | 'slate'): void {
    this.theme.set(next);
    document.documentElement.setAttribute('data-theme', next);
    this.themeMenuOpen.set(false);
  }

  togglePlayback(): void { this.audio.togglePlayback(); }
  toggleMetronome(): void { this.audio.metronomeOn.update((v) => !v); }
  updateTempo(raw: string): void {
    const val = Math.max(30, Math.min(240, Number(raw) || 96));
    this.audio.tempoBpm.set(val);
  }
  setReferencePitch(hz: number): void { this.audio.referencePitchHz.set(hz); }
  selectTuningPreset(id: string): void {
    const preset = this.tuningPresets.find((t) => t.id === id);
    if (preset) this.store.setTuning(preset.midi);
  }
  saveProject(): void { this.fileSystem.saveProjectJson(); }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try { await this.fileSystem.openProjectJson(file); } finally { input.value = ''; }
  }

  handleExport(format: 'MEI' | 'SVG' | 'PDF'): void {
    if (format === 'MEI') this.fileSystem.exportMei();
    else if (format === 'SVG') this.fileSystem.exportSvg();
    else if (format === 'PDF') this.fileSystem.printPdf();
  }
}
