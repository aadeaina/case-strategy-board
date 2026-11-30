import { test, expect, type Page } from '@playwright/test';
import { resetApp, inspector } from './helpers/app';

async function getEntityGeo(page: Page, entityName: string) {
  return page.evaluate((name) => {
    const raw = localStorage.getItem('case-strategy-board-v2');
    if (!raw) return null;
    const entity = JSON.parse(raw).state.entities.find((e: { name: string }) => e.name === name);
    return entity?.geo ?? null;
  }, entityName);
}

async function placeEntity(page: Page, entityName: string, xFrac: number, yFrac: number) {
  await page.getByTitle(`Click to place ${entityName}`).click();
  await expect(page.getByText(`Click the map to place`)).toBeVisible();

  const map = page.locator('.leaflet-container');
  const box = await map.boundingBox();
  if (!box) throw new Error('Map container not found');
  await map.click({ position: { x: box.width * xFrac, y: box.height * yFrac } });
  await expect(page.getByText(`Click the map to place`)).toBeHidden();
}

test.describe('Map view', () => {
  test('renders OSM tiles with attribution and lists all entities as unplaced', async ({ page }) => {
    await resetApp(page);
    await page.getByRole('button', { name: 'Map', exact: true }).click();

    await expect(page.locator('.leaflet-container')).toBeVisible();
    await expect(page.getByText('OpenStreetMap', { exact: true })).toBeVisible();
    // The tile pane itself has no intrinsic size until it has at least one
    // loaded tile image as a child, so check for that rather than the empty
    // container — with a generous timeout since this is a real network fetch.
    await expect(page.locator('.leaflet-tile-pane img').first()).toBeVisible({ timeout: 15_000 });

    await expect(page.getByText('Not yet placed (6)', { exact: true })).toBeVisible();
    for (const name of ['Marcus Doyle', 'Irene Cho', 'Harbor District Warehouse']) {
      await expect(page.getByTitle(`Click to place ${name}`)).toBeVisible();
    }
  });

  test('click-to-place sets coordinates, renders a marker, and updates the unplaced count', async ({ page }) => {
    await resetApp(page);
    await page.getByRole('button', { name: 'Map', exact: true }).click();

    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(0);
    await placeEntity(page, 'Marcus Doyle', 0.6, 0.5);

    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(1);
    await expect(page.getByText('Not yet placed (5)', { exact: true })).toBeVisible();
    await expect(page.getByTitle('Click to place Marcus Doyle')).toHaveCount(0);

    const geo = await getEntityGeo(page, 'Marcus Doyle');
    expect(geo).not.toBeNull();
    expect(typeof geo.lat).toBe('number');
    expect(typeof geo.lng).toBe('number');
  });

  test('clicking a placed marker selects the entity and shows its coordinates in the inspector', async ({ page }) => {
    await resetApp(page);
    await page.getByRole('button', { name: 'Map', exact: true }).click();
    await placeEntity(page, 'Marcus Doyle', 0.6, 0.5);

    const geo = await getEntityGeo(page, 'Marcus Doyle');
    await page.locator('.leaflet-marker-icon').click();

    const panel = inspector(page);
    await expect(panel.getByRole('textbox').first()).toHaveValue('Marcus Doyle');
    const [latInput, lngInput] = await panel.locator('input[type="number"]').all();
    expect(Number(await latInput.inputValue())).toBeCloseTo(geo.lat, 4);
    expect(Number(await lngInput.inputValue())).toBeCloseTo(geo.lng, 4);
  });

  test('dragging a placed marker updates its stored coordinates', async ({ page }) => {
    await resetApp(page);
    await page.getByRole('button', { name: 'Map', exact: true }).click();
    await placeEntity(page, 'Marcus Doyle', 0.5, 0.5);

    const before = await getEntityGeo(page, 'Marcus Doyle');
    const marker = page.locator('.leaflet-marker-icon');
    const box = await marker.boundingBox();
    if (!box) throw new Error('Marker not found');

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 60, { steps: 15 });
    await page.mouse.up();
    await page.waitForTimeout(300);

    const after = await getEntityGeo(page, 'Marcus Doyle');
    expect(after.lat).not.toBeCloseTo(before.lat, 6);
    expect(after.lng).not.toBeCloseTo(before.lng, 6);
  });

  test('a connection between two placed entities renders as a line on the map', async ({ page }) => {
    await resetApp(page);
    await page.getByRole('button', { name: 'Map', exact: true }).click();

    // Marcus Doyle and Irene Cho are connected ("Associate of") in the seed data.
    await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(0);
    await placeEntity(page, 'Marcus Doyle', 0.4, 0.4);
    await placeEntity(page, 'Irene Cho', 0.6, 0.6);

    await expect(page.locator('.leaflet-overlay-pane path.leaflet-interactive')).toHaveCount(1);
  });
});
