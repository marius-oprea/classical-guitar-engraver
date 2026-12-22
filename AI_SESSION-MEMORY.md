# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite
- **Build & Test Health:**
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **23/23 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 14/14).
  - **Production Build (`ng build`):** Configured `"externalDependencies"` for `verovio-module.mjs` Node built-ins (`node:module`, `node:fs`, `node:path`, `node:url`) and updated `"initial"` bundle budget to `"15mb"` warning / `"20mb"` error in `angular.json` (Verovio WASM + Bravura font bundle is `12.06 MB` raw / `2.98 MB` gzipped transfer). Output directory: `dist/guitar-engraver/browser`.
- **Current Phase:** Production build ready for test-server deployment, followed by **Project Persistence (`FileSystemService`)**.

## 2. Verified Files & Completed Capabilities
1. `angular.json` — Configured `externalDependencies` (`node:module`, `node:fs`, `node:path`, `node:url`) and `initial` bundle budget (`15mb` warning / `20mb` error) so `ng build` succeeds cleanly.
2. `src/app/engine/model/score.model.ts` — Core AST (`Score` with `showTablature`, `showTabStems`, and `showStringNumbers`).
3. `src/app/engine/guitar/fretboard.util.ts` — Sounding-pitch MIDI math (`E2 = 40` to `C6 = 84`) and fret calculation across 6 strings.
4. `src/app/engine/serializer/mei.serializer.ts` — MEI 5.0 serializer with Treble 8vb clef, `key.sig` on `<staffDef n="1">`, `<staffDef n="2" lines="6" notationtype="tab.guitar">` with `tab.staff-stem="true"` when `showTabStems` is active, `<tuning>` (`course n="1..6"`), `<tabGrp>`, separated Voice 1 (`place="above"`) vs. Voice 2 (`place="below"`) fingerings, conditional Unicode circled string numbers (`①–⑥` gated by `showStringNumbers`), `staff="1"` on `<dir>`, `<slur>`, `<dynam>`, `<rend fontstyle="normal">` barre labels (`CII`, `½CV`), and diamond harmonic noteheads.
5. `src/app/engine/verovio.service.ts` — Verovio WASM 6.5.0 wrapper with Bravura font and wider horizontal spacing (`spacingLinear: 0.45`, `spacingNonLinear: 0.65`).
6. `src/app/state/score.store.ts` — Signals-based Dorico state store with 50-step Undo/Redo, `normalizeVoiceToMeter()`, strict remaining-beat clamping, `applyMeterPopover()`, `deleteCurrentMeasure()`, `toggleStringNumbers()`, `setPreferredOctave()`, `shiftSelectedString()`, `deleteSelected(stepBackIfEmpty)`, `toggleTabStems()`, `resetScore()`, `toggleHelp()`, and popovers.
7. `src/app/ui/score-canvas/score-canvas.component.ts` & `src/app/ui/toolbar/toolbar.component.ts` & `src/app/ui/popover-input/popover-input.component.ts` & `src/app/ui/help-manual/help-manual.component.ts` (`F1` / `❓ Guide (F1)`) & `src/app/app.ts`.
8. `src/app/app.spec.ts` (3/3 Vitest unit tests), `e2e/engraver.spec.ts` (9/9 E2E tests), & `e2e/workflows.spec.ts` (14/14 multi-flow E2E tests).

## 3. Next Immediate Steps (Where to Resume)
1. Confirm `ng build` generates `dist/guitar-engraver/browser` cleanly for test-server deployment.
2. Implement **Project Persistence (`src/app/state/file-system.service.ts`)**:
   - Save/Load `.json` score project files locally (`Ctrl+S` / `Ctrl+O` + toolbar buttons)
   - Export `.mei` XML and `.svg` vector sheet music files
   - Automatic `localStorage` autosave recovery on browser refresh.
