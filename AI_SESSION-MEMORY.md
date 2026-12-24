# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v1.3 Flush Edge Overlay Docks & Concert Classical Guitar Suite)
- **Build & Test Health:**
  - `ng serve` and `ng build` (`dist/guitar-engraver/browser`) compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **35/35 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 26/26).
- **Settled Architectural & Delivery Rules:**
  1. **No Commercial Trademarks:** All occurrences of `"Dorico"` / `"dorico-*"` removed across styles, templates, TypeScript, help manual, and tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Files / Strict ≤75-Line Blocks Rule:** Always keep every individual markdown code fence ≤75 lines and use `STANDARD_TUNING_MIDI` / `Array.of(...)` instead of raw bracket literals so zero blocks ever clip or drop brackets.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Completed v1.3 Architecture & Complete Files
1. `src/styles.scss` & `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` — Cross-browser theme-matched scrollbars, pixel-centered `.engraving-viewport` + `.sheet-page` aligned with the `50vw` playback bar, centered `.title-row` & `.subtitle-row` above right-aligned `.composer-row`, polymorphic Verovio render dispatch (`renderScore` / `renderPage` / `renderMei`), and clean transparent `.hit-target` overlays + `.caret-line` selection indicator with zero gray rectangle artifacts.
2. `src/app/engine/model/score.model.ts`, `mei.serializer.ts`, & `score.store.ts` — Full Concert Classical Guitar AST, MEI 5.0 emission, and store toggle actions for **Tuplets (`3:2`, `5:4`, `6:4`)**, **Ties (`<tie>`)**, **Hairpin Dynamics (`cres` / `dim`)**, **Dynamic Presets (`pp`–`ff`, `sfz`)**, **Rehearsal Marks (`[A]`–`[D]`)**, **Form Navigation (`D.C. al Fine`, `D.S. al Coda`, `Fine`, `𝄋`, `𝄌`)**, **Half-Barre (`½B`)**, **Position Roman Numerals (`Pos. V`/`VII`/`IX`)**, `TAB Stems`, `①–⑥ Auto`, and grand `<staffGrp symbol="brace">` outside `<staffGrp symbol="bracket">` in 2-Guitar Duet + TAB.
3. `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` — Flush edge-glued left dock (`left: 0`) and right category rail + drawer (`right: 0` / `right: 48px`) opening **above** the fixed centered score canvas (`z-index: 55`) without ever shifting the page.

## 3. Next Immediate Steps
1. Replace **Part 2 of 3** in `src/app/ui/score-canvas/score-canvas.component.ts` with the block above, then run `npx playwright test --reporter=list` (**35/35 green**) and `ng build`.
