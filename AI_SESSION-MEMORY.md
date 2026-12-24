# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite
- **Build & Test Health:**
  - `ng serve` and `ng build` (`dist/guitar-engraver/browser`) compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **35/35 tests** (`e2e/engraver.spec.ts` 9 + `e2e/workflows.spec.ts` 26; Flow 26 tests Read-Only auto-hiding of editing docks, active playback in Read-Only mode, and Classical Guitar articulations/fermata/let-ring).
  - **Production Build & CI/CD Deployment:** Configured `angular.json` (`dist/guitar-engraver/browser`, PWA `ngsw-config.json`, `externalDependencies`, `15mb`/`20mb` budgets) and `.github/workflows/jekyll-gh-pages.yml`.
- **Settled Architectural & Delivery Rules:**
  1. **No Commercial Trademarks:** All occurrences of `"Dorico"` / `"dorico-*"` removed across styles, templates, TypeScript, help manual, and tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Files / Strict ≤75-Line Blocks Rule:** Always keep every individual markdown code fence ≤75 lines and use `Array.of(...)` for numeric literal lists so zero blocks ever clip or drop brackets.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Completed Architecture & Files
1. `src/styles.scss` & `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` — Internal score canvas scroll container (`position: fixed; top: 48px; bottom: 34px`), centered A4 sheet, clean rest visibility, hover highlights, and visible playback caret in **both Write and Read-Only modes**.
2. `src/app/ui/help-manual/help-manual.component.scss` — Theme-aware styling across Ivory Manuscript, Rosewood Night, and Slate Studio.
3. `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` — MuseScore/Figma-inspired `48px` top bar (Folder `File` dropdown + click-outside backdrop dismissal, `Write / Read Only` lock that auto-hides editing docks & Undo/Redo while keeping Playback active, icon-only transport `Play`, `Metronome`, `♩ BPM`, `A4=440Hz` playback calibration popover, `TAB ON/OFF`, `Solo/Duet`, custom themed Theme selector, `?` User Guide button) + Dual collapsible docks (`Note Entry` left, `Inspector` right with full Classical Guitar Articulations, Ornaments, Arpeggio, Glissando, Let Ring, Vibrato, Tremolo, Fermata, Grace notes, Tempo text, Breath mark, Measure Numbers, & Tunings).
4. `src/app/engine/model/score.model.ts`, `mei.serializer.ts`, `verovio.service.ts`, `fretboard.util.ts`, `audio-playback.service.ts`, `score.store.ts`, & `file-system.service.ts`.
5. `e2e/engraver.spec.ts` (9 E2E tests) & `e2e/workflows.spec.ts` (26 multi-flow E2E tests).

## 3. Next Immediate Steps (Where to Resume)
1. Paste `toolbar.component.html` (Parts 1–6), `toolbar.component.scss` (Parts 1–3), and update Flows 24 & 26 in `e2e/workflows.spec.ts`, then run `npx playwright test --reporter=list` to confirm **35/35 green**.
2. Sync `src/app/ui/help-manual/help-manual.component.html` with the new Classical Guitar notations and Read-Only/Playback controls, and run `ng build` for production verification.
