import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ScoreStore } from '../../state/score.store';

export type HelpTab = 'quickstart' | 'guitar' | 'shortcuts' | 'examples';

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
}
