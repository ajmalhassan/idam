import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url = process.env.IDAM_PREVIEW_URL || 'http://127.0.0.1:8791/newtab.html';
async function check(run) {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    p.setDefaultTimeout(7000);
    await p.goto(url);
    await p.getByRole('button', { name: 'Skip setup', exact: true }).waitFor();
    await p.evaluate(() =>
      localStorage.setItem(
        'metro-start-preview-v1',
        JSON.stringify({ 'metro.v1.schema': 2, 'metro.v1.onboarded': true }),
      ),
    );
    await p.reload();
    await p.getByRole('button', { name: 'Personalize', exact: true }).waitFor();
    await run(p);
  } finally {
    await b.close();
  }
}
test('cancelling module preview preserves an unsaved priority', () =>
  check(async (p) => {
    await p
      .getByRole('textbox', { name: 'Daily priority', exact: true })
      .fill('Keep this unsaved idea');
    await p.getByRole('button', { name: 'Personalize', exact: true }).click();
    await p.getByRole('button', { name: 'Layout', exact: true }).click();
    await p.getByRole('checkbox', { name: 'Daily priority', exact: true }).uncheck();
    await p.getByRole('button', { name: 'Cancel', exact: true }).click();
    assert.equal(
      await p.getByRole('textbox', { name: 'Daily priority', exact: true }).inputValue(),
      'Keep this unsaved idea',
    );
  }));
test('editing an unsaved URL sends no favicon or provider requests', () =>
  check(async (p) => {
    const requests = [];
    await p.route('**/*', (route) => {
      if (route.request().url().includes('unsaved-idam.example.com')) {
        requests.push(route.request().url());
        return route.abort();
      }
      return route.continue();
    });
    await p.getByRole('button', { name: 'Add place to Ungrouped', exact: true }).click();
    await p
      .getByRole('textbox', { name: 'Website', exact: true })
      .fill('https://unsaved-idam.example.com/private');
    await p.waitForTimeout(200);
    assert.deepEqual(requests, []);
  }));

test('failed appearance saves remain cancelable and never replace saved preferences', () =>
  check(async (p) => {
    await p.getByRole('button', { name: 'Personalize', exact: true }).click();
    await p.getByRole('button', { name: 'Accent teal', exact: true }).click();
    await p.evaluate(() => {
      window.originalStorageSet = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'metro-start-preview-v1')
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        return window.originalStorageSet.call(this, key, value);
      };
    });
    await p.getByRole('button', { name: 'Apply changes', exact: true }).click();
    await p.getByRole('alert').filter({ hasText: 'Could not save your changes' }).waitFor();
    await p.getByRole('button', { name: 'Cancel', exact: true }).click();
    assert.equal(await p.locator('.metro-start').getAttribute('data-metro-accent'), 'blue');
    await p.evaluate(() => {
      Storage.prototype.setItem = window.originalStorageSet;
    });
    await p.reload();
    await p.getByRole('button', { name: 'Personalize', exact: true }).waitFor();
    assert.equal(await p.locator('.metro-start').getAttribute('data-metro-accent'), 'blue');
  }));
test('18-place review fits its last row into the desktop first fold', () =>
  check(async (p) => {
    await p.goto(new URL('review/index.html', url).href);
    await p.getByRole('button', { name: '18 places', exact: true }).click();
    await p.getByRole('link', { name: 'Smashing', exact: true }).waitFor();
    assert.equal(await p.locator('[data-shortcut-id]').count(), 18);
    assert((await p.locator('[data-shortcut-id]').last().boundingBox()).y + 90 <= 900);
  }));
