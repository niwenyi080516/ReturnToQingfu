import { loadCourt } from './court-kit.ts'

// The procedural model remains playable if an older browser cannot decode the kit.
loadCourt()
  .catch((error) => console.warn('使用内置中庭模型', error))
  .then(() => import('./main.ts'))
