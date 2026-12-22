// Little teddy bears having carrot picnics in the flowers, built like the other animals from soft
// rounded parts on nested pivots. Each bear has a few carrots lying on the ground: it waddles over to
// one, bends down and picks it up, sits back on its bottom with its legs out in front, and nibbles the
// carrot from end to end like a corn cob. Then it rests with its paws on its tummy, has a wander
// through the flowers, and comes back for the next. Eaten carrots grow back.
// The bears on the path (see BEARS) sit right in the way; when she walks up, the bear takes its carrot
// in its mouth and waddles off to one side to finish it there.
// `Bear` with `drive` is the bear who walks with the fox (Duos.jsx): no carrots, it goes where it is told.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt, rng, PATH, distToPath } from '../world/terrain'
import { live } from '../store'
import { BEARS } from '../memory/layout'

const SPHERE = new THREE.SphereGeometry(1, 18, 14)
const CONE = new THREE.ConeGeometry(1, 1, 14)
const COATS = [
  { fur: '#93613e', light: '#ecd0aa', dark: '#2a1a12' },                                          // brown
  { fur: '#c78d55', light: '#f7e3c2', dark: '#3a2518' },                                          // honey
  { fur: '#f3efe8', light: '#ffffff', dark: '#1d1a19', limb: '#2b2724', ear: '#2b2724', patch: '#2b2724' },   // panda
  { fur: '#70492f', light: '#e0bd94', dark: '#1e130d' },                                          // chocolate
]
const CARROT = new THREE.MeshStandardMaterial({ color: '#f2872a', roughness: 0.6 })
const LEAF = new THREE.MeshStandardMaterial({ color: '#5aac39', roughness: 0.85 })
const BLUSH = new THREE.MeshStandardMaterial({ color: '#f39b9b', roughness: 1, transparent: true, opacity: 0.7 })
const FAR = 36
const PILE = 4
const CS = 1.7                           // carrots on the blanket, bigger than life so she can see them
const SIT = 1.35                         // how far the body tips back to sit up
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

/** a carrot lying along +z, tip forward, leaves at the back; `cone` lets it be eaten shorter */
function Carrot({ cone }) {
  return (
    <>
      <mesh ref={cone} geometry={CONE} material={CARROT} rotation={[Math.PI / 2, 0, 0]} scale={[0.026, 0.16, 0.026]} />
      {[-1, 0, 1].map((a) => (
        <mesh key={a} geometry={SPHERE} material={LEAF} position={[a * 0.011, 0.006 + (a === 0 ? 0.005 : 0), -0.112]}
          rotation={[a === 0 ? -0.3 : -0.12, a * 0.5, 0]} scale={[0.009, 0.006, 0.042]} />
      ))}
    </>
  )
}
// a red gingham picnic blanket, drawn once
const GINGHAM = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = '#fbf3e6'; g.fillRect(0, 0, 128, 128)
  g.fillStyle = 'rgba(214, 62, 72, 0.55)'
  for (let i = 0; i < 8; i++) { g.fillRect(i * 16, 0, 8, 128); g.fillRect(0, i * 16, 128, 8) }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 2); t.anisotropy = 4
  return t
})()
const BLANKET = new THREE.MeshStandardMaterial({ map: GINGHAM, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })

/** a blanket 1 m by 0.8 m laid over the ground at (x, z), turned to `yaw` */
function Blanket({ x, z, yaw }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.0, 0.8, 8, 6)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position, c = Math.cos(yaw), s = Math.sin(yaw)
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i), lz = p.getZ(i)
      const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c
      p.setXYZ(i, wx, heightAt(wx, wz) + 0.045, wz)
    }
    g.computeVertexNormals()
    return g
  }, [x, z, yaw])
  return <mesh geometry={geo} material={BLANKET} receiveShadow />
}

/** eaten down to `k` of its length (1 = whole), from the tip: the leafy end stays put */
const nibble = (cone, k) => { if (cone) { cone.scale.y = 0.16 * k; cone.position.z = -0.08 + 0.08 * k } }

export function Bear({ seed, spot, drive }) {
  const R = useMemo(() => rng(seed * 71 + 5), [seed])
  const coat = COATS[seed % COATS.length]
  const r = useRef({})
  const ref = (k) => (o) => (r.current[k] = o)
  const carrots = useMemo(() => drive ? [] : Array.from({ length: PILE }, (_, k) => {
    const a = (k / PILE) * Math.PI * 2 + 0.5 + R() * 0.8, d = 0.3 + R() * 0.1
    return { x: spot.x + Math.cos(a) * d, z: spot.z + Math.sin(a) * d, yaw: R() * Math.PI * 2, gone: k === 0, grow: 1, back: 0 }
  }), [spot, R, drive])
  const at = drive ?? spot
  const st = useMemo(() => ({
    x: at.x, z: at.z, yaw: at.yaw, scale: 1.28 + R() * 0.14, state: 'eat', timer: 0, eat: 0.6 + R() * 0.4,
    holding: true, carry: false, fled: false, dirty: false, target: -1, after: '', run: false,
    goal: new THREE.Vector2(), home: new THREE.Vector2(at.x, at.z), phase: R() * 6, speed: 0,
    sit: 1, sitT: 1, arm: -0.77, armT: -0.77, lean: 0, leanT: 0, headYaw: 0, headYawT: 0, headPitch: 0, headPitchT: 0, ear: 0, earT: 0,
  }), [at, R])

  const reset = () => {
    if (drive) return
    Object.assign(st, { x: spot.x, z: spot.z, yaw: spot.yaw, state: 'eat', eat: 0.55 + R() * 0.45, holding: true, carry: false, fled: false, run: false, speed: 0, sit: 1, sitT: 1 })
    st.home.set(spot.x, spot.z)
    carrots.forEach((c, k) => { c.gone = k === 0; c.grow = 1; c.back = 0 })
  }
  const goTo = (x, z, after, run = false) => { st.goal.set(x, z); st.after = after; st.run = run; st.state = 'walk'; st.timer = 14 }
  // what next: another carrot from the pile, or a wander through the flowers
  const decide = () => {
    const pile = !st.fled ? carrots.map((c, k) => k).filter((k) => !carrots[k].gone) : []
    if (pile.length && (spot.path || R() < 0.6)) {
      const k = pile[Math.floor(R() * pile.length)], c = carrots[k]
      const dx = c.x - st.x, dz = c.z - st.z, d = Math.hypot(dx, dz) || 1, reach = 0.33 * st.scale
      st.target = k
      if (d < reach + 0.05) { st.state = 'pick'; st.timer = 1.1; return }
      goTo(c.x - (dx / d) * reach, c.z - (dz / d) * reach, 'pick')
      return
    }
    if (spot.path && !st.fled) { st.state = 'content'; st.timer = 3 + R() * 3; return }   // nothing left: wait for it to grow
    const home = st.fled ? spot.aside : spot
    let gx, gz
    if (!st.fled && R() < 0.4) {
      // out across the path, where she'll see it
      const p = PATH.getPointAt(THREE.MathUtils.clamp(spot.t + (R() - 0.5) * 0.03, 0, 1))
      gx = p.x + (R() - 0.5) * 1.2; gz = p.z + (R() - 0.5) * 1.2
    } else {
      const a = R() * Math.PI * 2, d = (st.fled ? 0.5 : 1) + R() * (st.fled ? 0.8 : 1.8)
      gx = home.x + Math.cos(a) * d; gz = home.z + Math.sin(a) * d
      if (st.fled && distToPath(gx, gz) < 1.1) { gx = home.x; gz = home.z }
    }
    goTo(gx, gz, 'stand')
  }

  useFrame(({ camera }, dtRaw) => {
    const o = r.current
    if (!o.root) return
    const d2 = (camera.position.x - st.x) ** 2 + (camera.position.z - st.z) ** 2
    const vis = d2 < FAR * FAR
    o.root.visible = vis
    if (o.pile) o.pile.visible = vis
    // out of sight, the picnic is set again: the bear back in its place with a carrot, the pile full
    if (!vis) { if (st.dirty) { reset(); st.dirty = false } return }
    st.dirty = true
    const dt = Math.min(dtRaw, 0.05), t = live.time
    st.timer -= dt
    let moving = 0, munch = 0

    if (drive) {
      // walking with a fox (see Duos): it goes where the pair takes it, paws on its tummy when they sit
      st.x = drive.x; st.z = drive.z; st.yaw = drive.yaw; st.speed = drive.speed
      st.sitT = drive.sit; st.armT = 0.45; st.leanT = 0; st.headYawT = drive.headYaw; st.headPitchT = drive.headPitch
      st.holding = false
      moving = st.speed > 0.04 ? 1 : 0
    }
    // she's close: the bear on the path takes a carrot in its mouth and waddles aside to eat it
    else if (spot.path && !st.fled && d2 < 2.9 * 2.9) {
      st.fled = true
      if (!st.holding) {
        const k = carrots.findIndex((c) => !c.gone)
        if (k >= 0) { carrots[k].gone = true; carrots[k].back = 30 }
        st.holding = true; st.eat = 1
      }
      st.carry = true
      goTo(spot.aside.x, spot.aside.z, 'eat', true)
    }

    if (drive) { /* driven above */ } else if (st.state === 'eat') {
      st.sitT = 1; st.armT = -0.77; st.carry = false; st.leanT = 0; st.headPitchT = 0.05
      st.headYawT *= 0.95
      munch = 1
      st.eat -= dt / 11
      if (st.eat < 0.22) { st.holding = false; st.state = 'content'; st.timer = 2 + R() * 3 }
    } else if (st.state === 'content') {
      // full and happy: paws on the tummy, a look around
      st.sitT = 1; st.armT = 0.45; st.leanT = 0; st.headPitchT = -0.12
      if (R() < dt * 0.6) st.headYawT = (R() - 0.5) * 1.3
      if (st.timer < 0) decide()
    } else if (st.state === 'stand') {
      st.sitT = 0; st.leanT = 0; st.headPitchT = 0.15
      if (R() < dt * 0.7) st.headYawT = (R() - 0.5) * 1.1
      if (st.timer < 0) decide()
    } else if (st.state === 'pick') {
      // turn to the carrot, bend right down to it, and come up with it
      const c = carrots[st.target]
      const want = Math.atan2(c.x - st.x, c.z - st.z)
      st.yaw += THREE.MathUtils.clamp(wrap(want - st.yaw), -dt * 3, dt * 3)
      st.sitT = 0; st.leanT = 1; st.headPitchT = 0.85; st.headYawT = 0
      if (st.timer < 0.45 && !c.gone) { c.gone = true; c.back = 16 + R() * 14; st.holding = true; st.eat = 1 }
      if (st.timer < 0) { st.state = 'eat'; st.leanT = 0 }
    } else if (st.state === 'walk') {
      const want = Math.atan2(st.goal.x - st.x, st.goal.y - st.z)
      const d = wrap(want - st.yaw)
      st.yaw += THREE.MathUtils.clamp(d, -dt * (st.run ? 5 : 2), dt * (st.run ? 5 : 2))
      const left = Math.hypot(st.goal.x - st.x, st.goal.y - st.z)
      const target = Math.abs(d) > 1.1 ? (st.run ? 0.35 : 0.08) : (st.run ? 1.0 : 0.3) * Math.min(1, left / 0.4 + 0.3)
      st.speed += (target - st.speed) * Math.min(1, dt * (st.run ? 4 : 2.5))
      st.x += Math.sin(st.yaw) * st.speed * dt
      st.z += Math.cos(st.yaw) * st.speed * dt
      st.sitT = 0; st.leanT = 0; st.headPitchT = 0.12
      st.headYawT = THREE.MathUtils.clamp(d * 0.4, -0.4, 0.4)
      moving = 1
      if (left < 0.07 || st.timer < 0) {
        st.speed = 0; st.run = false
        if (st.after === 'pick') { st.state = 'pick'; st.timer = 1.1 }
        else if (st.after === 'eat' && st.holding) { st.state = 'eat'; st.carry = false }
        else { st.state = 'stand'; st.timer = 1 + R() * 2.5 }
      }
    }
    if (!moving && !drive) st.speed = Math.max(0, st.speed - dt * 2)

    // eaten carrots grow back, popping up out of the ground, when the bear isn't standing on them
    for (const c of carrots) {
      if (c.gone) {
        c.back -= dt
        if (c.back < 0 && (st.x - c.x) ** 2 + (st.z - c.z) ** 2 > 0.5 && !(st.state === 'pick' && carrots[st.target] === c)) { c.gone = false; c.grow = 0 }
      } else c.grow = Math.min(1, c.grow + dt * 1.6)
    }

    st.sit += (st.sitT - st.sit) * Math.min(1, dt * 2.6)
    st.lean += (st.leanT - st.lean) * Math.min(1, dt * 4)
    st.arm += (st.armT - st.arm) * Math.min(1, dt * 4)
    st.headYaw += (st.headYawT - st.headYaw) * Math.min(1, dt * 3)
    st.headPitch += (st.headPitchT - st.headPitch) * Math.min(1, dt * 4)
    if (R() < dt * 0.4) st.earT = (R() - 0.5) * 0.5
    st.earT *= 0.99
    st.ear += (st.earT - st.ear) * Math.min(1, dt * 6)

    // the waddle: legs on one side swing together and the body rolls from side to side
    st.phase += dt * st.speed * (st.run ? 10 : 12)
    const g = Math.min(1, st.speed * 4), swing = Math.sin(st.phase) * 0.5 * g
    const sit = st.sit, up = 1 - sit, lean = st.lean
    const chew = munch * Math.sin(t * 10 + seed)

    o.root.position.set(st.x, heightAt(st.x, st.z) + Math.abs(Math.cos(st.phase)) * 0.012 * g, st.z)
    o.root.rotation.set(0, st.yaw, Math.cos(st.phase) * 0.07 * g)
    o.hips.position.y = 0.19 - sit * 0.13 - lean * 0.02
    o.hips.rotation.x = -sit * SIT + lean * 0.28
    o.legBL.rotation.x = swing * up + sit * 0.05
    o.legBR.rotation.x = -swing * up + sit * 0.05
    o.armFL.rotation.x = swing * up + sit * st.arm - lean * 0.28 + chew * 0.05
    o.armFR.rotation.x = -swing * up + sit * st.arm - lean * 0.28 + chew * 0.05
    o.head.position.y = 0.15 - sit * 0.09          // sitting, the head comes forward over its carrot
    o.head.rotation.set(st.headPitch + sit * SIT - lean * 0.28 + chew * 0.05 + Math.sin(st.phase * 2) * 0.03 * g, st.headYaw, 0)
    o.earL.rotation.z = -0.15 + st.ear
    o.earR.rotation.z = 0.15 - st.ear * 0.8

    // the carrot, held across the mouth (and in both paws while sitting), sliding along as it's nibbled
    o.mouth.visible = st.holding
    o.mouth.position.x = Math.sin(t * 0.7 + seed) * 0.028 * munch
    nibble(o.mouthCone, Math.max(st.eat, 0.22))

    carrots.forEach((c, k) => {
      const g2 = o[`c${k}`]
      if (!g2) return
      g2.visible = !c.gone
      const s = CS * (c.grow < 1 ? Math.sin(c.grow * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1)
      g2.scale.setScalar(Math.max(s, 0.001))
      g2.position.set(c.x, heightAt(c.x, c.z) + 0.045 + 0.024 * s, c.z)
    })
  })

  const M = useMemo(() => {
    const m = (color, roughness = 0.95) => new THREE.MeshStandardMaterial({ color, roughness })
    const fur = m(coat.fur)
    return {
      fur, light: m(coat.light), dark: m(coat.dark, 0.6), limb: coat.limb ? m(coat.limb) : fur, ear: coat.ear ? m(coat.ear) : fur,
      patch: coat.patch ? m(coat.patch) : null, pad: m(coat.patch ? '#4a403b' : coat.light),
      eye: new THREE.MeshStandardMaterial({ color: '#0d0806', roughness: 0.12, metalness: 0.1 }),
      glint: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    }
  }, [coat])
  const S = ({ shadow, ...p }) => <mesh geometry={SPHERE} castShadow={!!shadow} {...p} />
  const leg = (
    <>
      <S material={M.limb} position={[0, -0.05, 0]} scale={[0.066, 0.095, 0.076]} />
      <S material={M.limb} position={[0, -0.145, 0.022]} scale={[0.056, 0.042, 0.076]} />
      <S material={M.pad} position={[0, -0.178, 0.03]} scale={[0.036, 0.012, 0.046]} />
    </>
  )
  const arm = (
    <>
      <S material={M.limb} position={[0, -0.045, 0]} scale={[0.052, 0.08, 0.058]} />
      <S material={M.limb} position={[0, -0.12, 0.01]} scale={[0.05, 0.042, 0.058]} />
    </>
  )

  return (
    <>
      <group ref={ref('root')} scale={st.scale}>
        {/* everything turns about the hips: sitting tips the whole body up onto its bottom */}
        <group ref={ref('hips')} position={[0, 0.19, -0.1]}>
          <S shadow material={M.fur} position={[0, 0.06, 0.15]} scale={[0.16, 0.155, 0.21]} />
          <S material={M.light} position={[0, -0.02, 0.17]} scale={[0.115, 0.1, 0.16]} />
          <S material={M.fur} position={[0, 0.1, -0.055]} scale={0.04} />
          <group ref={ref('legBL')} position={[0.092, 0.0, 0.03]}>{leg}</group>
          <group ref={ref('legBR')} position={[-0.092, 0.0, 0.03]}>{leg}</group>
          <group ref={ref('armFL')} position={[0.095, -0.03, 0.28]}>{arm}</group>
          <group ref={ref('armFR')} position={[-0.095, -0.03, 0.28]}>{arm}</group>
          {/* head: big and round, small round ears, a pale muzzle and rosy cheeks */}
          <group ref={ref('head')} position={[0, 0.15, 0.33]}>
            <S shadow material={M.fur} position={[0, 0.06, 0.04]} scale={[0.125, 0.115, 0.115]} />
            <S material={M.light} position={[0, 0.02, 0.135]} scale={[0.058, 0.045, 0.05]} />
            <S material={M.dark} position={[0, 0.042, 0.18]} scale={[0.022, 0.016, 0.014]} />
            <S material={M.dark} position={[0, 0.0, 0.18]} scale={[0.012, 0.005, 0.006]} />
            {[1, -1].map((s) => (
              <group key={s}>
                {M.patch && <S material={M.patch} position={[s * 0.05, 0.078, 0.122]} rotation={[0, 0, s * 0.55]} scale={[0.034, 0.026, 0.02]} />}
                <group position={[s * 0.048, 0.085, 0.138]}>
                  <S material={M.eye} scale={[0.017, 0.019, 0.013]} />
                  <mesh geometry={SPHERE} material={M.glint} position={[s * 0.005, 0.007, 0.011]} scale={0.005} />
                </group>
                <S material={BLUSH} position={[s * 0.078, 0.03, 0.112]} scale={[0.022, 0.013, 0.012]} />
              </group>
            ))}
            {[[1, 'earL'], [-1, 'earR']].map(([s, k]) => (
              <group key={k} ref={ref(k)} position={[s * 0.085, 0.15, 0.025]}>
                <S material={M.ear} scale={[0.044, 0.044, 0.026]} />
                <S material={M.light} position={[0, -0.004, 0.014]} scale={[0.025, 0.025, 0.014]} />
              </group>
            ))}
            {/* the carrot, across the mouth like a corn cob */}
            <group ref={ref('mouth')} position={[0, -0.005, 0.165]} rotation={[0, Math.PI / 2, 0]} scale={1.3}><Carrot cone={ref('mouthCone')} /></group>
          </group>
        </group>
      </group>
      {/* the picnic: a blanket with carrots on it */}
      {!drive && <group ref={ref('pile')}>
        <Blanket x={spot.x} z={spot.z} yaw={spot.yaw} />
        {carrots.map((c, k) => (
          <group key={k} ref={ref(`c${k}`)} rotation={[0, c.yaw, 0]}><Carrot /></group>
        ))}
      </group>}
    </>
  )
}

export default function Bears() {
  return BEARS.map((b, i) => <Bear key={i} seed={40 + i} spot={b} />)
}
