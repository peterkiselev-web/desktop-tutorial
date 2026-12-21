// Where each memory flower grows. The path runs from 0 (start) to 1 (end); memories are spread
// evenly along it, oldest first, alternating left and right, so walking forward walks through time.
import * as THREE from 'three'
import { PATH, heightAt, rng } from '../world/terrain'
import { MEMORIES } from '../memories'

export const N = MEMORIES.length
export const P_FIRST = 0.075          // first memory, shortly after the intro flight lands
export const P_LAST = 0.84            // last memory ("today"), at sunset
export const P_FINALE = 0.955         // past here night has fallen and the fireflies write the finale
const LEN = PATH.getLength()
/** distance (in path units) between neighbouring memories */
export const SPACING = N > 1 ? (P_LAST - P_FIRST) / (N - 1) : 0.3
/** half-width (in path units) of the stretch where a memory is "the one you are at" */
export const WINDOW = Math.min(0.03, Math.max(SPACING * 0.42, 0.004))

// With many memories the flowers stand close together, so scrolling and swiping walk more slowly
// among them (about the same effort per memory as with 20 or so). 1 = normal speed.
const DENSE = THREE.MathUtils.clamp(SPACING / 0.035, 0.4, 1)
export function walkScale(p) {
  if (N < 2) return 1
  const among = THREE.MathUtils.smoothstep(p, P_FIRST - 0.04, P_FIRST) * (1 - THREE.MathUtils.smoothstep(p, P_LAST, P_LAST + 0.04))
  return 1 + (DENSE - 1) * among
}
const AHEAD = 1.3 / LEN               // the flower stands ~1.3 m beyond its viewing point...
const LATERAL = 0.8                   // ...and 0.8 m to the side of the path

const R = rng(1337)
export const SPOTS = MEMORIES.map((m, i) => {
  const p = N > 1 ? P_FIRST + i * SPACING : 0.3
  const pf = Math.min(p + AHEAD, 0.99)
  const a = PATH.getPointAt(pf), t = PATH.getTangentAt(pf)
  const side = i % 2 === 0 ? 1 : -1
  const x = a.x - t.z * side * LATERAL, z = a.z + t.x * side * LATERAL
  const ground = heightAt(x, z)
  const H = 1.02 + R() * 0.08         // stem height: just above the surrounding flowers
  // the stem leans a little toward the path; the bloom sits on its tip
  const lx = t.z * side * 0.09, lz = -t.x * side * 0.09
  return { i, p, x, z, ground, H, lean: [lx, lz], top: new THREE.Vector3(x + lx, ground + H, z + lz), seed: R() * 10 }
})

/** index of the memory whose stretch contains p, or -1 */
export function memoryAt(p, widen = 1) {
  for (const s of SPOTS) if (Math.abs(p - s.p) < WINDOW * widen) return s.i
  return -1
}
/** the memory closest to p (null if there are no memories) */
export function nearestSpot(p) {
  let best = null, bd = 1e9
  for (const s of SPOTS) { const d = Math.abs(p - s.p); if (d < bd) { bd = d; best = s } }
  return best
}

/** true if (x, z) is too close to a memory flower for other flowers to grow there */
export function nearMemory(x, z, r = 0.5) {
  for (const s of SPOTS) if ((s.x - x) ** 2 + (s.z - z) ** 2 < r * r) return true
  return false
}
