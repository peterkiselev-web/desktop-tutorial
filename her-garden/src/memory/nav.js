// Walking between memories, shared by the camera (scroll, swipe, keys) and the on-screen buttons.
import { useValley } from '../store'
import { SPOTS, END, COMING } from './layout'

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
  else if (COMING && p < COMING.stop - EPS) { cam.go(COMING.stop); useValley.getState().set({ lightbox: null }) } // "Coming up": the flowers still to fill
  else if (p < 0.99) { cam.go(1); useValley.getState().set({ lightbox: null }) } // and then the finale
  else cam.go(END)                                                                   // and after the finale: the epilogue
}
export function prevMemory() {
  const p = cam.target()
  if (COMING && p > COMING.stop + EPS && p <= 1.0 + EPS) { cam.go(COMING.stop); return }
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
