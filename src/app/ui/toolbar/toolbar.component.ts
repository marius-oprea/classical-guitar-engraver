import { Component, inject } from '@angular/core';
import { ScoreStore, DurationCode } from '../../state/score.store';
import { BarlineType } from '../../engine/model/score.model';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  template: `
    <header class="dorico-toolbar">
      <div class="group">
        <button
          class="mode-btn"
          [class.active]="store.writeMode()"
          (click)="store.toggleWriteMode()"
          title="Toggle Write / Select Mode (Enter or Esc)"
        >
          {{ store.writeMode() ? '✎ Write Mode' : '↖ Select Mode' }}
        </button>

        <button class="icon-btn" (click)="store.undo()" title="Undo (Ctrl+Z)">↶</button>
        <button class="icon-btn" (click)="store.redo()" title="Redo (Ctrl+Y)">↷</button>
      </div>

      <div class="divider"></div>

      <div class="group" aria-label="Pitch Entry">
        @for (step of pitchSteps; track step) {
          <button
            class="pitch-btn"
            (click)="store.insertPitch(step, $event.shiftKey)"
            [title]="'Enter Note ' + step + ' (or Shift+Click to Stack Chord)'"
          >
            <span class="note-ico">♩</span>{{ step }}
          </button>
        }
      </div>

      <div class="divider"></div>

      <div class="group" aria-label="Note Durations">
        @for (d of durations; track d.code) {
          <button
            class="dur-btn"
            [class.active]="store.activeDuration() === d.code"
            (click)="store.setDuration(d.code)"
            [title]="d.label + ' (' + d.keyHint + ')'"
          >
            <span class="glyph">{{ d.glyph }}</span>
            <span class="hint">{{ d.keyHint }}</span>
          </button>
        }
        <button
          class="dur-btn"
          [class.active]="store.activeDots() === 1"
          (click)="store.toggleDot()"
          title="Dotted Rhythm (Key .)"
        >
          <span class="glyph">•</span>
          <span class="hint">.</span>
        </button>
      </div>

      <div class="divider"></div>

      <div class="group" aria-label="Accidentals">
        <button class="acc-btn" (click)="store.setAccidental(1)" title="Sharp (Key =)">♯</button>
        <button class="acc-btn" (click)="store.setAccidental(0)" title="Natural (Key 0)">♮</button>
        <button class="acc-btn" (click)="store.setAccidental(-1)" title="Flat (Key -)">♭</button>
      </div>

      <div class="divider"></div>

      <div class="group" aria-label="Classical Guitar Tools">
        <button
          class="action-btn"
          [class.active]="store.score().showStringNumbers"
          (click)="store.toggleStringNumbers()"
          title="Show/Hide Circled String Numbers ①–⑥ on Treble Staff"
        >
          Strings ①–⑥
        </button>

        <select
          class="oct-select"
          [value]="store.preferredOctave() ?? 'auto'"
          (change)="onOctaveSelect(octSel.value)"
          #octSel
          title="Target Octave for Next Note (Alt+2..5, Alt+0 Auto)"
        >
          <option value="auto">Oct: Auto</option>
          <option value="2">Oct 2 (Bass E2–B2)</option>
          <option value="3">Oct 3 (Low C3–B3)</option>
          <option value="4">Oct 4 (Mid C4–B4)</option>
          <option value="5">Oct 5 (High C5–C6)</option>
        </select>

        <button class="icon-btn" (click)="store.transposeSelected('octaveDown')" title="Shift Selected Note -1 Octave (Shift+↓)">⬇ Oct</button>
        <button class="icon-btn" (click)="store.transposeSelected('octaveUp')" title="Shift Selected Note +1 Octave (Shift+↑)">⬆ Oct</button>

        <button
          class="voice-btn"
          (click)="store.cycleVoice()"
          title="Switch Voice: Melody V1 / Bass V2 (Key V)"
        >
          {{ store.activeVoiceLabel() }}
        </button>

        <button class="action-btn" (click)="store.popoverMode.set('fingering')" title="Fingering & String Popover (Shift+F)">
          🖐 Fingering (⇧F)
        </button>

        <button class="action-btn" (click)="store.popoverMode.set('barre')" title="Barre Popover (Alt+B)">
          🎸 Barre (Alt+B)
        </button>

        <button class="action-btn" (click)="store.insertMeasureBefore()" title="Insert Measure Before Caret (Insert or Shift+N)">
          ⬅➕ Bar
        </button>

        <button class="action-btn" (click)="store.insertMeasureAfter()" title="Insert Measure After Caret (Key N)">
          ➕ Bar ➡
        </button>

        <button class="action-btn" (click)="store.deleteCurrentMeasure()" title="Delete Current Measure (Ctrl+Delete)">
          🗑️ Bar
        </button>
        
        <button class="action-btn" (click)="store.toggleLeftRepeat()" title="Toggle Left Repeat Start (|:)">
          𝄆 |:
        </button>

        <select
          class="oct-select"
          (change)="onBarlineSelect(barSel.value)"
          #barSel
          title="Set Right Barline for Current Measure"
        >
          <option value="single">Barline: | (Single)</option>
          <option value="dbl">Barline: || (Double)</option>
          <option value="end">Barline: |] (Final)</option>
          <option value="rptend">Barline: :| (Repeat End)</option>
          <option value="rptboth">Barline: :|: (Repeat Both)</option>
        </select>        

        <button class="action-btn" (click)="store.resetScore()" title="Reset to Blank 1-Bar Score">
          New
        </button>

        <button
          class="action-btn"
          [class.active]="store.score().showTablature"
          (click)="store.toggleTablature()"
          title="Show/Hide Linked 6-Line Tablature (Shift+T)"
        >
          {{ store.score().showTablature ? 'TAB ON' : 'TAB OFF' }}
        </button>

        <button
          class="action-btn"
          [class.active]="store.score().isDuet"
          (click)="store.toggleDuet()"
          title="Toggle 2-Guitar Duet Mode (Student + Teacher)"
        >
          {{ store.score().isDuet ? '🎸🎸 Duet ON' : '🎸 Solo' }}
        </button>

        @if (store.score().isDuet) {
          <button
            class="voice-btn"
            (click)="store.cycleGuitar()"
            title="Switch Active Guitar Staff (Guitar I / Guitar II)"
          >
            {{ store.caret().guitarIndex === 2 ? 'Gtr II' : 'Gtr I' }}
          </button>
        }

      </div>
    </header>
    <div class="metadata-bar">
      <label class="meta-field">
        <span>Title</span>
        <input
          type="text"
          [value]="store.score().title"
          (change)="store.updateMetadata(titleInput.value, composerInput.value)"
          #titleInput
        />
      </label>
      <label class="meta-field">
        <span>Composer</span>
        <input
          type="text"
          [value]="store.score().composer"
          (change)="store.updateMetadata(titleInput.value, composerInput.value)"
          #composerInput
        />
      </label>
      <div class="meta-actions">
        <button class="action-btn" (click)="store.toggleSlurToNext()" title="Hammer-on / Pull-off Slur (Key L)">⌒ Slur (L)</button>
        <button class="action-btn" (click)="store.toggleHarmonic()" title="Natural Harmonic (Key H)">◇ Harm (H)</button>
        <button class="action-btn" (click)="store.popoverMode.set('meter')" title="Time Signature (Shift+M)">⏱ Meter (⇧M)</button>
        <button class="action-btn" (click)="store.popoverMode.set('key')" title="Key Signature (Shift+K)">🎼 Key (⇧K)</button>
        <button class="action-btn" (click)="store.popoverMode.set('dynamic')" title="Dynamic (Shift+D)">🔊 Dyn (⇧D)</button>
        <button class="action-btn" (click)="store.toggleHelp()" title="Open User Manual & Quick Start (F1)">❓ Guide (F1)</button>
      </div>
    </div>

    <div class="shortcut-strip">
      <span><strong>Notes:</strong> A–G (or click C–B)</span>
      <span><strong>Chord:</strong> Shift+A–G</span>
      <span><strong>Rest:</strong> Space</span>
      <span><strong>Pitch:</strong> ↑/↓ (Shift+↑/↓ Oct)</span>
      <span><strong>String:</strong> Ctrl+↑/↓</span>
      <span><strong>Delete:</strong> Backspace</span>
    </div>

    <footer class="dorico-statusbar">
      @if (store.selectedSummary(); as sel) {
        <span class="status-pill">Bar {{ sel.measureNumber }}</span>
        <span class="status-pill">Voice V{{ sel.voiceNumber }}</span>
        <span class="status-pitch">Selection: {{ sel.pitchLabel }}</span>
        @if (!sel.isRest) {
          <span class="status-pill">String ①→⑥: {{ sel.string }}</span>
          <span class="status-pill">Fret {{ sel.fret }}</span>
          @if (sel.lhFinger !== undefined) {
            <span class="status-pill">LH: {{ sel.lhFinger }}</span>
          }
          @if (sel.rhFinger) {
            <span class="status-pill">RH: {{ sel.rhFinger }}</span>
          }
        }
      }
    </footer>
  `,
  styles: [`
    :host { display: block; width: 100%; box-sizing: border-box; }
    .dorico-toolbar {
      display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
      padding: 8px 12px; width: 100%; box-sizing: border-box;
      background: #0f172a; color: #f8fafc;
      border-bottom: 1px solid #334155; user-select: none;
    }
    .group { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
    .divider { width: 1px; height: 24px; background: #334155; margin: 0 2px; }
    button {
      background: #1e293b; color: #e2e8f0; border: 1px solid #334155;
      border-radius: 5px; padding: 4px 8px; font-size: 12px; font-weight: 500;
      cursor: pointer; display: inline-flex; align-items: center; gap: 4px; transition: all 0.12s ease;
    }
    button:hover { background: #334155; border-color: #475569; }
    button.active { background: #0284c7; color: #ffffff; border-color: #38bdf8; }
    .pitch-btn { color: #38bdf8; font-weight: 700; min-width: 26px; justify-content: center; }
    .mode-btn.active { background: #ea580c; border-color: #fb923c; }
    .voice-btn { background: #1e1b4b; border-color: #4338ca; color: #c7d2fe; font-weight: 600; }
    .dur-btn { flex-direction: column; padding: 2px 7px; line-height: 1; }
    .dur-btn .glyph { font-size: 15px; }
    .dur-btn .hint { font-size: 9px; opacity: 0.7; }
    .acc-btn { font-size: 14px; padding: 4px 8px; }
    .metadata-bar {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
      padding: 5px 12px; width: 100%; box-sizing: border-box;
      background: #162032; border-bottom: 1px solid #334155; font-size: 11px; color: #cbd5e1;
    }
    .meta-field { display: inline-flex; align-items: center; gap: 6px; }
    .meta-field input {
      background: #0f172a; color: #f8fafc; border: 1px solid #334155;
      border-radius: 4px; padding: 3px 8px; font-size: 12px; width: 170px;
    }
    .meta-actions { display: flex; flex-wrap: wrap; gap: 4px; }
    .shortcut-strip {
      display: flex; flex-wrap: wrap; gap: 12px; padding: 4px 12px;
      width: 100%; box-sizing: border-box; background: #1e293b; color: #94a3b8;
      font-size: 11px; border-bottom: 1px solid #334155;
    }
    .shortcut-strip strong { color: #e2e8f0; }
    .dorico-statusbar {
      position: fixed; bottom: 0; left: 0; right: 0; z-index: 40;
      display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
      padding: 6px 16px; background: #0f172a; color: #e2e8f0;
      border-top: 1px solid #334155; font-size: 12px;
    }
    .status-pill {
      background: #1e293b; border: 1px solid #334155; padding: 2px 8px;
      border-radius: 4px; font-weight: 500;
    }
    .status-pitch { color: #38bdf8; font-weight: 700; font-size: 13px; }
  `]
})
export class ToolbarComponent {
  readonly store = inject(ScoreStore);

  readonly pitchSteps: Array<'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'> = [
    'C', 'D', 'E', 'F', 'G', 'A', 'B'
  ];

  readonly durations: Array<{ code: DurationCode; label: string; glyph: string; keyHint: string }> = [
    { code: '1', label: 'Whole Note', glyph: '𝅝', keyHint: '7' },
    { code: '2', label: 'Half Note', glyph: '𝅗𝅥', keyHint: '6' },
    { code: '4', label: 'Quarter Note', glyph: '𝅘𝅥', keyHint: '5' },
    { code: '8', label: 'Eighth Note', glyph: '𝅘𝅥𝅮', keyHint: '4' },
    { code: '16', label: '16th Note', glyph: '𝅘𝅥𝅯', keyHint: '3' },
    { code: '32', label: '32nd Note', glyph: '𝅘𝅥𝅰', keyHint: '2' },
  ];

  onOctaveSelect(val: string): void {
    this.store.setPreferredOctave(val === 'auto' ? null : Number(val));
  }

  onBarlineSelect(val: string): void {
    this.store.setRightBarline(val as BarlineType);
  }

}
