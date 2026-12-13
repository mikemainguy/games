# Model viewer (`@app/models`)

Open a GLB or glTF in the browser, play its animations one at a time, and see what it costs:
triangles, vertices, bones, materials, textures and size. The portal serves it at `/models/`.

- **Open:** the file picker, drag and drop, or `?url=/games/<slug>/models/thing.glb` for a file the site already serves.
  Local files never leave your computer.
- **Animations:** one button per clip, with its length; speed and loop controls.
- **Add animations from a file:** loads the clips from another GLB onto the open model, matched by bone name.
  This is how Tripo's retarget clips (skeleton only) go onto a rigged model. Shift-drop does the same.
- **Bones:** draws the skeleton on top of the mesh. A file with no mesh (only a skeleton and clips) shows its bones automatically.
- **Console:** `viewer.scene`, `viewer.model` (the `AssetContainer`) and `viewer.player`.

**Run it locally:** `pnpm --filter @app/models preview` builds it and serves it at http://localhost:4173/models/.

`src/main.ts` is browser wiring only. `inspect.ts` (stats and bounds), `bones.ts` (the bone lines) and
`player.ts` (one clip at a time) are tested headless in `test/`.
