# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v1.3 Complete & All Green)
- **Build & Test Health:**
  - `ng serve` and `ng build` (`dist/guitar-engraver/browser`) compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **35/35 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 26/26).
- **Settled Architectural & Delivery Rules:**
  1. **No Commercial Trademarks:** All occurrences of `"Dorico"` / `"dorico-*"` removed across styles, templates, TypeScript, help manual, and tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Files / Strict ≤75-Line Blocks Rule:** Always provide complete files or complete methods in numbered parts ≤75 lines each, and use `STANDARD_TUNING_MIDI` / `Array.of(...)` instead of raw bracket literals so zero blocks ever clip or drop brackets.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Completed v1.3 Architecture & Complete Files
1. `src/styles.scss` & `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` — Cross-browser theme-matched scrollbars (`scrollbar-width: thin` + `::-webkit-scrollbar`), `.engraving-viewport` tracking `--right-rail-w` (`284px` when right drawer is expanded, `48px` when collapsed, `0px` in Read-Only mode) so the vertical scrollbar stays glued to the active right edge while `.sheet-page` remains fixed at `50vw` via `margin-left: max(0px, calc((100vw - 860px) / 2 - 24px))`, equal `28px` top/bottom desk margins, centered `.title-row` & `.subtitle-row` above right-aligned `.composer-row`, `VerovioService.renderMeiToSvg` directly wired to `verovio/wasm` + `VerovioToolkit`, non-blocking `.hit-target` overlays, full-staff `vector-effect="non-scaling-stroke"` `.caret-line`, `.is-selected` descendant highlight, and interactive hover highlights.
2. `src/app/engine/model/score.model.ts`, `mei.serializer.ts`, & `score.store.ts` — Full Concert Classical Guitar AST, MEI 5.0 emission, and store toggle actions for **Tuplets (`3:2`, `5:4`, `6:4`)**, **Ties (`<tie>`)**, **Hairpin Dynamics (`cres` / `dim`)**, **Dynamic Presets (`pp`–`ff`, `sfz`)**, **Rehearsal Marks (`[A]`–`[D]`)**, **Form Navigation (`D.C. al Fine`, `D.S. al Coda`, `Fine`, `𝄋`, `𝄌`)**, **Half-Barre (`½B`)**, **Position Roman Numerals (`Pos. V`/`VII`/`IX`)**, `TAB Stems`, `①–⑥ Auto`, and grand `<staffGrp symbol="brace">` outside `<staffGrp symbol="bracket">` in 2-Guitar Duet + TAB.
3. `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` — Viewport-centered transport (`Play`, `Metronome`, spinner-free `- / +` BPM stepper, `A4=440Hz` calibration), 2-segment `Write | Read Only` switcher, flush edge-glued left dock (`left: 0`) and right category rail + drawer (`right: 0` / `right: 48px`) opening **above** the fixed centered score canvas (`z-index: 55`) without ever shifting the page, dynamically syncing `--right-rail-w` (`'0px' | '48px' | '284px'`).
4. `src/app/engine/audio-playback.service.ts` — Beat-accurate WebAudio metronome + nylon-string guitar playback with live caret tracking and smooth auto-scroll in both Write and Read-Only modes.

## 3. Next Roadmap Ideas (v1.4)
1. **Sync User Manual (`src/app/ui/help-manual/help-manual.component.html`):** Document the new Tuplets (`3:2`, `5:4`, `6:4`), Ties (`‿`), Half-Barres (`½B`), Position Roman Numerals (`Pos. V`–`IX`), Hairpins, Rehearsal Marks, and Form Navigation controls.
2. **Multi-Page Pagination Controls:** Add `Prev Page / Next Page` controls when a score spans 2+ engraved pages (`tk.getPageCount()`).
3. **SVG Fretboard Chord Diagram Generator:** Render standard classical guitar chord grids above chord symbols.
