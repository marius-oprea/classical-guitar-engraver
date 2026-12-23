import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { ScoreStore, DurationCode } from '../../state/score.store';
import { BarlineType } from '../../engine/model/score.model';
import { FileSystemService } from '../../state/file-system.service';
import { GUITAR_TUNING_PRESETS } from '../../engine/guitar/fretboard.util';
import { AudioPlaybackService } from '../../engine/audio-playback.service';

export interface MockDialogState {
  title: string;
  subtitle: string;
  details: string[];
  primaryLabel: string;
}

@Component({
  selector: 'app-toolbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toolbar.component.html',
  styleUrl: './toolbar.component.scss',
})
export class ToolbarComponent {
  readonly store = inject(ScoreStore);

  readonly theme = signal<'ivory' | 'rosewood' | 'slate'>('ivory');
  readonly sidebarCollapsed = signal(false);

  // v1.0 Playback, Metronome, Tuning & Pitch Reference GUI State
  readonly mockDialog = signal<MockDialogState | null>(null);

  readonly durations: Array<{ code: DurationCode; label: string; glyph: string; shortcut: string }> = [
    { code: '32', label: '32nd', glyph: '𝅘𝅥𝅰', shortcut: '2' },
    { code: '16', label: '16th', glyph: '𝅘𝅥𝅯', shortcut: '3' },
    { code: '8', label: 'Eighth', glyph: '𝅘𝅥𝅮', shortcut: '4' },
    { code: '4', label: 'Quarter', glyph: '𝅘𝅥', shortcut: '5' },
    { code: '2', label: 'Half', glyph: '𝅗𝅥', shortcut: '6' },
    { code: '1', label: 'Whole', glyph: '𝅝', shortcut: '7' },
  ];

  readonly pitchSteps: Array<'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'> = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  setTheme(val: string): void {
    const chosen = (val === 'rosewood' || val === 'slate' ? val : 'ivory') as 'ivory' | 'rosewood' | 'slate';
    this.theme.set(chosen);
    document.body.setAttribute('data-theme', chosen);
  }

  onOctaveSelect(val: string): void {
    const parsed = Number(val);
    this.store.setPreferredOctave(parsed === 0 ? null : parsed);
  }

  onBarlineSelect(val: string): void {
    this.store.setRightBarline(val as BarlineType);
  }

  onNoteStringSelect(val: string): void {
    if (!val) return;
    this.store.applyFingeringPopover(val);
  }

  readonly tuningPresets = GUITAR_TUNING_PRESETS;

  readonly activeTuningId = computed(() => {
    const current = this.store.score().tuning;
    const match = this.tuningPresets.find((p) => p.midi.every((m, idx) => m === current[idx]));
    return match?.id ?? 'standard';
  });

  onTuningSelect(id: string): void {
    const preset = this.tuningPresets.find((t) => t.id === id);
    if (!preset) return;
    this.store.setTuning(preset.midi);
  }


  openSaveMock(): void {
    this.mockDialog.set({
      title: 'Save Project (.guitar.json)',
      subtitle: `File: ${this.store.score().title || 'Untitled'}.guitar.json`,
      details: [
        'Preserves full score AST, fingerings, editorial string marks, barres, slurs, barlines, and 2-guitar duet staves.',
        'Includes automatic browser session recovery across refreshes.',
      ],
      primaryLabel: 'Download .guitar.json (Mock)',
    });
  }

  openLoadMock(): void {
    this.mockDialog.set({
      title: 'Open Project (.guitar.json)',
      subtitle: 'Restore a previously saved Classical Guitar Engraver score',
      details: [
        'Validates JSON schema and loads all measures, voices, tuning, and metadata into the editor.',
      ],
      primaryLabel: 'Browse Local File (Mock)',
    });
  }

  openExportMock(format: 'MEI' | 'SVG' | 'PDF'): void {
    const descriptions: Record<'MEI' | 'SVG' | 'PDF', string[]> = {
      MEI: [
        'Exports standard MEI 5.0 XML (<staffDef>, <tabGrp>, <fing>, <slur>, <dir>) compatible with Verovio, MuseScore, and academic archives.',
      ],
      SVG: [
        'Exports crisp, resolution-independent vector sheet music (.svg) rendered with Bravura SMuFL glyphs.',
      ],
      PDF: [
        'Formats A4 multi-page print layout with clean margins and triggers browser print-to-PDF.',
      ],
    };
    this.mockDialog.set({
      title: `Export Sheet Music (${format})`,
      subtitle: `${this.store.score().title || 'Untitled'} — ${this.store.score().composer || 'Unknown Composer'}`,
      details: descriptions[format],
      primaryLabel: `Export ${format} (Mock)`,
    });
  }

  closeMockDialog(): void {
    this.mockDialog.set(null);
  }

  readonly mobileMenuOpen = signal(false);

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  readonly fileSystem = inject(FileSystemService);

  saveProject(): void {
    this.fileSystem.saveProjectJson();
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await this.fileSystem.openProjectJson(file);
    } finally {
      input.value = '';
    }
  }

  handleExport(format: 'MEI' | 'SVG' | 'PDF'): void {
    if (format === 'MEI') this.fileSystem.exportMei();
    else if (format === 'SVG') this.fileSystem.exportSvg();
    else if (format === 'PDF') this.fileSystem.printPdf();
  }

  readonly audio = inject(AudioPlaybackService);
  readonly isPlaying = this.audio.isPlaying;
  readonly tempoBpm = this.audio.tempoBpm;
  readonly metronomeOn = this.audio.metronomeOn;
  readonly referencePitchHz = this.audio.referencePitchHz;

  togglePlayback(): void {
    this.audio.togglePlayback();
  }

  toggleMetronome(): void {
    this.audio.metronomeOn.update((v) => !v);
  }

  updateTempo(raw: string): void {
    const val = Math.max(30, Math.min(240, Number(raw) || 96));
    this.audio.tempoBpm.set(val);
  }

  setReferencePitch(raw: string): void {
    const hz = Number(raw) || 440;
    this.audio.referencePitchHz.set(hz);
  }

}
