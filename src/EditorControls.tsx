import { OrbitControls, TransformControls } from '@react-three/drei';
import type { Object3D } from 'three';
import type { Eid, NodeTransform } from '@sudobility/gltf_types';

/** Gizmo manipulation mode (Blender-style W/E/R). */
export type GizmoMode = 'translate' | 'rotate' | 'scale';

export interface EditorControlsProps {
  /** The currently selected three object (the node carrying the eid), if any. */
  selected?: Object3D | null;
  mode: GizmoMode;
  /** Called once per drag, on release, with the object's final TRS. */
  onCommit: (eid: Eid, transform: NodeTransform) => void;
}

/**
 * In-Canvas editor controls: orbit navigation plus a transform gizmo bound to
 * the selected object. Rendered as children of the viewer's Canvas so it shares
 * the r3f context. `OrbitControls makeDefault` lets drei's TransformControls
 * auto-suspend camera orbit while a drag is in progress.
 *
 * The gizmo commits one edit-op per drag (on release), reading the object's
 * final transform — not one per frame — so a drag is a single undo group.
 */
export function EditorControls({
  selected,
  mode,
  onCommit,
}: EditorControlsProps) {
  const commit = () => {
    if (!selected) return;
    const eid = (selected.userData as { eid?: Eid } | undefined)?.eid;
    if (!eid) return;
    const { position: p, quaternion: q, scale: s } = selected;
    onCommit(eid, {
      t: [p.x, p.y, p.z],
      r: [q.x, q.y, q.z, q.w],
      s: [s.x, s.y, s.z],
    });
  };

  return (
    <>
      <OrbitControls makeDefault />
      {selected ? (
        <TransformControls object={selected} mode={mode} onMouseUp={commit} />
      ) : null}
    </>
  );
}

export default EditorControls;
