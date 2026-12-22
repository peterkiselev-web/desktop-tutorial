// Little foxes wandering through the flowers, built like the rabbits from soft rounded parts on
// nested pivots. Each one trots from place to place (diagonal legs together, tail out behind), stops
// to look around or sniff, sits for a while, and now and then crouches and pounces nose-first into
// the flowers the way foxes hunt mice.
// `Fox` with `drive` is the fox who walks with the bear (Duos.jsx): it goes where it is told.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt, rng, PATH, distToPath } from '../world/terrain'
import { live } from '../store'
import { STAGES, STAGE_ANIMAL } from '../memory/layout'

const SPHERE = new THREE.SphereGeometry(1, 18, 14)
const CONE = new THREE.ConeGeometry(1, 1, 16)
const COATS = [
  { fur: '#e2772f', light: '#fff4e6', dark: '#2b1d17' },   // red fox
  { fur: '#dc8b48', light: '#fff7ec', dark: '#3a2a22' },   // golden
  { fur: '#cc632a', light: '#fbefe2', dark: '#241812' },   // deep red
]
const PETAL = new THREE.MeshStandardMaterial({ color: '#ff8fbf', roughness: 0.7 })
const PISTIL = new THREE.MeshStandardMaterial({ color: '#ffd45a', roughness: 0.6 })
const FAR = 34                           // beyond this (m) from the camera a fox is hidden and rests
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const ease = (k) => k * k * (3 - 2 * k)

export function Fox({ seed, t0, stage, drive }) {
  const R = useMemo(() => rng(seed * 53 + 11), [seed])
  const coat = COATS[seed % COATS.length]
  const r = useRef({})
  const ref = (k) => (o) => (r.current[k] = o)
  const st = useMemo(() => {
    const at = stage ?? t0 ?? 0.5
    const p = PATH.getPointAt(at), tan = PATH.getTangentAt(at)
    const side = stage !== undefined ? (R() - 0.5) * 0.1 : (seed % 2 ? 1 : -1) * (1.3 + R() * 2.2)
    const x = p.x - tan.z * side, z = p.z + tan.x * side
    // a fox on a stage sits in the middle of the path facing back the way she comes
    const spot = stage !== undefined ? { x, z, yaw: Math.atan2(-tan.x, -tan.z) + (R() - 0.5) * 0.4, side: tan } : null
    const o = {
      x, z, yaw: spot ? spot.yaw : R() * Math.PI * 2, state: spot ? 'stage' : 'stand', timer: 0.5 + R() * 3, t0: at, spot, run: false,
      goal: new THREE.Vector2(x, z), home: new THREE.Vector2(x, z), from: new THREE.Vector2(), to: new THREE.Vector2(),
      phase: R() * 6, speed: 0, gait: 0.5 + R() * 0.12, headYaw: 0, headYawT: 0, headPitch: 0, headPitchT: 0,
      sit: 0, sitT: 0, crouch: 0, lift: 0, pitch: 0, ear: 0, earT: 0, scale: spot ? 1.25 + R() * 0.12 : 1.05 + R() * 0.25,
    }
    // walking with a bear (see Duos): it goes where the pair takes it
    if (drive) Object.assign(o, { x: drive.x, z: drive.z, yaw: drive.yaw, scale: 1.32 })
    return o
  }, [seed, t0, R, drive])

  const pickGoal = () => {
    let gx, gz
    if (R() < 0.45) {
      // across or along the path, where she'll see it
      const p = PATH.getPointAt(THREE.MathUtils.clamp(st.t0 + (R() - 0.5) * 0.05, 0, 1)), tan = PATH.getTangentAt(THREE.MathUtils.clamp(st.t0, 0, 1))
      const side = (R() < 0.5 ? 1 : -1) * (0.3 + R() * 2.4)
      gx = p.x - tan.z * side; gz = p.z + tan.x * side
    } else {
      const a = R() * Math.PI * 2, d = 1.2 + R() * 3.5
      gx = st.home.x + Math.cos(a) * d; gz = st.home.y + Math.sin(a) * d
      if (distToPath(gx, gz) > 5.5) { gx = st.home.x; gz = st.home.y }
    }
    st.goal.set(gx, gz)
  }

  useFrame(({ camera }, dtRaw) => {
    const o = r.current
    if (!o.root) return
    const d2 = (camera.position.x - st.x) ** 2 + (camera.position.z - st.z) ** 2
    const vis = d2 < FAR * FAR
    o.root.visible = vis
    // out of sight, a stage fox goes back to its place on the path, ready for the next time she comes
    if (!vis && st.spot && st.state !== 'stage') { st.x = st.spot.x; st.z = st.spot.z; st.yaw = st.spot.yaw; st.state = 'stage'; st.run = false; st.speed = 0 }
    if (!vis) return
    const dt = Math.min(dtRaw, 0.05), t = live.time
    st.timer -= dt
    let moving = 0

    if (drive) {
      st.x = drive.x; st.z = drive.z; st.yaw = drive.yaw; st.speed = drive.speed
      st.sitT = drive.sit; st.headYawT = drive.headYaw; st.headPitchT = drive.headPitch
      moving = st.speed > 0.04 ? 1 : 0
    } else if (st.state === 'stage') {
      // sitting on the path, watching her come; when she gets close it bolts into the flowers
      st.sitT = 1; st.headPitchT = -0.05
      if (st.timer < 0) { st.headYawT = R() < 0.5 ? 0 : (R() - 0.5) * 1.3; st.timer = 1 + R() * 2 }
      st.speed = 0
      if (d2 < 2.4 * 2.4) {
        const sd = R() < 0.5 ? 1 : -1, d = 2.4 + R() * 1.6, f = (R() - 0.2) * 1.6, tan = st.spot.side
        st.goal.set(st.x - tan.z * sd * d + tan.x * f, st.z + tan.x * sd * d + tan.z * f)
        st.home.copy(st.goal)
        st.state = 'walk'; st.run = true; st.timer = 5
      }
    } else if (st.state === 'stand' || st.state === 'look' || st.state === 'sniff' || st.state === 'sit') {
      if (st.timer < 0) {
        const was = st.state, roll = R()
        if (was === 'sniff' && roll < 0.45) { st.state = 'crouch'; st.timer = 0.7 + R() * 0.5 }       // something rustled: pounce
        else if (roll < 0.5) { pickGoal(); st.state = 'walk'; st.timer = 12 }
        else if (roll < 0.68) { st.state = 'look'; st.headYawT = (R() - 0.5) * 1.8; st.timer = 1.2 + R() * 2 }
        else if (roll < 0.85) { st.state = 'sniff'; st.timer = 1.2 + R() * 1.8 }
        else { st.state = 'sit'; st.timer = 3 + R() * 4 }
      }
      st.sitT = st.state === 'sit' ? 1 : 0
      st.headPitchT = st.state === 'sniff' ? 0.55 : st.state === 'sit' ? -0.12 : 0
      if (st.state === 'sit' && R() < dt * 0.5) st.headYawT = (R() - 0.5) * 1.4
      if (st.state !== 'look' && st.state !== 'sit') st.headYawT *= 0.97
      st.speed = Math.max(0, st.speed - dt * 2)
    } else if (st.state === 'walk') {
      const want = Math.atan2(st.goal.x - st.x, st.goal.y - st.z)
      const d = wrap(want - st.yaw)
      st.yaw += THREE.MathUtils.clamp(d, -dt * (st.run ? 7 : 2.6), dt * (st.run ? 7 : 2.6))
      const left = Math.hypot(st.goal.x - st.x, st.goal.y - st.z)
      const target = Math.abs(d) > 1.2 ? (st.run ? 0.5 : 0.12) : (st.run ? 1.7 : st.gait) * Math.min(1, left / 0.6 + 0.25)
      st.speed += (target - st.speed) * Math.min(1, dt * 3)
      st.x += Math.sin(st.yaw) * st.speed * dt
      st.z += Math.cos(st.yaw) * st.speed * dt
      st.headYawT = THREE.MathUtils.clamp(d * 0.5, -0.5, 0.5)
      st.headPitchT = 0.08
      st.sitT = 0
      moving = 1
      if (left < 0.25 || st.timer < 0) {
        st.state = 'stand'; st.timer = 0.8 + R() * 2.5; st.run = false
        st.home.set(THREE.MathUtils.lerp(st.home.x, st.x, 0.3), THREE.MathUtils.lerp(st.home.y, st.z, 0.3))
      }
    } else if (st.state === 'crouch') {
      // low and still, ears forward, tail up, then spring
      st.crouch = Math.min(1, st.crouch + dt * 3)
      st.headPitchT = 0.35; st.headYawT = 0
      if (st.timer < 0) {
        st.state = 'leap'; st.timer = 0.75
        st.from.set(st.x, st.z)
        st.to.set(st.x + Math.sin(st.yaw) * 0.85, st.z + Math.cos(st.yaw) * 0.85)
      }
    } else if (st.state === 'leap') {
      const k = 1 - Math.max(0, st.timer) / 0.75, e = ease(k)
      st.x = THREE.MathUtils.lerp(st.from.x, st.to.x, e)
      st.z = THREE.MathUtils.lerp(st.from.y, st.to.y, e)
      st.lift = Math.sin(Math.PI * k) * 0.42
      st.pitch = THREE.MathUtils.lerp(-0.55, 0.6, k)         // up and over, landing nose-first
      st.crouch = Math.max(0, st.crouch - dt * 5)
      if (st.timer < 0) { st.state = 'sniff'; st.timer = 1.5 + R(); st.lift = 0; st.pitch = 0.2 }
    }
    if (st.state !== 'leap') { st.pitch *= 1 - Math.min(1, dt * 5); st.lift = 0 }
    if (st.state !== 'crouch' && st.state !== 'leap') st.crouch = Math.max(0, st.crouch - dt * 3)

    st.sit += (st.sitT - st.sit) * Math.min(1, dt * 3)
    st.headYaw += (st.headYawT - st.headYaw) * Math.min(1, dt * 3)
    st.headPitch += (st.headPitchT - st.headPitch) * Math.min(1, dt * 4)
    if (R() < dt * 0.5) st.earT = (R() - 0.5) * 0.6
    st.earT *= 0.99
    st.ear += (st.earT - st.ear) * Math.min(1, dt * 6)

    // the trot: diagonal legs swing together, the body bobs twice a stride
    st.phase += dt * st.speed * 15
    const swing = Math.sin(st.phase) * 0.62 * Math.min(1, st.speed * 3)
    const bob = Math.abs(Math.cos(st.phase)) * 0.012 * Math.min(1, st.speed * 3)
    const sit = st.sit, cr = st.crouch

    o.root.position.set(st.x, heightAt(st.x, st.z) + st.lift + bob, st.z)
    o.root.rotation.y = st.yaw
    o.hips.position.y = 0.22 - sit * 0.1 - cr * 0.06
    o.hips.rotation.x = -sit * 0.62 + st.pitch + cr * 0.05
    o.legFL.rotation.x = swing + sit * 0.62 - cr * 0.3
    o.legBR.rotation.x = swing - sit * 0.3 + cr * 0.5
    o.legFR.rotation.x = -swing + sit * 0.62 - cr * 0.3
    o.legBL.rotation.x = -swing - sit * 0.3 + cr * 0.5
    o.head.rotation.set(st.headPitch + Math.sin(st.phase * 2) * 0.03 * moving + sit * 0.55 - st.pitch * 0.3, st.headYaw, 0)   // keep looking ahead when the body tips
    o.earL.rotation.set(-0.1 + st.ear - cr * 0.25, 0, -0.28)
    o.earR.rotation.set(-0.1 - st.ear * 0.7 - cr * 0.25, 0, 0.28)
    // tail: out behind while trotting, swishing slowly when still, held high when about to pounce
    o.tail.rotation.set(-0.25 + moving * 0.3 + cr * 0.6 + sit * 0.5, Math.sin(t * (moving ? 3.2 : 1.1) + seed) * (moving ? 0.18 : 0.38), 0)
  })

  const M = useMemo(() => ({
    fur: new THREE.MeshStandardMaterial({ color: coat.fur, roughness: 0.92 }),
    light: new THREE.MeshStandardMaterial({ color: coat.light, roughness: 0.95 }),
    dark: new THREE.MeshStandardMaterial({ color: coat.dark, roughness: 0.8 }),
    eye: new THREE.MeshStandardMaterial({ color: '#0e0906', roughness: 0.12, metalness: 0.1 }),
    glint: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  }), [coat])
  const S = ({ shadow, ...p }) => <mesh geometry={SPHERE} castShadow={!!shadow} {...p} />
  const C = (p) => <mesh geometry={CONE} {...p} />
  const leg = (front) => (
    <>
      <S material={M.fur} position={[0, front ? -0.07 : -0.05, 0]} scale={front ? [0.028, 0.075, 0.03] : [0.042, 0.08, 0.052]} />
      <S material={M.dark} position={[0, -0.155, front ? 0.004 : -0.004]} scale={[0.022, 0.06, 0.024]} />
      <S material={M.dark} position={[0, -0.205, 0.016]} scale={[0.026, 0.016, 0.034]} />
    </>
  )

  return (
    <group ref={ref('root')} scale={st.scale}>
      {/* everything turns about the hips: sitting tips the body up, a pounce tips it over */}
      <group ref={ref('hips')} position={[0, 0.22, -0.11]}>
        <S shadow material={M.fur} position={[0, 0.04, 0.11]} scale={[0.1, 0.1, 0.19]} />
        <S material={M.light} position={[0, -0.01, 0.13]} scale={[0.07, 0.06, 0.14]} />
        <S material={M.light} position={[0, 0.03, 0.25]} scale={[0.075, 0.085, 0.07]} />
        <S material={M.fur} position={[0, 0.1, 0.26]} scale={[0.075, 0.09, 0.07]} />
        <group ref={ref('legFL')} position={[0.055, 0.0, 0.22]}>{leg(true)}</group>
        <group ref={ref('legFR')} position={[-0.055, 0.0, 0.22]}>{leg(true)}</group>
        <group ref={ref('legBL')} position={[0.06, 0.0, 0.0]}>{leg(false)}</group>
        <group ref={ref('legBR')} position={[-0.06, 0.0, 0.0]}>{leg(false)}</group>
        {/* a big soft tail with a white tip */}
        <group ref={ref('tail')} position={[0, 0.06, -0.05]}>
          <S material={M.fur} position={[0, 0, -0.1]} scale={[0.05, 0.055, 0.1]} />
          <S shadow material={M.fur} position={[0, -0.005, -0.22]} scale={[0.075, 0.078, 0.12]} />
          <S material={M.light} position={[0, -0.008, -0.335]} scale={[0.052, 0.054, 0.062]} />
        </group>
        {/* head: big, round, with a pointed muzzle and tall ears */}
        <group ref={ref('head')} position={[0, 0.18, 0.31]}>
          <S shadow material={M.fur} position={[0, 0.04, 0.02]} scale={[0.11, 0.095, 0.1]} />
          <S material={M.light} position={[0.05, -0.022, 0.056]} scale={[0.046, 0.034, 0.046]} />
          <S material={M.light} position={[-0.05, -0.022, 0.056]} scale={[0.046, 0.034, 0.046]} />
          <S material={M.light} position={[0, -0.006, 0.1]} scale={[0.042, 0.035, 0.075]} />
          <S material={M.fur} position={[0, 0.013, 0.088]} scale={[0.036, 0.026, 0.062]} />
          <S material={M.dark} position={[0, 0.006, 0.172]} scale={[0.017, 0.013, 0.013]} />
          {[1, -1].map((s) => (
            <group key={s} position={[s * 0.05, 0.056, 0.1]}>
              <S material={M.eye} scale={[0.024, 0.027, 0.02]} />
              <mesh geometry={SPHERE} material={M.glint} position={[s * 0.006, 0.01, 0.016]} scale={0.0065} />
            </group>
          ))}
          {/* the fox who walks with the bear (her) wears a little flower by her ear */}
          {drive && (
            <group position={[0.08, 0.1, 0.05]} rotation={[-0.4, 0.5, -0.3]} scale={1.7}>
              {[0, 1, 2, 3, 4].map((j) => (
                <mesh key={j} geometry={SPHERE} material={PETAL} position={[Math.cos((j / 5) * Math.PI * 2) * 0.017, Math.sin((j / 5) * Math.PI * 2) * 0.017, 0]} scale={[0.013, 0.013, 0.006]} />
              ))}
              <mesh geometry={SPHERE} material={PISTIL} position={[0, 0, 0.004]} scale={0.009} />
            </group>
          )}
          {[[1, 'earL'], [-1, 'earR']].map(([s, k]) => (
            <group key={k} position={[s * 0.056, 0.11, 0.0]}>
              <group ref={ref(k)}>
                <C material={M.fur} position={[0, 0.055, 0]} scale={[0.046, 0.115, 0.028]} />
                <C material={M.light} position={[0, 0.045, 0.012]} scale={[0.028, 0.08, 0.012]} />
                <C material={M.dark} position={[0, 0.098, 0]} scale={[0.021, 0.034, 0.016]} />
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}

// a fox waits at its stages along the path (see STAGE_ANIMAL); `count` more wander
export default function Foxes({ count = 5 }) {
  const stages = STAGES.filter((_, k) => STAGE_ANIMAL[k] === 'fox')
  return (
    <>
      {stages.map((p, k) => <Fox key={`s${k}`} seed={20 + k} stage={p} />)}
      {Array.from({ length: count }, (_, i) => <Fox key={i} seed={i + 1} t0={0.06 + ((i + 0.5) / count) * 0.86} />)}
    </>
  )
}
