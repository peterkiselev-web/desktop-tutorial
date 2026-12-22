// The fox and the bear who go about together: her and him. Each pair walks side by side, the fox on
// the bear's right, and when they stop they sit down next to each other. Every so often they turn to
// look at each other (she looks up at him, he looks down at her) and a little heart floats up between
// them. Where they are and what they do is in DUOS (memory/layout.js):
//   lead    sitting on the path facing her as she comes; when she walks up they stroll on ahead of her,
//           stop a few steps on and turn round to wait for her, and at the last stop sit down together
//           in the flowers
//   wander  strolling up and down and across the path, stopping to sit now and then
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt, rng, PATH, distToPath } from '../world/terrain'
import { live } from '../store'
import { DUOS } from '../memory/layout'
import { Fox } from './Foxes'
import { Bear } from './Bears'

const FAR = 38
const GAP_B = 0.27, GAP_F = 0.3          // the bear's and the fox's distance from the middle of the pair...
const SNUG = 0.075                       // ...which each closes by this much when they sit together
const STROLL = 0.32                      // m/s
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

const HEART = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')
  g.shadowColor = 'rgba(255, 120, 160, 0.9)'; g.shadowBlur = 8
  g.fillStyle = '#ff5d8a'
  g.beginPath(); g.moveTo(32, 54)
  g.bezierCurveTo(6, 36, 8, 12, 22, 12); g.bezierCurveTo(28, 12, 32, 17, 32, 22)
  g.bezierCurveTo(32, 17, 36, 12, 42, 12); g.bezierCurveTo(56, 12, 58, 36, 32, 54)
  g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
})()

/** walk animal `a` toward its place beside the other (sx, sz), facing `yaw` once it's there */
function follow(a, sx, sz, yaw, dt) {
  const dx = sx - a.x, dz = sz - a.z, d = Math.hypot(dx, dz)
  const step = Math.min(d, Math.min(0.12 + d * 3, 1.3) * dt)
  if (d > 1e-5) { a.x += (dx / d) * step; a.z += (dz / d) * step }
  a.speed += (step / Math.max(dt, 1e-3) - a.speed) * Math.min(1, dt * 6)
  const want = d > 0.15 ? Math.atan2(dx, dz) : yaw
  a.yaw += THREE.MathUtils.clamp(wrap(want - a.yaw), -dt * 2.5, dt * 2.5)
}

function Duo({ spot, seed }) {
  const R = useMemo(() => rng(seed * 97 + 3), [seed])
  const bear = useMemo(() => ({ x: spot.x, z: spot.z, yaw: spot.yaw, speed: 0, sit: 1, headYaw: 0, headPitch: 0 }), [spot])
  const fox = useMemo(() => ({ x: spot.x, z: spot.z, yaw: spot.yaw, speed: 0, sit: 1, headYaw: 0, headPitch: 0 }), [spot])
  const st = useMemo(() => ({ x: spot.x, z: spot.z, yaw: spot.yaw, speed: 0, state: 'sit', timer: 2, route: [], after: '',
    face: 0, wp: 0, love: 0, look: 0, glance: 4, heart: 9, sat: 0, snapped: false, dirty: true }), [spot])
  const heart = useRef(), mat = useRef()
  if (import.meta.env.DEV) (window.__duos ||= {})[seed] = { st, bear, fox }   // for checking while developing

  const snap = () => {
    const nx = Math.cos(st.yaw), nz = -Math.sin(st.yaw)
    Object.assign(bear, { x: st.x - nx * GAP_B, z: st.z - nz * GAP_B, yaw: st.yaw, speed: 0 })
    Object.assign(fox, { x: st.x + nx * GAP_F, z: st.z + nz * GAP_F, yaw: st.yaw, speed: 0 })
  }
  const reset = () => {
    Object.assign(st, { x: spot.x, z: spot.z, yaw: spot.yaw, speed: 0, state: 'sit', timer: 2 + R() * 2, route: [], wp: 0, love: 0, heart: 9, sat: 0 })
    snap()
  }
  const go = (route, after) => { st.route = route.map((p) => ({ ...p })); st.after = after; st.state = 'rise'; st.timer = 0.5; st.love = 0 }
  // somewhere to stroll to: mostly a little further along the path from where she'll come, and off
  // it to the right (away from the captions) while she's close
  const wanderGoal = (near) => {
    const q = THREE.MathUtils.clamp(spot.t + (R() * 3.5 - 1) / PATH.getLength(), 0, 1)
    const p = PATH.getPointAt(q), t = PATH.getTangentAt(q), lat = near < 4 ? 0.9 + R() * 0.7 : (R() - 0.5) * 1.8
    return { x: p.x - t.z * lat, z: p.z + t.x * lat }
  }

  useFrame(({ camera }, dtRaw) => {
    if (!st.snapped) { snap(); st.snapped = true }
    const d2 = (camera.position.x - st.x) ** 2 + (camera.position.z - st.z) ** 2
    if (d2 > FAR * FAR) {
      // out of sight: back to the beginning, ready for the next time she comes
      if (st.dirty) { reset(); st.dirty = false }
      if (heart.current) heart.current.visible = false
      return
    }
    st.dirty = true
    const dt = Math.min(dtRaw, 0.05), t = live.time, near = Math.sqrt(d2)
    st.timer -= dt

    // she's coming: on to the next stop (the first time only once she's close; after that, whenever
    // she catches up, so they keep a few steps ahead of her)
    if (spot.type === 'lead' && (st.state === 'sit' || st.state === 'turn') && st.wp < spot.stops.length && near < (st.wp ? 4.0 : 2.95)) {
      const next = spot.stops[st.wp++]
      st.face = next.face
      go([next], 'face')
    }
    if (spot.type === 'wander' && st.state !== 'walk' && st.state !== 'rise' && near < 2.3 && distToPath(st.x, st.z) < 0.9) {
      // in her way: step off the path together, to the right
      const tt = PATH.getTangentAt(THREE.MathUtils.clamp(spot.t, 0, 1))
      go([{ x: st.x - tt.z * 1.3, z: st.z + tt.x * 1.3 }], 'stand')
    }

    let sit = 0
    if (st.state === 'sit') {
      sit = 1
      st.sat += dt
      // now and then they turn to each other, and a heart floats up
      if (st.timer < 0) {
        if (st.love) { st.love = 0; st.timer = 2.5 + R() * 3.5; st.look = (R() - 0.5) * 0.9 }
        else { st.love = 1; st.timer = 2.8; st.heart = 0 }
      }
      if (spot.type === 'wander' && st.sat > 12 && !st.love) go([wanderGoal(near)], 'stand')
    } else if (st.state === 'stand') {
      if (R() < dt * 0.6) st.look = (R() - 0.5) * 1.0
      if (st.timer < 0) {
        // sit down, turned to watch her come; or stroll on
        if (R() < 0.55) { st.face = Math.atan2(camera.position.x - st.x, camera.position.z - st.z); st.state = 'turn' }
        else go([wanderGoal(near)], 'stand')
      }
    } else if (st.state === 'rise') {
      if (st.timer < 0) { st.state = 'walk'; st.glance = 2 + R() * 2 }
    } else if (st.state === 'walk') {
      const g = st.route[0]
      const want = Math.atan2(g.x - st.x, g.z - st.z), d = wrap(want - st.yaw)
      const turn = 1.6 + 1.6 * Math.max(0, 1 - st.speed / 0.25)          // round quickly on the spot, gently on the move
      st.yaw += THREE.MathUtils.clamp(d, -dt * turn, dt * turn)
      const left = Math.hypot(g.x - st.x, g.z - st.z)
      const pace = spot.type === 'lead' && near < 3.2 ? 0.62 : STROLL      // a little quicker if she's catching up
      const target = Math.abs(d) > 1.0 ? 0.05 : pace * Math.min(1, left / 0.5 + 0.35)
      st.speed += (target - st.speed) * Math.min(1, dt * 2.5)
      st.x += Math.sin(st.yaw) * st.speed * dt
      st.z += Math.cos(st.yaw) * st.speed * dt
      // a glance at each other on the way
      st.glance -= dt
      if (st.glance < 0) { st.love = st.love ? 0 : 0.6; st.glance = st.love ? 1.2 : 3 + R() * 3 }
      if (left < 0.1) {
        st.route.shift()
        if (!st.route.length) {
          st.speed = 0; st.love = 0
          if (st.after === 'face') { st.state = 'turn' }
          else { st.state = 'stand'; st.timer = 1.5 + R() * 2 }
        }
      }
    } else if (st.state === 'turn') {
      const d = wrap(st.face - st.yaw)
      st.yaw += THREE.MathUtils.clamp(d, -dt * 1.2, dt * 1.2)
      if (Math.abs(d) < 0.05) { st.state = 'sit'; st.timer = 1.2 + R(); st.sat = 0 }
    }

    // each animal keeps its place beside the other; sitting close, they lean in when they look
    const love = st.love
    const nx = Math.cos(st.yaw), nz = -Math.sin(st.yaw), fx = Math.sin(st.yaw), fz = Math.cos(st.yaw)
    const play = st.state === 'walk' ? Math.sin(t * 0.6 + seed) * 0.07 : 0      // she runs a little ahead, then falls back
    const gb = GAP_B - sit * SNUG, gf = GAP_F - sit * SNUG
    follow(bear, st.x - nx * gb, st.z - nz * gb, st.yaw + love * sit * 0.22, dt)
    follow(fox, st.x + nx * gf + fx * play, st.z + nz * gf + fz * play, st.yaw - love * sit * 0.22, dt)
    bear.sit = sit; fox.sit = sit
    const ahead = st.state === 'walk' ? 0.25 : 1
    bear.headYaw = love ? 0.55 : st.look * ahead
    fox.headYaw = love ? -0.6 : st.look * ahead
    bear.headPitch = love ? 0.2 : sit ? -0.08 : 0.12
    fox.headPitch = love ? -0.3 : sit ? -0.05 : 0.08

    // the heart, rising between them
    if (heart.current) {
      st.heart += dt
      const k = st.heart / 2.6
      heart.current.visible = k < 1
      if (k < 1) {
        const mx = (bear.x + fox.x) / 2, mz = (bear.z + fox.z) / 2
        heart.current.position.set(mx, heightAt(mx, mz) + 0.8 + k * 0.42, mz)
        heart.current.scale.setScalar(0.18 * (0.75 + 0.25 * Math.min(1, k * 5)) * (1 + Math.sin(t * 7) * 0.05))
        mat.current.opacity = Math.min(1, k * 6) * Math.min(1, (1 - k) * 2.2)
      }
    }
  })

  return (
    <>
      <Bear seed={seed} drive={bear} />
      <Fox seed={seed} drive={fox} />
      <sprite ref={heart} visible={false}>
        <spriteMaterial ref={mat} map={HEART} transparent depthWrite={false} />
      </sprite>
    </>
  )
}

// seeds that are multiples of 12 give the brown bear and the red fox every time
export default function Duos() {
  return DUOS.map((d, i) => <Duo key={i} spot={d} seed={60 + 12 * i} />)
}
