import { test, expect } from '@playwright/test';
import { loadAllPresets } from './helpers/presets';
import { resetApp, createBoardFromPreset, connectEntities, inspector, palette } from './helpers/app';

const presets = loadAllPresets();

test.describe('Board templates (presets)', () => {
  for (const preset of presets) {
    test(`${preset.name}: entity types, custom fields, and relationship types are wired correctly`, async ({
      page,
    }) => {
      await resetApp(page);
      await createBoardFromPreset(page, `E2E - ${preset.name}`, preset.name);

      // The "Add to board" palette must offer exactly this preset's entity types, in order.
      const paletteButtons = palette(page).getByRole('button');
      await expect(paletteButtons).toHaveCount(preset.entityTypes.length);
      const paletteNames = await paletteButtons.allTextContents();
      expect(paletteNames.map((n) => n.trim())).toEqual(preset.entityTypes.map((t) => t.name));

      // Add one entity of every type this preset defines, and confirm each one
      // actually lands on the canvas with the expected default name.
      for (const type of preset.entityTypes) {
        await palette(page).getByRole('button', { name: type.name, exact: true }).click();
        await expect(page.locator('.react-flow__node', { hasText: `New ${type.name}` }).first()).toBeVisible();
      }

      // Selecting the first placed entity should open the inspector with the
      // right type preselected and every custom field from the YAML present.
      // force:true — entities land at random canvas positions and can end up
      // visually overlapping; this still targets the correct DOM node, it just
      // skips the occlusion check meant for real pointer input.
      const firstType = preset.entityTypes[0];
      await page.locator('.react-flow__node', { hasText: `New ${firstType.name}` }).first().click({ force: true });
      await expect(inspector(page).getByText('Entity', { exact: true })).toBeVisible();
      await expect(inspector(page).locator('select').first()).toHaveValue(firstType.id);
      for (const field of firstType.fields) {
        await expect(inspector(page).getByText(field.label, { exact: true })).toBeVisible();
      }

      if (preset.entityTypes.length >= 2 && preset.relationshipTypes.length > 0) {
        const secondType = preset.entityTypes[1];

        // Connecting two entities must offer exactly this preset's relationship
        // vocabulary — not some other board's, not a hardcoded default.
        await connectEntities(page, `New ${firstType.name}`, `New ${secondType.name}`);
        const dialog = page.getByRole('dialog', { name: 'Label this connection' });
        await expect(dialog).toBeVisible();
        const options = await dialog.locator('select option').allTextContents();
        expect(options.map((o) => o.trim())).toEqual(preset.relationshipTypes.map((r) => r.name));

        await dialog.locator('select').selectOption({ label: preset.relationshipTypes[0].name });
        await dialog.getByRole('button', { name: 'Link entities', exact: true }).click();
        await expect(dialog).toBeHidden();
        // Edge labels render via React Flow's EdgeLabelRenderer, which portals into a
        // shared overlay div rather than as a DOM child of the edge's own <g> element —
        // so this has to be a page-wide text check, not scoped to .react-flow__edge.
        // Scoped to the flow canvas itself — a bare page-wide getByText also
        // matches this same name if it happens to appear as a <select> option
        // elsewhere (e.g. a relationship type reused as its own default).
        await expect(
          page.getByTestId('rf__wrapper').getByText(preset.relationshipTypes[0].name, { exact: true }),
        ).toBeVisible();
      }

      // Board configuration must reflect the same entity/relationship types —
      // this is the per-case config a user would actually edit.
      await page.locator('[title="Board configuration"]').click();
      const settingsDialog = page.getByRole('dialog', { name: /Board configuration/ });
      await expect(settingsDialog).toBeVisible();

      // The entity-types tab is active by default; each configured type gets a
      // color swatch + a name input rendered in the same order as the YAML.
      const typeRows = settingsDialog.locator('.rounded-lg.border').filter({ has: page.locator('input[type="color"]') });
      await expect(typeRows).toHaveCount(preset.entityTypes.length);
      for (let i = 0; i < preset.entityTypes.length; i++) {
        const row = typeRows.nth(i);
        await expect(row.locator('input[type="color"]')).toHaveValue(preset.entityTypes[i].color);
        await expect(row.locator('input').nth(1)).toHaveValue(preset.entityTypes[i].name);
      }

      await settingsDialog.getByRole('button', { name: 'Relationship types', exact: true }).click();
      const relRows = settingsDialog.locator('.rounded-lg.border').filter({ has: page.locator('input[type="color"]') });
      await expect(relRows).toHaveCount(preset.relationshipTypes.length);
      for (let i = 0; i < preset.relationshipTypes.length; i++) {
        const row = relRows.nth(i);
        const expected = preset.relationshipTypes[i];
        await expect(row.locator('input[type="color"]')).toHaveValue(expected.color);
        await expect(row.locator('input:not([type])')).toHaveValue(expected.name);
        const checkboxes = row.locator('input[type="checkbox"]');
        await expect(checkboxes.nth(0)).toBeChecked({ checked: expected.dashed });
        await expect(checkboxes.nth(1)).toBeChecked({ checked: expected.directional });
      }

      await settingsDialog.locator('[title="Close"]').click();
      await expect(settingsDialog).toBeHidden();
    });
  }
});
