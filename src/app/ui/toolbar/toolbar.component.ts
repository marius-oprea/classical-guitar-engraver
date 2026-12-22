import { Component, inject } from '@angular/core';
import { DurationCode, ScoreStore } from '../../state/score.store';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  template: `
    <header class="dorico-topbar no-print">
      <div class="brand">
        <span class="logo">𝄞</span>
        <strong>Classical Guitar Engraver</strong>
      </div>

      <div class="controls-group">
        <button
          class="mode-btn"
          [class.active]="store.writeMode()"
          (click)="store.toggleWriteMode()"
          title="Toggle Write Mode (Enter / Esc)">
          {{ store.writeMode() ? '✎ Write Mode' : '✋ Select Mode' }}
        </button>

        <div class="divider"></div>

        @for (d of durations; track d.code) {
          <button
            class="dur-btn"
            [class.active]="store.activeDuration() === d.code"
            (click)="store.setDuration(d.code)"
            [title]="d.label">
            {{ d.symbol }}
          </button>
        }

        <button
          class="dur-btn"
          [class.active]="store.activeDots() === 1"
          (click)="store.toggleDot()"
          title="Dotted Note (.)">
          •
        </button>

        <div class="divider"></div>

        <button class="action-btn" (click)="store.setAccidental(1)" title="Sharp (= or +)">♯</button>
        <button class="action-btn" (click)="store.setAccidental(-1)" title="Flat (-)">♭</button>
        <button class="action-btn" (click)="store.setAccidental(0)" title="Natural (0)">♮</button>

        <div class="divider"></div>

        <button class="action-btn" (click)="store.cycleVoice()" title="Switch Polyphonic Voice (V)">
          {{ store.activeVoiceLabel() }}
        </button>

        <button
          class="action-btn"
          [class.active]="store.score().showTablature"
          (click)="store.toggleTablature()"
          title="Toggle Linked 6-Line Tablature (Shift+T)">
          TAB {{ store.score().showTablature ? 'ON' : 'OFF' }}
        </button>

        <button class="action-btn" (click)="store.popoverMode.set('fingering')" title="Fingering/String Popover (Shift+F)">
          Fingering (⇧F)
        </button>

        <button class="action-btn" (click)="store.popoverMode.set('barre')" title="Barre Popover (Alt+B)">
          Barre (Alt+B)
        </button>

        <button class="action-btn" (click)="store.addMeasure()" title="Append Measure (N)">
          + Bar (N) 
        </button>
        
        <button class="action-btn" (click)="store.resetScore()" title="Reset to Blank 1-Bar Score">
          New
        </button>

        <button class="action-btn" (click)="printScore()" title="Export Vector PDF / Print">
          🖨 PDF
        </button>
      </div>
    </header>

    <div class="shortcut-strip no-print">
      <span><b>A–G</b> Note</span>
      <span><b>Shift+A–G</b> Chord</span>
      <span><b>Space</b> Rest</span>
      <span><b>Del</b> Clear</span>
      <span><b>2–7</b> Rhythm</span>
      <span><b>=/−/0</b> ♯/♭/♮</span>
      <span><b>↑/↓</b> Pitch</span>
      <span><b>⇧↑/↓</b> Octave</span>
      <span><b>V</b> Voice</span>
      <span><b>⇧F</b> Finger</span>
      <span><b>Alt+B</b> Barre</span>
      <span><b>Ctrl+Z</b> Undo</span>
    </div>

    <div class="metadata-bar no-print">
      <label>Title:
        <input
          type="text"
          [value]="store.score().title"
          (change)="onMetaChange($event, 'title')"
        />
      </label>
      <label>Composer:
        <input
          type="text"
          [value]="store.score().composer"
          (change)="onMetaChange($event, 'composer')"
        />
      </label>
      <button class="action-btn" (click)="store.toggleSlurToNext()" title="Hammer-on / Pull-off Slur (Shift+L)">Slur (⇧L)</button>
      <button class="action-btn" (click)="store.toggleHarmonic()" title="Natural Harmonic Diamond (H)">Harmonic (H)</button>
      <button class="action-btn" (click)="store.popoverMode.set('meter')" title="Time Signature (Shift+M)">Meter (⇧M)</button>
      <button class="action-btn" (click)="store.popoverMode.set('key')" title="Key Signature (Shift+K)">Key (⇧K)</button>
      <button class="action-btn" (click)="store.popoverMode.set('dynamic')" title="Dynamic (Shift+D)">Dyn (⇧D)</button>
    </div>

    <footer class="dorico-statusbar no-print">
      @if (store.selectedSummary(); as info) {
        <span>Bar <b>{{ info.measureNumber }}</b></span>
        <span>Voice <b>V{{ info.voiceNumber }}</b></span>
        <span>Selection: <b>{{ info.pitchLabel }}</b></span>
        @if (!info.isRest) {
          <span>String <b>②→⑥: {{ info.string }}</b></span>
          <span>Fret <b>{{ info.fret }}</b></span>
          @if (info.lhFinger !== undefined) {
            <span>LH: <b>{{ info.lhFinger }}</b></span>
          }
          @if (info.rhFinger) {
            <span>RH: <b>{{ info.rhFinger }}</b></span>
          }
        }
      }
    </footer>
  `,
  styles: [`
    * {
      box-sizing: border-box;
    }
    .dorico-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 8px 16px;
      background: #0f172a;
      color: #f8fafc;
      border-bottom: 1px solid #1e293b;
      width: 100%;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
    }
    .logo {
      font-size: 20px;
      color: #38bdf8;
    }
    .controls-group {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }
    .divider {
      width: 1px;
      height: 20px;
      background: #334155;
      margin: 0 4px;
    }
    button {
      background: #1e293b;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 5px;
      padding: 5px 10px;
      font-size: 12px;
      cursor: pointer;
      transition: all 0.12s ease;
    }
    button:hover {
      background: #334155;
    }
    button.active {
      background: #0284c7;
      border-color: #38bdf8;
      color: #ffffff;
      font-weight: 600;
    }
    .dur-btn {
      font-size: 15px;
      padding: 3px 9px;
    }
    .shortcut-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      padding: 5px 16px;
      background: #1e293b;
      color: #94a3b8;
      font-size: 11px;
    }
    .shortcut-strip b {
      color: #e2e8f0;
    }
    .metadata-bar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      padding: 6px 16px;
      background: #f1f5f9;
      border-bottom: 1px solid #cbd5e1;
      font-size: 12px;
      color: #334155;
    }
    .metadata-bar input {
      background: #ffffff;
      border: 1px solid #94a3b8;
      border-radius: 4px;
      padding: 4px 8px;
      font-size: 12px;
      color: #0f172a;
      margin-left: 4px;
    }
    .dorico-statusbar {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      z-index: 40;
      display: flex;
      gap: 20px;
      padding: 6px 16px;
      background: #0f172a;
      color: #94a3b8;
      font-size: 12px;
      border-top: 1px solid #334155;
    }
    .dorico-statusbar b {
      color: #38bdf8;
    }
    @media print {
      .no-print {
        display: none !important;
      }
    }
  `]
})
export class ToolbarComponent {
  readonly store = inject(ScoreStore);

  readonly durations: Array<{ code: DurationCode; symbol: string; label: string }> = [
    { code: '1', symbol: '𝅝', label: 'Whole Note (7)' },
    { code: '2', symbol: '𝅗𝅥', label: 'Half Note (6)' },
    { code: '4', symbol: '♩', label: 'Quarter Note (5)' },
    { code: '8', symbol: '♪', label: 'Eighth Note (4)' },
    { code: '16', symbol: '𝅘𝅥𝅯', label: '16th Note (3)' },
    { code: '32', symbol: '𝅘𝅥𝅰', label: '32nd Note (2)' },
  ];

  onMetaChange(event: Event, field: 'title' | 'composer'): void {
    const val = (event.target as HTMLInputElement).value;
    const s = this.store.score();
    this.store.updateMetadata(
      field === 'title' ? val : s.title,
      field === 'composer' ? val : s.composer
    );
  }

  printScore(): void {
    window.print();
  }
}

