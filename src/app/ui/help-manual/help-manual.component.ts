import { Component, inject, signal } from '@angular/core';
import { ScoreStore } from '../../state/score.store';

type GuideTab = 'quickstart' | 'notation' | 'shortcuts' | 'recipes';

@Component({
  selector: 'app-help-manual',
  standalone: true,
  template: `
    @if (store.helpOpen()) {
      <div class="guide-backdrop" (click)="store.helpOpen.set(false)">
        <div class="guide-modal" (click)="$event.stopPropagation()">
          <header class="guide-header">
            <div>
              <h2>Classical Guitar Engraver — User Manual &amp; Quick Start</h2>
              <p>Dorico-style step engraving built specifically for Classical Guitar (Standard + Linked 6-Line TAB)</p>
            </div>
            <button class="close-btn" (click)="store.helpOpen.set(false)" title="Close Manual (Esc)">✕ Close</button>
          </header>

          <nav class="guide-tabs">
            <button [class.active]="tab() === 'quickstart'" (click)="tab.set('quickstart')">1. Quick Start</button>
            <button [class.active]="tab() === 'notation'" (click)="tab.set('notation')">2. Guitar Notation Guide</button>
            <button [class.active]="tab() === 'shortcuts'" (click)="tab.set('shortcuts')">3. All Keyboard &amp; Mouse Controls</button>
            <button [class.active]="tab() === 'recipes'" (click)="tab.set('recipes')">4. Step-by-Step Recipes</button>
          </nav>

          <div class="guide-body">
            @if (tab() === 'quickstart') {
              <h3>How Note Entry Works (The Dorico Rhythm → Pitch Flow)</h3>
              <ol>
                <li><strong>Pick a Note Length first:</strong> Press <kbd>5</kbd> for Quarter, <kbd>6</kbd> for Half, <kbd>4</kbd> for Eighth, or click a duration icon in the top toolbar. Press <kbd>.</kbd> to add a dot.</li>
                <li><strong>Watch the Orange Caret:</strong> In <em>Write Mode</em>, a vertical orange line shows the exact beat where your next note will land.</li>
                <li><strong>Enter the Pitch:</strong> Press <kbd>A</kbd>–<kbd>G</kbd> on your keyboard (or click the <kbd>C</kbd>–<kbd>B</kbd> buttons). The note is engraved on both the Treble 8vb staff and the 6-line TAB, and the caret advances automatically.</li>
                <li><strong>Target Any Octave:</strong> Use the <strong>Octave selector</strong> (<kbd>Alt+2</kbd> for low bass E2–B2, <kbd>Alt+3</kbd> for C3–B3, <kbd>Alt+4</kbd> for C4–B4, <kbd>Alt+5</kbd> for high C5–C6, or <kbd>Alt+0</kbd> for Auto). After entering a note, press <kbd>Shift+↑</kbd> or <kbd>Shift+↓</kbd> to jump octaves.</li>
                <li><strong>Strict Time Signatures:</strong> Bars automatically enforce the active meter (e.g., 4 beats in 4/4, 3 beats in 3/4) and roll over into a new measure when full.</li>
              </ol>
            }

            @if (tab() === 'notation') {
              <h3>Reading &amp; Engraving Classical Guitar Symbols</h3>
              <ul>
                <li><strong>Treble 8vb Clef:</strong> Classical guitar sounds one octave lower than written. Open 6th string <strong>E2</strong> sits under 3 ledger lines; 20th-fret <strong>C6</strong> sits above 5 ledger lines.</li>
                <li><strong>Two Polyphonic Voices (<kbd>V</kbd>):</strong> <strong>V1 (Melody ↑)</strong> has stems pointing up and annotations placed <em>above</em> the staff. <strong>V2 (Bass ↓)</strong> has stems pointing down and annotations placed <em>below</em> the staff.</li>
                <li><strong>Right-Hand Fingers (<code>p, i, m, a, c</code>):</strong> <em>p</em> = thumb (pulgar), <em>i</em> = index, <em>m</em> = middle, <em>a</em> = ring, <em>c</em> = pinky.</li>
                <li><strong>Left-Hand Fingers (<code>0, 1, 2, 3, 4</code>):</strong> <em>0</em> = open string, <em>1</em> = index, <em>2</em> = middle, <em>3</em> = ring, <em>4</em> = pinky. Prefix with <code>-</code> (e.g., <code>-2</code>) for a guide-finger slide.</li>
                <li><strong>Circled String Numbers (<code>①–⑥</code>):</strong> ① is the 1st (high E) string; ⑥ is the 6th (low E) string. Toggle visibility anytime with <strong>Strings ①–⑥</strong>.</li>
                <li><strong>Barres (<code>CII</code>, <code>½CV</code>):</strong> Full barre (<code>C</code> + Roman fret) or Half barre (<code>½C</code> + Roman fret) bracketed above the staff.</li>
              </ul>
            }

            @if (tab() === 'shortcuts') {
              <h3>Complete Keyboard &amp; Mouse Reference</h3>
              <table class="shortcut-table">
                <thead><tr><th>Action</th><th>Shortcut / Control</th></tr></thead>
                <tbody>
                  <tr><td>Insert Note / Stack Chord</td><td><kbd>A</kbd>–<kbd>G</kbd> (or click <kbd>C</kbd>–<kbd>B</kbd>) &nbsp;|&nbsp; <kbd>Shift+A</kbd>–<kbd>G</kbd> for Chord</td></tr>
                  <tr><td>Insert Rest / Erase Step-Back</td><td><kbd>Space</kbd> (Rest) &nbsp;|&nbsp; <kbd>Backspace</kbd> (Step-back erase) &nbsp;|&nbsp; <kbd>Delete</kbd> (Clear note)</td></tr>
                  <tr><td>Durations &amp; Dots</td><td><kbd>2</kbd> (32nd), <kbd>3</kbd> (16th), <kbd>4</kbd> (8th), <kbd>5</kbd> (Quarter), <kbd>6</kbd> (Half), <kbd>7</kbd> (Whole), <kbd>.</kbd> (Dot)</td></tr>
                  <tr><td>Pitch, Octave &amp; String</td><td><kbd>↑</kbd>/<kbd>↓</kbd> (Step), <kbd>Shift+↑</kbd>/<kbd>↓</kbd> (Octave), <kbd>Alt+2..5</kbd> (Lock Oct), <kbd>Ctrl+↑</kbd>/<kbd>↓</kbd> (Change String)</td></tr>
                  <tr><td>Accidentals</td><td><kbd>=</kbd> (Sharp ♯), <kbd>-</kbd> (Flat ♭), <kbd>0</kbd> (Natural ♮)</td></tr>
                  <tr><td>Voices &amp; Measures</td><td><kbd>V</kbd> (Switch V1/V2), <kbd>N</kbd> (+ Bar), <kbd>Ctrl+Delete</kbd> (- Bar), <kbd>←</kbd>/<kbd>→</kbd> (Move Caret)</td></tr>
                  <tr><td>Guitar Techniques</td><td><kbd>Shift+F</kbd> (Fingering/String), <kbd>Alt+B</kbd> (Barre), <kbd>L</kbd> (Slur), <kbd>H</kbd> (Harmonic)</td></tr>
                  <tr><td>Score Setup &amp; History</td><td><kbd>Shift+M</kbd> (Meter), <kbd>Shift+K</kbd> (Key), <kbd>Shift+D</kbd> (Dynamic), <kbd>Ctrl+Z</kbd>/<kbd>Y</kbd> (Undo/Redo)</td></tr>
                </tbody>
              </table>
            }

            @if (tab() === 'recipes') {
              <h3>Practical Engraving Recipes</h3>
              <div class="recipe-card">
                <h4>Recipe 1: Engraving a Bass Note + Treble Melody Together</h4>
                <p>1. In <strong>V1 (Melody ↑)</strong>, press <kbd>5</kbd> (Quarter) and type <kbd>E</kbd> <kbd>G</kbd> <kbd>B</kbd> <kbd>E</kbd>.<br>
                2. Click the first note in Bar 1, press <kbd>V</kbd> to switch to <strong>V2 (Bass ↓)</strong>, press <kbd>6</kbd> (Half), select <kbd>Alt+2</kbd>, and type <kbd>E</kbd> then <kbd>A</kbd>.</p>
              </div>
              <div class="recipe-card">
                <h4>Recipe 2: Moving a Note to Another String Without Changing Pitch</h4>
                <p>Click any note (such as open <strong>E4</strong> on String ①, Fret 0) and press <kbd>Ctrl+↓</kbd>. The pitch stays <strong>E4</strong>, while the TAB automatically updates to <strong>String ②, Fret 5</strong>.</p>
              </div>
              <div class="recipe-card">
                <h4>Recipe 3: Adding Fingerings, String &amp; Half-Barre</h4>
                <p>Select a note, press <kbd>Shift+F</kbd>, type <code>1, i, s2</code> and press <kbd>Enter</kbd> (LH finger 1, RH finger <em>i</em>, String ②). Then press <kbd>Alt+B</kbd>, type <code>1/2C5</code> and press <kbd>Enter</kbd> for a 5th-fret half barre (<code>½CV</code>).</p>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .guide-backdrop {
      position: fixed; inset: 0; z-index: 120;
      background: rgba(15, 23, 42, 0.65);
      display: flex; align-items: center; justify-content: center;
      padding: 16px;
    }
    .guide-modal {
      background: #ffffff; color: #0f172a;
      width: 100%; max-width: 820px; max-height: 86vh;
      border-radius: 12px; border: 1px solid #cbd5e1;
      box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
      display: flex; flex-direction: column; overflow: hidden;
    }
    .guide-header {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 12px;
      padding: 16px 20px; background: #0f172a; color: #f8fafc;
    }
    .guide-header h2 { margin: 0 0 4px; font-size: 18px; color: #38bdf8; }
    .guide-header p { margin: 0; font-size: 12px; color: #94a3b8; }
    .close-btn {
      background: #1e293b; color: #f8fafc; border: 1px solid #475569;
      border-radius: 6px; padding: 6px 12px; font-weight: 600; cursor: pointer;
    }
    .close-btn:hover { background: #334155; }
    .guide-tabs {
      display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 20px;
      background: #f1f5f9; border-bottom: 1px solid #cbd5e1;
    }
    .guide-tabs button {
      background: #ffffff; color: #334155; border: 1px solid #cbd5e1;
      border-radius: 6px; padding: 6px 12px; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .guide-tabs button.active {
      background: #0284c7; color: #ffffff; border-color: #0284c7;
    }
    .guide-body {
      padding: 18px 22px; overflow-y: auto; line-height: 1.55; font-size: 14px;
    }
    .guide-body h3 { margin-top: 0; color: #0f172a; font-size: 16px; }
    .guide-body ol, .guide-body ul { padding-left: 20px; }
    .guide-body li { margin-bottom: 8px; }
    kbd {
      background: #f1f5f9; color: #0f172a; border: 1px solid #94a3b8;
      border-radius: 4px; padding: 1px 6px; font-size: 12px; font-family: monospace; font-weight: 600;
    }
    code {
      background: #e0f2fe; color: #0369a1; padding: 1px 5px; border-radius: 4px; font-weight: 600;
    }
    .shortcut-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .shortcut-table th, .shortcut-table td {
      text-align: left; padding: 8px 10px; border-bottom: 1px solid #e2e8f0;
    }
    .shortcut-table th { background: #f8fafc; font-weight: 700; }
    .recipe-card {
      background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #0284c7;
      border-radius: 6px; padding: 12px 14px; margin-bottom: 12px;
    }
    .recipe-card h4 { margin: 0 0 6px; font-size: 14px; color: #0f172a; }
    .recipe-card p { margin: 0; font-size: 13px; color: #334155; }
  `]
})
export class HelpManualComponent {
  readonly store = inject(ScoreStore);
  readonly tab = signal<GuideTab>('quickstart');
}
