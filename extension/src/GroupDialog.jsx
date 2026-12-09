import { useEffect, useRef, useState } from 'react';
import { Dialog, Field, TextField, Button } from '@pane-ui/react';
import { store } from './storage.js';
import { saveGroup, removeGroup } from './shortcut-actions.js';
export function GroupDialog({ record, onClose, onRemoved, finalFocusRef }) {
  const [name, setName] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const input = useRef(null);
  useEffect(() => {
    if (record) {
      setName(record.name);
      setError('');
    }
  }, [record]);
  const perform = async (action) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
      onClose();
    } catch (e) {
      setError(e.message || 'Could not save this group. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={!!record}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      title={record?._new ? 'a place for your places.' : 'your group.'}
      description="Keep related places together, in plain sight."
      initialFocusRef={input}
      finalFocusRef={finalFocusRef}
      className="metro-dialog group-dialog"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void perform(() => saveGroup(store, { ...record, name }, { creating: record._new }));
        }}
      >
        <Field label="Group name" required>
          <TextField
            ref={input}
            required
            maxLength={36}
            disabled={busy}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        {record && !record._new && (
          <div className="remove-group">
            <Button
              variant="subtle"
              disabled={busy}
              onClick={() =>
                perform(async () => {
                  const undo = await removeGroup(store, record.id);
                  onRemoved(undo);
                })
              }
            >
              Remove group
            </Button>
            <p>Its places move to Ungrouped. Nothing gets deleted.</p>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <Button disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" loading={busy}>
            {record?._new ? 'Create group' : 'Save group'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
