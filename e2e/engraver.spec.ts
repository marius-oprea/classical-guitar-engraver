import { test, expect } from '@playwright/test';

test.describe('Classical Guitar Engraver - Core E2E Audit', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.svg-host > svg')).toBeVisible();
  });

  test('1. Initial render displays clean Standard Notation and toggles Linked 6-Line TAB', async ({ page }) => {
    const svg = page.locator('.svg-host > svg');
    await expect(svg).toBeVisible();
    await expect(svg.locator('.staff')).toHaveCount(1);

    await page.getByTitle('Measure Numbers, Page Numbers & Guitar Tunings').click();
    const tabBtn = page.getByRole('button', { name: /TAB OFF/i });
    await expect(tabBtn).toBeVisible();
    await tabBtn.click();
    await expect(page.getByRole('button', { name: /TAB ON/i })).toBeVisible();
    await expect(svg.locator('.staff')).toHaveCount(2);
  });

  test('2. Note entry and pitch transposition updates SVG & TAB', async ({ page }) => {
    await page.getByTitle('Measure Numbers, Page Numbers & Guitar Tunings').click();
    await page.getByRole('button', { name: /TAB OFF/i }).click();
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

    await expect(page.locator('.engraver-statusbar')).toContainText('E4');
    await expect(page.locator('.engraver-statusbar')).toContainText('Fret 0');

    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.engraver-statusbar')).toContainText('F4');
    await expect(page.locator('.engraver-statusbar')).toContainText('Fret 1');
  });


  test('3. Step note entry (A-G) and Undo/Redo (Ctrl+Z)', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    await page.keyboard.press('5');
    await page.keyboard.press('c');
    await page.keyboard.press('ArrowLeft');
    await expect(statusBar).toContainText('C4');

    await page.keyboard.press('Control+z');
    await expect(page.locator('.svg-host > svg .notehead')).toHaveCount(0);

    await page.keyboard.press('Control+y');
    await expect(statusBar).toContainText('C4');

  });

  test('4. Polyphonic Voice Switching (V) enters bass note', async ({ page }) => {
    const statusBar = page.locator('.engraver-statusbar');
    await page.keyboard.press('v');
    await expect(statusBar).toContainText('Voice V2');

    await page.keyboard.press('6');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');
    await expect(statusBar).toContainText('E2');
  });

  test('5. Fingering & String Popover (Shift+F) renders annotations', async ({ page }) => {
    await page.keyboard.press('5');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowLeft');

    await page.keyboard.press('Shift+F');
    const popoverInput = page.locator('.popover-box input');
    await expect(popoverInput).toBeVisible();
    await popoverInput.fill('2, m, s3');
    await popoverInput.press('Enter');

    const svgText = await page.locator('.svg-host > svg').textContent();
    expect(svgText).toContain('2');
    expect(svgText).toContain('m');
  });

  test('6. Append Measure (N) adds a second bar', async ({ page }) => {
    const measures = page.locator('.svg-host > svg .measure');
    await expect(measures).toHaveCount(1);
    await page.keyboard.press('n');
    await expect(measures).toHaveCount(2);
  });

  test('7. Classical guitar range limit clamps between E2 (Fret 0) and C6 (Fret 20)', async ({ page }) => {
    await page.getByTitle('Measure Numbers, Page Numbers & Guitar Tunings').click();
    await page.getByRole('button', { name: /TAB OFF/i }).click();
    await page.keyboard.press('Alt+5');
    await page.keyboard.press('5');
    await page.keyboard.press('c');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Shift+ArrowUp');
    await expect(page.locator('.engraver-statusbar')).toContainText('C6');
    await expect(page.locator('.engraver-statusbar')).toContainText('Fret 20');

    await page.keyboard.press('Shift+ArrowUp');
    await expect(page.locator('.engraver-statusbar')).toContainText('C6');
  });


  test('8. Clicking a rest and selecting a toolbar duration updates active duration cleanly', async ({ page }) => {
    await page.locator('#rest-init-1').first().click();
    const statusBar = page.locator('.engraver-statusbar');
    await expect(statusBar).toContainText('Rest (1/1)');

    const eighthBtn = page.getByTitle('Eighth Note (4)');
    await eighthBtn.click();
    await expect(eighthBtn).toHaveClass(/active/);
  });


  test('9. Clicking inside the hollow center of a half note selects it cleanly', async ({ page }) => {
    await page.keyboard.press('6');
    await page.keyboard.press('e');
    await page.keyboard.press('ArrowRight');

    const halfNoteHead = page.locator('.svg-host > svg .notehead').first();
    await halfNoteHead.click();

    const statusBar = page.locator('.engraver-statusbar');
    await expect(statusBar).toContainText('Selection: E4');
  });
});
