import { compactGLB } from './tools/meshopt.mjs'
import { readFile } from 'node:fs/promises'

// All three entry points ship exactly the same Blender kit, including for file://.
export const kitPlugin = {
  name: 'packed-glb',
  setup(build) {
    build.onLoad({ filter: /\.(webp|png)$/ }, async ({ path }) => ({
      contents: await readFile(path),
      loader: 'dataurl',
    }))
    build.onLoad({ filter: /\.wav$/ }, async ({ path }) => ({
      contents: await readFile(path), loader: 'binary',
    }))
    build.onLoad({ filter: /\.glb$/ }, async ({ path }) => ({
      contents: await compactGLB(await readFile(path)),
      loader: 'binary',
    }))
  },
}
