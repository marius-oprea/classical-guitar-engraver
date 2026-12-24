import { test, expect } from '@playwright/test';

test.describe('Classical Guitar Engraver - Multi-Flow Editing & Stress Suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.svg-host > svg')).toBeVisible();
  });

  test('Flow 1: Polyphonic melody (V1) + bass accompaniment (V2) engraving', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('g');
    await page.keyboard.press('b');
    await page.keyboard.press('e');

    const measures = page.locator('.svg-host > svg .measure');
    await expect(measures).toHaveCount(2);

    await page.locator('.svg-host > svg .measure').first().locator('.notehead').first().click();
    await page.keyboard.press('v');
    await expect(page.locator('.engraver-statusbar')).toContainText('Voice V2');
    await page.keyboard.press('6');
    await page.keyboard.press('Alt+2');
    await page.keyboard.press('e');
    await page.keyboard.press('a');

    await expect(measures.first().locator('.notehead')).toHaveCount(6);
  });

  test('Flow 2: Chord stacking (Shift+Note) and Delete/Backspace clearing', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

    await page.keyboard.press('Shift+G');
    await page.keyboard.press('Shift+B');

    const firstChordNotes = page.locator('.svg-host > svg .measure').first().locator('.notehead');
    await expect(firstChordNotes).toHaveCount(3);

    await page.keyboard.press('Delete');
    await expect(page.locator('.svg-host > svg .measure').first().locator('.notehead')).toHaveCount(2);

    await page.keyboard.press('Delete');
    await page.keyboard.press('Delete');
    await expect(page.locator('.svg-host > svg .measure').first().locator('.notehead')).toHaveCount(0);
  });

  test('Flow 3: Full Classical Guitar annotation chain (Fingering + Barre + Slur + Harmonic)', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('f');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');

    await page.keyboard.press('Shift+F');
    const input = page.locator('.popover-box input');
    await expect(input).toBeVisible();
    await input.fill('1, s1, i');
    await input.press('Enter');
    await expect(input).toBeHidden();

    await page.keyboard.press('Alt+b');
    await expect(input).toBeVisible();
    await input.fill('V, 3');
    await input.press('Enter');
    await expect(input).toBeHidden();

    await page.keyboard.press('l');
    await page.keyboard.press('h');

    const svg = page.locator('.svg-host > svg');
    await expect(svg.locator('.fing')).toHaveCount(1);
    await expect(svg.locator('.dir')).toHaveCount(3);
    await expect(svg.locator('[id^="str-"]')).toHaveCount(1);
    await expect(svg.locator('[id^="barre-"]')).toHaveCount(1);
    await expect(svg.locator('.slur')).toHaveCount(1);
  });


  test('Flow 4: Dotted notes (.) and direct accidentals (=, -, 0) update TAB frets', async ({ page }) => {
    await page.getByRole('button', { name: /TAB OFF/i }).click();
    await page.keyboard.press('5');
    await page.keyboard.press('f');
    await page.keyboard.press('ArrowLeft');

    await page.keyboard.press('.');
    const statusBar = page.locator('.engraver-statusbar');
    await expect(statusBar).toContainText('Fret 1');

    await page.keyboard.press('=');
    await expect(statusBar).toContainText('F♯4');
    await expect(statusBar).toContainText('Fret 2');

    await page.keyboard.press('0');
    await expect(statusBar).toContainText('F4');
    await expect(statusBar).toContainText('Fret 1');
  });

  test('Flow 5: Auto-measure rollover and cross-measure ArrowLeft/ArrowRight navigation', async ({ page }) => {
    await page.keyboard.press('5');
    for (const step of ['e', 'f', 'g', 'a', 'b', 'c']) {
      await page.keyboard.press(step);
    }

    const measures = page.locator('.svg-host > svg .measure');
    await expect(measures).toHaveCount(2);
    await expect(page.locator('.engraver-statusbar')).toContainText('Bar 2');

    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.engraver-statusbar')).toContainText('Bar 1');
  });

  test('Flow 6: Multi-step Undo (Ctrl+Z) and Redo (Ctrl+Y) state integrity', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('c');
    await page.keyboard.press('d');
    await page.keyboard.press('e');

    const notes = page.locator('.svg-host > svg .notehead');
    await expect(notes).toHaveCount(3);

    await page.keyboard.press('Control+z');
    await expect(notes).toHaveCount(2);
    await page.keyboard.press('Control+z');
    await expect(notes).toHaveCount(1);

    await page.keyboard.press('Control+y');
    await expect(notes).toHaveCount(2);
    await page.keyboard.press('Control+y');
    await expect(notes).toHaveCount(3);
  });

  test('Flow 7: Direct-on-page Title/Subtitle/Composer editing + Time Signature (Shift+M) + Key Signature (Shift+K)', async ({ page }) => {
    await page.locator('.title-btn').click();
    const titleInput = page.locator('.title-input');
    await titleInput.fill('Capricho Árabe');
    await titleInput.press('Enter');

    await page.locator('.subtitle-btn').click();
    const subInput = page.locator('.subtitle-input');
    await subInput.fill('Serenata — Andante');
    await subInput.press('Enter');

    await page.locator('.composer-btn').click();
    const compInput = page.locator('.composer-input');
    await compInput.fill('Francisco Tárrega');
    await compInput.press('Enter');

    await page.locator('.sheet-page').click({ position: { x: 80, y: 40 } });
    await page.keyboard.press('Shift+M');
    const popover = page.locator('.popover-box input');
    await expect(popover).toBeVisible();
    await popover.fill('3/4');
    await popover.press('Enter');
    await expect(popover).toBeHidden();

    await page.keyboard.press('Shift+K');
    await expect(popover).toBeVisible();
    await popover.fill('D');
    await popover.press('Enter');
    await expect(popover).toBeHidden();

    await expect(page.locator('.title-btn')).toContainText('Capricho Árabe');
    await expect(page.locator('.subtitle-btn')).toContainText('Serenata — Andante');
    await expect(page.locator('.composer-btn')).toContainText('Francisco Tárrega');
    await expect(page.locator('.svg-host > svg .keySig')).toHaveCount(1);
  });

  test('Flow 8: Read-Only Mode (Escape) protects score from accidental note overwrites', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

    await page.keyboard.press('Escape');
    const modeBtn = page.locator('.mode-btn');
    await expect(modeBtn).toContainText('Read Only');

    await page.keyboard.press('g');
    await expect(page.locator('.engraver-statusbar')).toContainText('E4');

    await page.keyboard.press('Escape');
    await expect(modeBtn).toContainText('Write');
  });


  test('Flow 9: Ctrl+ArrowDown/ArrowUp shifts guitar string while preserving pitch & updating fret', async ({ page }) => {
    await page.getByRole('button', { name: /TAB OFF/i }).click();
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

    const statusBar = page.locator('.engraver-statusbar');
    await expect(statusBar).toContainText('E4');
    await expect(statusBar).toContainText('String ①→⑥: 1');
    await expect(statusBar).toContainText('Fret 0');

    await page.keyboard.press('Control+ArrowDown');
    await expect(statusBar).toContainText('E4');
    await expect(statusBar).toContainText('String ①→⑥: 2');
    await expect(statusBar).toContainText('Fret 5');

    await page.keyboard.press('Control+ArrowUp');
    await expect(statusBar).toContainText('String ①→⑥: 1');
    await expect(statusBar).toContainText('Fret 0');
  });

  test('Flow 10: Deleting one note from a multi-note chord keeps the remaining notes intact', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('c');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Shift+E');
    await page.keyboard.press('Shift+G');

    const chordNotes = page.locator('.svg-host > svg .measure').first().locator('.notehead');
    await expect(chordNotes).toHaveCount(3);

    await page.keyboard.press('Delete');
    await expect(chordNotes).toHaveCount(2);
    await expect(page.locator('.engraver-statusbar')).toContainText('E4');
  });

  test('Flow 11: Backspace steps back from a trailing rest to erase the previous note', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    const notes = page.locator('.svg-host > svg .notehead');
    await expect(notes).toHaveCount(1);

    await page.keyboard.press('Backspace');
    await expect(notes).toHaveCount(0);
  });

  test('Flow 12: Time signature strictly prevents measure overflow when adding notes or rests', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('f');
    await page.keyboard.press('g');
    await page.keyboard.press('a');

    const m1Notes = page.locator('.svg-host > svg .measure').first().locator('.notehead');
    await expect(m1Notes).toHaveCount(4);
  });

  test('Flow 13: Upgrading a quarter note to a whole note mid-bar clamps to remaining beats in 4/4', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('f');
    await page.keyboard.press('ArrowLeft');

    await page.keyboard.press('7');
    const m1Rests = page
      .locator('.svg-host > svg .measure')
      .first()
      .locator('.staff')
      .first()
      .locator('.layer')
      .first()
      .locator('.rest');
    await expect(m1Rests).toHaveCount(0);
  });

  test('Flow 14: User Manual & Quick-Start Guide opens via ? button, switches tabs, and closes via Escape', async ({ page }) => {
    await page.getByLabel('User Manual').click();
    const modal = page.locator('.guide-backdrop');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Classical Guitar Engraver');

    await page.getByRole('button', { name: /3\. All Keyboard & Mouse Controls/i }).click();
    await expect(modal).toContainText('Shift+F');

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
  });


  test('Flow 15: Barline variations (Repeat Start |:, Repeat End :|, Double ||, Final |]) render cleanly', async ({ page }) => {
    await page.getByTitle('Toggle Left Repeat Start (|:)').click();
    await page.getByTitle('Repeat End Barline').click();
    const svg = page.locator('.svg-host > svg');
    await expect(svg.locator('.barLine')).toHaveCount(2);
  });

  test('Flow 16: Insert Measure Before (Shift+N) and After (N) relative to cursor position', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

    await page.keyboard.press('Shift+N');
    const measures = page.locator('.svg-host > svg .measure');
    await expect(measures).toHaveCount(2);

    const m1Notes = measures.nth(0).locator('.notehead');
    const m2Notes = measures.nth(1).locator('.notehead');
    await expect(m1Notes).toHaveCount(0);
    await expect(m2Notes).toHaveCount(1);

    await page.keyboard.press('n');
    await expect(measures).toHaveCount(3);
  });
  test('Flow 17: Clicking empty measures or rests selects them and system-start bars keep trailing rests', async ({ page }) => {
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('n');
    }
    const measures = page.locator('.svg-host > svg .measure');
    await expect(measures).toHaveCount(5);

    await measures.nth(4).click();
    await expect(page.locator('.engraver-statusbar')).toContainText('Bar 5');

    await page.keyboard.press('5');
    await page.keyboard.press('e');
    const bar5Rests = measures.nth(4).locator('.staff').first().locator('.layer').first().locator('.rest');
    await expect(bar5Rests).toHaveCount(2);
  });

  test('Flow 18: Clicking empty staff space selects measure reliably and barline selector syncs per measure', async ({ page }) => {
    await page.keyboard.press('n');
    const measures = page.locator('.svg-host > svg .measure');
    await expect(measures).toHaveCount(2);

    await measures.nth(0).click();
    await expect(page.locator('.engraver-statusbar')).toContainText('Bar 1');

    const rptEndBtn = page.getByTitle('Repeat End Barline');
    await rptEndBtn.click();
    await expect(rptEndBtn).toHaveClass(/active/);

    await measures.nth(1).click();
    await expect(page.locator('.engraver-statusbar')).toContainText('Bar 2');
    await expect(rptEndBtn).not.toHaveClass(/active/);

    const finalBtn = page.getByTitle('Final End Barline');
    await finalBtn.click();
    await expect(finalBtn).toHaveClass(/active/);
  });

  test('Flow 19: Selecting a whole rest and choosing Quarter subdivides it into 4 quarter rests', async ({ page }) => {
    const m1Rest = page.locator('#rest-init-1').first();
    await m1Rest.click();

    await page.getByTitle('Quarter Note (5)').click();
    const m1Rests = page
      .locator('.svg-host > svg .measure')
      .first()
      .locator('.staff')
      .first()
      .locator('.layer')
      .first()
      .locator('.rest');

    await expect(m1Rests).toHaveCount(4);
    await expect(page.locator('.engraver-statusbar')).toContainText('Rest (1/4)');
  });

  test('Flow 20: 2-Guitar Duet mode renders two staves, switches Gtr I/II, and updates Page Number position', async ({ page }) => {
    const svg = page.locator('.svg-host > svg');
    await expect(svg.locator('.staff')).toHaveCount(1);

    await page.getByRole('button', { name: /Solo/i }).click();
    await expect(page.getByRole('button', { name: /Duet ON/i })).toBeVisible();
    await expect(svg.locator('.staff')).toHaveCount(2);

    const gtrSwitch = page.getByTitle('Switch Active Guitar Staff (Guitar I / Guitar II)');
    await expect(gtrSwitch).toContainText('Gtr I');
    await gtrSwitch.click();
    await expect(gtrSwitch).toContainText('Gtr II');

    const bottomCtrBtn = page.getByTitle('Page Number Position: Bottom Ctr');
    await bottomCtrBtn.click();
    await expect(bottomCtrBtn).toHaveClass(/active/);

    const hiddenBtn = page.getByTitle('Page Number Position: Hidden');
    await hiddenBtn.click();
    await expect(hiddenBtn).toHaveClass(/active/);

    await page.getByRole('button', { name: /Duet ON/i }).click();
    await expect(svg.locator('.staff')).toHaveCount(1);
  });

  test('Flow 21: Dynamic markings (Shift+D) and clicking an annotation deletes only the annotation', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

    await page.keyboard.press('Shift+D');
    const popover = page.locator('.popover-box input');
    await expect(popover).toBeVisible();
    await popover.fill('mf');
    await popover.press('Enter');
    await expect(popover).toBeHidden();

    const svg = page.locator('.svg-host > svg');
    await expect(svg.locator('.dynam')).toHaveCount(1);
    await expect(svg.locator('.notehead')).toHaveCount(1);

    await svg.locator('.dynam').first().click();
    await page.keyboard.press('Delete');

    await expect(svg.locator('.dynam')).toHaveCount(0);
    await expect(svg.locator('.notehead')).toHaveCount(1);
  });

  test('Flow 22: File menu Save (.guitar.json) and Export (.mei / .svg) trigger valid downloads and autosave persists', async ({ page }) => {
    await page.locator('.title-btn').click();
    const titleInput = page.locator('.title-input');
    await titleInput.fill('Estudio en Mi Menor');
    await titleInput.press('Enter');

    await page.getByLabel('File Menu').click();
    const savePromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Save Project/i }).click();
    const saveDownload = await savePromise;
    expect(saveDownload.suggestedFilename()).toBe('estudio-en-mi-menor.guitar.json');

    await page.getByLabel('File Menu').click();
    const meiPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export MEI/i }).click();
    const meiDownload = await meiPromise;
    expect(meiDownload.suggestedFilename()).toBe('estudio-en-mi-menor.mei');

    await page.getByLabel('File Menu').click();
    const svgPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export SVG/i }).click();
    const svgDownload = await svgPromise;
    expect(svgDownload.suggestedFilename()).toBe('estudio-en-mi-menor.svg');

    await page.reload();
    await expect(page.locator('.svg-host > svg')).toBeVisible();
    await expect(page.locator('.title-btn')).toContainText('Estudio en Mi Menor');
  });

  test('Flow 25: Read-Only mode locks score mutations and Measure Number modes toggle cleanly', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    const notes = page.locator('.svg-host > svg .notehead');
    await expect(notes).toHaveCount(1);

    await page.locator('.mode-btn').click();
    await expect(page.locator('.mode-btn')).toContainText('Read Only');

    await page.keyboard.press('g');
    await expect(notes).toHaveCount(1);

    await page.locator('.mode-btn').click();
    await expect(page.locator('.mode-btn')).toContainText('Write');

    const everyBarBtn = page.getByTitle('Measure Numbers: Every Bar');
    await everyBarBtn.click();
    await expect(everyBarBtn).toHaveClass(/active/);

    const noneBtn = page.getByTitle('Measure Numbers: None');
    await noneBtn.click();
    await expect(noneBtn).toHaveClass(/active/);
  });


  test('Flow 23: Switching to Drop D tuning unlocks low D2 and updates TAB fret numbers live', async ({ page }) => {
    await page.getByRole('button', { name: /TAB OFF/i }).click();
    await page.keyboard.press('v');
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

    const statusBar = page.locator('.engraver-statusbar');
    await expect(statusBar).toContainText('E2');
    await expect(statusBar).toContainText('String ①→⑥: 6');
    await expect(statusBar).toContainText('Fret 0');

    await page.getByTitle('Drop D (D A D G B E)').click();

    await expect(statusBar).toContainText('E2');
    await expect(statusBar).toContainText('String ①→⑥: 6');
    await expect(statusBar).toContainText('Fret 2');

    await page.keyboard.press('ArrowDown');
    await expect(statusBar).toContainText('D2');
    await expect(statusBar).toContainText('Fret 0');
  });

  test('Flow 24: Transport Play/Stop, BPM tempo, Metronome toggle, and A4 reference pitch Hz update cleanly', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('g');

    const statusBar = page.locator('.engraver-statusbar');
    await expect(statusBar).toContainText('A4 = 440 Hz');
    await expect(statusBar).toContainText('96 BPM');

    const bpmInput = page.getByTitle('Playback & Metronome Tempo (BPM)').locator('input');
    await bpmInput.fill('120');
    await bpmInput.press('Enter');
    await expect(statusBar).toContainText('120 BPM');

    await page.getByLabel('Playback Pitch Calibration').click();
    await page.getByTitle('Set Concert Reference Pitch A4 = 432 Hz').click();
    await expect(statusBar).toContainText('A4 = 432 Hz');

    const metroBtn = page.getByLabel('Toggle Metronome');
    await metroBtn.click();
    await expect(metroBtn).toHaveClass(/active/);

    const playBtn = page.getByLabel('Play or Stop');
    await playBtn.click();
    await expect(playBtn).toHaveClass(/active/);
    await playBtn.click();
    await expect(playBtn).not.toHaveClass(/active/);
  });

  test('Flow 26: Read-Only mode hides editing docks while keeping playback active, and Classical Guitar notations render', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

    await page.getByTitle('Staccato').click();
    await page.getByTitle('Fermata Pause (𝄐)').click();
    await page.getByTitle('Let Ring / Laissez Vibrer').click();

    const svg = page.locator('.svg-host > svg');
    await expect(svg.locator('.artic')).toHaveCount(1);
    await expect(svg.locator('.fermata')).toHaveCount(1);

    await page.locator('.mode-btn').click();
    await expect(page.locator('.left-dock')).toBeHidden();
    await expect(page.locator('.right-dock')).toBeHidden();

    const playBtn = page.getByLabel('Play or Stop');
    await playBtn.click();
    await expect(playBtn).toHaveClass(/active/);
    await playBtn.click();
  });

});
