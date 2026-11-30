// Walks through Case Board in both skins (Classic and Glass) in a visible
// browser, screenshots every step, and reports problems a screenshot alone
// can miss: console errors, nodes hidden under floating chrome, overlapping
// panels, menus that will not close, and drag-to-connect failures.
//
// Usage:
//   node scripts/explore-skins.mjs [appUrl] [outDir]
//   HEADLESS=1 node scripts/explore-skins.mjs
//
// Defaults: http://localhost:5173 and ./explore-output. The dev server must
// already be running.

import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const APP_URL = process.argv[2] ?? 'http://localhost:5173';
const OUT_DIR = path.resolve(process.argv[3] ?? 'explore-output');
const HEADLESS = process.env.HEADLESS === '1';
mkdirSync(OUT_DIR, { recursive: true });

const findings = [];
const note = (skin, step, ok, detail) => {
  findings.push({ skin, step, ok, detail });
  console.log(`${ok ? '  ok ' : '  !! '} [${skin}] ${step}${detail ? ` — ${detail}` : ''}`);
};

const overlaps = (a, b) =>
  a && b && a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

async function shot(page, skin, name) {
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT_DIR, `${skin}-${name}.png`) });
}

async function boxes(page, selector) {
  return (await Promise.all((await page.locator(selector).all()).map((l) => l.boundingBox()))).filter(Boolean);
}

/** Nodes whose box sits under the floating sidebar or toolbar (only meaningful in Glass). */
async function nodesUnderChrome(page) {
  const chrome = [await page.locator('.cb-sidebar').boundingBox(), await page.locator('.cb-toolbar').boundingBox()];
  const nodes = await boxes(page, '.react-flow__node');
  return nodes.filter((n) => chrome.some((c) => overlaps(n, c))).length;
}

async function openBoard(page, name) {
  await page.locator('.cb-board-row', { hasText: name }).first().click();
  await page.waitForTimeout(500);
}

async function explore(browser, skin) {
  console.log(`\n=== ${skin.toUpperCase()} ===`);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`${APP_URL}/?skin=${skin}`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.react-flow__node');
  note(skin, 'skin applied', (await page.evaluate(() => document.documentElement.dataset.skin)) === skin);

  await shot(page, skin, '01-first-run-tour');
  await page.getByLabel('Close tour').click();

  // Sample data
  await page.getByLabel('More actions').click();
  await page.getByRole('button', { name: 'Load sample boards' }).click();
  const boardCount = await page.locator('.cb-sidebar .cb-board-row').count();
  note(skin, 'sample boards load', boardCount === 8, `${boardCount} boards in sidebar`);

  // Every board in board view: fit, chrome overlap, minimap
  for (const [i, name] of [
    'Operation Nightfall',
    'Checkout Redesign',
    'INC-4471',
    'Northwind',
    'Lantern Keeper',
    'Thought Record',
    'H1 Program',
    'Untitled board',
  ].entries()) {
    await openBoard(page, name);
    const nodeCount = await page.locator('.react-flow__node').count();
    const mini = await page.locator('.react-flow__minimap-node').count();
    if (skin === 'glass' && nodeCount > 0) {
      const hidden = await nodesUnderChrome(page);
      note(skin, `"${name}" fits clear of chrome`, hidden === 0, `${hidden}/${nodeCount} nodes under sidebar/toolbar`);
    }
    note(skin, `"${name}" minimap`, nodeCount === 0 ? mini === 0 : mini === nodeCount, `${mini} minimap nodes for ${nodeCount} entities`);
    await shot(page, skin, `02-board-${i}-${name.split(' ')[0].toLowerCase()}`);
  }

  // Inspector: open on selection, minimap must not sit under it
  await openBoard(page, 'Checkout Redesign');
  await page.locator('.react-flow__node', { hasText: 'Guest checkout' }).click();
  await page.waitForTimeout(700);
  const inspector = await page.locator('[data-tour="tour-inspector"]').boundingBox();
  const minimap = await page.locator('.react-flow__minimap').boundingBox();
  note(skin, 'inspector opens', (inspector?.width ?? 0) > 200, `width ${Math.round(inspector?.width ?? 0)}px`);
  note(skin, 'minimap clear of inspector', !overlaps(inspector, minimap));
  const selectedNode = await page.locator('.react-flow__node', { hasText: 'Guest checkout' }).boundingBox();
  note(skin, 'selected node not hidden by inspector', !overlaps(inspector, selectedNode));
  await shot(page, skin, '03-inspector');

  // Drag-to-connect (Glass fades handles until hover). Re-fit first: selecting
  // a node may have panned the board.
  await page.locator('.react-flow__controls-fitview').click();
  await page.waitForTimeout(500);
  if (skin === 'glass') {
    const hidden = await nodesUnderChrome(page);
    note(skin, 'fit-view button keeps nodes clear of chrome', hidden === 0, `${hidden} nodes under sidebar/toolbar`);
  }
  const before = await page.locator('.react-flow__edge').count();
  const src = page.locator('.react-flow__node', { hasText: 'Busy Parent' }).locator('.react-flow__handle-right');
  const dst = page.locator('.react-flow__node', { hasText: 'Small Business Buyer' }).locator('.react-flow__handle-right');
  await page.locator('.react-flow__node', { hasText: 'Busy Parent' }).hover();
  const s = await src.boundingBox();
  const t = await dst.boundingBox();
  let connected = false;
  if (s && t) {
    await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
    await page.mouse.down();
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 25 });
    await page.mouse.up();
    const dialog = page.locator('div[role="dialog"]');
    if (await dialog.isVisible().catch(() => false)) {
      await shot(page, skin, '04-connection-dialog');
      await dialog.getByRole('button').last().click();
      await page.waitForTimeout(300);
      connected = (await page.locator('.react-flow__edge').count()) === before + 1;
    }
  }
  note(skin, 'drag-to-connect creates an edge', connected);

  // More menu: closes on an outside click (fixed click-catcher must not be trapped)
  await page.getByLabel('More actions').click();
  await page.mouse.click(720, 600);
  await page.waitForTimeout(200);
  note(skin, 'more menu closes on outside click', !(await page.locator('.cb-menu').isVisible().catch(() => false)));

  // Modal covers the whole viewport, not just its parent panel
  await page.locator('[title="New board"]').first().click();
  const overlay = await page.locator('.cb-overlay').boundingBox();
  note(skin, 'new-board modal overlay is full-screen', (overlay?.width ?? 0) >= 1400 && (overlay?.height ?? 0) >= 880, overlay ? `${Math.round(overlay.width)}x${Math.round(overlay.height)}` : 'not found');
  await shot(page, skin, '05-new-board-modal');
  await page.getByRole('button', { name: 'Cancel' }).click();

  // Settings modal
  await page.locator('[title="Board configuration"]').click();
  await shot(page, skin, '06-settings');
  await page.keyboard.press('Escape');
  if (await page.locator('div[role="dialog"]').isVisible().catch(() => false)) await page.getByLabel('Close').first().click();

  // Search dims non-matching nodes
  await page.getByPlaceholder('Search entities…').fill('guest');
  const dimmed = await page.locator('.react-flow__node[style*="opacity: 0.25"]').count();
  note(skin, 'search dims non-matches', dimmed > 0, `${dimmed} dimmed`);
  await shot(page, skin, '07-search');
  await page.getByPlaceholder('Search entities…').fill('');

  // Timeline, then map
  await openBoard(page, 'INC-4471');
  await page.locator('.cb-segment button', { hasText: 'Timeline' }).click();
  const rail = await page.locator('.cb-timeline-rail').boundingBox();
  const dot = await page.locator('.cb-timeline-dot').first().boundingBox();
  note(skin, 'timeline rail runs through the date dots', rail && dot && Math.abs(rail.y + rail.height / 2 - (dot.y + dot.height / 2)) < 2);
  await shot(page, skin, '08-timeline');

  await openBoard(page, 'Northwind');
  await page.locator('.cb-segment button', { hasText: 'Map' }).click();
  await page.waitForTimeout(1500);
  const sidebarVisible = await page.locator('.cb-sidebar').isVisible();
  const sidebarOnTop = await page.evaluate(() => {
    const r = document.querySelector('.cb-sidebar').getBoundingClientRect();
    const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return Boolean(el?.closest('.cb-sidebar'));
  });
  note(skin, 'sidebar stays above the map', sidebarVisible && sidebarOnTop);
  const markers = await page.locator('.leaflet-marker-icon').count();
  note(skin, 'map markers render', markers === 4, `${markers} markers`);
  await shot(page, skin, '09-map');

  // Dark mode across views
  await page.locator('[title="Toggle theme"]').click();
  await shot(page, skin, '10-map-dark');
  await page.locator('.cb-segment button', { hasText: 'Board' }).click();
  await page.waitForTimeout(500);
  await page.locator('.react-flow__node').first().click();
  await shot(page, skin, '11-board-dark');
  await page.locator('.cb-segment button', { hasText: 'Timeline' }).click();
  await shot(page, skin, '12-timeline-dark');
  await page.locator('.cb-segment button', { hasText: 'Board' }).click();

  // Collapsed sidebar
  await page.getByLabel('Collapse sidebar').click();
  await page.waitForTimeout(400);
  const bar = await page.locator('.cb-toolbar').boundingBox();
  note(skin, 'toolbar follows collapsed sidebar', skin === 'classic' || (bar?.x ?? 999) < 120, `toolbar x=${Math.round(bar?.x ?? -1)}`);
  await shot(page, skin, '13-collapsed-dark');
  await page.getByLabel('Expand sidebar').click();

  // Keyboard focus is visible
  await page.locator('.cb-toolbar > input').focus();
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  note(skin, 'keyboard focus ring visible', outline !== 'none', `outline-style ${outline}`);

  // Narrow window
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  note(skin, 'no horizontal overflow at 1024px', overflow <= 0, `${overflow}px overflow`);
  await shot(page, skin, '14-1024-dark');

  note(skin, 'no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

const browser = await chromium.launch({ headless: HEADLESS, slowMo: HEADLESS ? 0 : 120 });
for (const skin of ['classic', 'glass']) await explore(browser, skin);
await browser.close();

writeFileSync(path.join(OUT_DIR, 'findings.json'), JSON.stringify(findings, null, 2));
const failed = findings.filter((f) => !f.ok);
console.log(`\n${findings.length - failed.length}/${findings.length} checks passed. Screenshots in ${OUT_DIR}`);
process.exitCode = failed.length ? 1 : 0;
