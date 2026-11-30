// Paced, recorded walkthrough of Case Board's skins, board tools and AI
// assistant, run against the real app and the real AI server (no mocks).
// Each step is captioned in the video and its result is logged.
//
// Usage (dev server and `npm run ai-server` already running, Ollama up):
//   node scripts/demo-features.mjs [appUrl]
//   HEADLESS=1 node scripts/demo-features.mjs
//
// Writes demo-output/features-<timestamp>.webm (and .mp4 when ffmpeg exists)
// plus demo-output/features-<timestamp>.log.

import { chromium } from 'playwright';
import { mkdirSync, renameSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const APP_URL = process.argv[2] ?? 'http://localhost:5173';
const OUT_DIR = path.resolve('demo-output');
const RAW_DIR = path.join(OUT_DIR, 'raw');
const STAMP = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const HEADLESS = process.env.HEADLESS === '1';
const AI_TIMEOUT = 300_000;

mkdirSync(RAW_DIR, { recursive: true });
const log = [];
const record = (ok, name, detail = '') => {
  const line = `${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`;
  log.push(line);
  console.log(line);
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// A visible cursor and a caption bar, injected into every page (video has no cursor).
const OVERLAY = () => {
  const install = () => {
    if (document.getElementById('__demo-cursor')) return;
    const cursor = document.createElement('div');
    cursor.id = '__demo-cursor';
    Object.assign(cursor.style, {
      position: 'fixed', zIndex: 2147483647, width: '18px', height: '18px', borderRadius: '50%',
      background: 'rgba(15,118,110,.35)', border: '2px solid #0f766e', pointerEvents: 'none',
      transform: 'translate(-50%,-50%)', transition: 'width .12s, height .12s, background .12s', left: '-40px', top: '-40px',
    });
    const caption = document.createElement('div');
    caption.id = '__demo-caption';
    Object.assign(caption.style, {
      position: 'fixed', zIndex: 2147483646, left: '50%', top: '86px', transform: 'translateX(-50%)',
      background: 'rgba(17,24,39,.88)', color: '#fff', font: '500 15px/1.4 system-ui, sans-serif',
      padding: '9px 18px', borderRadius: '999px', pointerEvents: 'none', maxWidth: '760px', textAlign: 'center',
      boxShadow: '0 8px 24px -8px rgba(0,0,0,.4)', opacity: '0', transition: 'opacity .25s',
    });
    document.body.append(cursor, caption);
    addEventListener('mousemove', (e) => { cursor.style.left = `${e.clientX}px`; cursor.style.top = `${e.clientY}px`; }, true);
    addEventListener('mousedown', () => { cursor.style.width = cursor.style.height = '26px'; cursor.style.background = 'rgba(15,118,110,.6)'; }, true);
    addEventListener('mouseup', () => { cursor.style.width = cursor.style.height = '18px'; cursor.style.background = 'rgba(15,118,110,.35)'; }, true);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', install);
  else install();
};

async function caption(page, text, hold = 1800) {
  await page.evaluate((t) => {
    const el = document.getElementById('__demo-caption');
    if (!el) return;
    el.textContent = t;
    el.style.opacity = t ? '1' : '0';
  }, text);
  await pause(hold);
}

/** Moves the visible cursor to an element, pauses, then clicks it. */
async function click(page, locator, opts = {}) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  const box = await locator.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
    await pause(250);
  }
  await locator.click(opts);
  await pause(500);
}

async function type(page, locator, text) {
  await click(page, locator);
  await page.keyboard.type(text, { delay: 28 });
  await pause(400);
}

async function step(page, name, fn) {
  try {
    const detail = await fn();
    record(true, name, typeof detail === 'string' ? detail : '');
  } catch (err) {
    record(false, name, err.message.split('\n')[0]);
    await page.screenshot({ path: path.join(OUT_DIR, `features-${STAMP}-fail-${log.length}.png`) }).catch(() => {});
  }
}

const node = (page, text) => page.locator('.react-flow__node', { hasText: text }).first();
const assistant = (page) => page.getByRole('dialog', { name: 'Assistant' });

async function waitForAi(page, done, label) {
  const started = Date.now();
  await done.waitFor({ timeout: AI_TIMEOUT });
  const secs = Math.round((Date.now() - started) / 1000);
  return `${label} in ${secs}s`;
}

// ---------------------------------------------------------------------------

const browser = await chromium.launch({ headless: HEADLESS, slowMo: 120 });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: RAW_DIR, size: { width: 1440, height: 900 } },
});
await context.addInitScript(OVERLAY);
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));

await page.goto(`${APP_URL}/?skin=classic`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForSelector('.react-flow__node');
await pause(800);

await step(page, 'Classic skin loads with the demo board', async () => {
  await caption(page, 'Case Board, Classic skin: the original look');
  await click(page, page.getByLabel('Close tour'));
  await caption(page, 'Operation Nightfall: 6 entities, 7 connections, 1 source document', 2200);
  return `${await page.locator('.react-flow__node').count()} entities`;
});

await step(page, 'Load sample boards', async () => {
  await caption(page, 'Load sample boards from every template');
  await click(page, page.getByLabel('More actions'));
  await click(page, page.getByRole('button', { name: 'Load sample boards' }));
  const n = await page.locator('.cb-sidebar .cb-board-row').count();
  if (n !== 8) throw new Error(`expected 8 boards, saw ${n}`);
  await pause(1000);
  return `${n} boards`;
});

await step(page, 'Switch to the Glass skin', async () => {
  await caption(page, 'One click switches to the Glass skin: the canvas runs edge to edge under frosted panels');
  await click(page, page.getByLabel('Switch to Glass skin'));
  await pause(1600);
  const skin = await page.evaluate(() => document.documentElement.dataset.skin);
  if (skin !== 'glass') throw new Error(`skin is ${skin}`);
  await caption(page, 'Same data, same features; ?skin=classic or ?skin=glass picks one per tab', 2400);
});

await step(page, 'Focus mode', async () => {
  await caption(page, 'Focus: select an entity, then dim everything beyond its neighbours');
  await click(page, node(page, 'Marcus Doyle'));
  await click(page, page.getByRole('button', { name: /^Focus/ }));
  await caption(page, 'One link out from Marcus Doyle', 1800);
  await click(page, page.getByRole('button', { name: /^Focus/ }));
  await caption(page, 'Click again: two links out', 1800);
  const lit = await page.locator('.react-flow__node.is-lit').count();
  await click(page, page.getByLabel('Clear highlight'));
  return `${lit} entities within two links`;
});

await step(page, 'Path finding', async () => {
  await caption(page, 'Path: how is the burner phone connected to the wire transfer?');
  await page.locator('.react-flow__pane').click({ position: { x: 900, y: 820 } });
  await click(page, page.getByRole('button', { name: 'Path' }));
  await click(page, node(page, 'Burner Phone'));
  await click(page, node(page, 'Wire Transfer'));
  await pause(1500);
  const chip = await page.locator('.cb-highlight-chip').innerText();
  await caption(page, chip, 2600);
  await click(page, page.getByLabel('Clear highlight'));
  return chip;
});

await step(page, 'Filters and a saved view', async () => {
  await caption(page, 'Filter: show only people, then save that as a view');
  await click(page, page.getByRole('button', { name: 'Filter' }));
  const filter = page.getByRole('dialog', { name: 'Filter the board' });
  await click(page, filter.getByRole('button', { name: 'Person' }));
  await pause(800);
  await type(page, filter.getByLabel('View name'), 'People');
  await click(page, filter.getByRole('button', { name: 'Save' }));
  const visible = await page.locator('.react-flow__node:not([style*="visibility: hidden"])').count();
  await caption(page, `${visible} people visible; the view is saved under the filter menu`, 2000);
  await click(page, filter.getByRole('button', { name: 'Clear filters' }));
  await page.keyboard.press('Escape');
  await page.locator('.react-flow__pane').click({ position: { x: 900, y: 820 } });
  await pause(600);
  return `${visible} visible with the Person filter`;
});

await step(page, 'Connection confidence', async () => {
  await caption(page, 'Confidence: mark the “Alibi for” connection as suspected');
  await click(page, page.locator('.cb-edge-label', { hasText: 'Alibi for' }));
  const select = page.locator('[data-tour="tour-inspector"] select').nth(1);
  await select.selectOption('suspected');
  await pause(1600);
  await caption(page, 'Suspected links draw dotted with a “?”; disproven ones fade and are struck through', 2600);
  await page.locator('.react-flow__pane').click({ position: { x: 900, y: 820 } });
  await pause(600);
});

await step(page, 'Tidy layout and undo', async () => {
  await caption(page, 'Tidy layout arranges the board by its connections…');
  await click(page, page.getByRole('button', { name: 'Tidy layout' }));
  await pause(2200);
  await caption(page, '…and can be undone for ten seconds');
  await click(page, page.getByRole('button', { name: 'Undo layout' }));
  await pause(1500);
});

await step(page, 'Frames', async () => {
  await caption(page, 'Frames group entities; whatever sits inside moves with the frame');
  await click(page, page.getByRole('button', { name: 'Frame' }));
  await pause(1200);
  await page.locator('.cb-frame-label').dblclick();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Financial trail', { delay: 40 });
  await page.keyboard.press('Enter');
  await pause(1800);
  const label = await page.locator('.cb-frame-label').innerText();
  if (label !== 'Financial trail') throw new Error(`label is ${label}`);
  return 'renamed to Financial trail';
});

await step(page, 'Sources library', async () => {
  await caption(page, 'Sources hold the documents behind the board');
  await click(page, page.getByLabel('More actions'));
  await click(page, page.getByRole('button', { name: /^Sources/ }));
  await pause(2400);
  await click(page, page.getByRole('dialog', { name: 'Sources' }).getByLabel('Close'));
});

await step(page, 'Choose the local model', async () => {
  await caption(page, 'Settings → Preferences: run the assistant on a local Ollama model');
  await click(page, page.locator('[title="Board configuration"]'));
  await click(page, page.getByRole('button', { name: 'Preferences' }));
  await page.getByRole('dialog').locator('.overflow-y-auto').first().evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }));
  await pause(900);
  await click(page, page.getByRole('button', { name: 'Local (Ollama)' }));
  const status = page.getByText(/Ollama is running/);
  await status.waitFor({ timeout: 10_000 });
  const model = await page.getByLabel('Ollama model').inputValue();
  await pause(1800);
  await click(page, page.getByRole('dialog').getByLabel('Close').first());
  return model;
});

await step(page, 'Ask the board (live model)', async () => {
  await caption(page, 'Assistant (⌘K): ask a question the board alone cannot answer');
  await page.keyboard.press('ControlOrMeta+k');
  await pause(700);
  await type(page, page.getByLabel('Question'), 'Does Irene Cho have a credible alibi for the wire transfer?');
  await page.keyboard.press('Enter');
  await caption(page, 'Waiting for the local model (about 30 seconds)…', 500);
  const result = await waitForAi(page, assistant(page).locator('.cb-answer'), 'answered');
  await caption(page, 'It reads the board and the source, cites both passages and highlights what it used', 3500);
  const lit = await page.locator('.react-flow__node.is-lit').count();
  const verified = await assistant(page).getByLabel('Quote found in source').count();
  await caption(page, `${lit} entities highlighted, ${verified} quotes found word for word in the source`, 2600);
  await click(page, assistant(page).locator('.cb-citation').first());
  await caption(page, 'A citation opens the source with the passage marked', 2600);
  await click(page, page.getByRole('dialog', { name: 'Sources' }).getByLabel('Close'));
  return `${result}; ${lit} lit, ${verified} verified quotes`;
});

await step(page, 'Extract from a new document (live model)', async () => {
  await click(page, page.getByLabel('Close assistant'));
  await click(page, page.getByLabel('Clear highlight')).catch(() => {});
  await caption(page, 'Extract with AI: paste a new witness statement');
  await click(page, page.getByLabel('More actions'));
  await click(page, page.getByRole('button', { name: 'Extract from text' }));
  await type(page, page.getByLabel('Source title'), 'Statement of Dana Whitlock, 3 August');
  await page.getByLabel('Text to extract from').fill(
    'I have managed the Harbor District Warehouse since 2024. On 29 July Marcus Doyle called me four times from a number I did not recognise and asked me to leave the loading bay unlocked that night. I refused. Around 22:00 on 30 July I saw Irene Cho\'s assistant, Paul Ferreira, drive a white van into the bay. I believe Paul works for Cho & Doyle Holdings LLC.',
  );
  await pause(1200);
  await click(page, page.getByRole('button', { name: 'Extract', exact: true }));
  await caption(page, 'Waiting for the local model (about a minute)…', 500);
  const dialog = page.getByRole('dialog', { name: 'Extract entities from text' });
  const result = await waitForAi(page, dialog.getByRole('button', { name: 'Add to board' }), 'extracted');
  const verified = await dialog.getByLabel('Quote found in text').count();
  const unverified = await dialog.getByLabel('Quote not found in text').count();
  await caption(page, `Every proposal shows its supporting quote: ${verified} found in the text, ${unverified} not`, 3000);
  await dialog.locator('.overflow-y-auto').evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }));
  await caption(page, 'Hedged claims (“I believe…”) come back as suspected and start unticked', 2800);
  const before = await page.locator('.react-flow__node').count();
  await click(page, dialog.getByRole('button', { name: 'Add to board' }));
  await pause(1200);
  const after = await page.locator('.react-flow__node').count();
  await caption(page, `${after - before} new entities added beside the board, each citing the statement`, 2600);
  await click(page, page.getByRole('button', { name: 'Tidy layout' }));
  await pause(2200);
  return `${result}; +${after - before} entities, ${verified} verified / ${unverified} unverified quotes`;
});

await step(page, 'Review the board (live model)', async () => {
  await caption(page, 'Review board: look for missing links, duplicates, gaps and contradictions');
  await page.keyboard.press('ControlOrMeta+k');
  await click(page, assistant(page).getByRole('tab', { name: 'Review board' }));
  await click(page, assistant(page).getByRole('button', { name: 'Review board', exact: true }));
  await caption(page, 'Waiting for the local model (one to two minutes)…', 500);
  const result = await waitForAi(page, assistant(page).locator('section').first(), 'reviewed');
  const sections = await assistant(page).locator('section > p').allInnerTexts();
  await caption(page, sections.join(' · '), 3000);
  const scroller = assistant(page).locator('.overflow-y-auto').first();
  for (let i = 1; i <= 3; i++) {
    await scroller.evaluate((el, f) => el.scrollTo({ top: (el.scrollHeight * f) / 3, behavior: 'smooth' }), i);
    await pause(1800);
  }
  const accept = assistant(page).getByRole('button', { name: 'Add as suspected' }).first();
  if (await accept.count()) {
    await scroller.evaluate((el) => el.scrollTo({ top: 0, behavior: 'smooth' }));
    await pause(800);
    await caption(page, 'Accepting a suggestion adds it as a suspected connection');
    await click(page, accept);
  }
  return `${result}; ${sections.join(', ')}`;
});

await step(page, 'Briefing export', async () => {
  await caption(page, 'Briefing: a printable page with timeline, connections and footnoted citations');
  await click(page, assistant(page).getByRole('tab', { name: 'Briefing' }));
  const popupPromise = page.waitForEvent('popup');
  await click(page, assistant(page).getByRole('button', { name: 'Board facts only' }));
  const popup = await popupPromise;
  await popup.waitForLoadState();
  await pause(1500);
  await popup.mouse.wheel(0, 700);
  await pause(1800);
  const hasTimeline = await popup.getByRole('heading', { name: 'Timeline' }).count();
  await popup.close();
  await click(page, page.getByLabel('Close assistant'));
  if (!hasTimeline) throw new Error('briefing has no timeline');
  return 'opened with timeline';
});

await step(page, 'Dark mode, map and timeline', async () => {
  await caption(page, 'Glass in dark mode');
  await click(page, page.locator('[title="Toggle theme"]'));
  await pause(1800);
  await click(page, page.locator('.cb-board-row', { hasText: 'Northwind' }));
  await click(page, page.locator('.cb-segment button', { hasText: 'Map' }));
  await caption(page, 'Map view: the chrome floats above the map too', 2800);
  await click(page, page.locator('.cb-board-row', { hasText: 'INC-4471' }));
  await click(page, page.locator('.cb-segment button', { hasText: 'Timeline' }));
  await caption(page, 'Timeline view of the incident board', 2800);
  await click(page, page.locator('.cb-segment button', { hasText: 'Board' }));
  await caption(page, 'End of walkthrough', 1500);
});

record(pageErrors.length === 0, 'No page errors', pageErrors.slice(0, 3).join(' | '));

const video = page.video();
await context.close();
await browser.close();

const webm = path.join(OUT_DIR, `features-${STAMP}.webm`);
renameSync(await video.path(), webm);
readdirSync(RAW_DIR).forEach((f) => rmSync(path.join(RAW_DIR, f)));
let mp4 = '';
if (spawnSync('ffmpeg', ['-version']).status === 0) {
  mp4 = webm.replace(/\.webm$/, '.mp4');
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-movflags', '+faststart', mp4]);
}
const failed = log.filter((l) => l.startsWith('FAIL')).length;
log.push('', `${log.length - failed}/${log.length} steps passed`, `Video: ${mp4 || webm}`);
writeFileSync(path.join(OUT_DIR, `features-${STAMP}.log`), log.join('\n'));
console.log(`\n${log.length - 3 - failed}/${log.length - 3} steps passed\nVideo: ${mp4 || webm}`);
process.exitCode = failed ? 1 : 0;
