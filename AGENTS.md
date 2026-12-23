# AGENTS.md — Classical Guitar Engraver Project Specification & Guardrails

## 1. Environment & Delivery Rules
- **OS & Shell:** Windows / PowerShell. Always provide PowerShell-compatible commands (`Set-Content`, `npx playwright test`, etc.), never bash syntax.
- **Stack:** Angular 22 (Standalone Components, Signals, `ChangeDetectionStrategy.OnPush`, SCSS, Client-Side SPA/PWA), Verovio (`verovio-toolkit-wasm` 6.5.0), Playwright (`@playwright/test` with Chromium).
- **Chat Code-Block Guardrails:**
  - Keep every code block under ~120 lines (split larger files into short sequential parts: Part 1, Part 2A, Part 2B) so markdown fences never truncate.
  - Avoid forward-slash literals `/` inside regexes (use `new RegExp(...)` or `.split(...)`) and avoid bracketed array indexing in large snippets (use `.at(0)` / `.at(-1)` or `Array<T>`) so markdown formatting never alters code.
- **Component File Structure (Mandatory):** Every Angular component MUST separate its TypeScript logic, markup, and styles into three dedicated sibling files:
  - `<component-name>.component.ts` (using `templateUrl: './<component-name>.component.html'` and `styleUrl: './<component-name>.component.scss'`)
  - `<component-name>.component.html`
  - `<component-name>.component.scss`
  Never use inline `template` or `styles` strings in `.component.ts` files.
- **Complete Code Blocks Only (Mandatory):** Never provide partial middle snippets or out-of-context lines. Always output **complete methods** (from signature to closing brace), **complete SCSS rules/files**, or **complete small files** so every edit has unambiguous start and end boundaries.
- **Keep User Manual Synced (`help-manual.component.html`):** Whenever a feature, shortcut, or UI behavior is added or changed, proactively provide the updated `src/app/ui/help-manual/help-manual.component.html` so the in-app manual (`F1` / `❓ Guide`) always matches the live application.
- **No Commercial Trademarks:** Never use commercial music-software trademarks (e.g., "Dorico", "Sibelius", "Finale", "Guitar Pro") anywhere in UI labels, CSS classes, comments, or documentation. Use neutral domain terms (e.g., `engraver-toolbar`, `engraver-statusbar`, `Studio Dark`, `step-time engraving`).
- **Split Large Files into Clean Sequential Parts:** Whenever outputting a large `.html`, `.scss`, or `.ts` file (>120 lines), always split it into clearly labeled sequential parts (**Part 1 of N**, **Part 2 of N**) at logical block boundaries so every block is 100% intact and never truncated.


## 2. Domain & Music Engraving Architecture
- **Sounding-Pitch AST + Treble 8vb Transposition:**
  - `Score` AST stores **sounding pitches** (`E2` MIDI 40 on String 6 Fret 0 up to `C6` MIDI 84 on String 1 Fret 20).
  - `mei.serializer.ts` emits `<staffDef n="1" lines="5" clef.shape="G" clef.line="2" clef.dis="8" clef.dis.place="below"/>`, which instructs Verovio to transpose visual notation up one octave automatically (`E2` under 3 ledger lines, `C6` above 5 ledger lines).
- **Multi-Staff Verovio MEI 5.0 Rules:**
  - Always include `staff="1"` on `<dir>`, `<slur>`, and `<dynam>` elements when `showTablature` (`staff n="2"`) is active.
  - Wrap barre labels in `<rend fontstyle="normal">` inside `<dir staff="1" tstamp="1" startid="#...">`.
  - Single-note events serialize as `<note xml:id="${note.id}" .../>` (so `startid` targets `note.id`), whereas multi-note chords serialize as `<chord xml:id="${event.id}">`.
- **Strict Meter Normalization:**
  - Every voice mutation (`insertPitch`, `insertRest`, `setDuration`, `toggleDot`, `deleteSelected`) must call `normalizeVoiceToMeter(voice, timeSignature)` so a bar never exceeds `beats * (4 / beatType)` quarter-note beats and trailing gaps are filled with exact rests.
- **SVG Hit-Testing & Caret:**
  - `ScoreCanvasComponent` injects transparent `<rect class="hit-target" pointer-events="all">` overlays via `el.namespaceURI!` inside `.notehead` and `.rest` so hollow half/whole notes are always clickable, and renders `.dorico-caret-line` in Write Mode.

## 3. Collision-Free Keyboard Shortcuts
- `A–G`: Step note entry (nearest octave); `Shift+A–G`: Stack note onto chord.
- `Space`: Insert rest; `Backspace`: Step back if on trailing rest & clear; `Delete`: Remove single note from chord or clear event.
- `2–7`: Set duration (`32nd` to `Whole`); `.`: Toggle dot; `=/−/0`: Sharp / Flat / Natural.
- `ArrowUp/Down`: Diatonic pitch step; `Shift+ArrowUp/Down`: Octave jump; `Ctrl+ArrowUp/Down`: Shift guitar string while keeping pitch & updating TAB fret.
- `V`: Switch polyphonic voice (`V1` melody / `V2` bass); `N`: Append measure.
- `L` (or `Shift+L`): Toggle slur to next note; `H`: Toggle natural harmonic diamond; `Shift+F`: Fingering/String popover; `Alt+B`: Barre popover; `Shift+M`: Time signature; `Shift+K`: Key signature; `Shift+D`: Dynamic.
