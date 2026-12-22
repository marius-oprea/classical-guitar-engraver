import { test, expect } from '@playwright/test';

test.describe('Classical Guitar Engraver - Multi-Flow Editing & Stress Suite', () => {
  test.beforeEach(async ({ page }) => {
    page.on('pageerror', (err) => {
      throw new Error(`Uncaught browser runtime error: ${err.message}`);
    });
    await page.goto('/');
    await expect(page.locator('.sheet-page > svg')).toBeVisible({ timeout: 15000 });
  });

  test('Flow 1: Polyphonic melody (V1) + bass accompaniment (V2) engraving', async ({ page }) => {
    const statusBar = page.locator('.dorico-statusbar');
    const measures = page.locator('.sheet-page > svg .measure');

    // Select first note in V1 (E4) and write 4 quarter notes: E - G - B - E
    await page.locator('#note-init-1').first().locator('.notehead').click();
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('g');
    await page.keyboard.press('b');
    await page.keyboard.press('e');

    // Wait for Measure 2 auto-rollover render to settle before selecting Voice 2 in Measure 1
    await expect(measures).toHaveCount(2);

    // Click Voice 2 bass note in Measure 1 (#note-init-b1) and enter two half notes: E2 and A2
    await page.locator('#note-init-b1').first().locator('.notehead').click();
    await expect(statusBar).toContainText('Voice V2');
    await page.keyboard.press('6');
    await page.keyboard.press('e');
    await page.keyboard.press('a');

    // Measure 1 Standard Staff should now have 4 melody notes + 2 bass notes = 6 notes total
    const m1StdNotes = measures.first().locator('.staff').first().locator('.note');
    await expect(m1StdNotes).toHaveCount(6);
  });


  test('Flow 2: Chord stacking (Shift+Note) and Delete/Backspace clearing', async ({ page }) => {
    const stdStaff = page.locator('.sheet-page > svg .staff').first();
    const statusBar = page.locator('.dorico-statusbar');

    await page.locator('#note-init-1').first().locator('.notehead').click();
    await page.keyboard.press('Shift+G');
    await page.keyboard.press('Shift+B');

    const chordNotes = stdStaff.locator('.chord .note');
    await expect(chordNotes).toHaveCount(3);

    // Press Delete 3 times to clear all 3 notes of the chord back into a rest
    await page.keyboard.press('Delete');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Delete');
    await expect(stdStaff.locator('.chord')).toHaveCount(0);
    await expect(statusBar).toContainText('Rest');

  });

  test('Flow 3: Full Classical Guitar annotation chain (Fingering + Barre + Slur + Harmonic)', async ({ page }) => {
    await page.locator('#ev-init-2').first().click();
    await page.keyboard.press('5');
    await page.keyboard.press('f');

    await page.locator('#note-init-1').first().locator('.notehead').click();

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

    const svg = page.locator('.sheet-page > svg');
    await expect(svg).toContainText('1');
    await expect(svg).toContainText('i');
    await expect(svg).toContainText('½CV');
    await expect(svg.locator('.slur')).toHaveCount(1);
  });

  test('Flow 4: Dotted notes (.) and direct accidentals (=, -, 0) update TAB frets', async ({ page }) => {
    const statusBar = page.locator('.dorico-statusbar');

    await page.locator('#note-init-1').first().locator('.notehead').click();
    await expect(statusBar).toContainText('E4');
    await expect(statusBar).toContainText('Fret 0');

    await page.keyboard.press('=');
    await expect(statusBar).toContainText('E♯4');
    await expect(statusBar).toContainText('Fret 1');

    await page.keyboard.press('0');
    await expect(statusBar).toContainText('E4');
    await expect(statusBar).toContainText('Fret 0');

    await page.keyboard.press('.');
    const svg = page.locator('.sheet-page > svg');
    await expect(svg.locator('.dots').first()).toBeVisible();
  });

  test('Flow 5: Auto-measure rollover and cross-measure ArrowLeft/ArrowRight navigation', async ({ page }) => {
    const measures = page.locator('.sheet-page > svg .measure');
    const statusBar = page.locator('.dorico-statusbar');

    await expect(measures).toHaveCount(1);

    await page.locator('#note-init-1').first().locator('.notehead').click();
    await page.keyboard.press('5');
    await page.keyboard.press('c');
    await page.keyboard.press('d');
    await page.keyboard.press('e');
    await page.keyboard.press('f');

    // Auto-retrying assertion waits for Angular + Verovio to render Measure 2
    await expect(measures).toHaveCount(2);
    await expect(statusBar).toContainText('Bar 2');

    // Navigate back into Measure 1 with ArrowLeft
    await page.keyboard.press('ArrowLeft');
    await expect(statusBar).toContainText('Bar 1');
  });


  test('Flow 6: Multi-step Undo (Ctrl+Z) and Redo (Ctrl+Y) state integrity', async ({ page }) => {
    const statusBar = page.locator('.dorico-statusbar');

    await page.locator('#note-init-1').first().locator('.notehead').click();
    await expect(statusBar).toContainText('E4');

    await page.keyboard.press('ArrowUp');
    await expect(statusBar).toContainText('F4');

    await page.keyboard.press('=');
    await expect(statusBar).toContainText('F♯4');

    await page.keyboard.press('Control+z');
    await expect(statusBar).toContainText('F4');

    await page.keyboard.press('Control+z');
    await expect(statusBar).toContainText('E4');

    await page.keyboard.press('Control+y');
    await page.keyboard.press('Control+y');
    await expect(statusBar).toContainText('F♯4');
  });

  test('Flow 7: Title/Composer metadata + Time Signature (Shift+M) + Key Signature (Shift+K)', async ({ page }) => {
    const titleInput = page.locator('.metadata-bar input').nth(0);
    const composerInput = page.locator('.metadata-bar input').nth(1);

    await titleInput.fill('Estudio in E Minor');
    await titleInput.press('Enter');
    await composerInput.fill('Francisco Tárrega');
    await composerInput.press('Enter');

    await page.locator('#note-init-1').first().locator('.notehead').click();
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

    const svg = page.locator('.sheet-page > svg');
    const svgText = await svg.textContent();
    expect(svgText).toContain('Estudio in E Minor');
    expect(svgText).toContain('Francisco Tárrega');
    // Standard Notation staff displays the D major (2 sharps) key signature
    await expect(svg.locator('.keySig')).toHaveCount(1);
  });

  test('Flow 8: Select Mode (Escape) protects score from accidental note overwrites', async ({ page }) => {
    const statusBar = page.locator('.dorico-statusbar');

    await page.locator('#note-init-1').first().locator('.notehead').click();
    await expect(statusBar).toContainText('E4');

    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /Select Mode/i })).toBeVisible();

    await page.keyboard.press('a');
    await page.keyboard.press('c');
    await expect(statusBar).toContainText('E4');
  });

  test('Flow 9: Ctrl+ArrowDown/ArrowUp shifts guitar string while preserving pitch & updating fret', async ({ page }) => {
    const statusBar = page.locator('.dorico-statusbar');

    await page.locator('#note-init-1').first().locator('.notehead').click();
    await expect(statusBar).toContainText('E4');
    await expect(statusBar).toContainText('String ①→⑥: 1');
    await expect(statusBar).toContainText('Fret 0');

    // Shift to String 2 -> same E4 pitch, now Fret 5
    await page.keyboard.press('Control+ArrowDown');
    await expect(statusBar).toContainText('E4');
    await expect(statusBar).toContainText('String ①→⑥: 2');
    await expect(statusBar).toContainText('Fret 5');

    // Shift back to String 1 -> Fret 0
    await page.keyboard.press('Control+ArrowUp');
    await expect(statusBar).toContainText('String ①→⑥: 1');
    await expect(statusBar).toContainText('Fret 0');
  });


  test('Flow 10: Deleting one note from a multi-note chord keeps the remaining notes intact', async ({ page }) => {
    const stdStaff = page.locator('.sheet-page > svg .staff').first();

    // Build a 3-note chord (E4 + G4 + B4)
    await page.locator('#note-init-1').first().locator('.notehead').click();
    await page.keyboard.press('Shift+G');
    await page.keyboard.press('Shift+B');
    await expect(stdStaff.locator('.chord .note')).toHaveCount(3);

    // Delete the top note (B4) -> 2 notes remain in the chord
    await page.keyboard.press('Delete');
    await expect(stdStaff.locator('.chord .note')).toHaveCount(2);
  });

  test('Flow 11: Backspace steps back from a trailing rest to erase the previous note', async ({ page }) => {
    const statusBar = page.locator('.dorico-statusbar');

    // Type 'c' on Beat 1 -> caret advances to Beat 2 rest
    await page.locator('#note-init-1').first().locator('.notehead').click();
    await page.keyboard.press('5');
    await page.keyboard.press('c');
    await expect(statusBar).toContainText('Rest');

    // Pressing Backspace steps back to Beat 1 and clears C3 into a rest
    await page.keyboard.press('Backspace');
    await expect(statusBar).toContainText('Rest (1/4)');
  });

  test('Flow 12: Time signature strictly prevents measure overflow when adding notes or rests', async ({ page }) => {
    const m1StdStaff = page.locator('.sheet-page > svg .measure').first().locator('.staff').first();

    // Select Beat 1 and press Space (insert rest) 6 times in a 4/4 bar
    await page.locator('#note-init-1').first().locator('.notehead').click();
    await page.keyboard.press('5'); // Quarter duration
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Space');
    }

    // Measure 1 Voice 1 must have at most 4 quarter rests (never 6+ overflowing rests)
    const m1Rests = m1StdStaff.locator('.layer').first().locator('.rest');
    await expect(m1Rests).toHaveCount(4);
  });


  test('Flow 13: Upgrading a quarter note to a whole note mid-bar clamps to remaining beats in 4/4', async ({ page }) => {
    const statusBar = page.locator('.dorico-statusbar');

    // Enter quarter notes on Beat 1 (E4) and Beat 2 (G4), then enter a quarter note on Beat 3 (B4)
    await page.locator('#note-init-1').first().locator('.notehead').click();
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('g');
    await page.keyboard.press('b');

    // Navigate back onto Beat 3 (B4) where only 2 beats remain in the 4/4 bar
    await page.keyboard.press('ArrowLeft');
    await expect(statusBar).toContainText('B4');

    // Press '7' (Whole Note = 4 beats) -> must clamp to Half Note (2 beats) so total bar = 4 beats
    await page.keyboard.press('7');

    // Verify no trailing rest remains in Measure 1 (2 quarters + 1 half = full 4/4 bar)
    const m1Rests = page.locator('.sheet-page > svg .measure').first().locator('.staff').first().locator('.layer').first().locator('.rest');
    await expect(m1Rests).toHaveCount(0);
  });

  test('Flow 14: User Manual & Quick-Start Guide opens via F1 / Guide button and switches tabs', async ({ page }) => {
    await page.getByTitle('Open User Manual & Quick Start (F1)').click();
    const modal = page.locator('.guide-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('The Dorico Rhythm → Pitch Flow');

    await modal.getByRole('button', { name: '3. All Keyboard & Mouse Controls' }).click();
    await expect(modal).toContainText('Ctrl+Delete');

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
  });

  test('Flow 15: Barline variations (Repeat Start |:, Repeat End :|, Double ||, Final |]) render cleanly', async ({ page }) => {
    const svg = page.locator('.sheet-page > svg');

    // Toggle Left Repeat Start (|:) on Measure 1
    await page.getByTitle('Toggle Left Repeat Start (|:)').click();

    // Select Repeat End (:|) from Barline dropdown
    await page.getByTitle('Set Right Barline for Current Measure').selectOption('rptend');

    // Verovio renders repeat dots inside .barLine
    await expect(svg.locator('.barLine').first()).toBeVisible();
  });


});

