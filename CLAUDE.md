# CLAUDE.md — @sudobility/gltf_editor

Generic glTF editor on top of `@sudobility/gltf_viewer`. Emits glTF edit-ops; **no Blender
knowledge, no network**. The host (`blender_lib`) persists ops and owns undo/redo + sync.
Part of the design in the `blender_plans` repo.

## Stack
- TypeScript (strict), ESM, JSX.
- Runtime peers include `@react-three/drei`, `@react-three/fiber`, `@sudobility/gltf_types`, `@sudobility/gltf_viewer`, `react`, `react-dom`, `three`.
- Build: `tsc -p tsconfig.build.json && node scripts/fix-esm-imports.mjs`; vitest; eslint/prettier.
- Published `@sudobility/gltf_editor` to GitHub Packages via `Sudobility/workflows` CI.

## Layout
- `src/ops/` — pure op builders + `invert` (undo). Unit-tested without r3f.
- `src/GltfEditor.tsx` — the r3f editor component; wraps GltfViewer, calls `onEdit(ops)`.

## Rules
- All editing flows through the op builders → `onEdit`. Never mutate the doc in place here;
  the host applies ops and re-renders.
- Keep Blender specifics out — this edits generic glTF. Blender mapping lives in
  `blender_transformer`.

## Git policy
Do not commit/push unless explicitly asked in the turn.
