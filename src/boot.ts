import { loadCourt, loadStudents } from './court-kit.ts'
import { inscriptionsReady } from './inscriptions.ts'

// A failed asset should not prevent the procedural campus from starting.
Promise.all([
  loadStudents(),
  loadCourt().catch((error) => console.warn('使用内置中庭模型', error)),
  inscriptionsReady.catch((error) => console.warn('题字贴图加载失败', error)),
]).then(() => import('./main.ts'))
