import { test, expect } from '@playwright/test';

test.describe('Classical Guitar Engraver - Core E2E Audit', () => {
  test.beforeEach(async ({ page }) => {
    page.on('pageerror', (err) => {
      console.error('BROWSER RUNTIME ERROR:', err.message);
    });
    await page.goto('/');
    await expect(page.locator('.sheet-page > svg')).toBeVisible({ timeout: 15000 });
  });

  test('1. Initial render displays Standard Notation + Linked 6-Line TAB', async ({ page }) => {
    const svg = page.locator('.sheet-page > svg');
    await expect(svg.locator('.staff')).toHaveCount(2);
    await expect(svg.locator('#note-init-1').first()).toBeVisible();
    await expect(svg.locator('#note-init-b1').first()).toBeVisible();

    const tabBtn = page.getByRole('button', { name: /TAB ON/i });
    await expect(tabBtn).toBeVisible();
    await tabBtn.click();
    await expect(page.getByRole('button', { name: /TAB OFF/i })).toBeVisible();
    await expect(svg.locator('.staff')).toHaveCount(1);
  });

  test('2. Note selection and pitch transposition updates SVG & TAB', async ({ page }) => {
    const note = page.locator('#note-init-1').first();
    await note.locator('.notehead').click();
    await expect(note).toHaveClass(/is-selected-caret/);

    const tabStaff = page.locator('.sheet-page > svg .staff').nth(1);
    const beforeTab = await tabStaff.textContent();
    expect(beforeTab).toContain('0');

    // Move pitch up diatonically (E5 -> F5, which is fret 1 on String 1)
    await page.keyboard.press('ArrowUp');

    // Verify Linked TAB updated to fret 1
    await expect(tabStaff).toContainText('1');
  });

  test('3. Step note entry (A-G) and Undo/Redo (Ctrl+Z)', async ({ page }) => {
    const stdStaff = page.locator('.sheet-page > svg .staff').first();
    const notesLocator = stdStaff.locator('.note');
    const initialCount = await notesLocator.count();

    await page.locator('#ev-init-2').first().click();
    await page.keyboard.press('5');
    await page.keyboard.press('c');

    await expect(notesLocator).toHaveCount(initialCount + 1);

    await page.keyboard.press('Control+z');
    await expect(notesLocator).toHaveCount(initialCount);
  });

  test('4. Polyphonic Voice Switching (V) enters bass note', async ({ page }) => {
    await expect(page.getByRole('button', { name: /V1 \(Melody/i })).toBeVisible();

    await page.keyboard.press('v');
    await expect(page.getByRole('button', { name: /V2 \(Bass/i })).toBeVisible();

    const stdStaff = page.locator('.sheet-page > svg .staff').first();
    const notesLocator = stdStaff.locator('.note');
    const beforeCount = await notesLocator.count();

    await page.locator('#ev-init-b2').first().click();
    await page.keyboard.press('g');
    await expect(notesLocator).toHaveCount(beforeCount + 1);
  });

  test('5. Fingering & String Popover (Shift+F) renders annotations', async ({ page }) => {
    await page.locator('#note-init-1').first().locator('.notehead').click();

    await page.keyboard.press('Shift+F');
    const popoverInput = page.locator('.popover-box input');
    await expect(popoverInput).toBeVisible();

    await popoverInput.fill('3, m, s2');
    await popoverInput.press('Enter');

    await expect(popoverInput).toBeHidden();
    const svgText = await page.locator('.sheet-page > svg').textContent();
    expect(svgText).toContain('3');
    expect(svgText).toContain('m');
  });

  test('6. Append Measure (N) adds a second bar', async ({ page }) => {
    const measures = page.locator('.sheet-page > svg .measure');
    await expect(measures).toHaveCount(1);

    await page.keyboard.press('n');
    await expect(measures).toHaveCount(2);
  });

  test('7. Classical guitar range limit clamps between E2 (Fret 0) and C6 (Fret 20)', async ({ page }) => {
    const highNote = page.locator('#note-init-1').first();
    await highNote.locator('.notehead').click();

    // Jump 1 octave up (E4 -> E5, Fret 12), then step up to C6 (Fret 20)
    await page.keyboard.press('Shift+ArrowUp');
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('ArrowUp');
    }

    const statusBar = page.locator('.dorico-statusbar');
    await expect(statusBar).toContainText('C6');
    await expect(statusBar).toContainText('Fret 20');

    // Switch to Voice 2 (selects low E2 on String 6) and verify it cannot go below Fret 0
    await page.keyboard.press('v');
    await expect(statusBar).toContainText('E2');
    await page.keyboard.press('ArrowDown');
    await expect(statusBar).toContainText('E2');
    await expect(statusBar).toContainText('Fret 0');
  });

  test('8. Clicking a rest and selecting a toolbar duration updates the rest rhythm', async ({ page }) => {
    // Select quarter rest #ev-init-2
    await page.locator('#ev-init-2').first().click();
    const statusBar = page.locator('.dorico-statusbar');
    await expect(statusBar).toContainText('Rest (1/4)');

    // Click Eighth Note button in toolbar
    await page.getByTitle('Eighth Note (4)').click();
    await expect(statusBar).toContainText('Rest (1/8)');
  });

  test('9. Clicking inside the hollow center of a half note selects it cleanly', async ({ page }) => {
    const halfNoteHead = page.locator('#note-init-b1').first().locator('.notehead');
    await halfNoteHead.click();

    const statusBar = page.locator('.dorico-statusbar');
    await expect(statusBar).toContainText('Voice V2');
    await expect(statusBar).toContainText('Selection: E2');
  });
});
