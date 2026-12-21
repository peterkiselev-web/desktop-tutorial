// The finale, adapted from the reel's night/FireflyHearts.jsx: when you reach the end of the path
// at night, the fireflies gather into little hearts and write GARDEN.finaleWords in the sky.
// In the reel the clock is the video's timeline; here it starts when you arrive and rewinds if you walk back.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import '@fontsource/great-vibes/400.css'
import { rng, heightAt, PATH } from '../world/terrain'
import { tod } from '../night/tod'
import { live } from '../store'
import { P_FINALE } from './layout'

const GHOSTS = 5                   // trail copies: each firefly leaves a short light streak while it flies
const MAX_TEXT = 6500, HEART_PTS = 64
// small hearts around the words: [right, up, depth (m from the camera), size (m), order]
const HEARTS = [[-1.25, 2.9, 6.6, 0.3, 0], [0.55, 3.55, 7.4, 0.32, 1], [-1.55, 0.55, 6.2, 0.24, 2], [1.5, 0.75, 6.6, 0.26, 3],
  [0.15, 3.9, 8.2, 0.24, 4], [-0.6, 0.0, 5.6, 0.19, 5], [0.9, 0.1, 5.9, 0.2, 6], [-2.0, 1.9, 7.8, 0.22, 7]]
const T_ARRIVE = 12.4              // the clock value on arrival: hearts start gathering at 13.2, words at 15.2

// where the camera stands at the end of the walk (CameraDirector clamps the path at 0.995)
const E = PATH.getPointAt(0.995)
E.y = heightAt(E.x, E.z) + 0.88
const F = PATH.getPointAt(1).sub(PATH.getPointAt(0.995)).setY(0).normalize()

export default function Finale({ text = 'I love you' }) {
  const { size } = useThree()
  const clock = useRef(T_ARRIVE)
  const { points, geo } = useMemo(() => {
    const N = (MAX_TEXT + HEARTS.length * HEART_PTS) * GHOSTS
    const g = new THREE.BufferGeometry()
    for (const [name, sz] of [['position', 3], ['aCenter', 3], ['aOff', 3], ['aS', 4], ['aTime', 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(N * sz), sz))
    g.setDrawRange(0, 0)
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: T_ARRIVE }, uNight: tod.uNight, uPx: { value: Math.min(window.devicePixelRatio, 2) }, uR: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `
        uniform float uT, uNight, uPx; uniform vec3 uR;
        attribute vec3 aCenter, aOff, aTime; attribute vec4 aS;   // aS: seeds xyz, w = 0 words / 1 heart ;  aTime: gather start, rise start, ghost index
        varying float vA; varying float vHeart;
        vec3 at(float t){
          vec3 s = aS.xyz;
          vec3 wander = position + vec3(sin(t * (0.3 + s.x * 0.4) + s.y * 40.0) * 0.6, sin(t * (0.5 + s.z * 0.5) + s.x * 20.0) * 0.25, cos(t * (0.35 + s.y * 0.3) + s.z * 30.0) * 0.6);
          float g = smoothstep(0.0, 1.0, (t - aTime.x) / (1.5 + s.y * 0.6));
          float pulse = 1.0 + 0.07 * sin(t * 3.4 + aS.w * aTime.y) * aS.w;
          vec3 tgt = aCenter + aOff * pulse + vec3(0.0, 1.0, 0.0) * min(max(0.0, t - aTime.y), 5.0) * 0.16 * aS.w
                   + vec3(sin(t * 2.1 + s.x * 50.0), sin(t * 1.7 + s.y * 50.0), 0.0) * 0.008;
          float a = s.z * 6.2832 + g * 4.0;
          vec3 curl = (uR * cos(a) + vec3(0.0, 1.0, 0.0) * sin(a)) * sin(g * 3.1416) * (0.5 + s.x * 0.6);
          return mix(wander, tgt, g) + curl;
        }
        void main(){
          float k = aTime.z;
          float t = uT - k * 0.035;
          vec4 mv = viewMatrix * vec4(at(t), 1.0);
          float g = smoothstep(0.0, 1.0, (uT - aTime.x) / 1.6);
          float flying = sin(g * 3.1416);
          float blink = mix(pow(max(0.0, sin(uT * (1.3 + aS.x * 1.5) + aS.z * 60.0)), 3.0), 0.82 + 0.18 * sin(uT * 4.0 + aS.x * 30.0), g);
          float wake = smoothstep(0.3 + aS.y * 0.4, 0.55 + aS.y * 0.4, uNight);
          vA = wake * (0.12 + 0.88 * blink) * (k < 0.5 ? 1.0 : flying * pow(1.0 - k / ${GHOSTS}.0, 2.0) * 0.7) * smoothstep(0.6, 2.0, -mv.z);
          vHeart = aS.w;
          gl_PointSize = min((k < 0.5 ? 3.4 + aS.w * 0.8 : 2.4) * uPx * 7.0 / -mv.z * (1.0 + 0.4 * (1.0 - g)), 12.0 * uPx);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA, vHeart;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float core = smoothstep(0.5, 0.0, d); core *= core;
          vec3 col = mix(vec3(1.0, 0.84, 0.48), vec3(1.0, 0.52, 0.66), vHeart);
          gl_FragColor = vec4(col * core * vA * 9.0, 1.0);
        }`,
    })
    const o = new THREE.Points(g, m)
    o.frustumCulled = false
    return { points: o, geo: g }
  }, [])

  const aspect = size.width / Math.max(size.height, 1)
  useEffect(() => {
    let dead = false
    ;(async () => {
      await document.fonts.load('220px "Great Vibes"')
      if (dead) return
      // fit the words (and the hearts around them) to the screen: narrower on a phone held upright
      const visW = 2 * 7 * Math.tan(THREE.MathUtils.degToRad(27.5)) * aspect
      const textW = Math.min(2.9, visW * 0.8), spread = Math.min(1, (visW * 0.45) / 2.0)
      const R = new THREE.Vector3(-F.z, 0, F.x), U = new THREE.Vector3(0, 1, 0)
      points.material.uniforms.uR.value.copy(R)
      const C = E.clone().addScaledVector(F, 7).addScaledVector(U, 1.75)
      const cv = document.createElement('canvas'); cv.width = 1400; cv.height = 420
      const cx = cv.getContext('2d')
      let fs = 220
      cx.font = `${fs}px "Great Vibes"`
      while (cx.measureText(text).width > 1340 && fs > 60) { fs -= 10; cx.font = `${fs}px "Great Vibes"` }  // long words: smaller type
      cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillStyle = '#fff'
      cx.fillText(text, 700, 280)
      const w = cx.measureText(text).width, scale = textW / w
      const img = cx.getImageData(0, 0, cv.width, cv.height).data
      const Rn = rng(2024), pts = []
      for (let y = 0; y < cv.height; y += 3) for (let x = 0; x < cv.width; x += 3) if (img[(y * cv.width + x) * 4 + 3] > 140) pts.push([x + (Rn() - 0.5) * 1.8, y + (Rn() - 0.5) * 1.8])
      while (pts.length > MAX_TEXT) pts.splice(Math.floor(Rn() * pts.length), 1)
      const items = []     // [center, offset, kind, gatherStart, riseStart]
      for (const [x, y] of pts) {
        const off = new THREE.Vector3().addScaledVector(R, (x - 700) * scale).addScaledVector(U, -(y - 215) * scale)
        items.push([C, off, 0, 15.2 + ((x - 700 + w / 2) / w) * 1.9 + Rn() * 0.35, 99])     // written left to right
      }
      for (const [r, u, d, sz, ord] of HEARTS) {
        const hc = E.clone().addScaledVector(F, d).addScaledVector(R, r * spread).addScaledVector(U, u)
        const t0 = 13.2 + ord * 0.38
        for (let i = 0; i < HEART_PTS; i++) {
          const a = (i / HEART_PTS) * Math.PI * 2
          const hx = 16 * Math.sin(a) ** 3, hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
          const off = new THREE.Vector3().addScaledVector(R, (hx / 17) * sz).addScaledVector(U, (hy / 17) * sz)
          items.push([hc, off, 1, t0 + Rn() * 0.5, t0 + 2.2])
        }
      }
      const A = (n) => geo.attributes[n].array
      const P = A('position'), Cn = A('aCenter'), O = A('aOff'), S = A('aS'), T = A('aTime')
      let v = 0
      for (const [c, off, kind, gs, rs] of items) {
        const sx = Rn(), sy = Rn(), sz = Rn()
        // each firefly starts low among the flowers somewhere around the spot it will fly to
        const st = E.clone().addScaledVector(F, 2.5 + Rn() * 10).addScaledVector(R, (Rn() - 0.5) * 11)
        st.y = heightAt(st.x, st.z) + 0.2 + Math.pow(Rn(), 1.6) * 1.8
        for (let k = 0; k < GHOSTS; k++, v++) {
          P.set([st.x, st.y, st.z], v * 3); Cn.set([c.x, c.y, c.z], v * 3); O.set([off.x, off.y, off.z], v * 3)
          S.set([sx, sy, sz, kind], v * 4); T.set([gs, rs, k], v * 3)
        }
      }
      for (const n of ['position', 'aCenter', 'aOff', 'aS', 'aTime']) geo.attributes[n].needsUpdate = true
      geo.setDrawRange(0, v)
    })()
    return () => { dead = true }
  }, [geo, points, text, aspect])

  // dev only: window.__finale(19) jumps the finale's clock (handy when testing on a slow machine)
  useEffect(() => { if (import.meta.env.DEV) window.__finale = (t) => { clock.current = t } }, [])

  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05)
    // runs forward while you stand at the end; rewinds (fast) when you walk back, so the words come undone
    // (everything has settled by 21, so a long stay at the end rewinds from there, not from minutes ago)
    clock.current = live.progress > P_FINALE ? clock.current + dt : Math.max(T_ARRIVE, Math.min(clock.current, 21) - dt * 4)
    points.material.uniforms.uT.value = clock.current
  })
  return <primitive object={points} />
}
