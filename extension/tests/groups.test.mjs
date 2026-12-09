import test from 'node:test';
import assert from 'node:assert/strict';
import { createGuardedStore } from '../src/guarded-store.js';
import { PREFIX, decodeRecords } from '../src/model.js';
import * as actions from '../src/shortcut-actions.js';
function fixture() {
  let raw = { [PREFIX + 'group.work']: { id: 'work', name: 'Work', order: 1 } };
  for (const [i, id] of ['a', 'b', 'c'].entries())
    raw[PREFIX + 'shortcut.' + id] = {
      id,
      title: id,
      url: 'https://example.com/',
      tone: 'blue',
      size: 'small',
      order: i,
      icon: '',
      groupId: i === 2 ? 'ungrouped' : 'work',
    };
  const backend = {
    get: async () => structuredClone(raw),
    set: async (v) => {
      raw = { ...raw, ...structuredClone(v) };
    },
    remove: async (k) => {
      delete raw[k];
    },
    subscribe: () => () => {},
  };
  return createGuardedStore(backend);
}
test('cross-group movement and group-local arrow order preserve every tile', async () => {
  const s = fixture();
  await actions.reorderShortcut(s, 'a', { groupId: 'ungrouped' });
  let w = decodeRecords(await s.get());
  assert.equal(w.shortcuts.find((x) => x.id === 'a').groupId, 'ungrouped');
  assert.equal(w.shortcuts.length, 3);
  await actions.reorderShortcut(s, 'c', { delta: -1 });
  w = decodeRecords(await s.get());
  assert.deepEqual(
    w.shortcuts.filter((x) => x.groupId === 'ungrouped').map((x) => x.id),
    ['c', 'a'],
  );
});
test('removing a group is atomic; undo preserves edits and never resurrects deleted tiles', async () => {
  const s = fixture();
  assert.equal(typeof actions.removeGroup, 'function');
  const undo = await actions.removeGroup(s, 'work');
  let w = decodeRecords(await s.get());
  assert.equal(w.groups.length, 1);
  assert.equal(w.shortcuts.length, 3);
  assert(w.shortcuts.every((t) => t.groupId === 'ungrouped'));
  await s.remove(PREFIX + 'shortcut.a');
  const raw = await s.get();
  await s.set({ [PREFIX + 'shortcut.b']: { ...raw[PREFIX + 'shortcut.b'], title: 'Changed' } });
  await actions.undoRemoveGroup(s, undo);
  w = decodeRecords(await s.get());
  assert.equal(w.shortcuts.length, 2);
  assert.equal(w.shortcuts.find((x) => x.id === 'b').title, 'Changed');
  assert(w.groups.some((g) => g.id === 'work'));
});
test('stale editor cannot recreate deleted tiles or groups', async () => {
  const s = fixture();
  assert.equal(typeof actions.saveShortcut, 'function');
  const tile = decodeRecords(await s.get()).shortcuts[0];
  await s.remove(PREFIX + 'shortcut.a');
  await assert.rejects(actions.saveShortcut(s, tile, { creating: false }), /no longer/);
  await actions.removeGroup(s, 'work');
  await assert.rejects(
    actions.saveGroup(s, { id: 'work', name: 'Back' }, { creating: false }),
    /no longer/,
  );
  assert.equal(decodeRecords(await s.get()).shortcuts.length, 2);
});
test('queued group deletion and tile move cannot drop a tile or leave dangling references', async () => {
  const s = fixture();
  assert.equal(typeof s.update, 'function');
  await Promise.allSettled([
    actions.reorderShortcut(s, 'c', { groupId: 'work' }),
    actions.removeGroup(s, 'work'),
  ]);
  const w = decodeRecords(await s.get());
  assert.equal(w.shortcuts.length, 3);
  assert(w.shortcuts.every((t) => t.groupId === 'ungrouped'));
  const raw = await s.get();
  assert(!Object.values(raw).some((r) => r?.groupId === 'work'));
});

test('saving a title edit preserves a newer move made in another tab', async () => {
  const s = fixture();
  const original = decodeRecords(await s.get()).shortcuts.find((t) => t.id === 'c');
  await actions.reorderShortcut(s, 'c', { groupId: 'work' });
  await actions.saveShortcut(s, { ...original, title: 'Renamed' }, { original });
  const saved = decodeRecords(await s.get()).shortcuts.find((t) => t.id === 'c');
  assert.equal(saved.title, 'Renamed');
  assert.equal(saved.groupId, 'work');
});
