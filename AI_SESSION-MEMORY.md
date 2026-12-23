# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite
- **Build & Test Health:**
  - `ng serve` and `ng build` compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **27/27 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 18/18).
  - **Production Build & CI/CD Deployment:** Configured `angular.json` (`dist/guitar-engraver/browser`, PWA `ngsw-config.json`, `externalDependencies`, `15mb`/`20mb` budgets) and `.github/workflows/jekyll-gh-pages.yml`.
- **Settled Architectural & Delivery Rules:**
  1. **No Commercial Trademarks:** All occurrences of `"Dorico"` / `"dorico-*"` removed across styles, templates, TypeScript, help manual, and tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Code Blocks & Multi-Part Splitting:** Always deliver complete methods, complete SCSS rules/files, or split large files (>120 lines) into clearly labeled sequential parts (**Part 1 of N**, **Part 2 of N**) so nothing is ever truncated.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Verified Files & Completed Capabilities
1. `.github/workflows/jekyll-gh-pages.yml` & `angular.json` — Production PWA build & GitHub Pages deployment pipeline.
2. `src/styles.scss` — Global theme tokens (`paper` default, `studio`, `slate`) and A4/tablet touch sizing.
3. `src/app/engine/model/score.model.ts` — Complete AST (`Score`, `Measure`, `GuitarNote` with `showString?: boolean`).
4. `src/app/engine/guitar/fretboard.util.ts` — Sounding-pitch MIDI math (`E2 = 40` to `C6 = 84`), `calculateFret()`, and `findBestStringForPitch()`.
5. `src/app/engine/serializer/mei.serializer.ts` — Complete `renderStandardEvent`, `renderGuitarStaves` (with `xml:id` on `<fing>`, `<dir>`, `<slur>`, `<dynam>`), and `scoreToMei` (`meter.count`/`meter.unit` on `<staffDef n="1">`).
6. `src/app/engine/verovio.service.ts` — Verovio WASM 6.5.0 wrapper.
7. `src/app/state/score.store.ts` — Signals-based state store with `toggleSlurToNext()`, `selectedAnnotationId`, `selectAnnotation()`, `deleteSelectedAnnotation()`, `applyDynamicPopover()`, `normalizeVoiceToMeter()`, `applyFingeringPopover()`, `shiftSelectedString()`, `selectedMeasureRightBarline`, `toggleDuet`, `cycleGuitar`, 50-step Undo/Redo, and popovers.
8. `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` (A4 viewport centered beside collapsible sidebar), `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` (44px top bar + collapsible 248px/44px left tool panel + bottom status bar), `src/app/ui/popover-input/popover-input.component.{ts,html,scss}`, `src/app/ui/help-manual/help-manual.component.{ts,html,scss}` (synced), and `src/app/app.{ts,html,scss}`.
9. `src/app/app.spec.ts` (3/3 Vitest unit tests), `e2e/engraver.spec.ts` (9/9 E2E tests), & `e2e/workflows.spec.ts` (18/18 multi-flow E2E tests).

## 3. Next Immediate Steps (Where to Resume)
1. Implement **Project Persistence (`src/app/state/file-system.service.ts`)** (providing complete files/methods split into clean parts, external `.html`/`.scss` updates, and updated `help-manual.component.html`):
   - Save/Load `.guitar.json` score project files locally (`Ctrl+S` / `Ctrl+O` + top-bar buttons)
   - Export `.mei` XML and `.svg` vector sheet music files
   - Automatic `localStorage` autosave recovery on browser refresh (respecting `New` reset)
   - Add Vitest unit tests for JSON score validation + Playwright E2E tests for Save/Load/Export & refresh recovery.
2. Future Milestones after Persistence:
   - Multi-page print layout & PDF export
   - Built-in WebAudio classical guitar playback with live cursor follow.
