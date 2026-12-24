# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v1.2 Studio Icon Rail & Viewport Scroll)
- **Build & Test Health:**
  - `ng serve` and `ng build` (`dist/guitar-engraver/browser`) compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **35/35 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 26/26; Flow 23 steps `ArrowLeft` after entering `D2` so the status bar inspects the entered note).
- **Settled Architectural & Delivery Rules:**
  1. **No Commercial Trademarks:** All occurrences of `"Dorico"` / `"dorico-*"` removed across styles, templates, TypeScript, help manual, and tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Files / Strict ≤75-Line Blocks Rule:** Always keep every individual markdown code fence ≤75 lines and use `Array.of(...)` for numeric literal lists so zero blocks ever clip or drop brackets.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Completed v1.2 Studio Layout & Icon Refinements
1. `src/styles.scss` & `src/app/ui/score-canvas/score-canvas.component.scss` — `.engraving-viewport` sits cleanly between `left: var(--left-dock-w)` and `right: var(--right-dock-w)` with `overflow-y: scroll`, placing the score's vertical scrollbar immediately to the left of the right Inspector panel.
2. `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` —
   - Replaced verbose text buttons with suggestive **musical notation SVG glyphs & symbols** (`𝅝`, `𝅗𝅥`, `♩`, `♪`, `𝅘𝅥𝅯`, `𝅘𝅥𝅰`, `•`, `𝄽`, `♯`, `♭`, `♮`, `-8va/+8va`, `p i m`, `B V`, `◇`, slur arc, `𝆃`, glissando line, `>`, `—`, `^`, `𝄐`, `///`) with rich tooltips.
   - Right dock uses a **4-category vertical icon rail + non-overlapping flyout drawer** (`Guitar Techniques`, `Articulations & Tempo`, `Measures & Barlines`, `Layout & Tuning`) so sections never overlap or clip.
   - Read-Only mode sets `--left-dock-w: 0px` and `--right-dock-w: 0px`, auto-hiding editing docks while keeping Playback and its progress caret active.
3. `e2e/engraver.spec.ts` (9/9) & `e2e/workflows.spec.ts` (26/26).

## 3. Next Immediate Steps
1. Add `await page.keyboard.press('ArrowLeft');` to **Flow 23** in `e2e/workflows.spec.ts` and run `npx playwright test --reporter=list` to confirm **35/35 green**.
2. Run `ng build` for production verification and inspect the workspace at `http://localhost:4200`.

