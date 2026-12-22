# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite
- **Build & Test Health:** `ng serve` compiles cleanly with zero errors; Playwright E2E suite has **21/22 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 12/13; Flow 9 assertion order fixed).
- **Current Phase:** Final interactive input & TAB display polish (`toolbar.component.ts` includes clickable `C–B` pitch buttons, `TAB ON/OFF`, `TAB Stems` toggle, `New` reset button, `.metadata-bar`, `.shortcut-strip`, and `.dorico-statusbar`).

## 2. Verified Files & Completed Capabilities
1. `src/app/engine/model/score.model.ts` — Core AST (`Score` with `showTablature` and `showTabStems`, `Measure`, `Voice`, `ChordEvent`, `GuitarNote`, `BarreSpan`, `SlurSpan`).
2. `src/app/engine/guitar/fretboard.util.ts` — Sounding-pitch MIDI math (`E2 = 40` to `C6 = 84`) and fret calculation across 6 strings.
3. `src/app/engine/serializer/mei.serializer.ts` — Complete MEI 5.0 serializer with Treble 8vb clef, `key.sig` on `<staffDef n="1">`, `<staffDef n="2" lines="6" notationtype="tab.guitar">` with `<tuning>` (`course n="1"` E4 top line through `course n="6"` E2 bottom line) and `<tabGrp>` (`stem.visible="false"` by default, toggled via `showTabStems`), separated Voice 1 (`place="above"`) vs. Voice 2 (`place="below"`) fingerings, Unicode circled string numbers (`①–⑥`), `staff="1"` on `<dir>`, `<slur>`, `<dynam>`, `<rend fontstyle="normal">` barre labels (`CII`, `½CV`), and diamond harmonic noteheads.
4. `src/app/engine/verovio.service.ts` — Verovio WASM 6.5.0 wrapper with Bravura font and wider horizontal spacing (`spacingLinear: 0.45`, `spacingNonLinear: 0.65`).
5. `src/app/state/score.store.ts` — Signals-based Dorico state store with 50-step Undo/Redo, `normalizeVoiceToMeter()`, strict remaining-beat clamping inside `setDuration()` and `toggleDot()`, `applyMeterPopover()` re-normalizing existing measures, `shiftSelectedString(-1 | 1)` (`Ctrl+ArrowUp/Down`), single-note chord deletion + `Backspace` step-back erase, `toggleTabStems()`, `resetScore()`, and popovers (`fingering`, `barre`, `meter`, `key`, `dynamic`).
6. `src/app/ui/score-canvas/score-canvas.component.ts` — Renders Verovio SVG, hides TAB staff rests (`.staff:nth-of-type(2) .rest`), injects `.hit-target` `<rect>` overlays via `el.namespaceURI!` for hollow half/whole note clicking, and draws `.dorico-caret-line` orange insertion cursor in Write Mode.
7. `src/app/ui/toolbar/toolbar.component.ts` — Complete toolbar with clickable `C–B` pitch pad, `TAB ON / OFF` & `TAB Stems` toggles, `New` reset button, `.metadata-bar`, `.shortcut-strip`, and `.dorico-statusbar` (`Selection: ...` and `String ①→⑥: ...`).
8. `src/app/ui/popover-input/popover-input.component.ts` & `src/app/app.ts`.
9. `e2e/engraver.spec.ts` (9/9 passing) & `e2e/workflows.spec.ts` (13 multi-flow stress tests).

## 3. Next Immediate Steps (Where to Resume)
1. Fix Flow 9 in `e2e/workflows.spec.ts` and run `npx playwright test --reporter=list` to confirm **22/22 green**.
2. Decide between:
   - Adding **Direct Staff Pitch Clicking** & **Direct TAB String Clicking + `0–20` Fret Entry**, OR
   - Moving directly to **Project Persistence (`FileSystemService`)** for `.json` save/load, `.mei`/`.svg` export, and IndexedDB autosave.
