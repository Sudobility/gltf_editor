import { useEffect, useMemo, useRef } from 'react';
import { OrbitControls, TransformControls } from '@react-three/drei';
import { Group, Matrix4, Vector3, type Object3D } from 'three';
import type { Eid, NodeTransform } from '@sudobility/gltf_types';
import { groupTransformOps, type SelectedSnapshot } from './multiTransform.js';

/** Gizmo manipulation mode (Blender-style W/E/R). */
export type GizmoMode = 'translate' | 'rotate' | 'scale';

/** One object's new local transform, the payload of a `node.transform` op. */
export interface TransformEdit {
  eid: Eid;
  transform: NodeTransform;
}

export interface EditorControlsProps {
  /** The currently selected three objects (each carrying an eid). */
  selected: Object3D[];
  mode: GizmoMode;
  /**
   * Called once per drag, on release, with every affected object's final local
   * transform — a single batch so a group drag is one undo step.
   */
  onCommit: (edits: TransformEdit[]) => void;
}

const eidOf = (o: Object3D): Eid | undefined =>
  (o.userData as { eid?: Eid } | undefined)?.eid;

function localTransformOf(o: Object3D): NodeTransform {
  const { position: p, quaternion: q, scale: s } = o;
  return {
    t: [p.x, p.y, p.z],
    r: [q.x, q.y, q.z, q.w],
    s: [s.x, s.y, s.z],
  };
}

/**
 * In-Canvas editor controls: orbit navigation plus a transform gizmo bound to
 * the selection. Rendered as children of the viewer's Canvas so it shares the
 * r3f context; `OrbitControls makeDefault` lets drei's TransformControls
 * auto-suspend camera orbit while a drag is in progress.
 *
 * One object → the gizmo binds to it directly and commits its local TRS. Two or
 * more → the gizmo binds to an invisible pivot at the selection centroid; the
 * drag moves the pivot and the objects follow live (previewed each frame), and
 * on release each object's new local transform is committed as one batch. The
 * world→local math lives in the pure, unit-tested {@link groupTransformOps}.
 *
 * Either way the gizmo commits on release (not per frame), so a drag is a
 * single undo group.
 */
export function EditorControls({
  selected,
  mode,
  onCommit,
}: EditorControlsProps) {
  const pivot = useMemo(() => new Group(), []);
  const startPivot = useRef(new Matrix4());
  const snaps = useRef<SelectedSnapshot[]>([]);

  // Re-center the pivot on the selection centroid whenever it changes (and so
  // the gizmo re-centers after a commit, since objects have moved).
  const recenterPivot = useMemo(
    () => () => {
      if (selected.length < 2) return;
      const c = new Vector3();
      const tmp = new Vector3();
      for (const o of selected) {
        o.updateWorldMatrix(true, false);
        c.add(o.getWorldPosition(tmp));
      }
      c.multiplyScalar(1 / selected.length);
      pivot.position.copy(c);
      pivot.quaternion.identity();
      pivot.scale.set(1, 1, 1);
      pivot.updateMatrixWorld(true);
    },
    [selected, pivot]
  );

  useEffect(() => {
    recenterPivot();
  }, [recenterPivot]);

  // --- single-select: bind directly to the object ---------------------------
  const commitSingle = () => {
    const o = selected[0];
    const eid = o ? eidOf(o) : undefined;
    if (o && eid) onCommit([{ eid, transform: localTransformOf(o) }]);
  };

  // --- multi-select: bind to the pivot, move objects rigidly ----------------
  const beginGroup = () => {
    pivot.updateWorldMatrix(true, false);
    startPivot.current.copy(pivot.matrixWorld);
    snaps.current = selected
      .map((o): SelectedSnapshot | null => {
        const eid = eidOf(o);
        if (!eid) return null;
        o.updateWorldMatrix(true, false);
        return {
          eid,
          world: o.matrixWorld.clone(),
          parentWorld: o.parent ? o.parent.matrixWorld.clone() : new Matrix4(),
        };
      })
      .filter((s): s is SelectedSnapshot => s !== null);
  };

  const computeGroup = (): TransformEdit[] => {
    pivot.updateWorldMatrix(true, false);
    const delta = new Matrix4().multiplyMatrices(
      pivot.matrixWorld,
      new Matrix4().copy(startPivot.current).invert()
    );
    return groupTransformOps(delta, snaps.current);
  };

  const previewGroup = () => {
    for (const { eid, transform } of computeGroup()) {
      const o = selected.find((s) => eidOf(s) === eid);
      if (!o) continue;
      o.position.set(...transform.t);
      o.quaternion.set(...transform.r);
      o.scale.set(...transform.s);
    }
  };

  const commitGroup = () => {
    onCommit(computeGroup());
    recenterPivot();
  };

  if (selected.length === 1) {
    return (
      <>
        <OrbitControls makeDefault />
        <TransformControls
          object={selected[0]}
          mode={mode}
          onMouseUp={commitSingle}
        />
      </>
    );
  }

  if (selected.length >= 2) {
    return (
      <>
        <OrbitControls makeDefault />
        <primitive object={pivot} />
        <TransformControls
          object={pivot}
          mode={mode}
          onMouseDown={beginGroup}
          onObjectChange={previewGroup}
          onMouseUp={commitGroup}
        />
      </>
    );
  }

  return <OrbitControls makeDefault />;
}

export default EditorControls;
