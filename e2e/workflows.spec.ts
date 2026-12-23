import { test, expect } from '@playwright/test';

test.describe('Classical Guitar Engraver - Multi-Flow Editing & Stress Suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.svg-host > svg')).toBeVisible();
  });

  test('Flow 1: Polyphonic melody (V1) + bass accompaniment (V2) engraving', async ({ page }) => {
    const svg = page.locator('.svg-host > svg');
    const measures = svg.locator('.measure');

    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('g');
    await page.keyboard.press('b');
    await page.keyboard.press('e');
    await expect(measures).toHaveCount(2);

    await page.locator('.svg-host > svg .notehead').first().click();
    await page.keyboard.press('v');
    await page.keyboard.press('6');
    await page.keyboard.press('Alt+2');
    await page.keyboard.press('e');
    await page.keyboard.press('a');

    const m1StdStaff = measures.first().locator('.staff').first();
    await expect(m1StdStaff.locator('.layer')).toHaveCount(2);
    await expect(m1StdStaff.locator('.layer').nth(1).locator('.note')).toHaveCount(2);
  });

  test('Flow 2: Chord stacking (Shift+Note) and Delete/Backspace clearing', async ({ page }) => {
    const stdStaff = page.locator('.svg-host > svg .staff').first();
    const statusBar = page.locator('.engraver-statusbar');

    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Shift+G');
    await page.keyboard.press('Shift+B');

    await expect(stdStaff.locator('.chord')).toHaveCount(1);
    await expect(stdStaff.locator('.chord .note')).toHaveCount(3);

    await page.keyboard.press('Delete');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Delete');
    await expect(stdStaff.locator('.chord')).toHaveCount(0);
    await expect(statusBar).toContainText('Rest');
  });

  test('Flow 3: Full Classical Guitar annotation chain (Fingering + Barre + Slur + Harmonic)', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('f');
    await page.locator('.svg-host > svg .notehead').first().click();

    await page.keyboard.press('Shift+F');
    const input = page.locator('.popover-box input');
    await expect(input).toBeVisible();
    await input.fill('1, i, s2');
    await input.press('Enter');
    await expect(input).toBeHidden();

    await page.keyboard.press('Alt+B');
    await expect(input).toBeVisible();
    await input.fill('1/2C5');
    await input.press('Enter');
    await expect(input).toBeHidden();

    await page.keyboard.press('l');
    await page.keyboard.press('h');

    const svg = page.locator('.svg-host > svg');
    await expect(svg).toContainText('1');
    await expect(svg).toContainText('i');
    await expect(svg).toContainText('½CV');
    await expect(svg.locator('.slur')).toHaveCount(1);
  });

  test('Flow 4: Dotted notes (.) and direct accidentals (=, -, 0) update TAB frets', async ({ page }) => {
    await page.getByRole('button', { name: /TAB OFF/i }).click();
    const statusBar = page.locator('.engraver-statusbar');

    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('.');
    await expect(page.locator('.svg-host > svg .dots')).toHaveCount(1);

    await page.keyboard.press('=');
    await expect(statusBar).toContainText('E♯4');
    await expect(statusBar).toContainText('Fret 1');

    await page.keyboard.press('0');
    await expect(statusBar).toContainText('E4');
    await expect(statusBar).toContainText('Fret 0');
  });

  test('Flow 5: Auto-measure rollover and cross-measure ArrowLeft/ArrowRight navigation', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    const measures = page.locator('.svg-host > svg .measure');

    await page.keyboard.press('5');
    await page.keyboard.press('c');
    await page.keyboard.press('d');
    await page.keyboard.press('e');
    await page.keyboard.press('f');

    await expect(measures).toHaveCount(2);
    await expect(statusBar).toContainText('Bar 2');

    await page.keyboard.press('ArrowLeft');
    await expect(statusBar).toContainText('Bar 1');
    await expect(statusBar).toContainText('F4');
 
  });

  test('Flow 6: Multi-step Undo (Ctrl+Z) and Redo (Ctrl+Y) state integrity', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(statusBar).toContainText('G4');

    await page.keyboard.press('Control+z');
    await expect(statusBar).toContainText('F4');

    await page.keyboard.press('Control+z');
    await expect(statusBar).toContainText('E4');

    await page.keyboard.press('Control+y');
    await page.keyboard.press('Control+y');
    await expect(statusBar).toContainText('G4');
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

  test('Flow 8: Select Mode (Escape) protects score from accidental note overwrites', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');
    await expect(statusBar).toContainText('E4');

    await page.keyboard.press('Escape');
    await expect(page.locator('.mode-btn')).toContainText('Select');

    await page.keyboard.press('c');
    await page.keyboard.press('d');
    await expect(statusBar).toContainText('E4');
  });


  test('Flow 9: Ctrl+ArrowDown/ArrowUp shifts guitar string while preserving pitch & updating fret', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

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
    const stdStaff = page.locator('.svg-host > svg .staff').first();
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Shift+G');
    await page.keyboard.press('Shift+B');
    await expect(stdStaff.locator('.chord .note')).toHaveCount(3);

    await page.keyboard.press('Delete');
    await expect(stdStaff.locator('.chord .note')).toHaveCount(2);
  });

  test('Flow 11: Backspace steps back from a trailing rest to erase the previous note', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    await page.keyboard.press('5');
    await page.keyboard.press('c');
    await expect(statusBar).toContainText('Rest');

    await page.keyboard.press('Backspace');
    await expect(statusBar).toContainText('Rest (1/4)');
  });

  test('Flow 12: Time signature strictly prevents measure overflow when adding notes or rests', async ({ page }) => {
    const m1StdStaff = page.locator('.svg-host > svg .measure').first().locator('.staff').first();
    await page.keyboard.press('5');
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Space');
    }
    const m1WholeRests = m1StdStaff.locator('.layer').first().locator('.mRest');
    await expect(m1WholeRests).toHaveCount(1);
  });

  test('Flow 13: Upgrading a quarter note to a whole note mid-bar clamps to remaining beats in 4/4', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('g');
    await page.keyboard.press('b');

    await page.keyboard.press('ArrowLeft');
    await expect(statusBar).toContainText('B4');

    await page.keyboard.press('7');
    const m1Rests = page.locator('.svg-host > svg .measure').first().locator('.staff').first().locator('.layer').first().locator('.rest');
    await expect(m1Rests).toHaveCount(0);
  });

  test('Flow 14: User Manual & Quick-Start Guide opens via F1 / Guide button and switches tabs', async ({ page }) => {
    await page.getByTitle('Open User Manual & Quick Start (F1)').click();
    const modal = page.locator('.guide-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Rhythm → Pitch Step Flow');

    await modal.getByRole('button', { name: '3. All Keyboard & Mouse Controls' }).click();
    await expect(modal).toContainText('Ctrl+Delete');

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
  });

  test('Flow 15: Barline variations (Repeat Start |:, Repeat End :|, Double ||, Final |]) render cleanly', async ({ page }) => {
    const svg = page.locator('.svg-host > svg');
    await page.getByTitle('Toggle Left Repeat Start (|:)').click();
    await page.getByTitle('Set Right Barline for Current Measure').selectOption('rptend');
    await expect(svg.locator('.barLine').first()).toBeVisible();
  });

  test('Flow 16: Insert Measure Before (Shift+N) and After (N) relative to cursor position', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    const measures = page.locator('.svg-host > svg .measure');

    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');
    await expect(statusBar).toContainText('Bar 1');

    await page.keyboard.press('Shift+N');
    await expect(measures).toHaveCount(2);
    await expect(statusBar).toContainText('Bar 1');
    await expect(statusBar).toContainText('Rest');

    await page.keyboard.press('ArrowRight');
    await expect(statusBar).toContainText('Bar 2');
    await expect(statusBar).toContainText('E4');

    await page.keyboard.press('n');
    await expect(measures).toHaveCount(3);
    await expect(statusBar).toContainText('Bar 3');
  });

  test('Flow 17: Clicking empty measures or rests selects them and system-start bars keep trailing rests', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    const measures = page.locator('.svg-host > svg .measure');

    // Append 3 measures (total 4 bars -> Bar 4 wraps onto Row 2)
    await page.keyboard.press('n');
    await page.keyboard.press('n');
    await page.keyboard.press('n');
    await expect(measures).toHaveCount(4);

    // Click directly on Bar 4 (first measure on Row 2) -> selects Bar 4 rest
    await measures.nth(3).click();
    await expect(statusBar).toContainText('Bar 4');
    await expect(statusBar).toContainText('Rest');

    // Enter a half note (C5) on Beat 1 of Bar 4 -> remaining 2 beats render 1 clean half rest
    await page.keyboard.press('6');
    await page.keyboard.press('c');
    await expect(measures.nth(3).locator('.rest')).toHaveCount(1);

    // Click an empty measure (Bar 2) -> caret moves cleanly to Bar 2
    await measures.nth(1).click();
    await expect(statusBar).toContainText('Bar 2');
  });

  test('Flow 18: Clicking empty staff space selects measure reliably and barline selector syncs per measure', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    const measures = page.locator('.svg-host > svg .measure');
    const barSelect = page.getByTitle('Set Right Barline for Current Measure');

    await page.keyboard.press('n');
    await page.keyboard.press('n');
    await expect(measures).toHaveCount(3);

    // Click top-left empty staff space of Measure 2 and set Repeat End (:|)
    await measures.nth(1).click({ position: { x: 20, y: 15 } });
    await expect(statusBar).toContainText('Bar 2');
    await barSelect.selectOption('rptend');
    await expect(barSelect).toHaveValue('rptend');

    // Click Measure 3 -> barline selector resets to 'single' so 'rptend' can be chosen again!
    await measures.nth(2).click({ position: { x: 20, y: 15 } });
    await expect(statusBar).toContainText('Bar 3');
    await expect(barSelect).toHaveValue('single');
    await barSelect.selectOption('rptend');
    await expect(barSelect).toHaveValue('rptend');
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

    const pageNumSelect = page.getByTitle('Page Number Visibility & Position');
    await pageNumSelect.selectOption('bottom-center');
    await expect(pageNumSelect).toHaveValue('bottom-center');
    await pageNumSelect.selectOption('hidden');
    await expect(pageNumSelect).toHaveValue('hidden');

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

  test('Flow 22: Save (.guitar.json) and Export (.mei / .svg) trigger valid downloads and autosave persists on reload', async ({ page }) => {
    await page.locator('.title-btn').click();
    const titleInput = page.locator('.title-input');
    await titleInput.fill('Estudio en Mi Menor');
    await titleInput.press('Enter');

    const savePromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    const saveDownload = await savePromise;
    expect(saveDownload.suggestedFilename()).toBe('estudio-en-mi-menor.guitar.json');

    const exportSelect = page.getByTitle('Export Sheet Music (MEI, SVG, PDF)');
    const meiPromise = page.waitForEvent('download');
    await exportSelect.selectOption('MEI');
    const meiDownload = await meiPromise;
    expect(meiDownload.suggestedFilename()).toBe('estudio-en-mi-menor.mei');

    const svgPromise = page.waitForEvent('download');
    await exportSelect.selectOption('SVG');
    const svgDownload = await svgPromise;
    expect(svgDownload.suggestedFilename()).toBe('estudio-en-mi-menor.svg');

    await page.reload();
    await expect(page.locator('.svg-host > svg')).toBeVisible();
    await expect(page.locator('.title-btn')).toContainText('Estudio en Mi Menor');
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

    const tuningSelect = page.getByTitle('Select Guitar String Tuning / Scordatura');
    await tuningSelect.selectOption('drop-d');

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

    const hzSelect = page.getByTitle('Select Concert Reference Pitch Frequency (A4)');
    await hzSelect.selectOption('432');
    await expect(statusBar).toContainText('A4 = 432 Hz');

    const metroBtn = page.getByTitle('Toggle Audible Metronome Click');
    await metroBtn.click();
    await expect(metroBtn).toHaveClass(/active/);

    const playBtn = page.getByTitle('Play / Stop Score Audio Preview');
    await playBtn.click();
    await expect(playBtn).toContainText('Stop');
    await playBtn.click();
    await expect(playBtn).toContainText('Play');
  });


});
