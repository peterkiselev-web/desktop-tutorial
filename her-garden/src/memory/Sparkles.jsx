// A soft burst of glowing motes that rises from a memory flower when she arrives at it, then drifts
// up and fades. Two bursts can overlap, so walking quickly from one flower to the next still sparkles.
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SPOTS } from './layout'
import { live } from '../store'
import { rng } from '../world/terrain'

const COUNT = 90
const LIFE = 3.2 // seconds

const vert = /* glsl */ `
  attribute vec3 aDir; attribute float aSeed;
  uniform vec3 uOrigin; uniform float uAge, uPx;
  varying float vA; varying float vSeed;
  void main() {
    float t = uAge;
    float out_ = 1.0 - exp(-t * (1.6 + aSeed));               // flung out quickly, then slowing
    vec3 p = uOrigin + aDir * out_ * (0.22 + 0.3 * aSeed);
    p.y += t * (0.1 + 0.12 * aSeed);                           // and drifting upward
    p.x += sin(t * 2.0 + aSeed * 30.0) * 0.03 * t;             // a little sway
    p.z += cos(t * 1.7 + aSeed * 20.0) * 0.03 * t;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float life = clamp(t / ${LIFE.toFixed(1)}, 0.0, 1.0);
    vA = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.45 + 0.4 * aSeed, 1.0, life));
    vA *= 0.65 + 0.35 * sin(t * (8.0 + 6.0 * aSeed) + aSeed * 40.0); // twinkle
    vSeed = aSeed;
    gl_PointSize = uPx * (0.012 + 0.014 * aSeed) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`
const frag = /* glsl */ `
  varying float vA; varying float vSeed;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r = dot(q, q);
    if (r > 1.0) discard;
    float core = exp(-r * 6.0), glow = exp(-r * 2.2) * 0.5;
    vec3 gold = vec3(1.0, 0.82, 0.5), rose = vec3(1.0, 0.62, 0.74);
    vec3 c = mix(gold, rose, step(0.62, vSeed)) * (core * 1.6 + glow);
    gl_FragColor = vec4(c * vA, 1.0);
  }
`

function makeBurst(R) {
  const dir = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT)
  for (let i = 0; i < COUNT; i++) {
    const u = R() * 2 - 1, th = R() * Math.PI * 2, s = Math.sqrt(1 - u * u)
    const r = 0.4 + 0.6 * Math.cbrt(R())
    dir.set([Math.cos(th) * s * r, Math.abs(u) * r * 0.8 + 0.1, Math.sin(th) * s * r], i * 3)
    seed[i] = R()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3))
  g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  const u = { uOrigin: { value: new THREE.Vector3() }, uAge: { value: 99 }, uPx: { value: 800 } }
  const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const pts = new THREE.Points(g, m)
  pts.frustumCulled = false
  pts.visible = false
  pts.renderOrder = 3
  return { pts, u, start: -99 }
}

export default function Sparkles() {
  const st = useMemo(() => {
    const R = rng(4242)
    return { bursts: [makeBurst(R), makeBurst(R)], next: 0, last: -1 }
  }, [])
  useFrame(({ size, gl }) => {
    const m = live.memory
    if (m !== st.last) {
      if (m >= 0 && SPOTS[m]) {
        const b = st.bursts[st.next]
        st.next = (st.next + 1) % st.bursts.length
        b.u.uOrigin.value.copy(SPOTS[m].top)
        b.start = live.time
      }
      st.last = m
    }
    for (const b of st.bursts) {
      const age = live.time - b.start
      b.pts.visible = age < LIFE
      b.u.uAge.value = age
      b.u.uPx.value = size.height * gl.getPixelRatio() * 1.2
    }
  })
  return <group>{st.bursts.map((b, i) => <primitive key={i} object={b.pts} />)}</group>
}
