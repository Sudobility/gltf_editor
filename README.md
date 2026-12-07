# @sudobility/gltf_editor

Generic glTF editor built on `@sudobility/gltf_viewer`. Embeds the viewer and turns
viewport/editing actions into glTF **edit-ops** via an `onEdit` callback. No Blender
knowledge, no network — the host (`@sudobility/blender_lib`) persists ops and owns
undo/redo + server sync.

## Exports

- `GltfEditor` — r3f component (wraps `GltfViewer`, emits `EditOp[]` on edit).
- Pure op builders: `setTransform`, `createNode`, `deleteNode`, `reparent`,
  `setMaterialParam`, `insertKeyframe`, and `invert` (undo inverses). Framework-free and
  unit-tested without r3f.

## Peers

`react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`. Deps:
`@sudobility/gltf_types`, `@sudobility/gltf_viewer`.

Requires a `.npmrc` with `@sudobility:registry=https://npm.pkg.github.com` and a
`read:packages` token.
