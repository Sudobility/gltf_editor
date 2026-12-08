import { describe, it, expect } from 'vitest';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { groupTransformOps, type SelectedSnapshot } from './multiTransform.js';

const I = () => new Matrix4();
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 5);

/** A snapshot for an object at world translation `p`, no parent transform. */
const at = (eid: string, p: [number, number, number]): SelectedSnapshot => ({
  eid,
  world: new Matrix4().makeTranslation(p[0], p[1], p[2]),
  parentWorld: I(),
});

describe('groupTransformOps', () => {
  it('translates every selected object by the pivot delta', () => {
    const delta = new Matrix4().makeTranslation(1, 2, 3);
    const out = groupTransformOps(delta, [
      at('a', [0, 0, 0]),
      at('b', [5, 0, 0]),
    ]);
    expect(out.map((o) => o.eid)).toEqual(['a', 'b']);
    expect(out[0]!.transform.t).toEqual([1, 2, 3]);
    expect(out[1]!.transform.t).toEqual([6, 2, 3]);
    // A pure translation leaves rotation/scale at identity.
    close(out[0]!.transform.r[3], 1);
    expect(out[0]!.transform.s).toEqual([1, 1, 1]);
  });

  it('rotates objects about the pivot (position orbits, orientation turns)', () => {
    // 90° about Y: an object at +X on the pivot ends up at -Z.
    const delta = new Matrix4().makeRotationY(Math.PI / 2);
    const [o] = groupTransformOps(delta, [at('a', [1, 0, 0])]);
    close(o!.transform.t[0], 0);
    close(o!.transform.t[1], 0);
    close(o!.transform.t[2], -1);
    // Orientation picked up the same 90° Y turn.
    const q = new Quaternion(
      ...(o!.transform.r as [number, number, number, number])
    );
    const expected = new Quaternion().setFromAxisAngle(
      new Vector3(0, 1, 0),
      Math.PI / 2
    );
    close(Math.abs(q.dot(expected)), 1);
  });

  it('expresses the result in the object local space under a parent', () => {
    // Parent is translated +10 in X; object sits at world origin, so its local
    // position is -10. A +1 X world delta must yield local -9, not +1.
    const snap: SelectedSnapshot = {
      eid: 'a',
      world: new Matrix4().makeTranslation(0, 0, 0),
      parentWorld: new Matrix4().makeTranslation(10, 0, 0),
    };
    const delta = new Matrix4().makeTranslation(1, 0, 0);
    const [o] = groupTransformOps(delta, [snap]);
    close(o!.transform.t[0], -9);
  });

  it('scales positions outward from the pivot', () => {
    const delta = new Matrix4().makeScale(2, 2, 2);
    const [o] = groupTransformOps(delta, [at('a', [3, 0, 0])]);
    close(o!.transform.t[0], 6);
    close(o!.transform.s[0], 2);
  });
});
