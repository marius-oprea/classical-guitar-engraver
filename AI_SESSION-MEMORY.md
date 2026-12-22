# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite
- **Build & Test Health:** `ng serve` compiles cleanly with zero errors; Playwright E2E suite is **21/21 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 12/12).
- **Current Phase:** Consolidation & usability polish of existing core editing workflows (user requested holding off on new feature modules until current features are thoroughly tested and bug-free in real engraving practice).

## 2. Verified Files & Recent Fixes
1. `src/app/engine/model/score.model.ts` — Core AST (`Score`, `Measure`, `Voice`, `ChordEvent`, `GuitarNote`, `BarreSpan`, `SlurSpan`).
2. `src/app/engine/guitar/fretboard.util.ts` — Sounding-pitch MIDI math (`E2 = 40` to `C6 = 84`) and fret calculation across 6 strings.
3. `src/app/engine/serializer/mei.serializer.ts` — MEI 5.0 serializer with Treble 8vb clef, linked 6-line guitar TAB, `staff="1"` on `<dir>`, `<slur>`, `<dynam>`, `<rend fontstyle="normal">` barre labels (`CII`, `½CV`), diamond harmonic noteheads, and `key.sig` on `<scoreDef>`.
4. `src/app/engine/verovio.service.ts` — Verovio WASM 6.5.0 wrapper with Bravura font.
5. `src/app/state/score.store.ts` — Signals-based Dorico state store with 50-step Undo/Redo, `normalizeVoiceToMeter()` strict time-signature enforcement (prevents overflowing rests/notes in any bar), `shiftSelectedString(-1 | 1)` (`Ctrl+ArrowUp/Down`), single-note chord deletion + `Backspace` step-back erase, `resetScore()` undoable reset, and popovers (`fingering`, `barre`, `meter`, `key`, `dynamic`).
6. `src/app/ui/score-canvas/score-canvas.component.ts` — Renders Verovio SVG, injects `.hit-target` `<rect>` overlays via `el.namespaceURI!` for hollow half/whole note clicking, and draws `.dorico-caret-line` orange insertion cursor in Write Mode.
7. `src/app/ui/toolbar/toolbar.component.ts` — Top action bar, shortcut reference strip, `.metadata-bar` (Title, Composer, Slur, Harmonic, Meter, Key, Dyn, New), and fixed bottom `.dorico-statusbar`.
8. `src/app/ui/popover-input/popover-input.component.ts` — Floating Dorico-style popover input.
9. `src/app/app.ts` — Collision-free global keyboard handler (`Alt+B` for barre so `Shift+B` stacks note B; `L` for slur; `Ctrl+ArrowUp/Down` for string-shift).
10. `e2e/engraver.spec.ts` (9 tests) & `e2e/workflows.spec.ts` (12 multi-flow stress tests, including Flow 12 verifying strict `4/4` time-signature rest/note capacity).

## 3. Next Immediate Steps (Where to Resume)
1. Continue testing real classical guitar pieces (e.g., from *The Christopher Parkening Guitar Method*) in `http://localhost:4200` and fix any visual, layout, or editing ergonomics issues found.
2. When ready for the next milestone, implement **Project Persistence (`FileSystemService`)**:
   - Save/Load `.json` score files locally
   - Export `.mei` XML and `.svg` files
   - Automatic IndexedDB session recovery on refresh.
