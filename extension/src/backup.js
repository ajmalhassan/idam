import {
  ACCENTS,
  TONES,
  ICONS,
  PREFIX,
  normalizeSettings,
  normalizeRecord,
  DEFAULT_GROUP,
  isColor,
  safeUrl,
} from './model.js';
import { normalizePriority } from './priority.js';
export const MAX_BACKUP_BYTES = 4 * 1024 * 1024;
export const RECOVERY_KEY = 'idam.recovery.v1';
export const REVISION_KEY = 'idam.workspace-revision';
const invalid = () => {
  throw new Error('This backup has invalid or unsupported data. Nothing was restored.');
};
const object = (v) => v && typeof v === 'object' && !Array.isArray(v);
const keys = (v, allowed) => {
  if (
    !object(v) ||
    Object.keys(v).length !== allowed.length ||
    allowed.some((k) => !Object.hasOwn(v, k))
  )
    invalid();
};
const string = (v, max, required = false) =>
  typeof v === 'string' && v.length <= max && (!required || v.trim().length > 0);
const bool = (v) => typeof v === 'boolean';
const id = (v) => typeof v === 'string' && /^[\w-]{1,100}$/.test(v);
function validate(backup) {
  if (backup?.format !== 'idam-backup' || ![1, 2].includes(backup?.version))
    throw new Error('Choose an Idam backup in format version 1 or 2.');
  keys(backup, ['format', 'version', 'exportedAt', 'workspace']);
  if (typeof backup.exportedAt !== 'string' || !Number.isFinite(Date.parse(backup.exportedAt)))
    invalid();
  const modern = backup.version === 2;
  const w = backup.workspace;
  keys(w, ['settings', 'notes', 'shortcuts', 'tasks', 'priorities', ...(modern ? ['groups'] : [])]);
  keys(w.settings, [
    'name',
    'accent',
    'search',
    'showTasks',
    'showNotes',
    ...(modern
      ? [
          'customAccent',
          'background',
          'density',
          'showLabels',
          'showGreeting',
          'showClock',
          'showSearch',
          'showPriority',
        ]
      : []),
  ]);
  const s = w.settings;
  if (
    !string(s.name, 40) ||
    !ACCENTS.includes(s.accent) ||
    !['google', 'bing', 'duckduckgo'].includes(s.search) ||
    !bool(s.showTasks) ||
    !bool(s.showNotes) ||
    !string(w.notes, 40000)
  )
    invalid();
  if (
    modern &&
    (!(s.customAccent === '' || isColor(s.customAccent)) ||
      !isColor(s.background) ||
      !['compact', 'comfortable'].includes(s.density) ||
      ['showLabels', 'showGreeting', 'showClock', 'showSearch', 'showPriority'].some(
        (k) => !bool(s[k]),
      ))
  )
    invalid();
  for (const kind of ['shortcuts', 'tasks', 'priorities', ...(modern ? ['groups'] : [])]) {
    const list = w[kind];
    if (!Array.isArray(list)) invalid();
    const seen = new Set();
    for (const r of list) {
      if (!object(r)) invalid();
      const identity = kind === 'priorities' ? r.date : r.id;
      if (seen.has(identity)) invalid();
      seen.add(identity);
      if (kind === 'shortcuts') {
        keys(r, [
          'id',
          'title',
          'url',
          'tone',
          'size',
          'order',
          'icon',
          ...(modern ? ['iconMode', 'initials', 'labelMode', 'groupId'] : []),
        ]);
        if (
          !id(r.id) ||
          !string(r.title, 48, true) ||
          !string(r.url, MAX_BACKUP_BYTES, true) ||
          !(TONES.includes(r.tone) || (modern && (r.tone === 'accent' || isColor(r.tone)))) ||
          !['small', 'wide'].includes(r.size) ||
          !Number.isFinite(r.order) ||
          !string(r.icon, 20)
        )
          invalid();
        if (
          modern &&
          (!['favicon', 'icon', 'initials'].includes(r.iconMode) ||
            (r.iconMode === 'icon' && r.icon !== '' && !ICONS.includes(r.icon)) ||
            !string(r.initials, 3) ||
            !['inherit', 'always', 'hover'].includes(r.labelMode) ||
            !id(r.groupId))
        )
          invalid();
        try {
          if (!/^https?:\/\//i.test(r.url) || safeUrl(r.url) !== r.url) invalid();
        } catch {
          invalid();
        }
      } else if (kind === 'groups') {
        keys(r, ['id', 'name', 'order']);
        if (
          !id(r.id) ||
          !string(r.name, 36, true) ||
          !Number.isFinite(r.order) ||
          (r.id === 'ungrouped' && r.name !== 'Ungrouped')
        )
          invalid();
      } else if (kind === 'tasks') {
        keys(r, ['id', 'text', 'done', 'createdAt']);
        if (
          !id(r.id) ||
          !string(r.text, 300, true) ||
          !bool(r.done) ||
          !Number.isFinite(r.createdAt) ||
          r.createdAt < 0
        )
          invalid();
      } else {
        keys(r, ['date', 'text', 'done']);
        if (!normalizePriority(r) || !string(r.text, 200) || !bool(r.done)) invalid();
      }
    }
  }
  if (modern) {
    const groupIds = new Set(w.groups.map((g) => g.id));
    if (!groupIds.has('ungrouped') || w.shortcuts.some((r) => !groupIds.has(r.groupId))) invalid();
  }
  return backup;
}
export function parseBackup(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BACKUP_BYTES)
    throw new Error('Choose a backup smaller than 4 MB.');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON. Nothing was restored.');
  }
  if (data?.version === 1 && new TextEncoder().encode(text).length > 2 * 1024 * 1024)
    throw new Error('Legacy backups must be smaller than 2 MB.');
  return validate(data);
}
export function createBackup(raw) {
  const records = (kind) =>
    Object.entries(raw)
      .filter(([key, v]) => key.startsWith(PREFIX + kind + '.') && v !== null)
      .map(([key, v]) => {
        if (key !== PREFIX + kind + '.' + (kind === 'priority' ? v?.date : v?.id)) invalid();
        return v;
      });
  const backup = {
    format: 'idam-backup',
    version: 2,
    exportedAt: new Date().toISOString(),
    workspace: {
      settings: { ...normalizeSettings(), ...raw[PREFIX + 'settings'] },
      notes: raw[PREFIX + 'notes'] ?? '',
      shortcuts: records('shortcut').map((r) => ({ ...normalizeRecord('shortcut', r), ...r })),
      groups: records('group').some((g) => g.id === 'ungrouped')
        ? records('group')
        : [{ ...DEFAULT_GROUP }, ...records('group')],
      tasks: records('task'),
      priorities: records('priority'),
    },
  };
  return parseBackup(JSON.stringify(backup));
}
export function backupRecords(backup) {
  const w = validate(backup).workspace;
  return Object.fromEntries([
    [PREFIX + 'schema', 2],
    [PREFIX + 'initialized', true],
    [PREFIX + 'onboarded', true],
    [PREFIX + 'settings', w.settings],
    [PREFIX + 'notes', w.notes],
    ...(w.groups || []).map((r) => [PREFIX + 'group.' + r.id, r]),
    ...w.shortcuts.map((r) => [PREFIX + 'shortcut.' + r.id, r]),
    ...w.tasks.map((r) => [PREFIX + 'task.' + r.id, r]),
    ...w.priorities.map((r) => [PREFIX + 'priority.' + r.date, r]),
  ]);
}
export function workspaceSnapshot(raw) {
  return JSON.stringify(
    Object.entries(raw)
      .filter(([k, v]) => (k.startsWith(PREFIX) || k === REVISION_KEY) && v !== null)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}
export function backupSummary(backup) {
  const w = backup.workspace;
  const count = (n, singular, plural = singular + 's') => `${n} ${n === 1 ? singular : plural}`;
  return `${count(w.shortcuts.length, 'place')}${w.groups ? ' · ' + count(w.groups.filter((g) => g.id !== 'ungrouped').length, 'group') : ''} · ${count(w.tasks.length, 'task')} · ${count(w.priorities.length, 'daily priority', 'daily priorities')} · ${w.notes.length.toLocaleString()} characters of notes`;
}
