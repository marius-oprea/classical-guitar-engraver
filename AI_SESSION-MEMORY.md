# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v1.5 Complete — 40/40 E2E Tests + 3/3 Unit Tests)
- **Build & Test Health:**
  - `ng serve` and `ng build` (`dist/guitar-engraver/browser`) compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **40/40 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 31/31).
- **Settled Architectural & Delivery Rules:**
  1. **No Commercial Trademarks:** All occurrences of `"Dorico"` / `"dorico-*"` removed across styles, templates, TypeScript, help manual, and tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Files / Strict ≤75-Line Blocks Rule:** Always provide complete files or complete methods in numbered parts ≤75 lines each, and use `STANDARD_TUNING_MIDI` / `Array.of(...)` instead of raw bracket literals so zero blocks ever clip or drop brackets.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Completed v1.5 Architecture & Complete Files
1. `e2e/workflows.spec.ts` — Full 31-flow E2E suite (plus 9 core audit tests in `e2e/engraver.spec.ts` = **40/40 green**) covering Meter-Aware 1-Measure Count-In (`Count-In: 1 / 3` in `3/4`), Stop-to-Origin Rewind, Read-Only Mode Click Lock + Live Playhead (`toHaveCount(1)` on `.caret-line`), Tuplets (`3:2`), Ties (`‿`), Double Sharps/Flats (`𝄪`/`𝄫`) with live TAB fret updates, 1-Click LH/RH Fingerings, Artificial Harmonics (`◇ +12`), Bartók Snap Pizzicato, Hairpins, and `1.`/`2.` Volta Endings.
2. `src/app/engine/audio-playback.service.ts` & `src/app/ui/score-canvas/score-canvas.component.ts` — 60fps `requestAnimationFrame` smooth playhead sweep (`playheadFrame` interpolating `caretX` smoothly across each note/measure) + **Meter-Aware 1-Measure Count-In (`getMeterPulseSpec`)** matching the starting measure's exact time signature (simple meters click each beat `4 / beatType`; compound meters `6/8`, `9/8`, `12/8` pulse in dotted-quarter groups `1.5` quarter beats each), plus true `stop()` rewind (`originCaret` + `originSelectedId`) and simultaneous `V1 + V2` + 2-Guitar Duet audio.
3. `src/app/ui/score-canvas/score-canvas.component.{html,scss}` — Constant-height 5-line staff playhead & selection cursor (`getStaffLinesBounds`), uniform staff-only `.measure-hit-target` hover tint, hover highlights strictly scoped to `.svg-host.interactive-mode` (`writeMode() && !audio.isPlaying()`), locked Read-Only Mode clicks, and pixel-centered `50vw` A4 sheet with exact `28px` top/bottom desk margins.
4. `src/app/engine/model/score.model.ts`, `mei.serializer.ts`, `score.store.ts`, & `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` — Full Concert Classical Guitar AST, MEI 5.0 emission, 24px vector SVG icons across all panels, and dynamic `--right-rail-w` scrollbar tracking (`284px` / `48px` / `0px`).

## 3. Next Roadmap Ideas (v1.6)
1. **Sync User Manual (`src/app/ui/help-manual/help-manual.component.html`):** Document the Meter-Aware 1-Measure Count-In, smooth 60fps playhead, and all v1.4/v1.5 Classical Guitar tools.
2. **Multi-Page Pagination Controls (`Prev Page / Next Page`) & SVG Fretboard Chord Diagram Generator.**
