import { Component, inject } from '@angular/core';
import { ScoreStore, DurationCode } from '../../state/score.store';
import { BarlineType } from '../../engine/model/score.model';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  templateUrl: './toolbar.component.html',
  styleUrl: './toolbar.component.scss',
})
export class ToolbarComponent {
  readonly store = inject(ScoreStore);

  readonly pitchSteps: Array<'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'> = [
    'C', 'D', 'E', 'F', 'G', 'A', 'B'
  ];

  readonly durations: Array<{ code: DurationCode; label: string; glyph: string; keyHint: string }> = [
    { code: '1', label: 'Whole Note', glyph: '𝅝', keyHint: '7' },
    { code: '2', label: 'Half Note', glyph: '𝅗𝅥', keyHint: '6' },
    { code: '4', label: 'Quarter Note', glyph: '𝅘𝅥', keyHint: '5' },
    { code: '8', label: 'Eighth Note', glyph: '𝅘𝅥𝅮', keyHint: '4' },
    { code: '16', label: '16th Note', glyph: '𝅘𝅥𝅯', keyHint: '3' },
    { code: '32', label: '32nd Note', glyph: '𝅘𝅥𝅰', keyHint: '2' },
  ];

  onOctaveSelect(val: string): void {
    this.store.setPreferredOctave(val === 'auto' ? null : Number(val));
  }

  onBarlineSelect(val: string): void {
    this.store.setRightBarline(val as BarlineType);
  }

  onNoteStringSelect(val: string): void {
    if (!val) return;
    this.store.applyFingeringPopover(val);
  }
}
