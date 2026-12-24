import { ChangeDetectionStrategy, Component, ElementRef, ViewChild, effect, inject } from '@angular/core';
import { PopoverMode, ScoreStore } from '../../state/score.store';

@Component({
  selector: 'app-popover-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './popover-input.component.html',
  styleUrl: './popover-input.component.scss',
})
export class PopoverInputComponent {
  readonly store = inject(ScoreStore);

  @ViewChild('popInput') set inputRef(el: ElementRef<HTMLInputElement> | undefined) {
    if (el) setTimeout(() => el.nativeElement.focus(), 0);
  }

  constructor() {
    effect(() => {
      this.store.popoverMode();
    });
  }

  titleFor(mode: Exclude<PopoverMode, null>): string {
    switch (mode) {
      case 'fingering': return 'Fingering & String Assignment';
      case 'barre': return 'Fret Barre Bracket';
      case 'meter': return 'Time Signature';
      case 'key': return 'Key Signature';
      case 'dynamic': return 'Dynamic Marking';
    }
  }

  placeholderFor(mode: Exclude<PopoverMode, null>): string {
    switch (mode) {
      case 'fingering': return 'e.g. 1, i, s2 or -2';
      case 'barre': return 'e.g. V, 4 or 1/2 VII, 2';
      case 'meter': return 'e.g. 3/4, 4/4, 6/8';
      case 'key': return 'e.g. G, D, A, E, F, Bb, Eb';
      case 'dynamic': return 'e.g. pp, p, mp, mf, f, ff';
    }
  }

  hintFor(mode: Exclude<PopoverMode, null>): string {
    switch (mode) {
      case 'fingering': return 'LH: 0–4 (prefix - for guide slide) · RH: p i m a c · String: s1–s6';
      case 'barre': return 'Format: [1/2] <Fret Roman/Number>, <Span Beats>';
      case 'meter': return 'Enter beats/beat-unit (2/4, 3/4, 4/4, 6/8, 9/8, 12/8)';
      case 'key': return 'Major/relative key name (C, G, D, A, E, B, F, Bb, Eb, Ab)';
      case 'dynamic': return 'Standard Italian dynamic or custom expression text';
    }
  }

  submit(raw: string): void {
    const mode = this.store.popoverMode();
    if (!mode) return;
    if (mode === 'fingering') this.store.applyFingeringPopover(raw);
    else if (mode === 'barre') this.store.applyBarrePopover(raw);
    else if (mode === 'meter') this.store.applyMeterPopover(raw);
    else if (mode === 'key') this.store.applyKeyPopover(raw);
    else if (mode === 'dynamic') this.store.applyDynamicPopover(raw);
  }

  close(): void {
    this.store.popoverMode.set(null);
  }
}
