# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v1.8.15 Complete Help Modal Styling + 41/41 E2E & 3/3 Unit Green)
- **Build & Test Health:**
  - `ng serve` and `ng build` (`dist/guitar-engraver/browser`) compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **41/41 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 32/32).
- **Mandatory Architectural & Delivery Rules (Never Violate):**
  1. **No Commercial Trademarks in Code/UI/Tests:** Never put `"Dorico"` / `"dorico-*"` or other commercial product names in styles, templates, TypeScript, help manual, or tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Files Only (All Parts 1..N, Never Partial Middle Parts):** Whenever modifying any file, ALWAYS output the **entire file** from Part 1 through Part N (each part ≤70 lines, using `STANDARD_TUNING_MIDI` / `Array.of(...)` instead of raw bracket literals so zero blocks ever clip). NEVER output just "Part 2 of 3" alone—partial parts are treated as forbidden code snippets.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Completed v1.8.15 Architecture & Complete Files
1. `src/app/ui/help-manual/help-manual.component.{ts,html,scss}` — Complete opaque theme-matched `.guide-backdrop` / `.guide-modal` dialog with `30×30` `✕` close button, 4 tabs (`1. Quick Start`, `2. Classical Guitar`, `3. All Keyboard & Mouse Controls`, `4. Playback & Export`), and full v1.8.13 documentation.
2. `src/styles.scss` & `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` — Warm parchment desk (`--bg-desk: #dad5ca`), crisp white A4 manuscript page (`--sheet-paper: #ffffff`), Ivory-only soft charcoal `--rhythm-ink: #5c534c`, beamed `3` and `5` tuplet SVGs, unobstructed slashed-note Delete icon, stacked chord-noteheads icon, separate left/right sub-panels with top/bottom borders, `Settings` drawer with unbolded two-line `Guitar Tuning` tiles (`formatTuningNotes(t.midi)`), and sleek `28px` status bar.
3. `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` — Flush `bottom: 28px` viewport aligned seamlessly with `.engraver-statusbar`, `--right-rail-w: 300px` drawer clearance, pixel-centered A4 sheet, and 60fps smooth playhead sweep.
4. `src/app/engine/serializer/mei.serializer.ts`, `src/app/engine/guitar/fretboard.util.ts`, `src/app/state/score.store.ts`, `e2e/workflows.spec.ts`, & `src/app/engine/audio-playback.service.ts` — Full 41/41 E2E suite, measure-level control events, `<ending n="1." label="1.">` volta brackets, circular string badges, `harm. 8va` artificial harmonics, and meter-aware 1-Measure Count-In.

## 3. Next Planned Session Priorities (v1.9)
1. **Multi-Page Pagination Controls (`Prev Page / Next Page`)** in the status bar or viewport for scores spanning multiple engraved pages (`toolkit.getPageCount()`).
2. **SVG Fretboard Chord Diagram Generator** for rendering classical guitar chord grids above chord symbols (`<harm>` / `<chordDef>`).
3. **Sync `help-manual.component.html`** with any new v1.9 controls and add Playwright E2E coverage.
