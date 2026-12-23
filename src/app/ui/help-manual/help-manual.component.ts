import { Component, inject, signal } from '@angular/core';
import { ScoreStore } from '../../state/score.store';

type GuideTab = 'quickstart' | 'notation' | 'shortcuts' | 'recipes';

@Component({
  selector: 'app-help-manual',
  standalone: true,
  templateUrl: './help-manual.component.html',
  styleUrl: './help-manual.component.scss',
})
export class HelpManualComponent {
  readonly store = inject(ScoreStore);
  readonly tab = signal<GuideTab>('quickstart');
}
