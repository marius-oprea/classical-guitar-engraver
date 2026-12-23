# AI SESSION MEMORY & CONTINUITY CHECKPOINT
> SYSTEM / ASSISTANT INSTRUCTION: At the start of a new chat session, the user provides `AGENTS.md` (static architecture/rules) and `AI-SESSION-MEMORY.md` (current progress checkpoint). Read both carefully to resume work immediately without re-asking settled questions.
> MANDATORY END-OF-SESSION RULE: At the end of EVERY chat session (or whenever the user indicates they are wrapping up / running out of credits), you MUST proactively provide an updated `AI-SESSION-MEMORY.md` (and update `AGENTS.md` only if core architectural rules changed)—without waiting for the user to remind you. Verify every code block is completely intact and closed cleanly.

## 1. Current Project Status & Verified Test Suite
- **Build & Test Health:**
  - `ng serve` and `ng build` compile cleanly with zero errors.
  - **Vitest Unit Suite (`ng test --watch=false`):** **3/3 green** (`src/app/app.spec.ts`).
  - **Playwright E2E Suite (`npx playwright test --reporter=list`):** **26/26 green** (`e2e/engraver.spec.ts` 9/9 + `e2e/workflows.spec.ts` 17/17).
  - **Production Build & CI/CD Deployment:** Configured `angular.json` (`dist/guitar-engraver/browser`, PWA `ngsw-config.json`, `externalDependencies`, `15mb`/`20mb` budgets) and `.github/workflows/jekyll-gh-pages.yml`.
- **Settled Architectural Rule (Component Separation):**
  - Every Angular component uses external `.component.ts`, `.component.html`, and `.component.scss` files (`templateUrl` and `styleUrl`)—never inline `template` or `styles`.

## 2. Verified Files & Completed Capabilities
1. `.github/workflows/jekyll-gh-pages.yml` & `angular.json` — Production PWA build & GitHub Pages deployment pipeline.
2. `src/app/engine/model/score.model.ts` — Complete AST (`Score` with `isDuet`, `Measure` with `guitar2: GuitarStaffData`, `leftBarline` & `rightBarline: BarlineType`).
3. `src/app/engine/guitar/fretboard.util.ts` — Sounding-pitch MIDI math (`E2 = 40` to `C6 = 84`), `calculateFret()`, and `findBestStringForPitch()`.
4. `src/app/engine/serializer/mei.serializer.ts` — MEI 5.0 serializer with `<mRest>` for whole-measure rests, conditional `<staffGrp symbol="bracket">`, `Gtr. I` / `Gtr. II` duet staves, `<measure left="..." right="...">` barline variations, Treble 8vb clef, `key.sig` on `<staffDef>`, `<tuning>` (`course n="1..6"`) + `<tabGrp>`, separated Voice 1/2 fingerings, and Unicode circled string numbers.
5. `src/app/engine/verovio.service.ts` — Verovio WASM 6.5.0 wrapper with Bravura font and wider horizontal spacing.
6. `src/app/state/score.store.ts` — Signals-based Dorico state store supporting `guitarIndex: 1 | 2` (`getStaffData`, `createBlankMeasure`, `selectElement`, `selectElementById`, `syncSelectionToCaret`, `insertPitch`, `insertRest`, `toggleDuet`, `cycleGuitar`), 50-step Undo/Redo, `insertMeasureBefore()`, `insertMeasureAfter()`, `setRightBarline()`, `toggleLeftRepeat()`, `normalizeVoiceToMeter()` (beat-unit trailing rests + `<mRest>` on empty bars), strict remaining-beat clamping, and popovers.
7. `src/app/ui/score-canvas/score-canvas.component.{ts,html,scss}` (`28×28px` rest hit-targets + `.measure` click fallback), `src/app/ui/toolbar/toolbar.component.{ts,html,scss}`, `src/app/ui/popover-input/popover-input.component.{ts,html,scss}`, `src/app/ui/help-manual/help-manual.component.{ts,html,scss}` (`F1`), and `src/app/app.{ts,html,scss}`.
8. `src/app/app.spec.ts` (3/3 Vitest unit tests), `e2e/engraver.spec.ts` (9/9 E2E tests), & `e2e/workflows.spec.ts` (17/17 multi-flow E2E tests).

## 3. Next Immediate Steps (Where to Resume)
1. Implement **Project Persistence (`src/app/state/file-system.service.ts`)** (updating `toolbar.component.html`, `toolbar.component.ts`, and `app.ts` per the external component file rule):
   - Save/Load `.guitar.json` score project files locally (`Ctrl+S` / `Ctrl+O` + toolbar buttons)
   - Export `.mei` XML and `.svg` vector sheet music files
   - Automatic `localStorage` autosave recovery on browser refresh (respecting `New` reset)
   - Add Vitest unit tests for JSON score validation + Playwright E2E tests for Save/Load/Export & refresh recovery.
2. Future Milestones after Persistence:
   - Multi-page print layout & PDF export
   - Built-in WebAudio classical guitar playback with live cursor follow.
