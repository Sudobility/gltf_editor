import { describe, it, expect } from 'vitest';
import { setTransform, createNode, deleteNode, invert } from './index.js';
import type { NodeTransform } from '@sudobility/gltf_types';

const T: NodeTransform = { t: [1, 2, 3], r: [0, 0, 0, 1], s: [1, 1, 1] };

describe('gltf_editor/ops', () => {
  it('builds a node.transform op', () => {
    expect(setTransform('n1', T)).toMatchObject({
      k: 'node.transform',
      eid: 'n1',
      transform: T,
    });
  });

  it('builds a node.create op, omitting absent optionals', () => {
    const op = createNode('n2', null);
    expect(op).toEqual({ k: 'node.create', eid: 'n2', parent: null });
  });

  it('inverts node.create to node.delete', () => {
    expect(invert(createNode('n3', null))).toEqual(deleteNode('n3'));
  });

  it('inverts a transform using captured prior state', () => {
    const prior: NodeTransform = {
      t: [0, 0, 0],
      r: [0, 0, 0, 1],
      s: [1, 1, 1],
    };
    expect(invert(setTransform('n1', T), { transform: prior })).toMatchObject({
      k: 'node.transform',
      eid: 'n1',
      transform: prior,
    });
  });

  it('returns null inverse when prior state is missing', () => {
    expect(invert(setTransform('n1', T))).toBeNull();
  });
});
