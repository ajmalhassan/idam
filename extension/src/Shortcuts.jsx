import { TileLink, Button, IconButton, TileSequence } from '@pane-ui/react';
import { useEffect, useRef, useState } from 'react';
import { useEntrance } from './useMotion.js';
import { Icon } from './Icon.jsx';
import { TileIdentity } from './TileIdentity.jsx';
import { GroupDialog } from './GroupDialog.jsx';
import { store } from './storage.js';
import { reorderGroup, undoRemoveGroup } from './shortcut-actions.js';
import { tileColor, foreground } from './appearance.js';
const TILE_DRAG_TYPE = 'application/x-idam-tile';
export function Shortcuts({
  firstArrival,
  ws,
  query,
  editing,
  setEditing,
  openShortcut,
  addRef,
  reorder,
  settings,
}) {
  const show = useEntrance(),
    source = useRef(null),
    saving = useRef(false),
    groupFocus = useRef(null),
    newGroupRef = useRef(null),
    panel = useRef(null);
  const [dragged, setDragged] = useState(null),
    [target, setTarget] = useState(null),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(''),
    [group, setGroup] = useState(null),
    [undo, setUndo] = useState(null);
  const filtered = !!query.trim(),
    canReorder = editing && !filtered && !busy;
  const resetDrag = () => {
    source.current = null;
    setDragged(null);
    setTarget(null);
  };
  useEffect(() => {
    resetDrag();
    setStatus('');
  }, [editing, query]);
  const saveOrder = async (id, destination, returnTo) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setStatus('Saving tile order…');
    try {
      const { saved } = await reorder(id, destination);
      setStatus(saved ? 'Tile order saved.' : 'Could not save the move. Try again.');
    } finally {
      saving.current = false;
      setBusy(false);
      if (returnTo)
        requestAnimationFrame(() =>
          panel.current
            ?.querySelector(`[data-shortcut-id="${id}"] .tile-edit-button`)
            ?.focus({ preventScroll: true }),
        );
    }
  };
  const accepts = (e) =>
    canReorder && source.current && e.dataTransfer.types.includes(TILE_DRAG_TYPE);
  const side = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX < r.left + r.width / 2 ? 'before' : 'after';
  };
  const matches = (s) => (s.title + ' ' + s.url).toLowerCase().includes(query.trim().toLowerCase());
  const visible = ws.groups.filter(
    (g) =>
      (editing || ws.groups.length === 1 || ws.shortcuts.some((s) => s.groupId === g.id)) &&
      (!filtered || ws.shortcuts.some((s) => s.groupId === g.id && matches(s))),
  );
  const editGroup = (g, e) => {
    groupFocus.current = e.currentTarget;
    setGroup(g);
  };
  return (
    <section
      ref={panel}
      className={`shortcuts-panel ${editing ? 'is-editing' : ''}`}
      aria-labelledby="shortcuts-heading"
    >
      <div className="section-line">
        <h2 id="shortcuts-heading">
          your places <span className="place-count">/ {ws.shortcuts.length}</span>
        </h2>
        {editing && (
          <Button
            ref={newGroupRef}
            variant="subtle"
            className="quiet-button"
            onClick={(e) => editGroup({ id: crypto.randomUUID(), name: '', _new: true }, e)}
          >
            <Icon name="plus" />
            New group
          </Button>
        )}
      </div>
      {editing && (
        <p className="reorder-hint" id="tile-reorder-hint">
          {filtered
            ? 'Clear search to reorder your places.'
            : 'Drag places between groups. Use the arrow buttons to reorder, or edit a place to change its group.'}
        </p>
      )}
      <p className="reorder-status" role="status" aria-atomic="true">
        {status}
      </p>
      {visible.map((g) => {
        const siblings = ws.shortcuts.filter((s) => s.groupId === g.id),
          tiles = siblings.filter(matches);
        return (
          <section
            key={g.id}
            className={`place-group ${target?.groupId === g.id ? 'group-drop-target' : ''}`}
            aria-label={g.name}
            onDragOver={(e) => {
              e.preventDefault();
              if (accepts(e)) {
                e.dataTransfer.dropEffect = 'move';
                setTarget({ groupId: g.id });
              } else e.dataTransfer.dropEffect = 'none';
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setTarget(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (accepts(e) && e.dataTransfer.getData(TILE_DRAG_TYPE) === source.current)
                void saveOrder(source.current, { groupId: g.id });
              resetDrag();
            }}
          >
            {(ws.groups.length > 1 || editing) && (
              <div className="group-heading">
                <h3>
                  {g.name}
                  <span>{tiles.length}</span>
                </h3>
                {editing && (
                  <div className="group-actions">
                    <IconButton
                      label={`Move ${g.name} group up`}
                      icon={<span aria-hidden="true">↑</span>}
                      disabled={busy || filtered || ws.groups[0].id === g.id}
                      onClick={() => ws.run(() => reorderGroup(store, g.id, -1), 'group-order')}
                    />
                    <IconButton
                      label={`Move ${g.name} group down`}
                      icon={<span aria-hidden="true">↓</span>}
                      disabled={busy || filtered || ws.groups.at(-1).id === g.id}
                      onClick={() => ws.run(() => reorderGroup(store, g.id, 1), 'group-order')}
                    />
                    {g.id !== 'ungrouped' && (
                      <IconButton
                        label={`Edit ${g.name} group`}
                        icon={<Icon name="edit" />}
                        disabled={busy}
                        onClick={(e) => editGroup(g, e)}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
            <TileSequence
              className="shortcut-grid"
              show={show}
              mode="layered"
              duration={firstArrival ? 620 : 300}
              interval={firstArrival ? 65 : 26}
              aria-busy={busy}
              items={[
                ...tiles.map((s) => ({
                  id: s.id,
                  size: s.size,
                  content: (
                    <div
                      className={`shortcut-slot ${s.size === 'wide' ? 'wide' : ''} ${dragged === s.id ? 'is-dragging' : ''}`}
                      data-shortcut-id={s.id}
                      data-drop-side={target?.id === s.id ? target.side : undefined}
                      onDragOver={(e) => {
                        if (!accepts(e)) return;
                        e.preventDefault();
                        e.stopPropagation();
                        e.dataTransfer.dropEffect = 'move';
                        setTarget(source.current === s.id ? null : { id: s.id, side: side(e) });
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const id = source.current;
                        if (
                          accepts(e) &&
                          e.dataTransfer.getData(TILE_DRAG_TYPE) === id &&
                          id !== s.id
                        )
                          void saveOrder(id, { targetId: s.id, side: side(e) });
                        resetDrag();
                      }}
                    >
                      <TileLink
                        href={s.url}
                        label={s.title}
                        title={s.title}
                        aria-label={s.title}
                        aria-describedby={editing ? 'tile-reorder-hint' : undefined}
                        draggable={canReorder}
                        className={`shortcut ${s.labelMode === 'always' || (s.labelMode === 'inherit' && settings.showLabels) ? 'labels-visible' : 'labels-hover'}`}
                        style={{
                          '--place-color': tileColor(s.tone, settings),
                          '--tile-ink': foreground(tileColor(s.tone, settings)),
                        }}
                        onDragStart={(e) => {
                          if (!canReorder || saving.current) {
                            e.preventDefault();
                            return;
                          }
                          source.current = s.id;
                          e.dataTransfer.clearData();
                          e.dataTransfer.setData(TILE_DRAG_TYPE, s.id);
                          e.dataTransfer.effectAllowed = 'move';
                          setDragged(s.id);
                          setStatus('');
                        }}
                        onDragEnd={resetDrag}
                        onClick={(e) => {
                          if (editing) {
                            e.preventDefault();
                            if (!source.current && !saving.current) openShortcut(s, e);
                          }
                        }}
                      >
                        <span className="tile-content">
                          <TileIdentity record={s} />
                        </span>
                      </TileLink>
                      {editing ? (
                        <div className="tile-tools">
                          <IconButton
                            label={`Move ${s.title} earlier`}
                            icon={<Icon name="left" />}
                            disabled={!canReorder || siblings[0]?.id === s.id}
                            onClick={() => saveOrder(s.id, { delta: -1 }, true)}
                          />
                          <IconButton
                            className="tile-edit-button"
                            label={`Edit ${s.title}`}
                            icon={<Icon name="edit" />}
                            disabled={busy}
                            onClick={(e) => openShortcut(s, e)}
                          />
                          <IconButton
                            label={`Move ${s.title} later`}
                            icon={<Icon name="right" />}
                            disabled={!canReorder || siblings.at(-1)?.id === s.id}
                            onClick={() => saveOrder(s.id, { delta: 1 }, true)}
                          />
                        </div>
                      ) : (
                        <IconButton
                          className="place-edit-hover"
                          label={`Edit ${s.title}`}
                          icon={<Icon name="edit" />}
                          onClick={(e) => openShortcut(s, e)}
                        />
                      )}
                    </div>
                  ),
                })),
                {
                  id: 'add-' + g.id,
                  size: 'small',
                  content: (
                    <button
                      ref={g.id === 'ungrouped' ? addRef : undefined}
                      className="add-shortcut add-place-tile"
                      onClick={(e) => openShortcut(null, e, g.id)}
                      aria-label={`Add place to ${g.name}`}
                    >
                      <Icon name="plus" />
                      <span>Add place</span>
                    </button>
                  ),
                },
              ]}
            />
          </section>
        );
      })}
      {!visible.length && (
        <p className="empty-shortcuts">No matching places. Search the web or try another name.</p>
      )}
      {!editing && (
        <Button variant="subtle" className="organize-places" onClick={() => setEditing(true)}>
          <Icon name="folder" />
          {ws.groups.length === 1 ? 'Organize your places' : 'Arrange your places'}
          <Icon name="arrow" />
        </Button>
      )}
      {undo && (
        <div className="group-undo" role="status">
          <span>“{undo.group.name}” removed. Its places are in Ungrouped.</span>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await ws.run(() => undoRemoveGroup(store, undo), 'group-undo');
              setBusy(false);
              if (ok) setUndo(null);
            }}
          >
            Undo
          </Button>
          <IconButton
            label="Dismiss group removal"
            icon={<Icon name="close" />}
            onClick={() => setUndo(null)}
          />
        </div>
      )}
      <GroupDialog
        record={group}
        finalFocusRef={groupFocus}
        onClose={() => setGroup(null)}
        onRemoved={(u) => {
          groupFocus.current = newGroupRef.current;
          setUndo(u);
        }}
      />
    </section>
  );
}
