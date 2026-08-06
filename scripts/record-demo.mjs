// Records a walkthrough demo of Case Board using Playwright.
//
// Usage:
//   npm run record-demo
//
// Requires the dev server to already be running on http://localhost:5173
// (npm run dev). Produces a .webm in demo-output/, and an .mp4 alongside it
// if ffmpeg is available.

import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'demo-output');
const APP_URL = 'http://localhost:5173';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // not up yet
    }
    await pause(300);
  }
  return false;
}

async function dragHandle(page, sourceNodeText, sourceSide, targetNodeText, targetSide) {
  const sourceHandle = page
    .locator('.react-flow__node', { hasText: sourceNodeText })
    .locator(`.react-flow__handle-${sourceSide}`);
  const targetHandle = page
    .locator('.react-flow__node', { hasText: targetNodeText })
    .locator(`.react-flow__handle-${targetSide}`);

  const sourceBox = await sourceHandle.boundingBox();
  const targetBox = await targetHandle.boundingBox();
  if (!sourceBox || !targetBox) {
    throw new Error(`Could not locate handles for drag: ${sourceNodeText} -> ${targetNodeText}`);
  }

  const sx = sourceBox.x + sourceBox.width / 2;
  const sy = sourceBox.y + sourceBox.height / 2;
  const tx = targetBox.x + targetBox.width / 2;
  const ty = targetBox.y + targetBox.height / 2;

  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await pause(120); // let react-flow register the connection start before moving
  await page.mouse.move((sx + tx) / 2, (sy + ty) / 2, { steps: 15 });
  await page.mouse.move(tx, ty, { steps: 15 });
  await pause(80);
  await page.mouse.up();
}

// react-flow's connection drag is timing-sensitive under automation; retry once if
// the label-connection dialog doesn't appear.
async function dragHandleUntilConnected(page, sourceNodeText, sourceSide, targetNodeText, targetSide) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    await dragHandle(page, sourceNodeText, sourceSide, targetNodeText, targetSide);
    await pause(700);
    if (await page.locator('div[role="dialog"]').count()) return true;
    console.warn(`Connection drag attempt ${attempt} didn't open the modal, retrying...`);
  }
  return false;
}

async function main() {
  if (existsSync(OUT_DIR)) rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });

  let serverProcess = null;
  const serverAlreadyUp = await waitForServer(APP_URL, 1500);
  if (!serverAlreadyUp) {
    console.log('Dev server not detected, starting one...');
    serverProcess = spawn('npm', ['run', 'dev'], { cwd: ROOT, stdio: 'inherit' });
    const up = await waitForServer(APP_URL, 20000);
    if (!up) throw new Error('Dev server did not come up in time.');
  } else {
    console.log('Using already-running dev server.');
  }

  const browser = await chromium.launch({ slowMo: 60 });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: OUT_DIR, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();

  try {
    // Start from a clean slate.
    await page.goto(APP_URL);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector('.react-flow__node', { timeout: 10000 });
    await pause(1200);

    // --- 1. Tour the seeded Investigation board ---
    await page.locator('.react-flow__node', { hasText: 'Marcus Doyle' }).click();
    await pause(1400);
    await page.locator('.react-flow__node', { hasText: 'Irene Cho' }).click();
    await pause(1400);
    await page.getByRole('button', { name: 'Timeline', exact: true }).click();
    await pause(2000);
    await page.getByRole('button', { name: 'Board', exact: true }).click();
    await pause(800);

    // --- 2. Theme toggle ---
    await page.locator('[title="Toggle theme"]').click();
    await pause(1200);
    await page.locator('[title="Toggle theme"]').click();
    await pause(800);

    // --- 3. Create a new board from the Product Discovery template ---
    await page.locator('[title="New board"]').click();
    await pause(700);
    await page.getByPlaceholder('e.g. Q3 Feature Discovery').fill('Q1 Onboarding Discovery');
    await pause(400);
    await page.locator('button', { hasText: 'Product Discovery' }).first().click();
    await pause(1000);
    await page.getByRole('button', { name: 'Create board', exact: true }).click();
    await pause(1200);

    // --- 4. Add entities from the board's own palette ---
    await page.getByRole('button', { name: 'Persona', exact: true }).click();
    await pause(900);
    await page.getByRole('button', { name: 'Pain Point', exact: true }).click();
    await pause(900);
    await page.getByRole('button', { name: 'Fit View' }).click();
    await pause(1000);

    // --- 5. Connect them and label the relationship ---
    const connected = await dragHandleUntilConnected(page, 'New Persona', 'right', 'New Pain Point', 'left');
    const relSelect = page.locator('div[role="dialog"] select');
    if (connected && (await relSelect.count())) {
      await relSelect.selectOption({ label: 'Experiences' }).catch(() => {});
    }
    await pause(400);
    if (connected) {
      await page.locator('div[role="dialog"] textarea').fill('Surfaced in 6 onboarding interviews this month.');
      await pause(600);
      await page.getByRole('button', { name: 'Link entities', exact: true }).click();
    }
    await pause(1400);

    // --- 6. Show per-board configuration ---
    await page.locator('[title="Board configuration"]').click();
    await pause(1000);
    await page.getByRole('button', { name: 'Relationship types', exact: true }).click();
    await pause(1400);
    await page.getByRole('button', { name: 'Preferences', exact: true }).click();
    await pause(1000);
    await page.locator('[title="Close"]').click();
    await pause(800);

    // --- 7. Back to the original board, to show boards stay independent ---
    await page.getByText('Operation Nightfall', { exact: true }).click();
    await pause(1800);
  } finally {
    await context.close();
    await browser.close();
    if (serverProcess) serverProcess.kill();
  }

  // Playwright names the video with a random id; rename to something readable.
  // (OUT_DIR was cleared at the start of this run, so exactly one .webm exists.)
  const files = readdirSync(OUT_DIR).filter((f) => f.endsWith('.webm'));
  const webmPath = path.join(OUT_DIR, 'case-board-demo.webm');
  if (files[0]) renameSync(path.join(OUT_DIR, files[0]), webmPath);
  console.log('Video saved to', webmPath);

  // Convert to mp4 if a full system ffmpeg is on PATH (Playwright's bundled
  // ffmpeg is a stripped-down webm-only build and can't mux mp4).
  const check = spawnSync('ffmpeg', ['-version']);
  if (check.status === 0) {
    const mp4Path = path.join(OUT_DIR, 'case-board-demo.mp4');
    const conv = spawnSync('ffmpeg', ['-y', '-i', webmPath, '-pix_fmt', 'yuv420p', mp4Path]);
    if (conv.status === 0) {
      console.log('Video converted to', mp4Path);
    } else {
      console.log('ffmpeg conversion failed, keeping webm only.');
    }
  } else {
    console.log('No system ffmpeg on PATH — leaving output as .webm (plays in Chrome, Firefox, VLC).');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
