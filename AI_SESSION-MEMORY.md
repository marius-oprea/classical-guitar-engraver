# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v2.0.1 — 44/44 E2E + 3/3 Unit)
- **Active Release:** **v2.0.1 (Complete Concert Classical Guitar Suite)** — All **44/44 Playwright E2E tests** (`e2e/engraver.spec.ts` + `e2e/workflows.spec.ts` Flows 1–35) and **3/3 Vitest unit tests** pass green with zero TypeScript or runtime errors:
  1. **Theme-Aware Left-Dock Iconography & Layout:** Hollow whole-note icon on unified baseline, theme-scoped charcoal-gray (`#4f4943`) rhythm strokes on Ivory while Rosewood and Slate inherit `currentColor` cleanly, dynamic duration-matched Rest icon (`@switch (store.activeDuration())`), compact Triplet (`3:2`) + stretched Quintuplet (`5:4`) beamed icons (`3`/`5` digits at `y="5.5"`, beams at `y="12"`), unobstructed delete-note stem slash, uniform `38px` expanded rows, and true `42×42` square buttons when collapsed.
  2. **Dedicated 5th Inspector Tab (`Concert Guitar`) & Preserved Original 4 Tabs:** Original 4 Inspector tabs (`Guitar Techniques`, `Articulations & Tempo`, `Measures & Form`, `Settings`) retain all original custom SVG icons and circled string badges (`①–⑥`), while the 5th Inspector tab (`Concert Guitar`) organizes all cumulative concert classical guitar tools into clean sub-categories:
     - **Fretboard Chord Diagrams + Custom Grid Builder:** 16 classical presets (`E`–`Bm`) plus `+ Custom Grid` builder (`createCustomChordDiagram`) rendered via `.chord-diagram-group`.
     - **Advanced Fingering & String Span:** LH Thumb (`T`), guide slides (`-2`, `-3`, `-4`), parenthesized cautionary fingers `(2)`, alternate RH (`p/i`, `i/m`), string duration extenders (`⑤ ───┐`), and partial top-string barres (`½B III(3)`).
     - **Arpeggio, Rasgueado & Gliss:** `Arp ↑`, `Arp ↓`, `[ Non-Arp` bracket, `⊕ Golpe`, rasgueado `Strum ↑` / `Strum ↓` arrows, and wavy glissando (`gliss. ~~~`).
     - **Harmonics, Timbre & Ottava:** Open-string circle (`○`), touch-4th artificial harmonic (`◇ +4th`), percussive muted cross-head (`×`), `ord.`, `ung.`, `polp.`, and `8va` / `8vb` / `15ma` ottava spanners.
     - **Form, Tempo & Page Layout:** Segno (`𝄋`), Coda (`𝄌`), `To Coda`, metronome stamp (`♩ = BPM`), metric modulation (`♩ = ♩.`), extended classical tempos/dynamics, System/Page breaks, 1-click Time/Key grids, and `Scordatura` tuning header badge (`⑥ = D` in String 1→6 order) in Settings.
  3. **Centered Pagination Bar Below Page & Status Bar Zoom (`− 100% +`):** `.page-pagination-bar` (`‹ Page 1 / N ›`) renders centered beneath `.sheet-page` on multi-page scores; `.status-zoom` (`70%–150%`) sits cleanly on the right of `.engraver-statusbar` without overflow.
- **Mandatory Architectural & Delivery Rules (Never Violate):**
  1. **No Commercial Trademarks in Code/UI/Tests:** Never put commercial desktop notation software names in styles, templates, TypeScript, help manual, or tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Files Only (All Parts 1..N, Never Partial Middle Parts):** Whenever modifying any file, ALWAYS output the **entire file** from Part 1 through Part N (each part ≤75 lines, using `Array.of(...)` / `STANDARD_TUNING_MIDI` instead of raw bracket literals so zero blocks ever clip). NEVER output partial middle snippets alone.
  5. **Preserve Existing Custom SVGs & Button Titles:** Never replace existing custom SVG toolbar icons or change existing `title="..."` / `aria-label` strings when adding new features.
  6. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Completed & Verified Architecture (v2.0.1)
1. `src/app/engine/model/score.model.ts`, `src/app/engine/guitar/chord-diagrams.util.ts`, & `src/app/engine/serializer/mei.serializer.ts` — Full MEI 5.0 serialization for all classical guitar notations, chord grids, scordatura badges, ottavas, directional arpeggios, wavy glissandos, Segno/Coda, and page/system breaks.
2. `src/app/engine/verovio.service.ts` & `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` — Multi-page SVG rendering, chord grid SVG injection, centered pagination bar beneath `.sheet-page`, and zoom scaling.
3. `src/app/state/score.store.ts` & `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` — Full state actions, 5-tab Inspector drawer, custom chord builder, theme-scoped left-dock icons, and status bar zoom controls.
4. `src/app/ui/help-manual/help-manual.component.{ts,html,scss}` & `e2e/workflows.spec.ts` — Synced user manual (wrapped in `@if (store.helpOpen())`) and 44-test Playwright E2E suite (Flows 1–35).

## 3. Next Session Ideas (v2.1 Backlog)
- **Multi-Page Print / Export PDF All-Pages:** Render all `1..N` pages sequentially into the print container when `totalPages() > 1` so multi-page scores print/export cleanly in a single PDF pass.
- **Interactive Barre Duration Stepper (`+1 Beat` / `-1 Beat`):** Allow extending or shrinking an existing barre bracket across adjacent beats directly from quick step buttons.
- **Interactive On-Canvas Note Drag / Fretboard Inspector Card:** Optional read-out/click-to-cycle string & fret selector for the selected note.
