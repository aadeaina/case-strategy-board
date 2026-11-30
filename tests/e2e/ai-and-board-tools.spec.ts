import { test, expect, type Page, type Route } from '@playwright/test';
import { resetApp, inspector } from './helpers/app';

/*
 * The AI server is mocked here: these tests cover what the app does with a
 * model's answer (highlighting, quote verification, accepting suggestions,
 * error handling), not the model. The seeded "Operation Nightfall" board has
 * entities p1, p2, l1, ev1, ev2, o1, which the prompt numbers e1..e6 in that
 * order, and one source, numbered s1.
 */

const REAL_QUOTE = 'Irene Cho told detectives she was in Denver from 27 to 30 July.';

type Fixtures = Partial<Record<'ask' | 'extract' | 'review' | 'brief', object | { status: number; error: string }>>;

async function mockAi(page: Page, fixtures: Fixtures) {
  const calls: { task: string; prompt: string }[] = [];
  await page.route('**/api/ai/status', (route) =>
    route.fulfill({ json: { claude: { configured: true, model: 'claude-opus-5-5' }, ollama: { reachable: false, models: [] } } }),
  );
  await page.route('**/api/ai/generate', async (route: Route) => {
    const body = route.request().postDataJSON();
    calls.push({ task: body.task, prompt: body.prompt });
    const fixture = fixtures[body.task as keyof Fixtures];
    if (!fixture) return route.fulfill({ status: 500, json: { error: 'no fixture' } });
    if ('status' in fixture) return route.fulfill({ status: fixture.status, json: { error: fixture.error } });
    return route.fulfill({ json: { data: fixture, model: 'mock' } });
  });
  return calls;
}

async function openAssistant(page: Page, tab: 'Ask' | 'Review board' | 'Briefing') {
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByRole('dialog', { name: 'Assistant' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Assistant' }).getByRole('tab', { name: tab }).click();
}

test.describe('Assistant', () => {
  test('answers a question, highlights the entities it used, and verifies its quotes', async ({ page }) => {
    await resetApp(page);
    const calls = await mockAi(page, {
      ask: {
        answer: 'No. Bank records place the transfer at the office while she claims to have been in Denver.',
        confidence: 'high',
        entityIds: ['e2', 'e5'],
        connectionIds: ['c7'],
        citations: [
          { sourceId: 's1', quote: REAL_QUOTE },
          { sourceId: 's1', quote: 'She confessed to the transfer.' },
        ],
      },
    });

    await openAssistant(page, 'Ask');
    await page.getByLabel('Question').fill('Does Irene Cho have an alibi?');
    await page.getByLabel('Question').press('Enter');

    const panel = page.getByRole('dialog', { name: 'Assistant' });
    await expect(panel.getByText('Bank records place the transfer')).toBeVisible();
    // Board and source both reach the model, with short ids.
    expect(calls[0].prompt).toContain('e2 | Person | Irene Cho');
    expect(calls[0].prompt).toContain('<source id="s1"');

    // The two named entities are lit, the rest dimmed, and a chip names the highlight.
    await expect(page.locator('.react-flow__node.is-lit')).toHaveCount(2);
    await expect(page.getByText('Answer: Does Irene Cho have an alibi?')).toBeVisible();

    // One quote is in the source, one is not.
    await expect(panel.getByLabel('Quote found in source')).toHaveCount(1);
    await expect(panel.getByLabel('Quote not found in source')).toHaveCount(1);

    // A citation opens the source with the passage marked.
    await panel.getByText(REAL_QUOTE).click();
    await expect(page.getByRole('dialog', { name: 'Sources' }).locator('mark')).toHaveText(REAL_QUOTE);
  });

  test('shows the server’s error instead of failing silently', async ({ page }) => {
    await resetApp(page);
    await mockAi(page, { ask: { status: 401, error: 'Claude is not configured on the AI server.' } });
    await openAssistant(page, 'Ask');
    await page.getByLabel('Question').fill('Anything?');
    await page.getByLabel('Question').press('Enter');
    await expect(page.getByText('Claude is not configured on the AI server.')).toBeVisible();
  });

  test('review: accepting a missing link adds a suspected connection; merging removes the duplicate', async ({ page }) => {
    await resetApp(page);
    await mockAi(page, {
      review: {
        missingLinks: [
          { source: 'e1', target: 'e4', relationshipTypeId: 'owns', reason: 'Phone found in his car.', sourceId: 's1', quote: 'A burner phone was recovered' },
          // Already on the board (c1): must be filtered out.
          { source: 'e1', target: 'e2', relationshipTypeId: 'associate', reason: 'dup', sourceId: '', quote: '' },
        ],
        duplicates: [{ keep: 'e6', drop: 'e3', reason: 'Test merge.' }],
        issues: [{ kind: 'contradiction', text: 'Alibi conflicts with bank records.', entityIds: ['e2'], sourceId: 's1', quote: REAL_QUOTE }],
      },
    });

    await openAssistant(page, 'Review board');
    const panel = page.getByRole('dialog', { name: 'Assistant' });
    await panel.getByRole('button', { name: 'Review board', exact: true }).click();
    await expect(panel.getByText('Missing connections (1)')).toBeVisible();
    await expect(panel.getByText('Alibi conflicts with bank records.')).toBeVisible();

    await expect(page.locator('.react-flow__edge')).toHaveCount(7);
    await panel.getByRole('button', { name: 'Add as suspected' }).click();
    await expect(page.locator('.react-flow__edge')).toHaveCount(8);
    await expect(page.locator('.cb-edge-label', { hasText: '? Owns' })).toBeVisible();

    await expect(page.locator('.react-flow__node')).toHaveCount(6);
    await panel.getByRole('button', { name: /Merge into/ }).click();
    await expect(page.locator('.react-flow__node')).toHaveCount(5);
    await expect(page.locator('.react-flow__node', { hasText: 'Harbor District Warehouse' })).toHaveCount(0);
  });

  test('extraction: proposes entities with checked quotes, links existing ones instead of duplicating', async ({ page }) => {
    await resetApp(page);
    const text = 'Dana Whitlock manages the warehouse. Marcus Doyle called Dana Whitlock four times on 29 July.';
    await mockAi(page, {
      extract: {
        entities: [
          { name: 'Dana Whitlock', typeId: 'person', description: 'Warehouse manager.', date: '', quote: 'Dana Whitlock manages the warehouse.' },
          { name: 'Marcus Doyle', typeId: 'person', description: 'Suspect.', date: '', quote: 'Marcus Doyle called Dana Whitlock' },
          { name: 'Phantom', typeId: 'not-a-type', description: '', date: '', quote: '' },
        ],
        connections: [
          { source: 'Marcus Doyle', target: 'Dana Whitlock', relationshipTypeId: 'associate', confidence: 'confirmed', quote: 'four times on 29 July' },
          { source: 'Dana Whitlock', target: 'Nobody', relationshipTypeId: 'associate', confidence: 'confirmed', quote: '' },
        ],
      },
    });

    await page.getByLabel('More actions').click();
    await page.getByRole('button', { name: 'Extract from text' }).click();
    await page.getByLabel('Source title').fill('Whitlock statement');
    await page.getByLabel('Text to extract from').fill(text);
    await page.getByRole('button', { name: 'Extract', exact: true }).click();

    const dialog = page.getByRole('dialog', { name: 'Extract entities from text' });
    // Unknown type and unknown endpoint are dropped; the existing entity is flagged.
    await expect(dialog.getByText('Entities (2 of 2 selected)')).toBeVisible();
    await expect(dialog.getByText('on board: adds citation')).toBeVisible();
    await expect(dialog.getByLabel('Quote found in text')).toHaveCount(3);
    await dialog.getByRole('button', { name: 'Add to board' }).click();

    await expect(page.locator('.react-flow__node')).toHaveCount(7);
    await expect(page.locator('.react-flow__node', { hasText: 'Marcus Doyle' })).toHaveCount(1);
    await page.locator('.react-flow__node', { hasText: 'Marcus Doyle' }).click();
    await expect(inspector(page).getByText('Whitlock statement')).toBeVisible();
  });
});

test.describe('Board tools', () => {
  test('filters hide entities, save as a view, and clear', async ({ page }) => {
    await resetApp(page);
    await page.getByRole('button', { name: 'Filter' }).click();
    const filter = page.getByRole('dialog', { name: 'Filter the board' });
    await filter.getByRole('button', { name: 'Person' }).click();
    await expect(page.locator('.react-flow__node:not([style*="visibility: hidden"])')).toHaveCount(2);

    await filter.getByLabel('View name').fill('People');
    await filter.getByRole('button', { name: 'Save' }).click();
    await filter.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('.react-flow__node:not([style*="visibility: hidden"])')).toHaveCount(6);

    await filter.getByRole('button', { name: 'People', exact: true }).click();
    await expect(page.locator('.react-flow__node:not([style*="visibility: hidden"])')).toHaveCount(2);
    // Escape and a click outside (even outside the canvas) both close it.
    await page.keyboard.press('Escape');
    await expect(filter).toBeHidden();
    await page.getByRole('button', { name: 'Filter' }).click();
    await expect(filter).toBeVisible();
    await page.locator('.cb-sidebar').click({ position: { x: 120, y: 700 } });
    await expect(filter).toBeHidden();
  });

  test('path finding lights up the chain between two entities', async ({ page }) => {
    await resetApp(page);
    await page.getByRole('button', { name: 'Path' }).click();
    await page.locator('.react-flow__node', { hasText: 'Burner Phone' }).click();
    await page.locator('.react-flow__node', { hasText: 'Wire Transfer' }).click();
    await expect(page.locator('.cb-highlight-chip')).toContainText('Burner Phone → Wire Transfer');
    expect(await page.locator('.react-flow__node.is-lit').count()).toBeGreaterThanOrEqual(3);
    await page.getByLabel('Clear highlight').click();
    await expect(page.locator('.react-flow__node.is-lit')).toHaveCount(0);
  });

  test('tidy layout moves entities and can be undone', async ({ page }) => {
    await resetApp(page);
    const positions = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('case-strategy-board-v2')!).state.entities.map((e: { position: unknown }) => e.position));
    const before = await positions();
    await page.getByRole('button', { name: 'Tidy layout' }).click();
    await expect.poll(positions).not.toEqual(before);
    await page.getByRole('button', { name: 'Undo layout' }).click();
    await expect.poll(positions).toEqual(before);
  });

  test('confidence on a connection changes how it is drawn', async ({ page }) => {
    await resetApp(page);
    await page.locator('.cb-edge-label', { hasText: 'Alibi for' }).click();
    await inspector(page).locator('select').nth(1).selectOption('disproven');
    await expect(page.locator('.cb-edge-label', { hasText: 'Alibi for' })).toHaveCSS('text-decoration-line', 'line-through');
  });

  test('a frame can be added to the board', async ({ page }) => {
    await resetApp(page);
    await page.getByRole('button', { name: 'Frame' }).click();
    await expect(page.locator('.cb-frame')).toHaveCount(1);
    await expect(page.locator('.cb-frame-label')).toHaveText('New frame');
    // It lands clear of the cards, so its label can be double-clicked to rename it.
    await page.locator('.cb-frame-label').dblclick();
    await page.getByLabel('Frame label').fill('Financial trail');
    await page.getByLabel('Frame label').press('Enter');
    await expect(page.locator('.cb-frame-label')).toHaveText('Financial trail');
  });

  test('a board-facts briefing opens without AI', async ({ page }) => {
    await resetApp(page);
    await page.evaluate(() => {
      (window as unknown as { __opened: string[] }).__opened = [];
      window.open = (url?: string | URL) => {
        (window as unknown as { __opened: string[] }).__opened.push(String(url));
        return null;
      };
    });
    await openAssistant(page, 'Briefing');
    await page.getByRole('button', { name: 'Board facts only' }).click();
    const html = await page.evaluate(async () => {
      const url = (window as unknown as { __opened: string[] }).__opened[0];
      return (await fetch(url)).text();
    });
    expect(html).toContain('<h2>Timeline</h2>');
    expect(html).toContain('Marcus Doyle');
  });
});
