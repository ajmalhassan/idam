import { useEffect, useState } from 'react';
import { Dialog, Button, Field, TextField, Select, Checkbox } from '@pane-ui/react';
import { ACCENTS, PREFIX, normalizeSettings } from './model.js';
import { store } from './storage.js';
import { BackupControls } from './BackupControls.jsx';
import { ChoiceGroup } from './ChoiceGroup.jsx';
import { COLORS, BACKGROUNDS, foreground, accentColor, resetAppearance } from './appearance.js';
import { Icon } from './Icon.jsx';
export function Settings({ open, onClose, onSetup, draft, onDraftChange, finalFocusRef }) {
  const [tab, setTab] = useState('appearance'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [backupBusy, setBackupBusy] = useState(false),
    [backupPreview, setBackupPreview] = useState(false);
  useEffect(() => {
    if (open) {
      setTab('appearance');
      setError('');
      setBackupBusy(false);
      setBackupPreview(false);
    }
  }, [open]);
  const update = (key, value) => onDraftChange({ ...draft, [key]: value });
  const locked = busy || backupBusy || backupPreview;
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && !busy && !backupBusy) onClose();
      }}
      title="make it yours."
      description="A little more you, in every new tab."
      finalFocusRef={finalFocusRef}
      className={'metro-dialog personalize-drawer ' + (tab === 'general' ? 'general-settings' : '')}
    >
      {draft && (
        <>
          <ChoiceGroup
            label="Personalization section"
            value={tab}
            options={[
              ['appearance', 'Appearance'],
              ['layout', 'Layout'],
              ['general', 'General'],
            ]}
            onChange={setTab}
            disabled={locked}
          />
          <form
            className="personalize-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (locked) return;
              setBusy(true);
              setError('');
              try {
                await store.set({ [PREFIX + 'settings']: normalizeSettings(draft) });
                onClose();
              } catch {
                setError(
                  'Could not save your changes. Try again, or cancel to keep your saved appearance.',
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="personalize-body">
              <fieldset className="settings-fields" disabled={locked}>
                {tab === 'appearance' && (
                  <>
                    <p className="eyebrow">Your accent</p>
                    <div className="color-swatches" role="group" aria-label="Accent color">
                      {ACCENTS.map((a) => (
                        <button
                          type="button"
                          key={a}
                          aria-label={'Accent ' + a}
                          aria-pressed={draft.accent === a && !draft.customAccent}
                          style={{ background: COLORS[a], color: foreground(COLORS[a]) }}
                          onClick={() => onDraftChange({ ...draft, accent: a, customAccent: '' })}
                        >
                          {draft.accent === a && !draft.customAccent && <Icon name="check" />}
                        </button>
                      ))}
                    </div>
                    <Field label="Custom accent" controlId="custom-accent">
                      <div className="color-input">
                        <input
                          type="color"
                          id="custom-accent"
                          aria-label="Custom accent"
                          value={accentColor(draft)}
                          onChange={(e) => update('customAccent', e.target.value)}
                        />
                        <span>{accentColor(draft).toUpperCase()}</span>
                        <small>Text adapts for contrast</small>
                      </div>
                    </Field>
                    <hr />
                    <p className="eyebrow">Your background</p>
                    <div className="background-swatches">
                      {BACKGROUNDS.map((c, i) => (
                        <button
                          type="button"
                          key={c}
                          aria-label={
                            [
                              'Ink background',
                              'Slate background',
                              'Forest background',
                              'Plum background',
                            ][i]
                          }
                          aria-pressed={draft.background === c}
                          style={{ background: c }}
                          onClick={() => update('background', c)}
                        >
                          <span>{['Ink', 'Slate', 'Forest', 'Plum'][i]}</span>
                          {draft.background === c && <Icon name="check" />}
                        </button>
                      ))}
                    </div>
                    <Field label="Custom background" controlId="custom-background">
                      <div className="color-input">
                        <input
                          type="color"
                          id="custom-background"
                          aria-label="Custom background"
                          value={draft.background}
                          onChange={(e) => update('background', e.target.value)}
                        />
                        <span>{draft.background.toUpperCase()}</span>
                      </div>
                    </Field>
                  </>
                )}
                {tab === 'layout' && (
                  <>
                    <p className="control-label">How much room?</p>
                    <ChoiceGroup
                      label="Density"
                      value={draft.density}
                      options={[
                        ['compact', 'Compact'],
                        ['comfortable', 'Comfortable'],
                      ]}
                      onChange={(v) => update('density', v)}
                    />
                    <div
                      className="density-preview"
                      data-density={draft.density}
                      aria-hidden="true"
                    >
                      {Array.from({ length: 8 }, (_, i) => (
                        <i key={i} />
                      ))}
                    </div>
                    <hr />
                    <p className="eyebrow">On your home</p>
                    <div className="module-options">
                      {[
                        ['showGreeting', 'Greeting & date'],
                        ['showClock', 'Clock'],
                        ['showSearch', 'Search'],
                        ['showPriority', 'Daily priority'],
                        ['showTasks', 'Tasks'],
                        ['showNotes', 'Notes'],
                      ].map(([key, label]) => (
                        <Checkbox
                          key={key}
                          label={label}
                          checked={draft[key]}
                          onChange={(e) => update(key, e.target.checked)}
                        />
                      ))}
                    </div>
                    <hr />
                    <Checkbox
                      label="Always show tile labels"
                      checked={draft.showLabels}
                      onChange={(e) => update('showLabels', e.target.checked)}
                    />
                    <p className="settings-note">
                      Each place can also have its own label setting. Hidden modules keep their
                      saved content.
                    </p>
                  </>
                )}
                {tab === 'general' && (
                  <>
                    <Field label="Your name" description="Optional">
                      <TextField
                        maxLength={40}
                        value={draft.name}
                        onChange={(e) => update('name', e.target.value)}
                      />
                    </Field>
                    <Field label="Search engine">
                      <Select
                        value={draft.search}
                        onChange={(e) => update('search', e.target.value)}
                      >
                        <option value="duckduckgo">DuckDuckGo</option>
                        <option value="google">Google</option>
                        <option value="bing">Bing</option>
                      </Select>
                    </Field>
                    <p className="settings-note">
                      Your workspace is saved on this device. Notes and settings use the latest save
                      when edited in multiple tabs.
                    </p>
                    <p className="settings-note">
                      Website icons load from saved sites, with Google and favicon.im as fallbacks
                      for public sites. Lookups use the origin or hostname, not the full URL.
                      Choosing an icon or initials skips these lookups. No account or analytics.
                    </p>
                    <Button variant="subtle" onClick={onSetup}>
                      Revisit setup
                    </Button>
                  </>
                )}
              </fieldset>
              {tab === 'general' && (
                <div className="backup-note">
                  Export and restore controls are below. Export includes your saved settings; apply
                  preview changes first.
                </div>
              )}
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="personalize-bottom">
              <p className="preview-live">
                <i />
                Previewing changes
              </p>
              <div className="dialog-actions">
                <Button disabled={busy || backupBusy} onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  variant="accent"
                  type="submit"
                  loading={busy}
                  disabled={backupBusy || backupPreview}
                >
                  Apply changes
                </Button>
              </div>
              <Button
                variant="subtle"
                className="reset-appearance"
                disabled={locked}
                onClick={() => onDraftChange(resetAppearance(draft))}
              >
                Reset appearance
              </Button>
              <p className="settings-note">Your places, tasks and notes stay yours.</p>
            </div>
          </form>
          {tab === 'general' && open && (
            <BackupControls onBusy={setBackupBusy} onPreview={setBackupPreview} />
          )}
        </>
      )}
    </Dialog>
  );
}
