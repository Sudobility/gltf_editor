import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Eid, NodeTransform } from '@sudobility/gltf_types';

/**
 * A selected object's pose captured at the start of a group drag. World and
 * parent-world matrices are enough to move it rigidly with the gizmo pivot and
 * then express the result back in the object's own (local/parent) space.
 */
export interface SelectedSnapshot {
  eid: Eid;
  /** The object's world matrix at drag start. */
  world: Matrix4;
  /** The object's parent's world matrix at drag start (identity if no parent). */
  parentWorld: Matrix4;
}

/**
 * Map a group gizmo's delta onto each selected object and return the new
 * *local* TRS for each — the value a `node.transform` op carries.
 *
 * `delta` is the pivot's current world matrix times the inverse of its
 * world matrix at drag start (`P1 · P0⁻¹`), i.e. the rigid motion the user
 * applied. For object `i` the new world pose is `delta · world_i`; converting
 * back to the object's own space gives `parentWorld_i⁻¹ · delta · world_i`,
 * which decomposes to the translation/rotation/scale to store.
 *
 * Pure (no r3f, no scene graph), so the multi-select math is unit-tested on its
 * own — the gizmo component only supplies matrices read from three objects.
 */
export function groupTransformOps(
  delta: Matrix4,
  snaps: readonly SelectedSnapshot[]
): { eid: Eid; transform: NodeTransform }[] {
  return snaps.map((s) => {
    const newWorld = new Matrix4().multiplyMatrices(delta, s.world);
    const parentInv = new Matrix4().copy(s.parentWorld).invert();
    const local = new Matrix4().multiplyMatrices(parentInv, newWorld);
    const t = new Vector3();
    const q = new Quaternion();
    const sc = new Vector3();
    local.decompose(t, q, sc);
    return {
      eid: s.eid,
      transform: {
        t: [t.x, t.y, t.z],
        r: [q.x, q.y, q.z, q.w],
        s: [sc.x, sc.y, sc.z],
      },
    };
  });
}
