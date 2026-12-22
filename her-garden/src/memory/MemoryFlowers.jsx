// The memory flowers: one tall flower per memory, standing beside the path. Its centre is the photo,
// framed by a golden ring and two rows of petals. Far away it is a small closed rosette with a soft
// glow; as you walk up to it, it opens and the photo grows to fill its heart.
import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { MEMORIES } from '../memories'
import { SPOTS, FUTURE, COMING } from './layout'
import { loadPhotoTexture } from './photos'
import { FOG } from '../world/Landscape'
import { tod } from '../night/tod'
import { live } from '../store'

const PALETTES = {
  pink: ['#e0457e', '#ffd3e2'],
  peach: ['#ee7c4c', '#ffe0c6'],
  coral: ['#e2403a', '#ffb09a'],
  lavender: ['#7d5fd0', '#e6dbff'],
  cream: ['#e2b866', '#fff8ec'],
  rose: ['#a80f36', '#ff7d97'],
  gold: ['#e4901a', '#ffe48a'],
}
const CYCLE = ['pink', 'peach', 'lavender', 'coral', 'cream', 'rose', 'gold']
const SIZE = 0.3 // half-width of the bloom (m)

/** the centre of a "Coming up" flower: still empty, just the day it is waiting for */
async function dayTexture(day, last) {
  await Promise.all(['500 italic 150px "Cormorant Garamond"', '600 30px Manrope'].map((f) => document.fonts.load(f).catch(() => {})))
  const S = 256, cv = document.createElement('canvas')
  cv.width = cv.height = S
  const cx = cv.getContext('2d')
  const g = cx.createRadialGradient(S / 2, S * 0.45, 8, S / 2, S / 2, S * 0.62)
  g.addColorStop(0, last ? '#fff3cf' : '#fff8ef'); g.addColorStop(1, last ? '#f1cf8c' : '#f1dcc8')
  cx.fillStyle = g; cx.fillRect(0, 0, S, S)
  cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'
  cx.fillStyle = last ? '#8a5316' : '#9a6a55'
  cx.font = '600 25px Manrope'
  cx.letterSpacing = '6px'
  cx.fillText('DAY', S / 2 + 3, S * 0.33)
  cx.letterSpacing = '0px'
  cx.fillStyle = last ? '#9b4a12' : '#b0485f'
  let fs = day >= 100 ? 132 : 150
  cx.font = `500 italic ${fs}px "Cormorant Garamond"`
  while (cx.measureText(String(day)).width > S * 0.78 && fs > 60) { fs -= 8; cx.font = `500 italic ${fs}px "Cormorant Garamond"` }
  cx.fillText(String(day), S / 2, S * (last ? 0.72 : 0.78))
  if (last) {   // a small heart under the number
    cx.save(); cx.translate(S / 2, S * 0.83); cx.scale(0.75, 0.75); cx.fillStyle = '#c2506a'
    cx.beginPath(); cx.moveTo(0, 10); cx.bezierCurveTo(-22, -6, -10, -20, 0, -9); cx.bezierCurveTo(10, -20, 22, -6, 0, 10); cx.fill(); cx.restore()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

const billboardVert = /* glsl */ `
  uniform float uSize, uFogNear, uFogFar, uLift;
  varying vec2 vUv; varying float vFog;
  void main() {
    vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    c.xy += position.xy * 2.0 * uSize;
    c.z += uLift;                       // a touch toward the camera so it sits in front of its stem
    vUv = position.xy * 2.0;
    vFog = smoothstep(uFogNear, uFogFar, -c.z);
    gl_Position = projectionMatrix * c;
  }
`
const bloomFrag = /* glsl */ `
  uniform sampler2D uMap; uniform float uHasPhoto, uOpen, uSeed, uDusk, uNight, uActive;
  uniform vec3 uA, uB, uFog;
  varying vec2 vUv; varying float vFog;
  const vec3 GOLD = vec3(1.0, 0.78, 0.42);
  float lobes(float a, float n, float rot) { return abs(cos((a + rot) * n * 0.5)); }
  void main() {
    vec2 p = vUv;
    float r = length(p), a = atan(p.y, p.x);
    float open = uOpen;
    float photoR = mix(0.1, 0.54, open);
    float ringR = photoR + mix(0.02, 0.035, open);
    float n = 7.0, wob = 0.03 * sin(a * 3.0 + uSeed);
    float k1 = lobes(a, n, uSeed), k2 = lobes(a, n, uSeed + 3.14159 / n);
    float out1 = mix(0.46, 0.98, open) + wob, out2 = mix(0.38, 0.8, open) - wob;
    float base = photoR * 0.8;
    // petal outline: narrow at the base, broad at the tip with a small notch, a little ruffled
    float ruf = 1.0 + 0.025 * sin(a * n * 3.0 + uSeed * 5.0);
    float s1 = pow(k1, 0.62) - 0.05 * smoothstep(0.988, 1.0, k1), s2 = pow(k2, 0.62) - 0.05 * smoothstep(0.988, 1.0, k2);
    float e1 = base + (out1 * ruf - base) * s1 - r;   // > 0 inside a back petal
    float e2 = base + (out2 * ruf - base) * s2 - r;   // > 0 inside a front petal
    float eRing = ringR - r;
    float inside = max(max(e1, e2), eRing);
    float alpha = clamp(inside / (fwidth(inside) + 1e-4) + 0.5, 0.0, 1.0);
    if (alpha < 0.02) discard;

    vec3 col;
    if (eRing > 0.0) {
      vec3 ring = GOLD * (0.9 + 0.25 * p.y / ringR) * (1.0 + uNight * 1.2);
      vec2 q = p / max(photoR, 1e-3);
      vec3 ph = uHasPhoto > 0.5 ? texture2D(uMap, q * 0.5 + 0.5).rgb : mix(uB, vec3(1.0), 0.55) * 0.62;   // no photo yet: a soft pale centre
      ph *= mix(1.0, 0.78, smoothstep(0.8, 1.0, r / photoR));    // soft shadow inside the rim
      // undo most of the sunset colour grade so the photo keeps its true colours; glow at night
      ph *= mix(vec3(1.0), vec3(1.196, 1.648, 1.848), uDusk * 0.6) * (1.0 + uNight * 1.4) * 0.96;
      float inPhoto = clamp((photoR - r) / (fwidth(r) + 1e-4) + 0.5, 0.0, 1.0);
      col = mix(ring, ph, inPhoto);
    } else {
      bool front = e2 > 0.0;
      float k = front ? k2 : k1, outer = front ? out2 : out1, edge = front ? e2 : e1;
      float t = clamp((r - base) / (outer - base), 0.0, 1.0);
      vec3 c = mix(uA, uB, smoothstep(0.15, 1.05, t));
      c *= mix(0.62, 1.0, smoothstep(0.0, 0.4, t));            // deeper colour where the petal meets the centre
      c *= 1.0 - 0.16 * smoothstep(0.965, 1.0, k) * (1.0 - t); // a vein down the middle of each petal
      c *= 1.0 - 0.07 * pow(abs(sin(a * n * 3.5 + uSeed)), 8.0) * smoothstep(0.15, 0.7, t); // fine veins
      c = mix(c, vec3(1.0, 0.94, 0.88), 0.22 * smoothstep(0.78, 1.0, t)); // sunlight through the thin tips
      c *= mix(0.74, 1.0, smoothstep(0.0, 0.05, edge));        // a soft darker rim where petals overlap
      c *= front ? 1.0 : 0.78;                                 // the back row sits in shadow
      c *= 0.9 + 0.16 * p.y;                                   // light from above
      c *= 1.0 + uNight * 0.9 + uActive * 0.08;
      col = c;
    }
    gl_FragColor = vec4(mix(col, uFog, vFog), alpha);
  }
`
const haloFrag = /* glsl */ `
  uniform vec3 uColor; uniform float uStrength;
  varying vec2 vUv; varying float vFog;
  void main() {
    float r = length(vUv);
    float g = exp(-r * r * 4.5) * smoothstep(1.0, 0.7, r);
    gl_FragColor = vec4(uColor * g * uStrength * (1.0 - vFog), 1.0);
  }
`

function leafGeometry() {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.quadraticCurveTo(0.055, 0.07, 0, 0.19)
  s.quadraticCurveTo(-0.055, 0.07, 0, 0)
  return new THREE.ShapeGeometry(s, 8)
}

function buildFlower(spot, memory, shared) {
  const [A, B] = PALETTES[memory.color] || PALETTES[CYCLE[spot.i % CYCLE.length]]
  const g = new THREE.Group()
  g.position.set(spot.x, spot.ground - 0.02, spot.z)
  const [lx, lz] = spot.lean
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, spot.H * 0.55, 0), new THREE.Vector3(lx, spot.H, lz))
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.011, 6), shared.stemMat)
  g.add(stem)
  for (const [h, side] of [[0.32, 1], [0.55, -1]]) {
    const leaf = new THREE.Mesh(shared.leafGeo, shared.leafMat)
    const at = curve.getPoint(h)
    leaf.position.copy(at)
    leaf.rotation.set(0, spot.seed + side * 1.3, side * 0.95)
    leaf.scale.setScalar(0.9 + 0.3 * ((spot.seed * 7) % 1))
    g.add(leaf)
  }
  const fog = { uFog: { value: FOG.color }, uFogNear: { value: FOG.near }, uFogFar: { value: FOG.far } }
  const bloomU = {
    ...fog, uSize: { value: SIZE }, uLift: { value: 0.03 }, uMap: { value: null }, uHasPhoto: { value: 0 }, uOpen: { value: 0 },
    uSeed: { value: spot.seed }, uActive: { value: 0 }, uDusk: tod.uDusk, uNight: tod.uNight,
    uA: { value: new THREE.Color(A) }, uB: { value: new THREE.Color(B) },
  }
  const bloomMat = new THREE.ShaderMaterial({ vertexShader: billboardVert, fragmentShader: bloomFrag, uniforms: bloomU })
  bloomMat.alphaToCoverage = true
  const bloom = new THREE.Mesh(shared.quad, bloomMat)
  bloom.position.set(lx, spot.H, lz)
  bloom.frustumCulled = false
  const haloU = { ...fog, uSize: { value: SIZE * 2.4 }, uLift: { value: -0.05 }, uColor: { value: new THREE.Color(B).lerp(new THREE.Color('#ffd9a0'), 0.5) }, uStrength: { value: 0 } }
  const halo = new THREE.Mesh(shared.quad, new THREE.ShaderMaterial({
    vertexShader: billboardVert, fragmentShader: haloFrag, uniforms: haloU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }))
  halo.position.copy(bloom.position)
  halo.frustumCulled = false
  halo.renderOrder = 2
  g.add(bloom, halo)
  return { group: g, bloomU, haloU, open: 0, seed: spot.seed, top: spot.top }
}

export default function MemoryFlowers() {
  const { camera } = useThree()
  const flowers = useMemo(() => {
    const shared = {
      quad: new THREE.PlaneGeometry(1, 1),
      leafGeo: leafGeometry(),
      stemMat: new THREE.MeshStandardMaterial({ color: '#4f7f29', roughness: 0.75 }),
      leafMat: new THREE.MeshStandardMaterial({ color: '#4d8a2a', roughness: 0.8, side: THREE.DoubleSide }),
    }
    // the memories, then the "Coming up" row (one flower per day still to go), then empty flowers: the memories still to come
    const coming = (COMING?.flowers ?? []).map((s, k) => {
      const f = buildFlower(s, { color: s.last ? 'gold' : CYCLE[(k + 2) % CYCLE.length] }, shared)
      if (s.last) { f.bloomU.uSize.value = SIZE * 1.6; f.haloU.uSize.value = SIZE * 4.2; f.glow = 2 }
      f.day = s.day; f.last = s.last
      return f
    })
    return [...SPOTS.map((s) => buildFlower(s, MEMORIES[s.i], shared)), ...coming, ...FUTURE.map((s) => buildFlower(s, {}, shared))]
  }, [])

  // the "Coming up" flowers show the day they are waiting for in their empty centre
  useEffect(() => {
    let dead = false
    flowers.forEach((f) => {
      if (!f.day) return
      dayTexture(f.day, f.last).then((tex) => {
        if (dead) return tex.dispose()
        f.bloomU.uMap.value = tex
        f.bloomU.uHasPhoto.value = 1
      })
    })
    return () => { dead = true }
  }, [flowers])

  // photos load in the background; a missing or misspelt photo leaves a soft blank centre instead of breaking the page
  useEffect(() => {
    let dead = false
    flowers.forEach((f, i) => {
      const m = MEMORIES[i]
      if (!m?.photo) return
      loadPhotoTexture(m.photo, m.focus).then((tex) => {
        if (dead) return tex.dispose()
        f.bloomU.uMap.value = tex
        f.bloomU.uHasPhoto.value = 1
      }).catch(() => console.warn(`[garden] could not load photo for memory ${i + 1}: ${m.photo} (check the file name and that it is in public/)`))
    })
    return () => { dead = true; flowers.forEach((f) => f.bloomU.uMap.value?.dispose()) }
  }, [flowers])

  useFrame((_, dt) => {
    const t = live.time
    dt = Math.min(dt, 0.05)
    flowers.forEach((f, i) => {
      const top = f.top
      const d = camera.position.distanceTo(top)
      const active = live.memory === i ? 1 : 0
      const target = Math.max(1 - THREE.MathUtils.smoothstep(d, 3.5, 9.5), active) // open when near, or when it is the current memory
      f.open = THREE.MathUtils.damp(f.open, target, 2.2, dt)
      f.bloomU.uOpen.value = f.open
      f.bloomU.uActive.value = THREE.MathUtils.damp(f.bloomU.uActive.value, active, 3, dt)
      f.haloU.uStrength.value = (0.1 + 0.16 * f.open + 0.08 * f.bloomU.uActive.value) * (1 + tod.uNight.value * 2.2) * (f.glow ?? 1)
      f.group.rotation.x = Math.sin(t * 1.1 + f.seed) * 0.022
      f.group.rotation.z = Math.sin(t * 0.83 + f.seed * 2.1) * 0.028
    })
  })

  return (
    <group>
      {flowers.map((f, i) => <primitive key={i} object={f.group} />)}
    </group>
  )
}
