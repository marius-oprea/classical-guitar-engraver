# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v1.0 Complete)
- **Build & Test Health:**
  - `ng serve` and `ng build` (`dist/guitar-engraver/browser`) compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **33/33 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 24/24).
  - **Production Build & CI/CD Deployment:** Configured `angular.json` (`dist/guitar-engraver/browser`, PWA `ngsw-config.json`, `externalDependencies`, `15mb`/`20mb` budgets) and `.github/workflows/jekyll-gh-pages.yml`.
- **Settled Architectural & Delivery Rules:**
  1. **No Commercial Trademarks:** All occurrences of `"Dorico"` / `"dorico-*"` removed across styles, templates, TypeScript, help manual, and tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Code Blocks & Multi-Part Splitting:** Always deliver complete methods, complete SCSS rules/files, or split large files (>90–100 lines) into clearly labeled sequential parts (**Part 1 of N**, **Part 2 of N**) so nothing is ever truncated or broken out of code fences.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Verified Files & Completed v1.0 Capabilities
1. `.github/workflows/jekyll-gh-pages.yml` & `angular.json` — Production PWA build & GitHub Pages deployment pipeline.
2. `src/styles.scss` — Exact theme tokens (`ivory`, `rosewood`, `slate`), `--topbar-h` responsive breakpoints (`52px` desktop, `96px` laptop, `50px` mobile phone), `scroll-padding-top`, and touch sizing.
3. `src/app/engine/model/score.model.ts` — Complete AST (`Score` with optional `id` & `tempoBpm`, 6-tuple `tuning`, `showTabStems`, `subtitle`, `pageNumberPosition`, `Measure`, `GuitarNote` with `showString?: boolean`).
4. `src/app/engine/guitar/fretboard.util.ts` — Sounding-pitch MIDI math, `calculateFret()`, `findBestStringForPitch()`, `GUITAR_TUNING_PRESETS` (`Standard`, `Drop D`, `DADGAD`, `Open D`, `Open G`, `Lute`), and `midiToMeiCourse()`.
5. `src/app/engine/serializer/mei.serializer.ts` — Complete `renderStandardEvent`, `renderGuitarStaves`, and `scoreToMei` (with `midiToMeiCourse`, dynamic `<tuning>` courses, Subtitle & Page Number position).
6. `src/app/engine/verovio.service.ts` — Verovio WASM 6.5.0 wrapper (`verovio.isReady()`).
7. `src/app/engine/audio-playback.service.ts` — Zero-dependency WebAudio classical guitar nylon-string synthesizer (V1/V2 + Duet), audible metronome click, `A4 = 440/432/442/415 Hz` pitch calibration, and live caret follow.
8. `src/app/state/score.store.ts` — Signals-based state store with `setTuning()`, fret recalculation in `transposeSelected()` & `setAccidental()`, `loadScore()`, rest subdivision + mid-bar note clamping in `setDuration()`, `updateMetadata(title, composer, subtitle)`, `setPageNumberPosition()`, `toggleSlurToNext()`, `selectedAnnotationId`, `selectAnnotation()`, `deleteSelectedAnnotation()`, and 50-step Undo/Redo.
9. `src/app/state/file-system.service.ts` — Real `.guitar.json` Save/Open, `.mei` / `.svg` / PDF export, and `localStorage` autosave recovery.
10. `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` (symmetrically centered A4 sheet, clean rest visibility, `:hover` highlights, theme-matched caret, direct-on-page Title/Subtitle/Composer), `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` (floating overlay tool panel + responsive desktop/laptop/tablet/mobile layout wired to `FileSystemService`, `GUITAR_TUNING_PRESETS`, and `AudioPlaybackService`), `src/app/ui/popover-input/popover-input.component.{ts,html,scss}`, `src/app/ui/help-manual/help-manual.component.{ts,html,scss}` (synced), and `src/app/app.{ts,html,scss}`.
11. `src/app/app.spec.ts` (3/3 Vitest unit tests), `e2e/engraver.spec.ts` (9/9 E2E tests), `e2e/workflows.spec.ts` (24/24 multi-flow E2E tests), & `playwright.config.ts` (`1600×900` desktop viewport).

## 3. Next Immediate Steps (Post-v1.0 Enhancements)
1. Run `ng build` to confirm the production bundle compiles cleanly for GitHub Pages / offline PWA deployment.
2. Optional v1.1 enhancements when ready:
   - **Mobile Phone (`≤680px`) Final Polish:** Test the `390×844` phone viewport in DevTools and fine-tune any touch ergonomics or compact drawer controls.
   - **Guitar Techniques in Audio Playback:** Add pitch-bend/grace-note articulation for slurs (`hammer-on`/`pull-off`), octave bell overtone for harmonics (`H`), and barre chord arpeggiation.
   - **Multi-Page Pagination:** Add `Prev Page / Next Page` controls when a score spans 2+ engraved pages in Verovio.
