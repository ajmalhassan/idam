import { decodeRecords, normalizeRecord, PREFIX } from './model.js';

const shortcutKey = (id) => PREFIX + 'shortcut.' + id;
const groupKey = (id) => PREFIX + 'group.' + id;
const requireGroup = (workspace, id) => {
  if (!workspace.groups.some((group) => group.id === id))
    throw new Error('This group no longer exists. Choose another group.');
};

// The entire read/modify/write runs under the workspace lock, including other tabs.
export async function reorderShortcut(store, sourceId, destination) {
  let result;
  await store.update((raw) => {
    const workspace = decodeRecords(raw),
      list = workspace.shortcuts;
    const from = list.findIndex((s) => s.id === sourceId);
    if (from < 0) throw new Error('This tile no longer exists.');
    const original = list.map((s) => s.id);
    result = original;
    let groupId = list[from].groupId;
    if ('delta' in destination) {
      if (![1, -1].includes(destination.delta)) throw new Error('Invalid move.');
      const siblings = list.filter((s) => s.groupId === groupId);
      const index = siblings.findIndex((s) => s.id === sourceId);
      const neighbor = siblings[index + destination.delta];
      if (!neighbor) return {};
      const to = list.findIndex((s) => s.id === neighbor.id);
      [list[from], list[to]] = [list[to], list[from]];
    } else if (destination.targetId) {
      if (!['before', 'after'].includes(destination.side)) throw new Error('Invalid drop.');
      const target = list.find((s) => s.id === destination.targetId);
      if (!target) throw new Error('The destination tile no longer exists.');
      if (sourceId === target.id) return {};
      groupId = target.groupId;
      const [source] = list.splice(from, 1);
      list.splice(
        list.findIndex((s) => s.id === target.id) + (destination.side === 'after' ? 1 : 0),
        0,
        source,
      );
    } else if (destination.groupId) {
      groupId = destination.groupId;
      requireGroup(workspace, groupId);
      const [source] = list.splice(from, 1);
      const last = list.map((s) => s.groupId).lastIndexOf(groupId);
      list.splice(last < 0 ? list.length : last + 1, 0, source);
    } else throw new Error('Invalid drop.');
    result = list.map((s) => s.id);
    const changedGroup = list.find((s) => s.id === sourceId).groupId !== groupId;
    if (!changedGroup && result.every((id, i) => id === original[i])) return {};
    return Object.fromEntries(
      list.map((s, order) => [
        shortcutKey(s.id),
        {
          ...raw[shortcutKey(s.id)],
          order,
          ...(s.id === sourceId && changedGroup ? { groupId } : {}),
        },
      ]),
    );
  });
  return result;
}

export async function saveShortcut(store, draft, { creating = false, original } = {}) {
  const record = normalizeRecord('shortcut', draft);
  if (!record) throw new Error('Give this place a name and a valid website address.');
  await store.update((raw) => {
    const workspace = decodeRecords(raw),
      key = shortcutKey(record.id);
    const current = workspace.shortcuts.find((s) => s.id === record.id);
    if (!creating && !current) throw new Error('This tile no longer exists.');
    if (creating && current) throw new Error('This tile already exists.');
    const before = original && normalizeRecord('shortcut', original);
    const changed = before
      ? Object.fromEntries(
          Object.entries(record).filter(
            ([key, value]) => !['id', 'order'].includes(key) && value !== before[key],
          ),
        )
      : record;
    const saved = { ...current, ...changed, id: record.id };
    requireGroup(workspace, saved.groupId);
    const order =
      !current || current.groupId !== saved.groupId
        ? Math.max(-1, ...workspace.shortcuts.map((s) => s.order)) + 1
        : current.order;
    return { [key]: { ...saved, order } };
  });
}

export async function saveGroup(store, draft, { creating = false } = {}) {
  const record = normalizeRecord('group', draft);
  if (!record || record.id === 'ungrouped') throw new Error('Give this group a name.');
  await store.update((raw) => {
    const groups = decodeRecords(raw).groups;
    const current = groups.find((g) => g.id === record.id);
    if (!creating && !current) throw new Error('This group no longer exists.');
    if (creating && current) throw new Error('This group already exists.');
    return {
      [groupKey(record.id)]: {
        ...record,
        order: current?.order ?? Math.max(...groups.map((g) => g.order)) + 1,
      },
    };
  });
}

export async function reorderGroup(store, id, delta) {
  if (![1, -1].includes(delta)) throw new Error('Invalid move.');
  await store.update((raw) => {
    const groups = decodeRecords(raw).groups,
      from = groups.findIndex((g) => g.id === id),
      to = from + delta;
    if (from < 0) throw new Error('This group no longer exists.');
    if (to < 0 || to >= groups.length) return {};
    [groups[from], groups[to]] = [groups[to], groups[from]];
    return Object.fromEntries(groups.map((g, order) => [groupKey(g.id), { ...g, order }]));
  });
}

export async function removeGroup(store, id) {
  if (id === 'ungrouped') throw new Error('Ungrouped cannot be removed.');
  let undo;
  await store.update((raw) => {
    const workspace = decodeRecords(raw);
    const group = workspace.groups.find((g) => g.id === id);
    if (!group) throw new Error('This group no longer exists.');
    const moves = workspace.shortcuts
      .filter((s) => s.groupId === id)
      .map((s) => {
        const key = shortcutKey(s.id),
          after = { ...raw[key], groupId: 'ungrouped' };
        return { key, before: raw[key], after };
      });
    undo = { group, moves };
    return { [groupKey(id)]: null, ...Object.fromEntries(moves.map((m) => [m.key, m.after])) };
  });
  return undo;
}

export async function undoRemoveGroup(store, undo) {
  await store.update((raw) => {
    if (raw[groupKey(undo.group.id)]) throw new Error('This group has already been restored.');
    // Never replace a tile edited, moved or deleted since the removal.
    const unchanged = undo.moves.filter(
      (m) => JSON.stringify(raw[m.key]) === JSON.stringify(m.after),
    );
    return {
      [groupKey(undo.group.id)]: undo.group,
      ...Object.fromEntries(unchanged.map((m) => [m.key, m.before])),
    };
  });
}
