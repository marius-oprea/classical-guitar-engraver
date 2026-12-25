import { Component, HostListener, inject, signal } from '@angular/core';
import { ScoreStore } from '../../state/score.store';

export type HelpTab = 'quickstart' | 'guitar' | 'shortcuts' | 'export';

@Component({
  selector: 'app-help-manual',
  standalone: true,
  templateUrl: './help-manual.component.html',
  styleUrl: './help-manual.component.scss',
})
export class HelpManualComponent {
  readonly store = inject(ScoreStore);
  readonly activeTab = signal<HelpTab>('quickstart');

  @HostListener('window:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && this.store.helpOpen()) {
      e.preventDefault();
      e.stopPropagation();
      this.store.toggleHelp();
    }
  }
}
