import { useState, useRef, useEffect } from 'react';
import { Dialog, Field, TextField, Select, Button } from '@pane-ui/react';
import { PREFIX, TONES, ICONS, safeUrl } from './model.js';
import { store } from './storage.js';
import { saveShortcut } from './shortcut-actions.js';
import { TileIdentity } from './TileIdentity.jsx';
import { ChoiceGroup } from './ChoiceGroup.jsx';
import { Icon } from './Icon.jsx';
import { tileColor, foreground } from './appearance.js';
export function ShortcutDialog({ record, onClose, finalFocusRef, groups, settings }) {
  const [form, setForm] = useState({}),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const input = useRef(null);
  useEffect(() => {
    if (record) {
      setForm({ ...record });
      setError('');
    }
  }, [record]);
  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    let url;
    try {
      url = safeUrl(form.url);
    } catch (e) {
      setError(e.message);
      return;
    }
    if (!form.title?.trim()) {
      setError('Give this place a name.');
      input.current?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      await saveShortcut(store, { ...form, url }, { creating: record._new, original: record });
      onClose();
    } catch (e) {
      setError(e.message || 'Could not save. Keep this dialog open and try again.');
    } finally {
      setBusy(false);
    }
  };
  const color = tileColor(form.tone, settings),
    labels = form.labelMode === 'always' || (form.labelMode === 'inherit' && settings.showLabels);
  return (
    <Dialog
      open={!!record}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      title={record?._new ? 'a new place.' : 'a familiar place.'}
      description="Make it easy to find your way back."
      initialFocusRef={input}
      finalFocusRef={finalFocusRef}
      className="metro-dialog place-dialog"
    >
      <form onSubmit={submit}>
        <fieldset className="settings-fields" disabled={busy}>
          <div className="place-editor-grid">
            <div>
              <Field label="Name" required>
                <TextField
                  ref={input}
                  required
                  maxLength={48}
                  value={form.title || ''}
                  onChange={(e) => update('title', e.target.value)}
                />
              </Field>
              <Field label="Website" required>
                <TextField
                  required
                  value={form.url || ''}
                  placeholder="example.com"
                  onChange={(e) => update('url', e.target.value)}
                />
              </Field>
              <Field label="Group">
                <Select
                  value={form.groupId || 'ungrouped'}
                  onChange={(e) => update('groupId', e.target.value)}
                >
                  {!groups.some((g) => g.id === form.groupId) && form.groupId && (
                    <option disabled value={form.groupId}>
                      Group removed — choose another
                    </option>
                  )}
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="place-preview">
              <p className="eyebrow">Your tile</p>
              <div
                className={`identity-preview ${form.size === 'wide' ? 'wide' : ''} ${labels ? 'labels-visible' : 'labels-hover'}`}
                style={{ background: color, color: foreground(color) }}
              >
                <span className="tile-content">
                  <TileIdentity
                    allowFavicon={!record?._new && form.url === record?.url}
                    record={{ ...form, title: form.title || 'Your place', url: form.url || '' }}
                  />
                </span>
                <span className="preview-label">{form.title || 'Your place'}</span>
              </div>
              <p>Changes appear when saved.</p>
            </div>
          </div>
          <p className="control-label">Recognize it by</p>
          <ChoiceGroup
            label="Tile identity"
            value={form.iconMode || 'favicon'}
            options={[
              ['favicon', 'Website icon'],
              ['initials', 'Initials'],
              ['icon', 'Icon'],
            ]}
            onChange={(v) => update('iconMode', v)}
          />
          {form.iconMode === 'initials' && (
            <Field label="Initials">
              <TextField
                maxLength={3}
                value={form.initials || ''}
                placeholder={form.title?.slice(0, 2).toUpperCase()}
                onChange={(e) => update('initials', e.target.value)}
              />
            </Field>
          )}
          {form.iconMode === 'icon' && (
            <div className="identity-icons" role="group" aria-label="Choose an icon">
              {ICONS.map((i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={i + ' icon'}
                  aria-pressed={(form.icon || 'folder') === i}
                  onClick={() => update('icon', i)}
                >
                  <Icon name={i} />
                </button>
              ))}
            </div>
          )}
          <div className="form-pair">
            <Field label="Tile size">
              <Select value={form.size || 'small'} onChange={(e) => update('size', e.target.value)}>
                <option value="small">Small square</option>
                <option value="wide">Wide</option>
              </Select>
            </Field>
            <Field label="Label">
              <Select
                value={form.labelMode || 'inherit'}
                onChange={(e) => update('labelMode', e.target.value)}
              >
                <option value="inherit">Use page setting</option>
                <option value="always">Always visible</option>
                <option value="hover">On hover & focus</option>
              </Select>
            </Field>
          </div>
          <Field label="Tile color">
            <Select value={form.tone || 'accent'} onChange={(e) => update('tone', e.target.value)}>
              <option value="accent">Follow page accent</option>
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              {form.tone?.startsWith('#') && (
                <option value={form.tone}>Custom · {form.tone}</option>
              )}
            </Select>
          </Field>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          {record && !record._new && (
            <Button
              className="remove-link"
              variant="subtle"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await store.remove(PREFIX + 'shortcut.' + record.id);
                  finalFocusRef.current = document.querySelector('.organize-places, .edit-places');
                  onClose();
                } catch {
                  setError('Could not remove this place. Try again.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Remove
            </Button>
          )}
          <Button disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" loading={busy}>
            Save place
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
