// Hamsters along the edges of the path: round, soft and busy. They scurry in short bursts, stop to
// sniff, sit up on their back feet to look around, wash their faces with their front paws, and
// nibble at seeds until their cheeks puff out (the cheeks go down again slowly).
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt, rng, PATH, distToPath } from '../world/terrain'
import { live } from '../store'
import { STAGES, STAGE_ANIMAL } from '../memory/layout'

const SPHERE = new THREE.SphereGeometry(1, 16, 12)
const COATS = [
  { fur: '#e3a35e', light: '#fff8ef' },   // golden
  { fur: '#a39b93', light: '#fbf8f4' },   // grey and white
  { fur: '#efd6ac', light: '#fffaf2' },   // cream
  { fur: '#c9874c', light: '#fdf1e2' },   // cinnamon
]
const PINK = '#f0a3ad'
const FAR = 26
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

function Hamster({ seed, t0, stage, off = 0 }) {
  const R = useMemo(() => rng(seed * 97 + 3), [seed])
  const coat = COATS[seed % COATS.length]
  const r = useRef({})
  const ref = (k) => (o) => (r.current[k] = o)
  const st = useMemo(() => {
    const at = stage ?? t0
    const p = PATH.getPointAt(at), tan = PATH.getTangentAt(at)
    const side = stage !== undefined ? off : (seed % 2 ? 1 : -1) * (0.35 + R() * 0.9)
    const fwd = stage !== undefined ? Math.abs(off) * 0.5 : 0
    const x = p.x - tan.z * side + tan.x * fwd, z = p.z + tan.x * side + tan.z * fwd
    // a hamster on a stage sits on the path facing back the way she comes
    const spot = stage !== undefined ? { x, z, yaw: Math.atan2(-tan.x, -tan.z) + (R() - 0.5) * 0.6, tan } : null
    return {
      x, z, yaw: spot ? spot.yaw : R() * Math.PI * 2, state: spot ? 'stand' : 'idle', timer: R() * 2, t0: at, spot, staged: !!spot, dash: false,
      goal: new THREE.Vector2(x, z), home: new THREE.Vector2(x, z), phase: 0, speed: 0,
      stand: 0, standT: 0, headYaw: 0, headYawT: 0, nod: 0, nodT: 0, cheeks: 1 + R() * 0.2, wash: 0, scale: spot ? 2.2 + R() * 0.3 : 1.7 + R() * 0.35,
    }
  }, [seed, t0, R])

  const pickGoal = () => {
    // a short dash, staying near home and close to the path where she can see them
    for (let k = 0; k < 6; k++) {
      const a = st.yaw + (R() - 0.5) * 2.6, d = 0.3 + R() * 1.0
      let gx = st.x + Math.sin(a) * d, gz = st.z + Math.cos(a) * d
      if (Math.hypot(gx - st.home.x, gz - st.home.y) > 2.2) { gx = st.home.x + (R() - 0.5); gz = st.home.y + (R() - 0.5) }
      if (distToPath(gx, gz) < 2.2) { st.goal.set(gx, gz); return }
    }
    st.goal.set(st.home.x, st.home.y)
  }

  useFrame(({ camera }, dtRaw) => {
    const o = r.current
    if (!o.root) return
    const d2 = (camera.position.x - st.x) ** 2 + (camera.position.z - st.z) ** 2
    const vis = d2 < FAR * FAR
    o.root.visible = vis
    // out of sight, a stage hamster goes back to its place on the path
    if (!vis && st.spot && !st.staged) { st.x = st.spot.x; st.z = st.spot.z; st.yaw = st.spot.yaw; st.state = 'stand'; st.staged = true; st.dash = false; st.speed = 0 }
    if (!vis) return
    const dt = Math.min(dtRaw, 0.05), t = live.time
    st.timer -= dt
    let moving = 0, sniff = 0
    // she's close: scurry off the path into the flowers
    if (st.staged && d2 < 2.0 * 2.0) {
      const sd = (st.x - st.spot.x) * -st.spot.tan.z + (st.z - st.spot.z) * st.spot.tan.x >= 0 ? 1 : -1   // the side it is already on
      const d = 1.5 + R() * 0.8, f = R() * 0.8, tan = st.spot.tan
      st.goal.set(st.x - tan.z * sd * d + tan.x * f, st.z + tan.x * sd * d + tan.z * f)
      st.home.copy(st.goal)
      st.staged = false; st.dash = true; st.state = 'scurry'; st.timer = 4
    }

    if (st.state === 'scurry') {
      const want = Math.atan2(st.goal.x - st.x, st.goal.y - st.z)
      const d = wrap(want - st.yaw)
      st.yaw += THREE.MathUtils.clamp(d, -dt * 7, dt * 7)
      const left = Math.hypot(st.goal.x - st.x, st.goal.y - st.z)
      const target = Math.abs(d) > 0.9 ? 0.1 : (st.dash ? 1.15 : 0.72) * Math.min(1, left / 0.25 + 0.3)
      st.speed += (target - st.speed) * Math.min(1, dt * 8)
      st.x += Math.sin(st.yaw) * st.speed * dt
      st.z += Math.cos(st.yaw) * st.speed * dt
      st.standT = 0; st.nodT = 0.05; st.headYawT = 0
      moving = 1
      if (left < 0.06 || st.timer < 0) { st.state = 'idle'; st.timer = 0.3 + R() * 1.3; st.dash = false }
    } else {
      st.speed = Math.max(0, st.speed - dt * 4)
      if (st.timer < 0) {
        const roll = st.staged ? 0.45 + R() * 0.55 : R()   // on the path they stay put: sit up, wash, nibble, sniff
        if (roll < 0.45) { pickGoal(); st.state = 'scurry'; st.timer = 4 }
        else if (roll < 0.65) { st.state = 'stand'; st.timer = 1.5 + R() * 2.2; st.headYawT = (R() - 0.5) * 1.4 }
        else if (roll < 0.78) { st.state = 'wash'; st.timer = 2 + R() * 1.5 }
        else if (roll < 0.92) { st.state = 'nibble'; st.timer = 2 + R() * 2.5 }
        else { st.state = 'idle'; st.timer = 0.6 + R() * 1.4; st.headYawT = (R() - 0.5) * 1.2 }
      }
      st.standT = st.state === 'stand' || st.state === 'wash' ? 1 : 0
      st.nodT = st.state === 'nibble' ? 0.32 + Math.sin(t * 9) * 0.06 : st.state === 'wash' ? 0.22 : 0
      if (st.state === 'stand' && R() < dt * 0.9) st.headYawT = (R() - 0.5) * 1.5
      if (st.state === 'nibble') st.cheeks = Math.min(1.55, st.cheeks + dt * 0.18)   // stuffing them
      sniff = st.state === 'idle' || st.state === 'stand' ? 1 : 0
    }
    st.cheeks = Math.max(1, st.cheeks - dt * 0.012)
    st.stand += (st.standT - st.stand) * Math.min(1, dt * 5)
    st.headYaw += (st.headYawT - st.headYaw) * Math.min(1, dt * 5)
    st.nod += (st.nodT - st.nod) * Math.min(1, dt * 6)
    st.wash += ((st.state === 'wash' ? 1 : 0) - st.wash) * Math.min(1, dt * 5)

    st.phase += dt * st.speed * 55
    const step = Math.sin(st.phase) * Math.min(1, st.speed * 4)
    o.root.position.set(st.x, heightAt(st.x, st.z) + Math.abs(step) * 0.006, st.z)
    o.root.rotation.y = st.yaw
    o.body.rotation.set(-st.stand * 1.0, 0, step * 0.07)
    o.head.rotation.set(st.nod + st.stand * 0.75 - st.wash * 0.12, st.headYaw, 0)
    o.nose.position.y = sniff ? Math.sin(t * 34 + seed) * 0.0022 : 0
    const cs = st.cheeks
    o.cheekL.scale.set(0.03 * cs, 0.027 * cs, 0.027 * cs)
    o.cheekR.scale.set(0.03 * cs, 0.027 * cs, 0.027 * cs)
    // front paws: patter while running, tucked while sitting up, rubbing the face while washing
    const rub = Math.sin(t * 14) * 0.35 * st.wash
    o.pawL.rotation.x = step * 0.9 - st.stand * 0.5 - st.wash * 1.3 + rub
    o.pawR.rotation.x = -step * 0.9 - st.stand * 0.5 - st.wash * 1.3 - rub
  })

  const M = useMemo(() => ({
    fur: new THREE.MeshStandardMaterial({ color: coat.fur, roughness: 0.95 }),
    light: new THREE.MeshStandardMaterial({ color: coat.light, roughness: 0.95 }),
    pink: new THREE.MeshStandardMaterial({ color: PINK, roughness: 0.6 }),
    eye: new THREE.MeshStandardMaterial({ color: '#0b0705', roughness: 0.1, metalness: 0.1 }),
    glint: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  }), [coat])
  const S = ({ shadow, ...p }) => <mesh geometry={SPHERE} castShadow={!!shadow} {...p} />

  return (
    <group ref={ref('root')} scale={st.scale}>
      {/* the body turns about its back end, so sitting up lifts the front */}
      <group ref={ref('body')} position={[0, 0.008, -0.05]}>
        <S shadow material={M.fur} position={[0, 0.055, 0.06]} scale={[0.07, 0.062, 0.085]} />
        <S material={M.light} position={[0, 0.04, 0.09]} scale={[0.058, 0.05, 0.068]} />
        {[1, -1].map((s) => <S key={s} material={M.pink} position={[s * 0.042, 0.004, 0.04]} scale={[0.017, 0.009, 0.026]} />)}
        <S material={M.pink} position={[0, 0.035, -0.022]} scale={0.009} />
        <group ref={ref('pawL')} position={[0.022, 0.03, 0.135]}><S material={M.pink} position={[0, -0.018, 0.006]} scale={[0.012, 0.012, 0.014]} /></group>
        <group ref={ref('pawR')} position={[-0.022, 0.03, 0.135]}><S material={M.pink} position={[0, -0.018, 0.006]} scale={[0.012, 0.012, 0.014]} /></group>
        <group ref={ref('head')} position={[0, 0.07, 0.11]}>
          <S shadow material={M.fur} position={[0, 0.005, 0.02]} scale={[0.06, 0.056, 0.054]} />
          <S material={M.light} position={[0, -0.012, 0.048]} scale={[0.046, 0.038, 0.034]} />
          <mesh ref={ref('cheekL')} geometry={SPHERE} material={M.light} position={[0.04, -0.015, 0.038]} scale={[0.03, 0.027, 0.027]} />
          <mesh ref={ref('cheekR')} geometry={SPHERE} material={M.light} position={[-0.04, -0.015, 0.038]} scale={[0.03, 0.027, 0.027]} />
          <group ref={ref('nose')}><S material={M.pink} position={[0, 0.002, 0.08]} scale={[0.008, 0.006, 0.006]} /></group>
          {[1, -1].map((s) => (
            <group key={s} position={[s * 0.031, 0.018, 0.057]}>
              <S material={M.eye} scale={0.0105} />
              <mesh geometry={SPHERE} material={M.glint} position={[s * 0.002, 0.004, 0.008]} scale={0.003} />
            </group>
          ))}
          {[1, -1].map((s) => (
            <group key={s} position={[s * 0.036, 0.052, 0.008]}>
              <S material={M.fur} scale={[0.018, 0.02, 0.009]} />
              <S material={M.pink} position={[0, 0, 0.005]} scale={[0.011, 0.013, 0.005]} />
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}

// a pair of hamsters at their stages along the path (and among the "Coming up" flowers); `count` more wander
export default function Hamsters({ count = 8 }) {
  const stages = STAGES.filter((_, k) => STAGE_ANIMAL[k] === 'hamsters')
  return (
    <>
      {stages.flatMap((p, k) => [-0.2, 0.2].map((off, j) => <Hamster key={`s${k}${j}`} seed={30 + k * 2 + j} stage={p} off={off} />))}
      {Array.from({ length: count }, (_, i) => <Hamster key={i} seed={i + 1} t0={0.05 + ((i + 0.3) / count) * 0.88} />)}
    </>
  )
}
