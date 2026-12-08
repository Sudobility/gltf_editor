/**
 * @sudobility/gltf_editor
 *
 * Generic glTF editor built on @sudobility/gltf_viewer. Turns viewport/editing
 * actions into glTF edit-ops via `onEdit`. No Blender knowledge, no network —
 * the host (blender_lib) persists ops and owns undo/redo + server sync.
 */
export { GltfEditor, default } from './GltfEditor.js';
export type { GltfEditorProps, EditorApi, EditorMode } from './GltfEditor.js';
export {
  EditorControls,
  type GizmoMode,
  type TransformEdit,
} from './EditorControls.js';
export {
  SelectionHighlight,
  type SelectionHighlightProps,
} from './SelectionHighlight.js';
export { groupTransformOps, type SelectedSnapshot } from './multiTransform.js';
export {
  setTransform,
  createNode,
  deleteNode,
  duplicateNode,
  reparent,
  setMaterialParam,
  insertKeyframe,
  invert,
} from './ops/index.js';
