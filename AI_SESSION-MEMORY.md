# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite (v1.9 — 44/44 E2E + 3/3 Unit)
- **Active Release:** **v1.9** — All **44/44 Playwright E2E tests** (`e2e/engraver.spec.ts` + `e2e/workflows.spec.ts` Flows 1–35) and **3/3 Vitest unit tests** pass green with zero TypeScript or runtime errors. All original v1.8.15 custom SVG toolbar icons are preserved intact alongside the new v1.9 engraving tools:
  1. **Multi-Page Pagination (`‹ Page 1 / N ›`) & Layout Breaks:** `VerovioService.renderMeiToSvg()` returns `{ svg, pageCount, renderedPage }`, automatically switching `breaks: 'encoded'` when `<pb/>` or `<sb/>` is present and `breaks: 'auto'` otherwise; `ScoreStore` exposes `currentPage`, `totalPages`, `prevPage()`, `nextPage()`, `toggleSystemBreak()`, and `togglePageBreak()`; `.engraver-statusbar` renders `‹ Page X / N ›` whenever `totalPages() > 1`.
  2. **SVG Fretboard Chord Diagrams:** 16 classical guitar chord grids (`E`, `Em`, `E7`, `Am`, `A`, `A7`, `C`, `Cmaj7`, `G`, `G7`, `D`, `Dm`, `D7`, `F`, `B7`, `Bm`) in `src/app/engine/guitar/chord-diagrams.util.ts` rendered above annotated beats via `appendChordDiagramToSvg()` in `verovio.service.ts` and `ScoreCanvasComponent.injectChordDiagrams()` (`.chord-diagram-group`).
  3. **Advanced Classical Guitar Palette Additions:** Left-hand thumb (`T`) fingering, ottava spanners (`8va` / `8vb` via `<octave dis="8">`), directional arpeggio sweeps (`Arp ↑` / `Arp ↓` via `<arpeg plist="#chordOrNoteId" order="up|down" arrow="true">`), metronome mark stamp (`♩ = BPM`), expanded classical tempo markings (`Grave` through `Presto`, `accel.`, `rall.`), extended dynamics (`ppp`–`dim.`), and 1-click Time & Key signature grids.
- **Mandatory Architectural & Delivery Rules (Never Violate):**
  1. **No Commercial Trademarks in Code/UI/Tests:** Never put commercial desktop notation software names in styles, templates, TypeScript, help manual, or tests.
  2. **Keep `verovio` (`verovio-toolkit-wasm` 6.5.0) via `package.json`.**
  3. **Component File Separation:** Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`).
  4. **Complete Files Only (All Parts 1..N, Never Partial Middle Parts):** Whenever modifying any file, ALWAYS output the **entire file** from Part 1 through Part N (each part ≤75 lines, using `Array.of(...)` / `STANDARD_TUNING_MIDI` instead of raw bracket literals so zero blocks ever clip). NEVER output partial middle snippets alone.
  5. **Preserve Existing Custom SVGs & Button Titles:** Never replace existing custom SVG toolbar icons or change existing `title="..."` / `aria-label` strings when adding new features.
  6. **Keep User Manual Synced (`help-manual.component.html`):** Always update `src/app/ui/help-manual/help-manual.component.html` whenever features, shortcuts, or UI behaviors change.

## 2. Completed & Verified Files (v1.9)
1. `src/app/engine/model/score.model.ts`, `src/app/engine/guitar/chord-diagrams.util.ts`, & `src/app/engine/serializer/mei.serializer.ts` — Full MEI 5.0 serialization including `ChordDiagramSpec`, `LeftHandFinger` (`0–4`, `'T'`), `<octave dis="8">`, `<arpeg plist="#chordOrNoteId" order="up|down" arrow="true">`, `<tempo>` BPM marks, `<sb/>`, `<pb/>`, and mid-score `<scoreDef>` meter/key changes.
2. `src/app/engine/verovio.service.ts` & `src/app/ui/score-canvas/score-canvas.component.ts` — Multi-page SVG rendering (`pageCount`, `renderedPage`) and SVG fretboard chord grid injection (`.chord-diagram-group`).
3. `src/app/state/score.store.ts` & `src/app/ui/toolbar/toolbar.component.{ts,html,scss}` — Complete v1.9 state actions and UI controls with all original v1.8.15 custom SVGs preserved intact.
4. `src/app/ui/help-manual/help-manual.component.html` & `e2e/workflows.spec.ts` — Synced user manual and 44-test Playwright E2E suite (Flows 1–35).

## 3. Cumulative Concert Classical Guitar Roadmap (v2.0 & v2.1 — Remaining 12 Items for 100% Parity)
Audited across leading desktop notation suites to achieve 100% feature parity for concert classical guitar repertoire (Villa-Lobos, Brouwer, Barrios, Rodrigo, Ponce, and modern transcriptions):

### Phase A (v2.0 — Core Concert Engraving & Chord Builder)
1. **Bracketed Barre Duration Hook (`BV ───────┐`) & String-Span Barres (`½BV(3)`):** Render a horizontal extender line with a downward release hook (`lendsym="angledown"` / SVG hook) across spanned target beats, plus optional top-string span notation (`BIII(4)`).
2. **Custom Fretboard Chord Grid Builder Popover:** Popover/modal allowing users to stamp custom movable chord voicings (custom chord name, base fret `1–19`, per-string `x`/`0`/fret, and finger numbers `1–4`).
3. **Touch-4th Artificial Harmonic & Open-String Circle (`○`):** Support dual-notehead artificial harmonics (stopped base note + hollow diamond 4th above) and open-string harmonic circle (`○`) alongside existing diamond noteheads and `harm. 8va`.
4. **Wavy Glissando (`gliss. ~~~`) & Non-Arpeggiato Bracket (`[`):** Add wavy glissando line style (`<gliss lform="wavy">`) and square non-arpeggiato chord bracket (`[`) in *Barres, Slurs & Harmonics*.
5. **Rasgueado Strum Arrows (`↑` / `↓`) & Golpe Symbol (`⊕`):** Dedicated directional strum arrows and percussive *golpe* glyph (`⊕`) alongside `rasg.` and `Golpe` text marks.
6. **Multi-Page Print / Export PDF All-Pages:** Render all `1..N` pages sequentially into the print sheet container when `totalPages() > 1` so multi-page scores print/export cleanly in a single PDF pass.

### Phase B (v2.1 — Advanced Fingering, Timbre, Scordatura & Form)
7. **Extended Left-Hand & Right-Hand Fingerings:** Guide-finger slide lines for all fingers (`-1`, `-2`, `-3`, `-4`), parenthesized cautionary fingerings `(1)`–`(4)`, and right-hand alternate/rest-stroke indicators (`p/i`, *apoyando* wedge).
8. **String Duration Extender Lines (`⑤ ────┐`) & Scordatura Tuning Header Badge:** Horizontal duration hook for single-string passages (*sul G* / *⑤ ───┐*) and automatic/toggleable first-system scordatura badge (e.g., `⑥ = D`, `③ = F♯`) when non-standard tuning is selected.
9. **Extended Timbre & Percussive Noteheads:** Add `ord.` (*ordinario*), `ung.` (*unghiato* / nail), `polp.` (*polpastrello* / flesh), and dead-note / percussive cross-head (`head.shape="x"`) toggle for *tambora* / muted strums.
10. **Segno (`𝄋`), Coda (`𝄌`), `To Coda`, `rit.`, `tempo primo` & Metric Modulation (`♩ = ♩.`):** Complete standard classical form navigation and tempo transitions in *Articulations & Tempo* and *Measures & Form*.
11. **Ottava Quindicesima (`15ma`):** Two-octave ottava spanner for extreme upper-register harmonics.
12. **Sync User Manual (`help-manual.component.html`) & E2E Tests (`e2e/workflows.spec.ts`):** Document all v2.0/v2.1 tools and add Playwright E2E flows verifying every new symbol.

