// The epilogue's field: as the view rises over the garden at night, thousands of small empty flowers
// light up across it, spreading outward from where she stands: the weeks still to be filled.
// Each is a soft glowing ring with an empty middle, like the memory flowers before a photo goes in.
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PATH, heightAt, rng } from '../world/terrain'
import { FOG } from '../world/Landscape'
import { live } from '../store'
import { lifetime } from './lifetime'

const vert = /* glsl */ `
  attribute float aSeed, aDelay; attribute vec3 aColor;
  uniform float uZoom, uTime, uPx, uFogNear, uFogFar;
  varying float vA; varying vec3 vColor; varying float vSize;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = -mv.z;
    float on = smoothstep(aDelay, aDelay + 0.12, uZoom);
    float breathe = 0.72 + 0.28 * sin(uTime * (0.5 + aSeed * 0.7) + aSeed * 60.0);
    vA = on * breathe * (1.0 - 0.75 * smoothstep(uFogNear, uFogFar * 1.1, d));
    vColor = aColor;
    float px = uPx * (0.55 + 0.35 * aSeed) / d;
    vSize = clamp(px, 2.5, 26.0);
    gl_PointSize = vSize;
    gl_Position = projectionMatrix * mv;
  }
`
const frag = /* glsl */ `
  varying float vA; varying vec3 vColor; varying float vSize;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r = length(q);
    if (r > 1.0) discard;
    // big enough to see: a ring with an empty middle; tiny ones far away are just soft points of light
    float ring = exp(-pow((r - 0.62) / 0.16, 2.0)) + 0.12 * (1.0 - r);
    float dot_ = exp(-r * r * 3.0);
    float shape = mix(dot_, ring, smoothstep(5.0, 11.0, vSize));
    gl_FragColor = vec4(vColor * shape * vA * 1.4, 1.0);
  }
`

export default function FutureField() {
  const mat = useMemo(() => {
    const L = lifetime()
    // one light for every week still to come, when we know it; otherwise a lifetime's worth, less the ones already lived together
    const count = THREE.MathUtils.clamp(L.left ?? L.weeks - (L.week || 0), 600, 6000)
    const R = rng(2412)
    const end = PATH.getPointAt(0.995), fwd = PATH.getPointAt(1).sub(end).setY(0).normalize()
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x)
    const pos = new Float32Array(count * 3), seed = new Float32Array(count), delay = new Float32Array(count), col = new Float32Array(count * 3)
    const palette = ['#ffd9a0', '#ffc2d4', '#fff1d6', '#ffb59a', '#e8d4ff'].map((h) => new THREE.Color(h))
    for (let i = 0; i < count; i++) {
      // mostly ahead and to the sides, thinning toward the horizon; a few behind
      const ahead = R() < 0.85
      const ang = (R() * 2 - 1) * (ahead ? 1.35 : Math.PI)
      const dist = 3 + 230 * Math.pow(R(), ahead ? 0.85 : 1.2) * (ahead ? 1 : 0.5)
      const dx = Math.cos(ang) * dist, dz = Math.sin(ang) * dist
      const x = end.x + fwd.x * dx + side.x * dz, z = end.z + fwd.z * dx + side.z * dz
      pos.set([x, heightAt(x, z) + 0.75 + R() * 0.35, z], i * 3)
      seed[i] = R()
      delay[i] = 0.18 + 0.62 * Math.min(dist / 233, 1) + R() * 0.06   // a wave spreading out from where she stands
      palette[Math.floor(R() * palette.length)].toArray(col, i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    const m = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uZoom: { value: 0 }, uTime: { value: 0 }, uPx: { value: 800 }, uFogNear: { value: FOG.near }, uFogFar: { value: FOG.far } },
    })
    const pts = new THREE.Points(g, m)
    pts.frustumCulled = false
    pts.renderOrder = 3
    return pts
  }, [])

  useFrame(({ size, gl }) => {
    const u = mat.material.uniforms
    mat.visible = live.zoom > 0.01
    u.uZoom.value = live.zoom
    u.uTime.value = live.time
    u.uPx.value = size.height * gl.getPixelRatio()
  })
  return <primitive object={mat} />
}
