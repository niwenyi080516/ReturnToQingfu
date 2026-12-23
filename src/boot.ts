import { loadCourt, loadStudents } from './court-kit.ts'
import { prepareOutdoorLight } from './outdoor-light.ts'
import { prepareSkyTransport } from './sky-transport.ts'
import { inscriptionsReady } from './inscriptions.ts'

// A failed asset should not prevent the procedural campus from starting.
Promise.all([
  prepareOutdoorLight().catch(error=>console.warn('未加载户外光照样板',error)),
  prepareSkyTransport().catch(error=>console.warn('未加载校园日光烘焙',error)),
  loadStudents(),
  loadCourt().catch((error) => console.warn('使用内置中庭模型', error)),
  inscriptionsReady.catch((error) => console.warn('题字贴图加载失败', error)),
]).then(() => import('./main.ts')).then(entry=>entry.startGame()).catch(error=>{console.error('校园启动失败',error);const e=document.querySelector<HTMLElement>('#loading');if(e&&!e.textContent?.includes('硬件加速'))e.textContent='校园未能加载，请检查网络后重试。'})
