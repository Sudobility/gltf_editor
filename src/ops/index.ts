import type { EditOp, Eid, NodeTransform } from '@sudobility/gltf_types';

/**
 * Pure op builders: translate user actions into glTF {@link EditOp}s, and
 * compute inverses for undo. Framework-free so they unit-test without r3f.
 * The host (blender_lib) persists ops and drives undo via these inverses.
 */

export const setTransform = (
  eid: Eid,
  transform: NodeTransform,
  space: 'local' | 'world' = 'local'
): EditOp => ({ k: 'node.transform', eid, transform, space }) as EditOp;

export const createNode = (
  eid: Eid,
  parent: Eid | null,
  opts: { name?: string; transform?: NodeTransform } = {}
): EditOp => ({
  k: 'node.create',
  eid,
  parent,
  ...(opts.name !== undefined ? { name: opts.name } : {}),
  ...(opts.transform !== undefined ? { transform: opts.transform } : {}),
});

export const deleteNode = (eid: Eid): EditOp => ({ k: 'node.delete', eid });

export const duplicateNode = (eid: Eid, newEid: Eid, deep = false): EditOp => ({
  k: 'node.duplicate',
  eid,
  newEid,
  deep,
});

export const reparent = (
  eid: Eid,
  parent: Eid | null,
  keepWorld = true
): EditOp => ({ k: 'node.reparent', eid, parent, keepWorld });

export const setMaterialParam = (
  eid: Eid,
  path: string,
  value: unknown
): EditOp => ({ k: 'material.setParam', eid, path, value });

export const insertKeyframe = (
  channel: Eid,
  frame: number,
  value: unknown
): EditOp => ({ k: 'key.insert', channel, frame, value });

/**
 * Compute the inverse of an op for undo. Some ops need prior state captured by
 * the caller (e.g. the transform before a move); those are passed in `prior`.
 * Returns null when the inverse can't be formed without a snapshot (the host
 * falls back to resync).
 */
export function invert(
  op: EditOp,
  prior?: { transform?: NodeTransform; value?: unknown }
): EditOp | null {
  switch (op.k) {
    case 'node.transform':
      return prior?.transform
        ? { k: 'node.transform', eid: op.eid, transform: prior.transform }
        : null;
    case 'node.create':
      return { k: 'node.delete', eid: op.eid };
    case 'node.duplicate':
      // Undo a duplicate by deleting the copy it created.
      return { k: 'node.delete', eid: op.newEid };
    case 'material.setParam':
      return prior
        ? {
            k: 'material.setParam',
            eid: op.eid,
            path: op.path,
            value: prior.value,
          }
        : null;
    default:
      // Destructive/structural ops need a captured snapshot; host handles those.
      return null;
  }
}
