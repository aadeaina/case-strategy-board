import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resetApp, resetAppKeepTour, inspector, palette, sidebarBoards, clickEmptyCanvas } from './helpers/app';

test.describe('Seeded demo board', () => {
  test('loads with the expected entities and connections', async ({ page }) => {
    await resetApp(page);
    await expect(page.locator('header input').first()).toHaveValue('Operation Nightfall');

    const expectedEntities = [
      'Marcus Doyle',
      'Irene Cho',
      'Harbor District Warehouse',
      'Burner Phone',
      'Wire Transfer',
      'Cho & Doyle Holdings LLC',
    ];
    for (const name of expectedEntities) {
      await expect(page.locator('.react-flow__node', { hasText: name })).toBeVisible();
    }
    await expect(page.locator('.react-flow__edge')).toHaveCount(7);
  });
});

test.describe('Inspector panel', () => {
  test('collapses with nothing selected, expands on selection, collapses again on deselect', async ({ page }) => {
    await resetApp(page);

    const panel = inspector(page);
    await expect(panel).toHaveCSS('width', '0px');

    await page.locator('.react-flow__node', { hasText: 'Marcus Doyle' }).click();
    await expect(panel).toHaveCSS('width', '288px');
    await expect(panel.getByRole('textbox').first()).toHaveValue('Marcus Doyle');

    await clickEmptyCanvas(page);
    await expect(panel).toHaveCSS('width', '0px');
  });
});

test.describe('Sidebar', () => {
  test('collapses to an icon rail and back', async ({ page }) => {
    await resetApp(page);

    await expect(page.getByPlaceholder('Search entities…')).toBeVisible();
    await page.locator('[title="Collapse sidebar"]').click();
    await expect(page.getByPlaceholder('Search entities…')).toBeHidden();
    await expect(page.locator('[title="Expand sidebar"]')).toBeVisible();

    await page.locator('[title="Expand sidebar"]').click();
    await expect(page.getByPlaceholder('Search entities…')).toBeVisible();
  });

  test('search dims non-matching entities on the canvas', async ({ page }) => {
    await resetApp(page);

    await page.getByPlaceholder('Search entities…').fill('Marcus');
    await expect(page.locator('.react-flow__node', { hasText: 'Marcus Doyle' })).toHaveCSS('opacity', '1');
    await expect(page.locator('.react-flow__node', { hasText: 'Irene Cho' })).toHaveCSS('opacity', '0.25');
  });
});

test.describe('Timeline view', () => {
  test('groups dated entities by date and lists undated ones separately', async ({ page }) => {
    await resetApp(page);

    await page.getByRole('button', { name: 'Timeline', exact: true }).click();
    await expect(page.getByText('2026-07-30', { exact: true })).toBeVisible();
    await expect(page.getByText('Undated entities', { exact: true })).toBeVisible();
    // Harbor District Warehouse and Cho & Doyle Holdings LLC carry no dateISO in the seed data.
    const undatedSection = page.locator('div', { hasText: 'Undated entities' }).last();
    await expect(undatedSection.getByText('Harbor District Warehouse')).toBeVisible();
  });
});

test.describe('Export / import round trip', () => {
  test('exported board JSON re-imports as a new, equivalent board', async ({ page }) => {
    await resetApp(page);

    await page.locator('[title="More actions"]').click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export board', exact: true }).click();
    const download = await downloadPromise;
    const filePath = await download.path();
    expect(filePath).toBeTruthy();

    const payload = JSON.parse(readFileSync(filePath!, 'utf-8'));
    expect(payload.case.name).toBe('Operation Nightfall');
    expect(payload.entities).toHaveLength(6);
    expect(payload.connections).toHaveLength(7);
    expect(payload.case.entityTypes.map((t: { name: string }) => t.name)).toContain('Person');

    await page.locator('[title="More actions"]').click();
    const fileChooserInput = page.locator('input[type="file"]');
    await page.getByRole('button', { name: 'Import board', exact: true }).click();
    await fileChooserInput.setInputFiles(filePath!);

    await expect(sidebarBoards(page).getByText('Operation Nightfall (imported)', { exact: true })).toBeVisible();
    await expect(page.locator('header input').first()).toHaveValue('Operation Nightfall (imported)');
    await expect(page.locator('.react-flow__node', { hasText: 'Marcus Doyle' })).toBeVisible();
  });
});

test.describe('Board configuration', () => {
  test('a newly added entity type immediately appears in the palette, and disappears once deleted', async ({
    page,
  }) => {
    await resetApp(page);

    const initialCount = await palette(page).getByRole('button').count();

    await page.locator('[title="Board configuration"]').click();
    const dialog = page.getByRole('dialog', { name: /Board configuration/ });
    await dialog.getByRole('button', { name: 'Add entity type', exact: true }).click();

    // New types are always appended, so the newly added row is reliably last —
    // note `hasText` can't be used to find it by name, since that name only
    // exists as an <input> VALUE, not DOM text content.
    const rows = dialog.locator('.rounded-lg.border').filter({ has: page.locator('input[type="color"]') });
    const newRow = rows.last();
    await expect(newRow.locator('input').nth(1)).toHaveValue('New type');
    await newRow.locator('input').nth(1).fill('Custom Widget');

    await dialog.locator('[title="Close"]').click();
    await expect(palette(page).getByRole('button', { name: 'Custom Widget', exact: true })).toBeVisible();
    await expect(palette(page).getByRole('button')).toHaveCount(initialCount + 1);

    await page.locator('[title="Board configuration"]').click();
    const rowsAgain = page
      .getByRole('dialog', { name: /Board configuration/ })
      .locator('.rounded-lg.border')
      .filter({ has: page.locator('input[type="color"]') });
    await expect(rowsAgain.last().locator('input').nth(1)).toHaveValue('Custom Widget');
    // .first() — the row also has a "+ custom field" button below the delete icon.
    await rowsAgain.last().locator('button').first().click();
    await page.getByRole('dialog', { name: /Board configuration/ }).locator('[title="Close"]').click();

    await expect(palette(page).getByRole('button', { name: 'Custom Widget', exact: true })).toHaveCount(0);
    await expect(palette(page).getByRole('button')).toHaveCount(initialCount);
  });
});

test.describe('Onboarding tour', () => {
  test('auto-launches for a first-time user, steps through to completion, and persists', async ({ page }) => {
    await resetAppKeepTour(page);

    await expect(page.getByText('Welcome to Case Board', { exact: true })).toBeVisible();

    // 9 steps means 9 clicks: 8 to walk index 0→8, plus one more on "Done" to
    // actually finish. The tour also debounces rapid clicks (500ms) as a
    // defense against double-dispatched events, so pace these above that window.
    for (let i = 0; i < 9; i++) {
      const nextOrDone = page.getByRole('button', { name: /^(Next|Done)$/ });
      await nextOrDone.click();
      await page.waitForTimeout(600);
    }

    await expect(page.getByText('Welcome to Case Board')).toBeHidden();
    const onboardingComplete = await page.evaluate(() => {
      const raw = localStorage.getItem('case-strategy-board-v2');
      return raw ? JSON.parse(raw).state.onboardingComplete : null;
    });
    expect(onboardingComplete).toBe(true);

    // Reopen manually via the toolbar's help button.
    await page.locator('[title="Take the tour"]').click();
    await expect(page.getByText('Welcome to Case Board', { exact: true })).toBeVisible();
  });
});
