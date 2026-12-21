import * as T from 'three'
import stone from '../assets/stone.webp'
import gate from '../assets/gate.webp'

// Fixed artwork keeps the brush strokes and traditional characters intact on
// devices without the desktop fonts. Both images are embedded in the HTML.
function sign(source: string) {
  const image = new Image()
  image.src = source
  const texture = new T.Texture(image)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  const ready = image.decode().then(() => { texture.needsUpdate = true })
  return { texture, ready }
}

export const motto = sign(stone)
export const oldGate = sign(gate)
export const inscriptionsReady = Promise.all([motto.ready, oldGate.ready])
