import { ChangeDetectionStrategy, Component, HostListener, inject, signal } from '@angular/core';
import { ScoreStore } from '../../state/score.store';

export type HelpTab = 'quickstart' | 'guitar' | 'shortcuts' | 'recipes' | 'workflows';

@Component({
  selector: 'app-help-manual',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './help-manual.component.html',
  styleUrl: './help-manual.component.scss',
})
export class HelpManualComponent {
  readonly store = inject(ScoreStore);
  readonly activeTab = signal<HelpTab>('quickstart');

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.store.helpOpen()) {
      event.preventDefault();
      event.stopPropagation();
      this.store.toggleHelp();
    }
  }
}
