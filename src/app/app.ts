import { Component, HostListener, inject } from '@angular/core';
import { ScoreStore, DurationCode } from './state/score.store';
import { ToolbarComponent } from './ui/toolbar/toolbar.component';
import { ScoreCanvasComponent } from './ui/score-canvas/score-canvas.component';
import { PopoverInputComponent } from './ui/popover-input/popover-input.component';
import { Pitch } from './engine/model/score.model';
import { HelpManualComponent } from './ui/help-manual/help-manual.component';


@Component({
  selector: 'app-root',
  standalone: true,
  imports: [ToolbarComponent, ScoreCanvasComponent, PopoverInputComponent, HelpManualComponent],
  template: `
    <app-toolbar />
    <app-score-canvas />
    <app-popover-input />
    <app-help-manual />
  `,
  styles: [`
    :host {
      display: block;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    }
  `]
})
export class App {
  readonly store = inject(ScoreStore);

  @HostListener('window:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'F1') {
      event.preventDefault();
      this.store.toggleHelp();
      return;
    }
    if (event.key === 'Escape' && this.store.helpOpen()) {
      event.preventDefault();
      this.store.helpOpen.set(false);
      return;
    }

    const tag = (event.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || this.store.popoverMode()) {
      return;
    }

    const key = event.key;

    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'z') {
      event.preventDefault();
      event.shiftKey ? this.store.redo() : this.store.undo();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'y') {
      event.preventDefault();
      this.store.redo();
      return;
    }

    if (event.shiftKey && key.toUpperCase() === 'F') {
      event.preventDefault();
      this.store.popoverMode.set('fingering');
      return;
    }
    if (event.altKey && key.toUpperCase() === 'B') {
      event.preventDefault();
      this.store.popoverMode.set('barre');
      return;
    }
    if (event.shiftKey && key.toUpperCase() === 'M') {
      event.preventDefault();
      this.store.popoverMode.set('meter');
      return;
    }
    if (event.shiftKey && key.toUpperCase() === 'K') {
      event.preventDefault();
      this.store.popoverMode.set('key');
      return;
    }
    if (event.shiftKey && key.toUpperCase() === 'D') {
      event.preventDefault();
      this.store.popoverMode.set('dynamic');
      return;
    }
    if (key.toLowerCase() === 'l' && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      this.store.toggleSlurToNext();
      return;
    }
    if (event.shiftKey && key.toUpperCase() === 'T') {
      event.preventDefault();
      this.store.toggleTablature();
      return;
    }
    if (key.toLowerCase() === 'h' && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      this.store.toggleHarmonic();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && (key === 'Backspace' || key === 'Delete')) {
      event.preventDefault();
      this.store.deleteCurrentMeasure();
      return;
    }

    if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      this.store.deleteSelected(key === 'Backspace');
      return;
    }

     if (key === 'Insert' && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      this.store.insertMeasureBefore();
      return;
    }

    if (!event.ctrlKey && !event.altKey && key.toLowerCase() === 'n') {
      event.preventDefault();
      if (event.shiftKey) {
        this.store.insertMeasureBefore();
      } else {
        this.store.insertMeasureAfter();
      }
      return;
    }


    if (event.altKey && ['2', '3', '4', '5'].includes(key)) {
      event.preventDefault();
      this.store.setPreferredOctave(Number(key));
      return;
    }
    if (event.altKey && key === '0') {
      event.preventDefault();
      this.store.setPreferredOctave(null);
      return;
    }

    if (key === '=' || key === '+') {
      event.preventDefault();
      this.store.setAccidental(1);
      return;
    }
    if (key === '-') {
      event.preventDefault();
      this.store.setAccidental(-1);
      return;
    }
    if (key === '0') {
      event.preventDefault();
      this.store.setAccidental(0);
      return;
    }

    if (key === 'Enter' || key === 'Escape') {
      event.preventDefault();
      this.store.toggleWriteMode();
      return;
    }

    if (key === 'ArrowRight') {
      event.preventDefault();
      this.store.moveCaret(1);
      return;
    }
    if (key === 'ArrowLeft') {
      event.preventDefault();
      this.store.moveCaret(-1);
      return;
    }
    if (key === 'ArrowUp') {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) this.store.shiftSelectedString(-1);
      else if (event.shiftKey) this.store.transposeSelected('octaveUp');
      else if (event.altKey) this.store.transposeSelected('sharp');
      else this.store.transposeSelected('up');
      return;
    }
    if (key === 'ArrowDown') {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) this.store.shiftSelectedString(1);
      else if (event.shiftKey) this.store.transposeSelected('octaveDown');
      else if (event.altKey) this.store.transposeSelected('flat');
      else this.store.transposeSelected('down');
      return;
    }


    const durMap: Record<string, DurationCode> = {
      '2': '32',
      '3': '16',
      '4': '8',
      '5': '4',
      '6': '2',
      '7': '1',
    };
    if (!event.ctrlKey && !event.altKey && durMap[key]) {
      event.preventDefault();
      this.store.setDuration(durMap[key]);
      return;
    }

    if (key === '.') {
      event.preventDefault();
      this.store.toggleDot();
      return;
    }

    if (key.toLowerCase() === 'v') {
      event.preventDefault();
      this.store.cycleVoice();
      return;
    }

    if (key.toLowerCase() === 'n' && !event.ctrlKey) {
      event.preventDefault();
      this.store.addMeasure();
      return;
    }

    if (this.store.writeMode()) {
      if (key === ' ') {
        event.preventDefault();
        this.store.insertRest();
        return;
      }

      const upper = key.toUpperCase();
      if (['A', 'B', 'C', 'D', 'E', 'F', 'G'].includes(upper) && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        this.store.insertPitch(upper as Pitch['step'], event.shiftKey);
        return;
      }
    }
  }
}
