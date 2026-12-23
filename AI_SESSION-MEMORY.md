# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v1.0 Published & Live)
- **Build, Test & Deployment Health:**
  - **`ng build` (`dist/guitar-engraver/browser`) & GitHub Pages Publishing:** Verified clean production PWA build and live deployment via `.github/workflows/jekyll-gh-pages.yml`.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **33/33 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 24/24).
- **Settled Architectural & Delivery Rules:**
  1. **No Commercial Trademarks:** All occurrences of `"Dorico"` / `"dorico-*"` removed across styles, templates, TypeScript, help manual, and tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Code Blocks & Multi-Part Splitting:** Always deliver complete methods, complete SCSS rules/files, or split large files (>90–100 lines) into clearly labeled sequential parts (**Part 1 of N**, **Part 2 of N**) so nothing is ever truncated or broken out of code fences.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Verified Files & Completed v1.0 Capabilities
1. `.github/workflows/jekyll-gh-pages.yml` & `angular.json` — Production PWA build & GitHub Pages deployment pipeline (verified live).
2. `src/styles.scss` — High-contrast theme tokens (`ivory`, `rosewood`, `slate`), `--topbar-h` responsive breakpoints (`52px` desktop, `96px` laptop, `50px` mobile phone), `scroll-padding-top`, and clean sans-serif typography.
3. `src/app/engine/model/score.model.ts` — Complete AST (`Score` with optional `id` & `tempoBpm`, 6-tuple `tuning`, `showTabStems`, `subtitle`, `pageNumberPosition`, `Measure`, `GuitarNote` with `showString?: boolean`).
4. `src/app/engine/guitar/fretboard.util.ts` — Sounding-pitch MIDI math (`E2 = 40` to `C6 = 84`), `calculateFret()`, `findBestStringForPitch()`, `GUITAR_TUNING_PRESETS` (`Standard`, `Drop D`, `DADGAD`, `Open D`, `Open G`, `Lute`), and `midiToMeiCourse()`.
5. `src/app/engine/serializer/mei.serializer.ts` — Complete `renderStandardEvent`, `renderGuitarStaves`, and `scoreToMei` (with `midiToMeiCourse`, dynamic `<tuning>` courses, Subtitle & Page Number position).
6. `src/app/engine/verovio.service.ts` — Verovio WASM 6.5.0 wrapper (`verovio.isReady()`).
7. `src/app/engine/audio-playback.service.ts` — Zero-dependency WebAudio classical guitar nylon-string synthesizer (V1/V2 + Duet), audible metronome click, `A4 = 440/432/442/415 Hz` pitch calibration, and live caret follow.
8. `src/app/state/score.store.ts` & `src/app/state/file-system.service.ts` — Complete signals store (`setTuning()`, rest subdivision + mid-bar note clamping in `setDuration()`, `updateMetadata()`, `setPageNumberPosition()`, 50-step Undo/Redo) + `.guitar.json`/`.mei`/`.svg`/PDF persistence + `localStorage` autosave.
9. `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` & `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` (symmetrically centered A4 sheet, dual collapsible docks, collapsible accordion sections, 1-click pill grids, `19–22px` SVG note/UI icons, high-contrast button states).
10. `src/app/ui/popover-input/popover-input.component.{ts,html,scss}`, `src/app/ui/help-manual/help-manual.component.{ts,html,scss}` (synced), and `src/app/app.{ts,html,scss}`.
11. `src/app/app.spec.ts` (3/3 Vitest unit tests), `e2e/engraver.spec.ts` (9/9 E2E tests), `e2e/workflows.spec.ts` (24/24 multi-flow E2E tests), & `playwright.config.ts` (`1600×900` desktop viewport).

## 3. Next Immediate Steps (v1.1 Roadmap)
1. **Multi-Page Pagination:** Add `Prev Page / Next Page` navigation and page indicator when a score spans 2+ engraved pages in Verovio (`verovio.getPageCount()`).
2. **Guitar Technique Audio Articulation:** Enhance `AudioPlaybackService` with octave bell overtone for harmonics (`H`), legato pitch transition for slurs (`L`), and subtle upward roll for barre chords (`Alt+B`).
3. **Mobile Phone (`≤680px`) & Tablet Drawer Polish:** Audit the dual collapsible drawers on `390×844` and `820×1180` viewports so only one drawer opens at a time on narrow screens and add a mobile touch bar if helpful.
