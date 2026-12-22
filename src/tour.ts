import * as T from 'three'
import { entranceZ, roseWalk, roadsideFenceZ, flagCourt, fieldRise, groundLevel } from './layout.ts'

export const seconds = 7
type Shot = {
  name: string
  start: T.Vector3Tuple
  end: T.Vector3Tuple
  target: T.Vector3Tuple
  fov: number
  light: number
  chapter?:string
  aperture?:number
}
export const shots: Shot[] = [
  { name: '双区晨光', start: [-525, 148, -26], end: [-502, 138, 7], target: [-56, 4, 0], fov: 46, light: 0,chapter:'序 · 回到校园',aperture:8 },
  {
    name: '守正出新',
    start: [-4.6, 1.36, -37.7],
    end: [-3.38, 1.58, -40.1],
    target: [.6, 2.7, -54.8],
    fov: 44,
    light: 1,chapter:'第一幕 · 守正出新，旧日仍在',aperture:3.5,
  },
  { name: '校门回望', start: [10, 6.5, 8], end: [-1, 4.3, 6.6], target: [0, 5, entranceZ(-1,-21)], fov: 59, light: 0 },
  {
    name: '附中老校门',
    start: [-202, 1.48, -36],
    end: [-206, 1.7, -41],
    target: [-216, 3.96, -44],
    fov: 49,
    light: 0,
  },
  {
    name: '黄砖林荫路',
    start: [20.0, 1.06, -50.82],
    end: [22.15, 1.25, -50.6],
    target: [49, 2.60, -50.12],
    fov: 47,
    light: 4,chapter:'第二幕 · 黄砖路的树影',aperture:2.8,
  },
  {
    name: '孔子像',
    start: [5.3, 1.41, -97.4],
    end: [1.8, 1.8, -99.6],
    target: [-0.46, 2.8, -105],
    fov: 40,
    light: 0,
  },
  {
    name: '水院小桥',
    start: [22.6, 1.03, -102.9],
    end: [29.4, 0.87, -103.25],
    target: [35.6, 1.15, -105.1],
    fov: 43,
    light: 0,
  },
  { name: '沿街向东', start: [-249, 68, -18], end: [-194, 62, 8], target: [-4, 4, 0], fov: 53, light: 0 },
  { name: '蔷薇花篱', start: [roseWalk.x+2.6, 1.38, -7.1], end: [roseWalk.x+1, 1.52, -8.1], target: [roseWalk.x+.2, 1.39, -roadsideFenceZ+.11], fov: 43, light: 0 },
  { name: '后院登场', start: [-73.2, -0.65, 158.7], end: [-77.2, -0.86, 157.1], target: [-84, -0.98, 157], fov: 47, light: 1 },
  { name: '广场石阶', start: [-74.3, 1.59, 79.2], end: [-78.3, 2.19, 81.3], target: [-85.3, 0.76, 82], fov: 48, light: 1 },
  { name: '南场斜阳', start: [-225, 84, 239], end: [-188, 78, 245], target: [-81, 0, 83], fov: 53, light: 1 },
  { name: '北场国旗', start: [-147, fieldRise+3, -83.8], end: [-164, fieldRise+2.1, -92], target: [flagCourt.x, fieldRise+7.4, flagCourt.z], fov: 46, light: 1 },
  { name: '体育馆花径', start: [-110, groundLevel(-110,-161.9)+2.1, -161.9], end: [-126, groundLevel(-126,-161.9)+1.66, -161.9], target: [-196, groundLevel(-196,-161.9)+1.3, -161.9], fov: 50, light: 0 },
  { name: '临街校道', start: [-266, 2.86, -14.2], end: [-257, 2.15, -14.5], target: [-236, 1.45, -14.5], fov: 51, light: 0 },
  { name: '海棠映窗', start: [-265.7, 1.68, -86.5], end: [-262.6, 2.49, -86.05], target: [-254, 2.44, -93.1], fov: 48, light: 0 },
  { name: '海棠庭院', start: [-268, 3.07, -156.3], end: [-261, 1.78, -157], target: [-227, 2.49, -157], fov: 56, light: 0 },
  { name: '后院直路', start: [-88, 3.6, -161.5], end: [-75, 2.35, -161.5], target: [-34, 1.2, -161.5], fov: 54, light: 0 },
  { name: '广场下行', start: [-65.4, 2.7, -34], end: [-64, 2.1, -29.4], target: [-64, .6, -20], fov: 55, light: 0 },
  { name: '陇原长廊', start: [-63.8, -2.19, -12.5], end: [-62.2, -2.26, -4.4], target: [-61.6, -2.42, 1.5], fov: 58, light: 0 },
  { name: '南区缓坡', start: [79, 2.48, 92], end: [78, 1.8, 104], target: [79, -.72, 138], fov: 51, light: 1 },
  {
    name: '跑道尽头',
    start: [-178, fieldRise+1.6, -62],
    end: [-169, fieldRise+3.2, -65],
    target: [-138, 7.7, -164],
    fov: 28,
    light: 1,
  },
  { name: '蓝顶庭院', start: [105, 47, -41], end: [95, 42, -56], target: [-2, 12, -98], fov: 52, light: 1,chapter:'第三幕 · 从檐上看时光',aperture:6 },
  { name: '穿过拱廊', start: [-2, 1.4, -67], end: [0, 2.5, -73], target: [0, 4.05, -82], fov: 52, light: 1 },
  { name: '北区田径器械区', start: [-117, 56, -26], end: [-110, 49, -35], target: [-92, 0, -90], fov: 61, light: 0 },
  { name: '断臂维纳斯', start: [2.8, 2, 105.5], end: [-1.68, 2.32, 107.2], target: [0, 2.42, 113], fov: 43, light: 0 },
  { name: '向阳', start: [-8, 1.3, 50], end: [-7.95, 1.7, 47], target: [0, 5, 54], fov: 54, light: 1 },
  {
    name: '雨后广场',
    start: [-3.7, 0.88, -29],
    end: [-0.86, 0.62, -31.3],
    target: [0.15, 2.13, -54],
    fov: 42,
    light: 3,
  },
  {
    name: '双区灯火',
    start: [-258, 88, -169],
    end: [-224, 79, -192],
    target: [-44, 0, -21],
    fov: 52,
    light: 2,
  },
  { name: '华灯初上', start: [6.7, 1.36, -37], end: [4.5, 1.55, -39.5], target: [0.7, 2.55, -55], fov: 42, light: 2,chapter:'尾声 · 等灯亮了再走',aperture:2.8 },
]
const end = new T.Vector3(),
  target = new T.Vector3()
export function compose(camera: T.PerspectiveCamera, shot: Shot, progress: number) {
  const t=T.MathUtils.clamp(progress,0,1)
  const eased=t*t*(3-2*t)
  camera.position.fromArray(shot.start).lerp(end.fromArray(shot.end),eased)
  camera.fov = Math.min(86, shot.fov * Math.max(1, Math.min(2.1, 1.55 / camera.aspect)))
  camera.near = Math.max(0.1, (camera.position.y - 25) * 0.1)
  camera.lookAt(target.fromArray(shot.target))
  camera.updateProjectionMatrix()
  return camera.position.distanceTo(target)
}
