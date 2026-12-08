import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxHelper, type ColorRepresentation, type Object3D } from 'three';

export interface SelectionHighlightProps {
  /** The selected three object to outline, if any. */
  selected?: Object3D | null;
  /** Outline colour; defaults to Blender-style selection orange. */
  color?: ColorRepresentation;
}

/**
 * Non-invasive selection feedback: a wireframe bounding box drawn around the
 * selected object. It touches no materials (so nothing to restore on deselect)
 * and re-reads the object's world box every frame, so it tracks the gizmo as
 * you drag/rotate/scale. Rendered as a child of the viewer's Canvas, alongside
 * `EditorControls`, so it shares the r3f context.
 */
export function SelectionHighlight({
  selected,
  color = 0xff8c00,
}: SelectionHighlightProps) {
  const helper = useMemo(
    () => (selected ? new BoxHelper(selected, color) : null),
    [selected, color]
  );

  // Dispose the previous helper's geometry when the selection changes/clears.
  useEffect(() => () => helper?.dispose(), [helper]);

  // Keep the box glued to the object as the gizmo transforms it.
  useFrame(() => helper?.update());

  if (!helper) return null;
  return <primitive object={helper} />;
}

export default SelectionHighlight;
