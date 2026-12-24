# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v1.7.5 Complete — 41/41 E2E Tests + 3/3 Unit Tests)
- **Build & Test Health:**
  - `ng serve` and `ng build` (`dist/guitar-engraver/browser`) compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **41/41 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 32/32).
- **Mandatory Architectural & Delivery Rules (Never Violate):**
  1. **No Commercial Trademarks in Code/UI/Tests:** Never put `"Dorico"` / `"dorico-*"` or other commercial product names in styles, templates, TypeScript, help manual, or tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Files Only (All Parts 1..N, Never Partial Middle Parts):** Whenever modifying any file, ALWAYS output the **entire file** from Part 1 through Part N (each part ≤75 lines, using `STANDARD_TUNING_MIDI` / `Array.of(...)` instead of raw bracket literals so zero blocks ever clip). NEVER output just "Part 2 of 3" alone—partial parts are treated as forbidden code snippets.
  5. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Completed v1.7.5 Architecture & Complete Files
1. `src/app/engine/serializer/mei.serializer.ts` & `src/app/engine/guitar/fretboard.util.ts` — Measure-level control events (`<fing>`, `<dir>`, `<dynam>`, `<slur>`, `<hairpin>`, `<fermata>`, `<arpeg>`, `<trill>`, `<breath>`), `<ending n="1." label="1.">` volta brackets, `<dir xml:id="str-...">` circular string badges (`<rend fontstyle="normal" fontweight="bold">`), `harm. 8va` artificial harmonics, and `getStepAndAlterFromMidi`.
2. `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` — Collapsible sub-panel accordion headers (`+` / `−`) across all right-side inspector cards, `28×28` vector Double Sharp (`𝄪`) SVG, standardized `44×44` square tiles and `38px` labeled buttons with `font-weight: 600` and `0px` corners, complete classical guitar strokes/timbre/positions (`apoy.`, `tir.`, `rasg.`, `tamb.`, `Golpe`, `pizz.`, `camp.`, `pont.`, `tasto`, `nat.`, `c.B`, `Capo II`, `Pos. I–XII`).
3. `src/app/ui/popover-input/popover-input.component.{ts,html,scss}` & `src/app/ui/help-manual/help-manual.component.{ts,html,scss}` — Emoji-free popovers with `Cancel` + `Apply`, synced User Manual (`Shift+F` & all v1.7 tools), and sharp `0px` dialog frames.
4. `src/app/state/score.store.ts`, `e2e/workflows.spec.ts`, `src/app/engine/audio-playback.service.ts`, & `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` — Full 41/41 E2E suite, Dot + Whole Note clamping, sticky pre-entry accidentals, dynamic Rest SVG icon, 60fps `requestAnimationFrame` smooth playhead sweep, meter-aware 1-Measure Count-In, and pixel-centered `50vw` A4 sheet.

## 3. Next Planned Session Priorities (v1.8 — Engraving Iconography & Panel Polish)
1. **Standard Music Engraving Iconography Overhaul (`toolbar.component.{html,scss}`):** Replace text-label buttons in the left/right panels (such as `B V`, `½B V`, `c.B`, `Capo`, `Cresc. (<)`, `Dim. (>)`, `1st/2nd Ending`, `Repeat |:`, `Meter`, `Key`, `D.S./Coda`, `- 8va / + 8va`) with authentic, crisp **SMuFL / standard engraving vector SVG icons** modeled on industry-standard notation workspaces (MuseScore, Sibelius, Finale, Steinberg engraving conventions).
2. **Cleaner Dialog Close Button (`help-manual.component.{html,scss}`):** Replace `✕ Close` in the User Manual header with a simple, minimal `✕` icon button matching the popover close button (`30×30`).
3. **Side Panel Layout Refinement (`toolbar.component.{html,scss}`):** Unify panel header alignment, spacing, and card hierarchy so left and right docks look cohesive and uncluttered.
4. **Multi-Page Pagination Controls (`Prev Page / Next Page`) & SVG Fretboard Chord Diagram Generator.**
