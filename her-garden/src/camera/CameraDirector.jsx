import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { PATH, heightAt } from '../world/terrain'
import { useValley, live } from '../store'
import { windUniforms } from '../shaders/wind'
import { SPECIES } from '../flowers/geometry'
import { SPOTS, WINDOW, P_FINALE, END, nearestSpot, memoryAt, walkScale } from '../memory/layout'
import { cam, nextMemory, prevMemory, openPhoto } from '../memory/nav'

const damp = THREE.MathUtils.damp
const BASE_FOV = 55

/**
 * Cinematic camera:
 *  - intro: a wide view over the garden glides down to flower-head height
 *  - scroll / swipe / arrow keys: walk along the path through the memories, oldest first
 *  - near a memory flower the view turns to face it and the walk settles on it
 *  - the view leans gently toward the cursor
 *  - drag: look around   - mouse move: flowers bend away from the cursor
 *  - click a memory flower: open its photo; click another flower: fly in to explore it
 *  - at the end of the path: look up to the sky where the fireflies write
 */
export default function CameraDirector() {
  const { camera, gl } = useThree()
  const focus = useValley((s) => s.focus)
  const s = useMemo(() => ({
    p: 0, pT: 0, intro: 0, yaw: 0, pitch: 0, yawT: 0, pitchT: 0, f: 0, mem: 0, fin: 0,
    lastInput: -10, drag: null, moved: 0, pointerT: 0, cx: 0, cy: 0, cxS: 0, cyS: 0,
    pos: new THREE.Vector3(), look: new THREE.Vector3(), focusPos: new THREE.Vector3(), focusLook: new THREE.Vector3(),
  }), [])
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), q: new THREE.Vector3(), e: new THREE.Vector3() }), [])
  const fTween = useRef()

  // the buttons, timeline dots and keys move the walk through here
  useEffect(() => {
    cam.go = (p) => {
      s.pT = THREE.MathUtils.clamp(p, 0, END)
      s.lastInput = live.time
      if (useValley.getState().focus) useValley.getState().set({ focus: null })
    }
    cam.jump = (p) => { cam.go(p); s.p = s.pT }
    cam.target = () => s.pT
  }, [])

  // intro flight: waits on the wide view until she presses Begin (which also starts the music)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    if (q.has('p')) { s.intro = 1; s.p = s.pT = Number(q.get('p')); useValley.getState().set({ began: true, started: true }); return }
    let tw = null
    const fly = () => { tw ??= gsap.to(s, { intro: 1, duration: 9, ease: 'power2.inOut', delay: 0.6, onComplete: () => useValley.getState().set({ started: true }) }) }
    if (useValley.getState().began) fly()
    const unsub = useValley.subscribe((st) => st.began && fly())
    return () => { unsub(); tw?.kill() }
  }, [])

  // focus in / out on a flower
  useEffect(() => {
    fTween.current?.kill()
    if (focus) {
      const h = focus.position
      const dir = tmp.a.set(camera.position.x - h.x, 0, camera.position.z - h.z).normalize()
      s.focusLook.set(h.x, h.y + 0.02, h.z)
      s.focusPos.set(h.x + dir.x * 0.75, h.y + 0.3, h.z + dir.z * 0.75)
      fTween.current = gsap.to(s, { f: 1, duration: 1.8, ease: 'power3.inOut' })
    } else {
      fTween.current = gsap.to(s, { f: 0, duration: 1.6, ease: 'power3.inOut' })
    }
  }, [focus])

  // input
  useEffect(() => {
    const el = gl.domElement
    const st = () => useValley.getState()
    const leaveFocus = () => st().focus && st().set({ focus: null })
    const onWheel = (e) => {
      e.preventDefault()
      if (s.intro < 0.98 || st().lightbox !== null) return
      leaveFocus()
      s.pT = THREE.MathUtils.clamp(s.pT + e.deltaY * 0.00014 * walkScale(s.pT), 0, END)
      s.lastInput = live.time
    }
    const pointerToRay = (e) => {
      const r = el.getBoundingClientRect()
      tmp.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      tmp.ray.setFromCamera(tmp.ndc, camera)
      return tmp.ray.ray
    }
    const groundHit = (ray) => {
      // march the height field
      let prev = 0
      for (let t = 0.5; t < 90; t += t < 10 ? 0.15 : 0.6) {
        ray.at(t, tmp.q)
        if (tmp.q.y < heightAt(tmp.q.x, tmp.q.z) + 0.35) {
          ray.at((t + prev) / 2, tmp.q)
          return tmp.q
        }
        prev = t
      }
      return null
    }
    const onDown = (e) => {
      s.drag = { x: e.clientX, y: e.clientY, yaw: s.yawT, pitch: s.pitchT, p: s.pT, touch: e.pointerType === 'touch', axis: null }
      s.moved = 0
      el.setPointerCapture?.(e.pointerId)
    }
    const onMove = (e) => {
      if (s.drag) {
        const dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y
        s.moved = Math.max(s.moved, Math.hypot(dx, dy))
        s.lastInput = live.time
        if (s.drag.touch) {
          // phones: swipe up to walk forward, swipe sideways to look around
          if (!s.drag.axis && s.moved > 10) s.drag.axis = Math.abs(dy) > Math.abs(dx) ? 'walk' : 'look'
          if (s.drag.axis === 'walk' && s.intro >= 0.98 && st().lightbox === null) {
            leaveFocus()
            s.pT = THREE.MathUtils.clamp(s.drag.p - dy * 0.0002 * walkScale(s.drag.p), 0, END)   // about one memory per swipe
          } else if (s.drag.axis === 'look') s.yawT = s.drag.yaw - dx * 0.005
          return
        }
        s.yawT = s.drag.yaw - dx * 0.004
        s.pitchT = THREE.MathUtils.clamp(s.drag.pitch - dy * 0.003, -0.5, 0.45)
        el.style.cursor = 'grabbing'
        return
      }
      const rr = el.getBoundingClientRect()
      s.cx = ((e.clientX - rr.left) / rr.width) * 2 - 1
      s.cy = -(((e.clientY - rr.top) / rr.height) * 2 - 1)
      const hit = groundHit(pointerToRay(e))
      if (hit) {
        windUniforms.uPointer.value.copy(hit)
        s.pointerT = live.time
      }
      el.style.cursor = nearestMemory(pointerToRay(e)) || nearestFlower(pointerToRay(e)) ? 'pointer' : 'grab'
    }
    const onUp = (e) => {
      const wasClick = s.drag && s.moved < 8
      if (s.drag?.touch) s.yawT = 0   // let the view swing back to the path after a sideways look
      s.drag = null
      el.style.cursor = 'grab'
      if (!wasClick || s.intro < 0.98) return
      const m = nearestMemory(pointerToRay(e))
      if (m) return openPhoto(m.i)
      const h = nearestFlower(pointerToRay(e))
      if (h) {
        const sp = SPECIES[h.type]
        st().set({ focus: { name: sp.name, latin: sp.latin, position: { x: h.x, y: h.y, z: h.z }, id: Math.random() } })
      } else leaveFocus()
    }
    const onKey = (e) => {
      if (e.key === 'Escape') { if (st().lightbox !== null) st().set({ lightbox: null }); else leaveFocus() }
      if (s.intro < 0.98) return
      if (e.key === ' ' && e.target instanceof Element && e.target.closest('button, a, input, textarea')) return // space presses that button instead
      if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); nextMemory() }
      if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); prevMemory() }
    }
    const nearestMemory = (ray) => {
      let best = null, bd = 1e9
      for (const m of SPOTS) {
        tmp.b.set(m.top.x - camera.position.x, m.top.y - camera.position.y, m.top.z - camera.position.z)
        const along = tmp.b.dot(ray.direction)
        if (along < 0.3 || along > 30) continue
        const perp = Math.sqrt(Math.max(0, tmp.b.lengthSq() - along * along))
        if (perp < 0.3 && along < bd) { bd = along; best = m }
      }
      return best
    }
    const nearestFlower = (ray) => {
      let best = null, bd = 1e9
      for (const h of live.flowerHeads) {
        tmp.b.set(h.x - camera.position.x, h.y - camera.position.y, h.z - camera.position.z)
        const along = tmp.b.dot(ray.direction)
        if (along < 0.3 || along > 22) continue
        const perp = Math.sqrt(Math.max(0, tmp.b.lengthSq() - along * along))
        const tol = 0.06 + 0.1 * h.s + along * 0.004
        if (perp < tol && along < bd) { bd = along; best = h }
      }
      return best
    }
    el.style.cursor = 'grab'
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    window.addEventListener('keydown', onKey)
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      window.removeEventListener('keydown', onKey)
    }
  }, [camera, gl])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = live.time
    // idle: let the look relax back with a very slow drift (no walking on its own: she sets the pace)
    const idle = t - s.lastInput
    if (!s.drag && idle > 5) {
      s.yawT = damp(s.yawT, Math.sin(t * 0.05) * 0.12, 0.4, dt)
      s.pitchT = damp(s.pitchT, Math.sin(t * 0.07) * 0.02, 0.4, dt)
    }
    // once the scrolling stops close to a memory, settle on it
    if (!s.drag && idle > 0.45 && s.intro >= 1) {
      const m = nearestSpot(s.pT)
      if (m && Math.abs(s.pT - m.p) < WINDOW * 0.9) s.pT = damp(s.pT, m.p, 3, dt)
    }
    s.p = damp(s.p, s.pT, 1.6, dt)
    live.progress = s.p
    // the view follows the cursor slightly, on top of any drag-look
    s.cxS = damp(s.cxS, s.cx, 2, dt)
    s.cyS = damp(s.cyS, s.cy, 2, dt)
    s.yaw = damp(s.yaw, s.yawT - s.cxS * 0.22, 5, dt)
    s.pitch = damp(s.pitch, s.pitchT + s.cyS * 0.1, 5, dt)
    windUniforms.uPointerOn.value = damp(windUniforms.uPointerOn.value, t - s.pointerT < 1.5 ? 1 : 0, 3, dt)

    // path pose
    const p = Math.min(s.p, 0.995)
    const a = PATH.getPointAt(p, tmp.a)
    a.y = heightAt(a.x, a.z) + 0.88 + Math.sin(t * 0.6) * 0.025 // flower-head height
    const ahead = PATH.getPointAt(Math.min(p + 0.035, 1), tmp.b)
    const dir = ahead.sub(a).setY(0).normalize()

    // near a memory the view turns to its flower: strongest at the memory, easing off either side
    const m = nearestSpot(s.p) ?? { p: -10, top: a }   // no memories at all: weight below is 0
    const dm = s.p - m.p
    const wMem = THREE.MathUtils.smoothstep(dm, -WINDOW * 1.6, -WINDOW * 0.35) * (1 - THREE.MathUtils.smoothstep(dm, WINDOW * 0.35, WINDOW * 1.3))
    s.mem = damp(s.mem, wMem * (1 - s.f), 4, dt)
    // glide (not jump) to the next flower when the nearest one changes: with flowers close together
    // that change happens while the view is still partly turned toward the last one
    if (!s.memPt) s.memPt = m.top.clone()
    s.memPt.lerp(m.top, 1 - Math.exp(-6 * dt))
    const portrait = camera.aspect < 0.9
    const toMem = tmp.c.set(s.memPt.x - a.x, s.memPt.y - (portrait ? 0.13 : 0.05) - a.y, s.memPt.z - a.z) // aim a little low so the bloom sits above the caption
    const memDist = toMem.length()
    toMem.normalize()
    const fwd = tmp.d.set(dir.x, -0.04, dir.z).normalize().lerp(toMem, s.mem).normalize()

    // at the end of the path the view lifts toward the sky where the fireflies write
    s.fin = damp(s.fin, s.p > P_FINALE - 0.01 ? 1 : 0, 1.2, dt)

    // drag-look and cursor lean turn the view
    const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw)
    const fx = fwd.x * cy - fwd.z * sy, fz = fwd.x * sy + fwd.z * cy, fl = Math.hypot(fwd.x, fwd.z) || 1
    const lookPath = tmp.q.set(a.x + (fx / fl) * 6, a.y + (fwd.y / fl) * 6 + Math.tan(s.pitch) * 6 + s.fin * 0.75, a.z + (fz / fl) * 6)

    // zoom in on the memory flower so its photo reads well (wider on a phone held upright, so it fits)
    const needH = Math.max(1.35, 1.0 / camera.aspect)
    const memFov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(needH / 2 / Math.max(memDist, 0.5))), 38, 66)
    // the epilogue: past the end of the path the view rises and draws back over the whole field
    const zr = THREE.MathUtils.smoothstep(s.p, 1, END)
    const zoom = zr * zr * (3 - 2 * zr)
    live.zoom = zoom
    const fov = THREE.MathUtils.lerp(THREE.MathUtils.lerp(BASE_FOV, memFov, s.mem), 60, zoom)
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix() }

    // intro: a wide view across the garden, gliding forward and down into the flowers
    const e = s.intro
    s.pos.set(THREE.MathUtils.lerp(a.x + 3, a.x, e), THREE.MathUtils.lerp(a.y + 4.2, a.y, e), THREE.MathUtils.lerp(a.z + 16, a.z, e))
    s.look.set(THREE.MathUtils.lerp(a.x - 1, lookPath.x, e), THREE.MathUtils.lerp(a.y - 1.2, lookPath.y, e), THREE.MathUtils.lerp(a.z - 14, lookPath.z, e))
    if (zoom > 0) {
      const rise = 34 * THREE.MathUtils.smoothstep(zoom, 0, 0.85), back = 38 * zoom * zoom, turn = 0.35 * zoom
      const bx = -dir.x * back, bz = -dir.z * back, c = Math.cos(turn), sn = Math.sin(turn)
      s.pos.set(a.x + bx * c - bz * sn, a.y + rise, a.z + bx * sn + bz * c)
      const fx2 = a.x + dir.x * 70, fz2 = a.z + dir.z * 70
      s.look.lerp(tmp.e.set(fx2, heightAt(fx2, fz2) + 2, fz2), THREE.MathUtils.smoothstep(zoom, 0, 0.7))
    }
    // exploring a flower
    if (s.f > 0) {
      s.pos.lerp(s.focusPos, s.f)
      s.look.lerp(s.focusLook, s.f)
    }
    camera.position.copy(s.pos)
    camera.lookAt(s.look)

    // tell the flowers and the page where we are
    const cur = s.intro >= 0.98 ? memoryAt(s.p, 0.75) : -1
    live.memory = cur
    const v = useValley.getState()
    const fin = s.p > P_FINALE, epi = s.p > 1.035
    if (v.memory !== cur || v.finale !== fin || v.epilogue !== epi || Math.abs(v.scrolled - s.p) > 0.01) v.set({ memory: cur, finale: fin, epilogue: epi, scrolled: s.p })
  })
  return null
}
