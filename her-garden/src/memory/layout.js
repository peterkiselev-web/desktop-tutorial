// Where each memory flower grows. The path runs from 0 (start) to 1 (end); memories are spread
// evenly along it, oldest first, alternating left and right, so walking forward walks through time.
import * as THREE from 'three'
import { PATH, heightAt, rng } from '../world/terrain'
import { MEMORIES, GARDEN } from '../memories'
import { COUNTDOWN } from './countdown'

export const N = MEMORIES.length
export const P_FIRST = 0.075          // first memory, shortly after the intro flight lands
export const P_LAST = 0.84            // last memory ("today"), at sunset
export const P_FINALE = 0.955         // past here night has fallen and the fireflies write the finale
export const END = 1.12               // past the path's end (1) the walk becomes the epilogue: the view rises over the whole field
const LEN = PATH.getLength()

// A memory with a `chapter` starts a new chapter: the walk leaves a wider gap before it, where the
// chapter's title appears. The first chapter's title appears on the stretch before the first memory.
const CHAPTER_GAP = 2.2               // the gap, in "distances between two memories"
const steps = MEMORIES.map((m, i) => (i === 0 ? 0 : 1 + (m.chapter ? CHAPTER_GAP : 0)))
const totalSteps = steps.reduce((a, b) => a + b, 0)
/** distance (in path units) between neighbouring memories */
export const SPACING = totalSteps > 0 ? (P_LAST - P_FIRST) / totalSteps : 0.3
/** half-width (in path units) of the stretch where a memory is "the one you are at" */
export const WINDOW = Math.min(0.03, Math.max(SPACING * 0.42, 0.004))

// With many memories the flowers stand close together, so scrolling and swiping walk more slowly
// among them (about the same effort per memory as with 20 or so), and slower still right at each
// flower, so a memory holds you for a moment before the walk moves on. 1 = normal speed.
const DENSE = THREE.MathUtils.clamp(SPACING / 0.035, 0.4, 1)
let _spots = []
export function walkScale(p) {
  if (N < 2) return 1
  const among = THREE.MathUtils.smoothstep(p, P_FIRST - 0.04, P_FIRST) * (1 - THREE.MathUtils.smoothstep(p, P_LAST, P_LAST + 0.04))
  let d = 1e9
  for (const s of _spots) d = Math.min(d, Math.abs(p - s.p))
  const linger = 0.45 + 0.55 * THREE.MathUtils.smoothstep(d, WINDOW * 0.3, SPACING * 0.5)
  return (1 + (DENSE - 1) * among) * THREE.MathUtils.lerp(1, linger, among)
}
const AHEAD = 1.3 / LEN               // the flower stands ~1.3 m beyond its viewing point...
const LATERAL = 0.8                   // ...and 0.8 m to the side of the path

const R = rng(1337)
let _acc = 0
export const SPOTS = MEMORIES.map((m, i) => {
  _acc += steps[i]
  const p = N > 1 ? P_FIRST + _acc * SPACING : 0.3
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
_spots = SPOTS

/** "Coming up": past the last memory, a row of empty flowers, one for each day still to go until
 *  the day you're counting toward (GARDEN.countdown). Each carries its day number; the last one,
 *  the day itself, stands a little taller in gold. `stop` is where the walk pauses to show them. */
export const COMING = (() => {
  if (!COUNTDOWN || N < 1) return null
  const n = Math.max(1, Math.min(COUNTDOWN.left, 60))
  const first = COUNTDOWN.target - n + 1
  const from = SPOTS[N - 1].p + SPACING * 2.6, to = P_FINALE - 0.014, R3 = rng(100)
  const flowers = []
  for (let k = 0; k < n; k++) {
    const last = k === n - 1
    const p = n > 1 ? from + ((to - from) * k) / (n - 1) : (from + to) / 2
    const side = k % 2 === 0 ? 1 : -1
    const pf = Math.min(p + AHEAD * 0.6, 0.99)
    const a = PATH.getPointAt(pf), t = PATH.getTangentAt(pf)
    const lat = last ? 0.62 : 0.78 + R3() * 0.12
    const x = a.x - t.z * side * lat, z = a.z + t.x * side * lat
    const ground = heightAt(x, z), H = last ? 1.42 : 0.92 + R3() * 0.1   // the day itself stands taller, at the end of the row
    const lx = t.z * side * 0.08, lz = -t.x * side * 0.08
    flowers.push({ i: 500 + k, p: pf, x, z, ground, H, lean: [lx, lz], top: new THREE.Vector3(x + lx, ground + H, z + lz), seed: R3() * 10, day: first + k, last })
  }
  return { flowers, from, to, stop: from - SPACING * 0.4, ...COUNTDOWN }
})()

/** empty flowers past the last memory (and the "Coming up" row), on both sides of the path: the memories still to come */
export const FUTURE = (() => {
  const out = [], R2 = rng(777)
  if (N < 1) return out
  let p = (COMING ? COMING.to + SPACING * 0.8 : SPOTS[N - 1].p) + SPACING * 1.8, k = 0
  while (p < 0.975) {
    for (const side of [1, -1]) {
      if (R2() < 0.25) continue
      const pf = Math.min(p + R2() * SPACING, 0.99)
      const a = PATH.getPointAt(pf), t = PATH.getTangentAt(pf)
      const lat = 0.75 + R2() * 0.9
      const x = a.x - t.z * side * lat, z = a.z + t.x * side * lat
      const ground = heightAt(x, z), H = 0.85 + R2() * 0.25
      const lx = t.z * side * 0.07, lz = -t.x * side * 0.07
      out.push({ i: 1000 + k++, p: pf, x, z, ground, H, lean: [lx, lz], top: new THREE.Vector3(x + lx, ground + H, z + lz), seed: R2() * 10 })
    }
    p += SPACING * (1.1 + R2() * 0.5)
  }
  return out
})()

/** the chapters: where each title appears on the walk (from, peak, to) and its words */
export const CHAPTERS = SPOTS.filter((s) => MEMORIES[s.i].chapter).map((s, k) => {
  const prev = SPOTS[s.i - 1]
  const from = prev ? prev.p + WINDOW * 1.1 : -0.05   // the first one is already up when the walk begins
  const to = s.p - WINDOW * 1.2
  return { n: k, i: s.i, title: MEMORIES[s.i].chapter, from, to, peak: (from + to) / 2 }
})
/** where the second song (GARDEN.music2) takes over: as the title of the chapter named in
 *  GARDEN.musicFrom comes up (a number means that memory instead), or by default the chapter nearest
 *  the middle of the walk. Walking back past it brings the first song back. null with one song. */
export const SONG_SWITCH = (() => {
  if (!GARDEN.music2 || !SPOTS.length) return null
  const f = GARDEN.musicFrom
  if (typeof f === 'number' && SPOTS[f - 1]) return SPOTS[f - 1].p - WINDOW * 2
  const mid = (P_FIRST + P_LAST) / 2, later = CHAPTERS.filter((c) => c.from > 0)
  const c = (f && CHAPTERS.find((c) => c.title.toLowerCase() === String(f).toLowerCase())) ||
    later.reduce((a, b) => (!a || Math.abs(b.peak - mid) < Math.abs(a.peak - mid) ? b : a), null)
  return c ? c.from + (c.to - c.from) * 0.3 : mid
})()

/** how visible a chapter title is at path position p (0..1), and which one */
export function chapterAt(p) {
  for (const c of CHAPTERS) {
    if (p <= c.from || p >= c.to) continue
    const w = c.to - c.from
    const k = Math.min((p - c.from) / (w * 0.3), (c.to - p) / (w * 0.3), 1)
    return { c, o: THREE.MathUtils.smoothstep(k, 0, 1) }
  }
  return null
}

/** places on the path where an animal sits waiting as she walks up, on stretches where the view looks
 *  ahead (not at a memory): the start, each chapter's gap, and the "Coming up" row. A few metres ahead
 *  of the middle of each stretch, so it is in view while the chapter's title is in the sky. */
export const STAGES = (() => {
  const ahead = 3.0 / LEN, out = CHAPTERS.map((c) => (Math.max(c.from, 0) + c.to) / 2 + ahead)
  if (COMING) out.push(COMING.stop + ahead * 1.1)
  return out
})()

// who waits at each: a fox at the start, then hamsters, a bear, the fox and the bear together (a
// "duo": her and him), a bear, hamsters... and the duo again among the "Coming up" flowers
export const STAGE_ANIMAL = STAGES.map((_, k) => (COMING && k === STAGES.length - 1 ? 'duo' : ['fox', 'hamsters', 'bear', 'duo', 'bear', 'hamsters'][k % 6]))

/** the bears' carrot picnics: one on the path at each bear's stage (with a place to one side, just
 *  across from the chapter's first memory flower, where it takes its carrot when she comes), and a couple
 *  a little way off the path among the memories. */
export const BEARS = (() => {
  const out = [], at = (p) => THREE.MathUtils.clamp(p, 0, 0.99)
  STAGES.forEach((p, k) => {
    if (STAGE_ANIMAL[k] !== 'bear') return
    const a = PATH.getPointAt(at(p)), t = PATH.getTangentAt(at(p))
    let near = SPOTS[0]
    for (const s of SPOTS) if (Math.abs(s.p - p) < Math.abs(near.p - p)) near = s
    // the side away from the chapter's first memory flower, so it never walks into her view of it
    const side = near ? (near.i % 2 === 0 ? -1 : 1) : 1
    const q = PATH.getPointAt(at(p + 0.6 / LEN)), tq = PATH.getTangentAt(at(p + 0.6 / LEN))
    out.push({ x: a.x, z: a.z, yaw: Math.atan2(-t.x, -t.z), path: true, t: p, aside: { x: q.x - tq.z * side * 1.7, z: q.z + tq.x * side * 1.7 } })
  })
  ;[0.3, 0.66].forEach((f, j) => {
    const i = Math.min(N - 2, Math.floor(N * f))
    if (i < 0) return
    const p = at((SPOTS[i].p + SPOTS[i + 1].p) / 2 + AHEAD), a = PATH.getPointAt(p), t = PATH.getTangentAt(p)
    const side = j % 2 === 0 ? 1 : -1
    out.push({ x: a.x - t.z * side * 2.0, z: a.z + t.x * side * 2.0, yaw: Math.atan2(t.z * side, -t.x * side), path: false, t: p })
  })
  return out
})()
/** true on a bear's picnic blanket (or where it sits to finish a carrot), where no grass grows */
export function nearPicnic(x, z) {
  for (const b of BEARS) {
    if ((x - b.x) ** 2 + (z - b.z) ** 2 < 0.72 * 0.72) return true
    if (b.aside && (x - b.aside.x) ** 2 + (z - b.aside.z) ** 2 < 0.5 * 0.5) return true
  }
  for (const d of DUOS) if (d.aside && (x - d.aside.x) ** 2 + (z - d.aside.z) ** 2 < 0.6 * 0.6) return true   // where the fox and the bear sit down
  return false
}
/** the fox and the bear, who go about together (her and him). `lead`: they sit on the path facing her
 *  as she comes; when she walks up they stroll on ahead of her side by side, stop a few steps on and
 *  turn round to wait for her, and so on down the path, until at the last stop they sit down together
 *  in the flowers (at a chapter: off the path; among the "Coming up" flowers: beside the last one,
 *  the day being counted toward). `wander`: up and down and across
 *  the path early in the walk. */
export const DUOS = (() => {
  const out = [], at = (p) => THREE.MathUtils.clamp(p, 0, 0.99)
  const off = (p, lat) => { const a = PATH.getPointAt(at(p)), t = PATH.getTangentAt(at(p)); return { x: a.x - t.z * lat, z: a.z + t.x * lat } }
  const back = (p) => { const t = PATH.getTangentAt(at(p)); return Math.atan2(-t.x, -t.z) }      // facing back down the path, at her
  STAGES.forEach((p, k) => {
    if (STAGE_ANIMAL[k] !== 'duo') return
    const a = PATH.getPointAt(at(p)), stops = []
    if (COMING && k === STAGES.length - 1) {
      const gold = COMING.flowers[COMING.flowers.length - 1], gs = (COMING.flowers.length - 1) % 2 === 0 ? 1 : -1
      for (let q = p + 2.4 / LEN; q < gold.p - 1.6 / LEN; q += 2.4 / LEN) stops.push({ ...off(q, 0), face: back(q) })
      const end = off(gold.p + 0.5 / LEN, gs * 1.3)
      stops.push({ ...end, face: Math.atan2(gold.x - end.x, gold.z - end.z) })
    } else {
      // on the right half of the path (the captions are on the left), then off it to the right
      for (const m of [1.4, 3.9, 6.4]) stops.push({ ...off(p + m / LEN, 0.35), face: back(p + m / LEN) })
      const end = off(p + 8.6 / LEN, 1.7), look = PATH.getPointAt(at(p + 7.4 / LEN))
      stops.push({ ...end, face: Math.atan2(look.x - end.x, look.z - end.z) })
    }
    const end = stops[stops.length - 1]
    out.push({ type: 'lead', x: a.x, z: a.z, yaw: back(p), t: p, stops, aside: { x: end.x, z: end.z } })
  })
  // early on, "getting closer": out walking together, a little way past one of the memory flowers
  const i = Math.min(N - 1, Math.floor(N * 0.17) + 1)
  if (i >= 1) {
    const p = at(SPOTS[i].p + 1.8 / LEN), a = PATH.getPointAt(p)
    out.push({ type: 'wander', x: a.x, z: a.z, yaw: back(p), t: p })
  }
  return out
})()

const CLEAR = [...DUOS.filter((d) => d.aside).map((d) => ({ x: d.aside.x, z: d.aside.z, r: 1.0 })), ...BEARS.flatMap((b) => [...(b.path ? [] : [{ x: b.x, z: b.z, r: 1.0 }]), ...(b.aside ? [{ x: b.aside.x, z: b.aside.z, r: 0.85 }] : [])])]

/** how visible the "Coming up" card is at path position p: from just past the last memory to halfway down the row */
export function comingAt(p) {
  if (!COMING) return 0
  const a = SPOTS[N - 1].p + WINDOW * 1.1, b = COMING.from + (COMING.to - COMING.from) * 0.4
  if (p <= a || p >= b) return 0
  return THREE.MathUtils.smoothstep(Math.min((p - a) / ((b - a) * 0.25), (b - p) / ((b - a) * 0.3), 1), 0, 1)
}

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

// a little clearing where each animal waits, and a slightly wider way leading up to it, so she can
// see it over the flowers as she walks up
const STAGE_WAY = STAGES.map((p) => {
  const pts = []
  for (let d = -4.2; d <= 0.61; d += 0.3) pts.push(PATH.getPointAt(THREE.MathUtils.clamp(p + d / LEN, 0, 1)))
  return { at: PATH.getPointAt(THREE.MathUtils.clamp(p, 0, 1)), pts }
})
function nearStage(x, z) {
  for (const c of CLEAR) if ((x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) return true
  for (const w of STAGE_WAY) {
    const d2 = (x - w.at.x) ** 2 + (z - w.at.z) ** 2
    if (d2 > 25) continue
    if (d2 < 0.8 * 0.8) return true
    for (const q of w.pts) if ((x - q.x) ** 2 + (z - q.z) ** 2 < 0.45 * 0.45) return true
  }
  return false
}

/** true if (x, z) is too close to a memory flower (or where an animal waits) for other flowers to grow there */
export function nearMemory(x, z, r = 0.5) {
  for (const s of SPOTS) if ((s.x - x) ** 2 + (s.z - z) ** 2 < r * r) return true
  return nearStage(x, z)
}
