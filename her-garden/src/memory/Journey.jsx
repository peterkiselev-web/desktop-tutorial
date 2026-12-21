// Time of day follows the walk: golden hour at the first memories, the sun sets through the
// later ones, and night falls after "today", when the fireflies come out for the finale.
import { useFrame, useThree } from '@react-three/fiber'
import { applyTime } from '../night/Reel'
import { MOON, sm } from '../night/tod'
import { PATH } from '../world/terrain'
import { live } from '../store'
import { P_LAST, P_FINALE, WINDOW, END } from './layout'

// the moon rises ahead and a little to the right of where the walk ends
const end = PATH.getPointAt(0.995), F = PATH.getPointAt(1).sub(end).setY(0).normalize()
const YAW = 0.2
const fx = F.x * Math.cos(YAW) - F.z * Math.sin(YAW), fz = F.x * Math.sin(YAW) + F.z * Math.cos(YAW)

/** path position (0..1) -> a moment on the creator's 20 s reel timeline (see night/tod.js todAt) */
export function journeyTime(p) {
  const dayEnd = P_LAST + WINDOW
  if (p <= dayEnd) return 9.3 * Math.pow(Math.max(p, 0) / dayEnd, 1.15)   // golden hour, then sunset (t 0 -> 9.3)
  if (p <= 1) return 9.3 + (18 - 9.3) * sm(dayEnd, P_FINALE, p)           // blue hour, night, the night flowers open
  return 18 - 6.8 * sm(1, END, p)                                         // the epilogue: first light, as the view rises over the field
}

export default function Journey() {
  const { scene } = useThree()
  useFrame(() => {
    const t = journeyTime(live.progress)
    const el = 0.05 + 0.44 * sm(10, 17, t)
    // in the epilogue the setting moon slides off to the right, out from behind the words
    const yw = 0.9 * sm(1, END, live.progress), c = Math.cos(yw), s = Math.sin(yw)
    const mx = fx * c - fz * s, mz = fx * s + fz * c
    MOON.set(mx * Math.cos(el), Math.sin(el), mz * Math.cos(el)).normalize()
    applyTime(t, scene)
  }, -5)
  return null
}
