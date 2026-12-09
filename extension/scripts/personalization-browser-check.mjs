import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { DEFAULT_SHORTCUTS, PREFIX } from '../src/model.js';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(12000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.env.IDAM_PREVIEW_URL || 'http://127.0.0.1:8791/newtab.html');
  await page.getByRole('button', { name: 'Skip setup', exact: true }).waitFor();
  await page.evaluate(
    ({ prefix, shortcuts }) =>
      localStorage.setItem(
        'metro-start-preview-v1',
        JSON.stringify({
          [prefix + 'schema']: 2,
          [prefix + 'onboarded']: true,
          [prefix + 'settings']: {
            name: 'Ajmal',
            accent: 'blue',
            search: 'duckduckgo',
            showTasks: true,
            showNotes: true,
          },
          [prefix + 'notes']: 'Keep this note',
          ...Object.fromEntries(shortcuts.map((s) => [prefix + 'shortcut.' + s.id, s])),
        }),
      ),
    { prefix: PREFIX, shortcuts: DEFAULT_SHORTCUTS },
  );
  await page.reload();
  const button = (name) => {
    console.log('Checking:', name);
    return page.getByRole('button', { name, exact: true });
  };
  await button('Edit places').click({ timeout: 2000 });
  await button('New group').click();
  await page.getByLabel(/^Group name/).fill('Work');
  await button('Create group').click();
  await button('Edit mail').click();
  await page.getByLabel('Group', { exact: true }).selectOption({ label: 'Work' });
  await button('Icon').click();
  await button('mail icon').click();
  await button('Save place').click();
  await page.locator('dialog[open]').waitFor({ state: 'hidden' });
  assert.equal(
    await page
      .getByRole('region', { name: 'Work', exact: true })
      .locator('[data-shortcut-id="mail"]')
      .count(),
    1,
  );
  const work = page.getByRole('region', { name: 'Work', exact: true });
  await page
    .getByRole('link', { name: 'github', exact: true })
    .dragTo(work.locator('.group-heading'));
  await work.locator('[data-shortcut-id="github"]').waitFor();
  await button('Edit Work group').click();
  await button('Remove group').click();
  await page.locator('dialog[open]').waitFor({ state: 'hidden' });
  const ungrouped = page.getByRole('region', { name: 'Ungrouped', exact: true });
  assert.equal(await ungrouped.locator('[data-shortcut-id]').count(), 6);
  await button('Undo').click();
  await work.locator('[data-shortcut-id="github"]').waitFor();
  assert.equal(await work.locator('[data-shortcut-id]').count(), 2);
  await button('Done editing').click();
  await button('Personalize').click();
  await button('Accent teal').click();
  await button('Cancel').click();
  assert.equal(await page.locator('.metro-start').getAttribute('data-metro-accent'), 'blue');
  await button('Personalize').click();
  await button('Accent violet').click();
  await button('Layout').click();
  await button('Compact').click();
  await page.getByRole('checkbox', { name: 'Tasks', exact: true }).uncheck();
  await button('Apply changes').click();
  await page.locator('dialog[open]').waitFor({ state: 'hidden' });
  await page.reload();
  await button('Personalize').waitFor();
  assert.equal(await page.locator('.metro-start').getAttribute('data-metro-accent'), 'violet');
  assert(await page.locator('.density-compact').count());
  assert.equal(await page.locator('.tasks-panel').isVisible(), false);
  assert.equal(await page.locator('[data-shortcut-id="mail"] .tile-content svg').count(), 1);
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('metro-start-preview-v1'))['metro.v1.notes'],
    ),
    'Keep this note',
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log(
    'PASS: group creation/move, native cross-group drag, safe removal/Undo, explicit icon, personalization cancel/apply, reload persistence, hidden content preservation, responsive layout, no JavaScript errors.',
  );
} finally {
  await browser.close();
}
