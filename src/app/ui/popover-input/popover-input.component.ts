import { Component, ElementRef, ViewChild, effect, inject } from '@angular/core';
import { ScoreStore } from '../../state/score.store';

@Component({
  selector: 'app-popover-input',
  standalone: true,
  templateUrl: './popover-input.component.html',
  styleUrl: './popover-input.component.scss',
})
export class PopoverInputComponent {
  readonly store = inject(ScoreStore);
  @ViewChild('popoverField') popoverField?: ElementRef<HTMLInputElement>;

  constructor() {
    effect(() => {
      if (this.store.popoverMode()) {
        setTimeout(() => this.popoverField?.nativeElement.focus(), 10);
      }
    });
  }

  getPlaceholder(mode: string): string {
    switch (mode) {
      case 'fingering': return 'e.g. 1, i, s2 or -2';
      case 'barre': return 'e.g. C2, 1/2C5 (or empty to clear)';
      case 'meter': return 'e.g. 3/4, 4/4, 6/8';
      case 'key': return 'e.g. C, G, D, Am, Em';
      case 'dynamic': return 'e.g. pp, p, mp, mf, f, ff';
      default: return '';
    }
  }

  submit(val: string): void {
    const mode = this.store.popoverMode();
    if (mode === 'fingering') this.store.applyFingeringPopover(val);
    else if (mode === 'barre') this.store.applyBarrePopover(val);
    else if (mode === 'meter') this.store.applyMeterPopover(val);
    else if (mode === 'key') this.store.applyKeyPopover(val);
    else if (mode === 'dynamic') this.store.applyDynamicPopover(val);
  }

  close(): void {
    this.store.popoverMode.set(null);
  }
}
