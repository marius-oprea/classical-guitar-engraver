import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ScoreStore, DurationCode } from '../../state/score.store';
import { BarlineType } from '../../engine/model/score.model';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toolbar.component.html',
  styleUrl: './toolbar.component.scss',
})
export class ToolbarComponent {
  readonly store = inject(ScoreStore);

  readonly theme = signal<'paper' | 'studio' | 'slate'>('paper');
  readonly sidebarCollapsed = signal(false);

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
    const chosen = (val === 'studio' || val === 'slate' ? val : 'paper') as 'paper' | 'studio' | 'slate';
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
}
