import { expect, type Page } from '@playwright/test';

/** Clears persisted state, reloads, and dismisses the first-run onboarding tour
 * (its full-screen backdrop otherwise intercepts every click). Use
 * resetAppKeepTour for the one spec that actually tests the tour itself. */
export async function resetApp(page: Page) {
  await resetAppKeepTour(page);
  const tourClose = page.getByLabel('Close tour');
  if (await tourClose.isVisible().catch(() => false)) {
    await tourClose.click();
  }
}

/** Same as resetApp but leaves the auto-launched onboarding tour open. */
export async function resetAppKeepTour(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.react-flow__node', { timeout: 10_000 });
}

export async function openNewBoardModal(page: Page) {
  await page.locator('[title="New board"]').first().click();
  await expect(page.getByPlaceholder('e.g. Q3 Feature Discovery')).toBeVisible();
}

/** Creates a board from a given preset/template and waits for the modal to close. */
export async function createBoardFromPreset(page: Page, boardName: string, presetName: string) {
  await openNewBoardModal(page);
  await page.getByPlaceholder('e.g. Q3 Feature Discovery').fill(boardName);
  await page.locator('button', { hasText: presetName }).first().click();
  await page.getByRole('button', { name: 'Create board', exact: true }).click();
  await expect(page.getByPlaceholder('e.g. Q3 Feature Discovery')).toBeHidden();
  await expect(page.locator('header input').first()).toHaveValue(boardName);
}

export async function deleteBoardByName(page: Page, boardName: string) {
  page.once('dialog', (d) => d.accept());
  const row = page.locator('[data-tour="tour-boards"] .group', { hasText: boardName });
  await row.hover();
  await row.locator('button').click();
}

/** Drags from one React Flow node's edge handle to another's, with one retry — this
 * automation is timing-sensitive, so we confirm the label dialog actually opened. */
export async function connectEntities(
  page: Page,
  sourceNodeText: string,
  targetNodeText: string,
  opts: { sourceSide?: 'right' | 'left' | 'top' | 'bottom'; targetSide?: 'right' | 'left' | 'top' | 'bottom' } = {},
) {
  const sourceSide = opts.sourceSide ?? 'right';
  const targetSide = opts.targetSide ?? 'left';

  for (let attempt = 1; attempt <= 3; attempt++) {
    const sourceHandle = page
      .locator('.react-flow__node', { hasText: sourceNodeText })
      .locator(`.react-flow__handle-${sourceSide}`);
    const targetHandle = page
      .locator('.react-flow__node', { hasText: targetNodeText })
      .locator(`.react-flow__handle-${targetSide}`);

    const sourceBox = await sourceHandle.boundingBox();
    const targetBox = await targetHandle.boundingBox();
    if (!sourceBox || !targetBox) throw new Error(`Could not locate handles: ${sourceNodeText} -> ${targetNodeText}`);

    const sx = sourceBox.x + sourceBox.width / 2;
    const sy = sourceBox.y + sourceBox.height / 2;
    const tx = targetBox.x + targetBox.width / 2;
    const ty = targetBox.y + targetBox.height / 2;

    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.waitForTimeout(120);
    await page.mouse.move((sx + tx) / 2, (sy + ty) / 2, { steps: 15 });
    await page.mouse.move(tx, ty, { steps: 15 });
    await page.waitForTimeout(80);
    await page.mouse.up();
    await page.waitForTimeout(400);

    if (await page.locator('div[role="dialog"]').count()) return;
  }
  throw new Error(`Connection drag never opened the label dialog: ${sourceNodeText} -> ${targetNodeText}`);
}

export const inspector = (page: Page) => page.locator('[data-tour="tour-inspector"]');
// Scoped to the entity-type button list only — the tour-palette container also
// wraps the "Add to board" section-header toggle, which is itself a <button>.
export const palette = (page: Page) => page.locator('[data-tour="tour-palette"] .space-y-1');
export const sidebarBoards = (page: Page) => page.locator('[data-tour="tour-boards"]');

/** Clicks a point on the React Flow canvas that's verified clear of every
 * node's bounding box (nodes shift on screen as the pane narrows/widens when
 * the inspector opens, so a fixed guessed offset isn't reliable). */
export async function clickEmptyCanvas(page: Page) {
  const pane = page.locator('.react-flow__pane');
  const paneBox = await pane.boundingBox();
  if (!paneBox) throw new Error('React Flow pane not found');

  const nodeBoxes = (
    await Promise.all((await page.locator('.react-flow__node').all()).map((n) => n.boundingBox()))
  ).filter((b): b is NonNullable<typeof b> => b !== null);

  const overlapsAnyNode = (x: number, y: number) =>
    nodeBoxes.some((b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height);

  const candidates = [
    [paneBox.x + 16, paneBox.y + 16],
    [paneBox.x + paneBox.width - 16, paneBox.y + 16],
    [paneBox.x + 16, paneBox.y + paneBox.height - 16],
    [paneBox.x + paneBox.width - 16, paneBox.y + paneBox.height - 16],
    [paneBox.x + paneBox.width / 2, paneBox.y + paneBox.height - 16],
  ];
  // Floating board tools and panels sit over the canvas too: only use a point
  // where the pane itself is what receives the click.
  const paneAt = await Promise.all(
    candidates.map(([x, y]) =>
      page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.classList.contains('react-flow__pane') ?? false, [x, y]),
    ),
  );
  const clear = candidates.find(([x, y], i) => paneAt[i] && !overlapsAnyNode(x, y));
  if (!clear) throw new Error('Could not find an empty canvas point clear of every node');
  await page.mouse.click(clear[0], clear[1]);
}
