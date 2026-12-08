import { useCallback, useEffect, useMemo, useState } from 'react';
import { GltfViewer, type ViewerCamera } from '@sudobility/gltf_viewer';
import type {
  EditOp,
  Eid,
  GltfDoc,
  NodeTransform,
} from '@sudobility/gltf_types';
import type { Object3D } from 'three';
import { setTransform } from './ops/index.js';
import { EditorControls, type GizmoMode } from './EditorControls.js';

export type EditorMode = 'object' | 'mesh' | 'uv';

/** Imperative handle for the editor. */
export interface EditorApi {
  /** Emit a transform edit for a node (used by gizmos or programmatic edits). */
  transform(eid: Eid, transform: NodeTransform): void;
  /** Set the gizmo manipulation mode. */
  setGizmoMode(mode: GizmoMode): void;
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
  /** Disable the W/E/R keyboard shortcuts for gizmo mode. */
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

/**
 * Generic glTF editor: embeds the viewer, lets the user pick an object and
 * drag/rotate/scale it with a gizmo, and turns those actions into glTF edit-ops
 * via `onEdit`. No Blender knowledge, no network — the host (blender_lib)
 * persists ops and owns undo/redo + server sync.
 *
 * Selection is click-to-select (click empty space to clear); the gizmo mode is
 * translate/rotate/scale, switchable with W/E/R or via the `EditorApi`. Each
 * gizmo drag emits one op on release, so it is a single undo step.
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
  const [internalSel, setInternalSel] = useState<Eid | null>(null);
  const selectedEid = selection ? (selection[0] ?? null) : internalSel;
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>(initialGizmoMode);

  const emitTransform = useCallback(
    (eid: Eid, transform: NodeTransform) => {
      onEdit([setTransform(eid, transform)]);
    },
    [onEdit]
  );

  const handleSelect = useCallback(
    (eid: Eid | null) => {
      if (!selection) setInternalSel(eid);
      onSelectionChange?.(eid ? [eid] : []);
    },
    [selection, onSelectionChange]
  );

  const api = useMemo<EditorApi>(
    () => ({ transform: emitTransform, setGizmoMode }),
    [emitTransform]
  );

  useEffect(() => {
    onReady?.(api);
  }, [api, onReady]);

  // W/E/R switch the gizmo mode, matching common 3D-editor conventions.
  useEffect(() => {
    if (disableHotkeys || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'w') setGizmoMode('translate');
      else if (e.key === 'e') setGizmoMode('rotate');
      else if (e.key === 'r') setGizmoMode('scale');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disableHotkeys]);

  const selected = useMemo(
    () => findByEid(object, selectedEid),
    [object, selectedEid]
  );

  return (
    <GltfViewer
      doc={doc}
      object={object}
      camera={camera}
      selection={selectedEid ? [selectedEid] : []}
      onSelect={handleSelect}
      className={className}
    >
      <EditorControls
        selected={selected}
        mode={gizmoMode}
        onCommit={emitTransform}
      />
    </GltfViewer>
  );
}

export default GltfEditor;
