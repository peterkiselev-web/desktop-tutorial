// Walking between memories, shared by the camera (scroll, swipe, keys) and the on-screen buttons.
import { useValley } from '../store'
import { SPOTS, END } from './layout'

// the camera registers how to move: go(p) walks to path position p, target() reads where it is heading
export const cam = { go: (p) => {}, jump: (p) => {}, target: () => 0 }

const EPS = 0.004
export function goToMemory(i) {
  const s = SPOTS[i]
  if (!s) return
  cam.go(s.p)
  const st = useValley.getState()
  if (st.lightbox !== null) st.set({ lightbox: i })
}
export function nextMemory() {
  const p = cam.target()
  const s = SPOTS.find((s) => s.p > p + EPS)
  if (s) goToMemory(s.i)
  else if (p < 0.99) { cam.go(1); useValley.getState().set({ lightbox: null }) } // after the last memory: the finale
  else cam.go(END)                                                                   // and after the finale: the epilogue
}
export function prevMemory() {
  const p = cam.target()
  const s = [...SPOTS].reverse().find((s) => s.p < p - EPS)
  if (s) goToMemory(s.i)
  else cam.go(0)
}
export function openPhoto(i) {
  if (!SPOTS[i]) return
  cam.go(SPOTS[i].p)
  useValley.getState().set({ lightbox: i })
}
export function restart() {
  useValley.getState().set({ lightbox: null, focus: null })
  cam.jump(0)   // straight back to the start, rather than rewinding through every memory
}
