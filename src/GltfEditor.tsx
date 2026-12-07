import { useCallback, useMemo } from 'react';
import { GltfViewer, type ViewerCamera } from '@sudobility/gltf_viewer';
import type {
  EditOp,
  Eid,
  GltfDoc,
  NodeTransform,
} from '@sudobility/gltf_types';
import type { Object3D } from 'three';
import { setTransform } from './ops/index.js';

export type EditorMode = 'object' | 'mesh' | 'uv';

/** Imperative handle for the editor. */
export interface EditorApi {
  /** Emit a transform edit for a node (used by gizmos or programmatic edits). */
  transform(eid: Eid, transform: NodeTransform): void;
}

export interface GltfEditorProps {
  doc: GltfDoc;
  object?: Object3D;
  camera?: ViewerCamera;
  mode?: EditorMode;
  selection?: Eid[];
  onSelectionChange?: (eids: Eid[]) => void;
  /** Emitted edit-ops; one array is one undo group. */
  onEdit: (ops: EditOp[]) => void;
  onReady?: (api: EditorApi) => void;
  className?: string;
}

/**
 * Generic glTF editor: embeds the viewer and turns user actions into glTF
 * edit-ops via `onEdit`. No Blender knowledge, no network — the host
 * (blender_lib) persists ops and owns undo/redo + server sync.
 *
 * This scaffold wires selection + programmatic transforms; gizmos and the
 * dopesheet/mesh tooling build on top of the same op path (see op builders).
 */
export function GltfEditor({
  doc,
  object,
  camera,
  selection,
  onEdit,
  onReady,
  className,
}: GltfEditorProps) {
  const emitTransform = useCallback(
    (eid: Eid, transform: NodeTransform) => {
      onEdit([setTransform(eid, transform)]);
    },
    [onEdit]
  );

  const api = useMemo<EditorApi>(
    () => ({ transform: emitTransform }),
    [emitTransform]
  );

  return (
    <GltfViewer
      doc={doc}
      object={object}
      camera={camera}
      selection={selection}
      onReady={() => onReady?.(api)}
      className={className}
    />
  );
}

export default GltfEditor;
