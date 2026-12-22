import { Component, ElementRef, ViewChild, effect, inject } from '@angular/core';
import { ScoreStore } from '../../state/score.store';

@Component({
  selector: 'app-popover-input',
  standalone: true,
  template: `
    @if (store.popoverMode(); as mode) {
      <div class="popover-backdrop" (click)="close()">
        <div class="popover-box" (click)="$event.stopPropagation()">
          <span class="badge">
            @switch (mode) {
              @case ('fingering') { 🖐 Fingering / String }
              @case ('barre') { 🎸 Barre (C / 1/2C) }
              @case ('meter') { ⏱ Time Signature }
              @case ('key') { 🎼 Key Signature }
              @case ('dynamic') { 🔊 Dynamic }
            }
          </span>
          <input
            #popoverField
            type="text"
            [placeholder]="getPlaceholder(mode)"
            (keydown.enter)="submit(popoverField.value)"
            (keydown.escape)="close()"
          />
          <button (click)="submit(popoverField.value)">Apply</button>
        </div>
      </div>
    }
  `,
  styles: [`
    .popover-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 100;
    }
    .popover-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #0f172a;
      color: #f8fafc;
      padding: 10px 14px;
      border-radius: 8px;
      border: 2px solid #38bdf8;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
    }
    .badge {
      font-size: 12px;
      font-weight: 600;
      color: #38bdf8;
      white-space: nowrap;
    }
    input {
      background: #1e293b;
      color: #ffffff;
      border: 1px solid #475569;
      border-radius: 4px;
      padding: 6px 10px;
      font-size: 14px;
      width: 210px;
      outline: none;
    }
    input:focus {
      border-color: #38bdf8;
    }
    button {
      background: #0284c7;
      color: #ffffff;
      border: none;
      border-radius: 4px;
      padding: 6px 12px;
      font-weight: 600;
      cursor: pointer;
    }
  `]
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
