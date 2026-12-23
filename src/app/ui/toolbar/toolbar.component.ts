import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ScoreStore, DurationCode } from '../../state/score.store';
import { BarlineType } from '../../engine/model/score.model';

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
  readonly isPlaying = signal(false);
  readonly metronomeOn = signal(false);
  readonly tempoBpm = signal(96);
  readonly referencePitchHz = signal<440 | 432 | 442 | 415>(440);
  readonly activeTuningId = signal('standard');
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

  readonly tuningPresets: Array<{ id: string; label: string; notes: string }> = [
    { id: 'standard', label: 'Standard (E A D G B E)', notes: '6:E2  5:A2  4:D3  3:G3  2:B3  1:E4' },
    { id: 'drop-d', label: 'Drop D (D A D G B E)', notes: '6:D2  5:A2  4:D3  3:G3  2:B3  1:E4' },
    { id: 'dadgad', label: 'DADGAD (D A D G A D)', notes: '6:D2  5:A2  4:D3  3:G3  2:A3  1:D4' },
    { id: 'open-d', label: 'Open D (D A D F♯ A D)', notes: '6:D2  5:A2  4:D3  3:F♯3 2:A3  1:D4' },
    { id: 'open-g', label: 'Open G (D G D G B D)', notes: '6:D2  5:G2  4:D3  3:G3  2:B3  1:D4' },
    { id: 'lute-fsharp', label: 'Lute Tuning (3rd = F♯)', notes: '6:E2  5:A2  4:D3  3:F♯3 2:B3  1:E4' },
  ];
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

  togglePlayback(): void {
    const next = !this.isPlaying();
    this.isPlaying.set(next);
    if (next) {
      this.mockDialog.set({
        title: 'Audio Playback Preview',
        subtitle: `Tempo: ${this.tempoBpm()} BPM • Reference: A4 = ${this.referencePitchHz()} Hz • Metronome: ${this.metronomeOn() ? 'ON' : 'OFF'}`,
        details: [
          'Synthesizes classical nylon-string guitar voices (V1 Melody + V2 Bass) with live cursor tracking.',
          'Full WebAudio engine will connect directly to this transport control.',
        ],
        primaryLabel: 'Continue',
      });
    }
  }

  toggleMetronome(): void {
    this.metronomeOn.update((v) => !v);
  }

  updateTempo(val: string): void {
    const parsed = Math.min(240, Math.max(30, Number(val) || 96));
    this.tempoBpm.set(parsed);
  }

  setReferencePitch(val: string): void {
    const hz = Number(val) as 440 | 432 | 442 | 415;
    this.referencePitchHz.set(hz);
  }

  onTuningSelect(id: string): void {
    this.activeTuningId.set(id);
    const preset = this.tuningPresets.find((t) => t.id === id) ?? this.tuningPresets[0];
    this.mockDialog.set({
      title: `Guitar Scordatura: ${preset.label}`,
      subtitle: preset.notes,
      details: [
        'Recalculates all 6-string TAB fret positions and playable guitar range limits for this tuning.',
        'Ready to wire into fretboard.util.ts scordatura presets.',
      ],
      primaryLabel: 'Apply Tuning Preview',
    });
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

}
