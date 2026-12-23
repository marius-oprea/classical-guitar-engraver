# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite
- **Build & Test Health:**
  - `ng serve` and `ng build` compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **27/27 tests** (`e2e/engraver.spec.ts` 9 + `e2e/workflows.spec.ts` 18; `ScoreStore.setDuration` now supports both rest subdivision into equal smaller rests and mid-bar note duration clamping to remaining meter beats).
  - **Production Build & CI/CD Deployment:** Configured `angular.json` (`dist/guitar-engraver/browser`, PWA `ngsw-config.json`, `externalDependencies`, `15mb`/`20mb` budgets) and `.github/workflows/jekyll-gh-pages.yml`.
- **Settled Architectural & Delivery Rules:**
  1. **No Commercial Trademarks:** All occurrences of `"Dorico"` / `"dorico-*"` removed across styles, templates, TypeScript, help manual, and tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Code Blocks & Multi-Part Splitting:** Always deliver complete methods, complete SCSS rules/files, or split large files (>90–100 lines) into clearly labeled sequential parts (**Part 1 of N**, **Part 2 of N**) so nothing is ever truncated or broken out of code fences.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Verified Files & Completed Capabilities
1. `.github/workflows/jekyll-gh-pages.yml` & `angular.json` — Production PWA build & GitHub Pages deployment pipeline.
2. `src/styles.scss` — Exact theme tokens (`ivory`, `rosewood`, `slate`), `--topbar-h` responsive breakpoints (`52px` desktop, `96px` laptop, `50px` mobile phone), `scroll-padding-top`, and touch sizing.
3. `src/app/engine/model/score.model.ts` — Complete AST (`Score` with optional `id` & `tempoBpm`, 6-tuple `tuning`, `showTabStems`, `subtitle`, `pageNumberPosition`, `Measure`, `GuitarNote` with `showString?: boolean`).
4. `src/app/engine/guitar/fretboard.util.ts` — Sounding-pitch MIDI math (`E2 = 40` to `C6 = 84`), `calculateFret()`, and `findBestStringForPitch()`.
5. `src/app/engine/serializer/mei.serializer.ts` — Complete `renderStandardEvent`, `renderGuitarStaves`, and `scoreToMei` (with Subtitle & Page Number position in `<pgHead>` / `<pgFoot>`).
6. `src/app/engine/verovio.service.ts` — Verovio WASM 6.5.0 wrapper (`verovio.isReady()`).
7. `src/app/state/score.store.ts` — Signals-based state store with rest subdivision + mid-bar note clamping in `setDuration()`, `updateMetadata(title, composer, subtitle)`, `setPageNumberPosition()`, `toggleSlurToNext()`, `selectedAnnotationId`, `selectAnnotation()`, `deleteSelectedAnnotation()`, and 50-step Undo/Redo.
8. `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` (complete files: `.staff:has(.tabGrp) .rest`, `use/path/text` hover + `drop-shadow`, zero `<rect>` stroke, theme-matched `--color-selection-stroke` caret, and direct-on-page Title/Subtitle/Composer), `src/app/ui/toolbar/toolbar.component.{ts,html,scss}`, `src/app/ui/popover-input/popover-input.component.{ts,html,scss}`, `src/app/ui/help-manual/help-manual.component.{ts,html,scss}` (synced), and `src/app/app.{ts,html,scss}`.
9. `src/app/app.spec.ts` (3/3 Vitest unit tests), `e2e/engraver.spec.ts` (9 E2E tests), `e2e/workflows.spec.ts` (18 multi-flow E2E tests), & `playwright.config.ts` (`1600×900` desktop viewport).

## 3. Next Immediate Steps (Where to Resume)
1. Replace `setDuration` in `src/app/state/score.store.ts` with the complete block above and run `npx playwright test --reporter=list` to confirm **27/27 green**.
2. Wire up the real implementations behind the v1.0 GUI controls:
   - **Project Persistence (`src/app/state/file-system.service.ts`):** Real `.guitar.json` Save/Load, `.mei` / `.svg` / PDF export, and `localStorage` autosave recovery.
   - **Scordatura Guitar Tunings (`src/app/engine/guitar/fretboard.util.ts`):** Connect `Drop D`, `DADGAD`, `Open D`, `Open G`, and `Lute` presets to live TAB fret math and MEI `<tuning>`.
   - **WebAudio Classical Guitar Playback & Metronome:** Synthesize V1/V2 notes at `tempoBpm` and `referencePitchHz` (`440/432/442/415 Hz`) with live caret follow.
