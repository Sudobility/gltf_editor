import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GltfViewer,
  type PickModifiers,
  type ViewerCamera,
} from '@sudobility/gltf_viewer';
import type {
  EditOp,
  Eid,
  GltfDoc,
  NodeTransform,
} from '@sudobility/gltf_types';
import type { Object3D } from 'three';
import { deleteNode, duplicateNode, setTransform } from './ops/index.js';
import {
  EditorControls,
  type GizmoMode,
  type TransformEdit,
} from './EditorControls.js';
import { SelectionHighlight } from './SelectionHighlight.js';

export type EditorMode = 'object' | 'mesh' | 'uv';

/** Imperative handle for the editor; operates on the current selection. */
export interface EditorApi {
  /** Emit a transform edit for one node (programmatic; gizmos use their own path). */
  transform(eid: Eid, transform: NodeTransform): void;
  /** Set the gizmo manipulation mode. */
  setGizmoMode(mode: GizmoMode): void;
  /** Duplicate the current selection (shallow) and select the copies. */
  duplicate(): void;
  /** Delete the current selection (with each node's subtree). */
  remove(): void;
}

export interface GltfEditorProps {
  doc: GltfDoc;
  object?: Object3D;
  camera?: ViewerCamera;
  mode?: EditorMode;
  /** Controlled selection (by eid). Falls back to internal state if omitted. */
  selection?: Eid[];
  onSelectionChange?: (eids: Eid[]) => void;
  /** Initial gizmo mode; defaults to translate. */
  gizmoMode?: GizmoMode;
  /** Disable the keyboard shortcuts (W/E/R, X/Delete, Shift+D). */
  disableHotkeys?: boolean;
  /** Emitted edit-ops; one array is one undo group. */
  onEdit: (ops: EditOp[]) => void;
  onReady?: (api: EditorApi) => void;
  className?: string;
}

/** Find the three object carrying a given eid in the loaded scene graph. */
function findByEid(
  root: Object3D | undefined,
  eid: Eid | null
): Object3D | null {
  if (!root || !eid) return null;
  let found: Object3D | null = null;
  root.traverse((o) => {
    if (!found && (o.userData as { eid?: Eid } | undefined)?.eid === eid) {
      found = o;
    }
  });
  return found;
}

/** A fresh, unique eid for a duplicated node (client-side; the op carries it). */
function makeEid(): Eid {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return typeof c?.randomUUID === 'function'
    ? c.randomUUID()
    : `eid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Generic glTF editor: embeds the viewer, lets the user pick one or more
 * objects and drag/rotate/scale them with a gizmo, and turns those actions into
 * glTF edit-ops via `onEdit`. No Blender knowledge, no network — the host
 * (blender_lib) persists ops and owns undo/redo + server sync.
 *
 * Selection is click-to-select, shift/ctrl-click to add or toggle, click empty
 * space to clear. The gizmo mode is translate/rotate/scale (W/E/R); X or Delete
 * removes the selection and Shift+D duplicates it. Each gizmo drag, duplicate
 * or delete emits one op-batch, so it is a single undo step.
 */
export function GltfEditor({
  doc,
  object,
  camera,
  selection,
  onSelectionChange,
  gizmoMode: initialGizmoMode = 'translate',
  disableHotkeys,
  onEdit,
  onReady,
  className,
}: GltfEditorProps) {
  const [internalSel, setInternalSel] = useState<Eid[]>([]);
  const selectedEids = selection ?? internalSel;
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>(initialGizmoMode);

  // A stable key so the resolved-object memo only recomputes on real changes,
  // not on every render (which would thrash the gizmo's pivot effect).
  const selectionKey = selectedEids.join('|');

  const setSelection = useCallback(
    (eids: Eid[]) => {
      if (!selection) setInternalSel(eids);
      onSelectionChange?.(eids);
    },
    [selection, onSelectionChange]
  );

  const emitBatch = useCallback(
    (edits: TransformEdit[]) => {
      if (edits.length > 0) {
        onEdit(edits.map((e) => setTransform(e.eid, e.transform)));
      }
    },
    [onEdit]
  );

  const emitTransform = useCallback(
    (eid: Eid, transform: NodeTransform) => {
      onEdit([setTransform(eid, transform)]);
    },
    [onEdit]
  );

  const handleSelect = useCallback(
    (eid: Eid | null, mods: PickModifiers) => {
      const cur = selectionKey ? selectionKey.split('|') : [];
      let next: Eid[];
      if (eid === null) next = mods.additive ? cur : [];
      else if (mods.additive)
        next = cur.includes(eid) ? cur.filter((x) => x !== eid) : [...cur, eid];
      else next = [eid];
      setSelection(next);
    },
    [selectionKey, setSelection]
  );

  const duplicateSelection = useCallback(() => {
    const cur = selectionKey ? selectionKey.split('|') : [];
    if (cur.length === 0) return;
    const pairs = cur.map((oldEid) => ({ oldEid, newEid: makeEid() }));
    onEdit(pairs.map((p) => duplicateNode(p.oldEid, p.newEid, false)));
    setSelection(pairs.map((p) => p.newEid));
  }, [selectionKey, onEdit, setSelection]);

  const deleteSelection = useCallback(() => {
    const cur = selectionKey ? selectionKey.split('|') : [];
    if (cur.length === 0) return;
    onEdit(cur.map((eid) => deleteNode(eid)));
    setSelection([]);
  }, [selectionKey, onEdit, setSelection]);

  const api = useMemo<EditorApi>(
    () => ({
      transform: emitTransform,
      setGizmoMode,
      duplicate: duplicateSelection,
      remove: deleteSelection,
    }),
    [emitTransform, duplicateSelection, deleteSelection]
  );

  useEffect(() => {
    onReady?.(api);
  }, [api, onReady]);

  // Keyboard shortcuts, matching common 3D-editor conventions.
  useEffect(() => {
    if (disableHotkeys || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'w') setGizmoMode('translate');
      else if (e.key === 'e') setGizmoMode('rotate');
      else if (e.key === 'r') setGizmoMode('scale');
      else if (e.key === 'Delete' || e.key === 'Backspace' || e.key === 'x')
        deleteSelection();
      else if (e.key === 'D' && e.shiftKey) duplicateSelection();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disableHotkeys, deleteSelection, duplicateSelection]);

  const selectedObjects = useMemo(() => {
    const eids = selectionKey ? selectionKey.split('|') : [];
    return eids
      .map((e) => findByEid(object, e))
      .filter((o): o is Object3D => o !== null);
  }, [object, selectionKey]);

  return (
    <GltfViewer
      doc={doc}
      object={object}
      camera={camera}
      selection={selectedEids}
      onSelect={handleSelect}
      className={className}
    >
      <EditorControls
        selected={selectedObjects}
        mode={gizmoMode}
        onCommit={emitBatch}
      />
      {selectedObjects.map((o) => (
        <SelectionHighlight key={o.uuid} selected={o} />
      ))}
    </GltfViewer>
  );
}

export default GltfEditor;
