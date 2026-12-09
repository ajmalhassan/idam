import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeRecords, normalizeSettings, normalizeRecord, PREFIX } from '../src/model.js';
const old = {
  id: 'a',
  title: 'Mail',
  url: 'https://mail.google.com/',
  tone: 'teal',
  size: 'wide',
  order: 4,
  icon: 'mail',
};
test('legacy shortcuts retain their identity, order and tone in Ungrouped', () => {
  const w = decodeRecords({ [PREFIX + 'shortcut.a']: old });
  assert.equal(w.groups[0].id, 'ungrouped');
  assert.equal(w.shortcuts[0].groupId, 'ungrouped');
  assert.equal(w.shortcuts[0].iconMode, 'favicon');
  assert.equal(w.shortcuts[0].tone, 'teal');
  assert.equal(w.shortcuts[0].order, 4);
});
test('unknown groups recover into Ungrouped without dropping shortcuts', () => {
  const w = decodeRecords({ [PREFIX + 'shortcut.a']: { ...old, groupId: 'missing' } });
  assert.equal(w.shortcuts.length, 1);
  assert.equal(w.shortcuts[0].groupId, 'ungrouped');
});
test('personalization accepts bounded choices and rejects CSS injection', () => {
  const s = normalizeSettings({
    customAccent: '#abcdef',
    background: '#eeeeee',
    density: 'compact',
    showLabels: false,
    showClock: false,
  });
  assert.equal(s.customAccent, '#abcdef');
  assert.equal(s.background, '#eeeeee');
  assert.equal(s.density, 'compact');
  assert.equal(s.showLabels, false);
  assert.equal(s.showClock, false);
  const invalid = normalizeSettings({
    customAccent: 'url(https://example.com)',
    background: 'red;display:none',
    density: 'massive',
  });
  assert.equal(invalid.customAccent, '');
  assert.equal(invalid.background, '#09090b');
  assert.equal(invalid.density, 'comfortable');
});
test('tile identity and label overrides normalize independently of URL and colour', () => {
  const s = normalizeRecord('shortcut', {
    ...old,
    iconMode: 'icon',
    icon: 'folder',
    initials: 'ABCDEF',
    labelMode: 'hover',
    tone: 'accent',
    groupId: 'work',
  });
  assert.equal(s.iconMode, 'icon');
  assert.equal(s.icon, 'folder');
  assert.equal(s.initials, 'ABC');
  assert.equal(s.labelMode, 'hover');
  assert.equal(s.tone, 'accent');
  assert.equal(s.groupId, 'work');
});

test('custom colours select readable foregrounds and accent text', async () => {
  const appearance = await import('../src/appearance.js');
  assert.equal(appearance.foreground('#ffffff'), '#000000');
  assert.equal(appearance.foreground('#000000'), '#ffffff');
  assert.equal(typeof appearance.readableAccent, 'function');
  assert.equal(appearance.readableAccent('#111111', '#09090b'), '#ffffff');
  assert.equal(appearance.readableAccent('#eeeeee', '#ffffff'), '#000000');
});
test('reset appearance preserves identity, search preferences and content settings outside appearance', async () => {
  const { resetAppearance } = await import('../src/appearance.js');
  const original = {
    ...normalizeSettings({ name: 'Mira', search: 'bing' }),
    customAccent: '#ffffff',
    density: 'compact',
    showTasks: false,
  };
  const reset = resetAppearance(original);
  assert.equal(reset.name, 'Mira');
  assert.equal(reset.search, 'bing');
  assert.equal(reset.customAccent, '');
  assert.equal(reset.density, 'comfortable');
  assert.equal(reset.showTasks, true);
});

test('custom backgrounds keep normal, muted and panel text above 4.5 contrast', async () => {
  const a = await import('../src/appearance.js');
  assert.equal(typeof a.surfaceColor, 'function');
  for (const bg of ['#777777', '#747474', '#ffffff', '#444444', '#09090b', '#006ac2', '#ff0000']) {
    for (const surface of [bg, a.surfaceColor(bg), a.surfaceColor(bg, '#ffffff', 0.12)]) {
      assert(a.contrast(a.foreground(bg), surface) >= 4.5, bg + ' normal ' + surface);
      assert(a.contrast(a.mutedColor(bg), surface) >= 4.5, bg + ' muted ' + surface);
    }
  }
});
