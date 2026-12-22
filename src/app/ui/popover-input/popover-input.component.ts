import { Component, ElementRef, ViewChild, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ScoreStore } from '../../state/score.store';

@Component({
  selector: 'app-popover-input',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (store.popoverMode(); as mode) {
      <div class="popover-backdrop" (click)="close()">
        <div class="popover-box" (click)="$event.stopPropagation()">
          <span class="popover-badge">
            {{ mode === 'fingering' ? 'Fingering / String' : 'Barre (CII / 1/2CV)' }}
          </span>
          <input
            #popoverField
            type="text"
            [(ngModel)]="value"
            [placeholder]="mode === 'fingering' ? 'e.g. 2, m, s3 or -2' : 'e.g. C2 or 1/2C5'"
            (keydown.enter)="submit()"
            (keydown.escape)="close()"
          />
        </div>
      </div>
    }
  `,
  styles: [`
    .popover-backdrop {
      position: fixed;
      inset: 0;
      z-index: 50;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: 110px;
      background: rgba(15, 23, 42, 0.12);
    }
    .popover-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #1e293b;
      color: #f8fafc;
      padding: 8px 12px;
      border-radius: 8px;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.28);
      border: 1px solid #38bdf8;
    }
    .popover-badge {
      font-size: 12px;
      font-weight: 600;
      color: #38bdf8;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    input {
      background: #0f172a;
      border: 1px solid #475569;
      color: #ffffff;
      padding: 6px 10px;
      border-radius: 4px;
      font-size: 14px;
      width: 210px;
      outline: none;
    }
    input:focus {
      border-color: #38bdf8;
    }
  `]
})
export class PopoverInputComponent {
  readonly store = inject(ScoreStore);
  value = '';

  @ViewChild('popoverField') popoverField?: ElementRef<HTMLInputElement>;

  constructor() {
    effect(() => {
      if (this.store.popoverMode()) {
        this.value = '';
        setTimeout(() => this.popoverField?.nativeElement.focus(), 10);
      }
    });
  }

  submit(): void {
    const mode = this.store.popoverMode();
    if (!this.value.trim()) {
      this.close();
      return;
    }
    if (mode === 'fingering') {
      this.store.applyFingeringPopover(this.value);
    } else if (mode === 'barre') {
      this.store.applyBarrePopover(this.value);
    }
  }

  close(): void {
    this.store.popoverMode.set(null);
  }
}