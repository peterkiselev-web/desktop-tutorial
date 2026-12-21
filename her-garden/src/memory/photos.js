// Loads a memory photo for the round centre of its flower: cropped to a square around `focus`
// and shrunk to a small texture, so even full-size phone photos stay light on the GPU.
import * as THREE from 'three'

/** turns 'memories/01.jpg' into a URL that works both in `npm run dev` and in the built site */
export function photoURL(path) {
  if (!path) return ''
  if (/^(https?:|data:|blob:|\/)/.test(path)) return path
  return import.meta.env.BASE_URL + path.replace(/^\.\//, '')
}

// 512 px is sharp enough for the flower (a few hundred pixels on screen) and keeps 50 or so
// photos within a phone's graphics memory; the full photo is shown separately, in the photo view
export async function loadPhotoTexture(path, focus = [0.5, 0.45], size = 512) {
  const img = new Image()
  img.decoding = 'async'
  img.src = photoURL(path)
  await img.decode()
  const w = img.naturalWidth, h = img.naturalHeight, s = Math.min(w, h)
  const sx = THREE.MathUtils.clamp(focus[0] * w - s / 2, 0, w - s)
  const sy = THREE.MathUtils.clamp(focus[1] * h - s / 2, 0, h - s)
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const cx = cv.getContext('2d')
  cx.imageSmoothingQuality = 'high'
  cx.drawImage(img, sx, sy, s, s, 0, 0, size, size)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
