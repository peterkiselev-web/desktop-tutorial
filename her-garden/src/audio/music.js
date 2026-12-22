// The music. Your own song (GARDEN.music) plays if its file is there; otherwise, or if it cannot be
// played, the garden's own piano piece does (public/music/garden-theme.mp3, made by tools/compose.py).
// With a second song (GARDEN.music2), the walk crossfades into it partway (see SONG_SWITCH in
// memory/layout.js) and back again if she walks back. The garden sounds (wind, leaves, birds) play
// softly underneath. Browsers only allow sound after a tap or click, so this starts from Begin.
import { GARDEN } from '../memories'
import { photoURL } from '../memory/photos'
import { setAmbience } from './ambience'

export const THEME = 'music/garden-theme.mp3'
const LEVEL = 0.8
let ctx = null, on = false, cur = 0
const tracks = []

function track(sources) {
  const t = { el: new Audio(), gain: null, timer: 0, broken: false, k: 0 }
  t.el.loop = true
  t.el.preload = 'auto'
  t.el.addEventListener('error', () => {
    if (++t.k >= sources.length) {
      t.broken = true
      if (tracks[cur] === t && cur > 0) setSong(0)   // the second song can't play: stay with the first
      return
    }
    t.el.src = photoURL(sources[t.k])
    if (on && tracks[cur] === t) t.el.play().catch(() => {})
  })
  t.el.src = photoURL(sources[0])
  // route through Web Audio so the volume can fade (phones ignore the element's own volume)
  if (ctx) {
    try {
      t.gain = ctx.createGain()
      t.gain.gain.value = 0
      ctx.createMediaElementSource(t.el).connect(t.gain).connect(ctx.destination)
    } catch { t.gain = null }
  }
  return t
}

function setup() {
  // iPhones: play even when the ring/silent switch is on silent (Safari 16.4 and later)
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch { /* older browsers */ }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch { ctx = null }
  tracks.push(track([GARDEN.music, THEME].filter(Boolean)))
  if (GARDEN.music2) tracks.push(track([GARDEN.music2]))
  if (import.meta.env.DEV) window.__music = tracks   // for checking playback while developing
  // pause while the page is hidden (another tab, phone locked) and pick up again on return
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) tracks.forEach((t) => t.el.pause())
    else if (on) tracks[cur].el.play().catch(() => {})
  })
}

/** fade a track to volume v over `seconds`, along a gentle S-curve; then `done` */
function fade(t, v, seconds, done) {
  clearTimeout(t.timer)
  if (t.gain) {
    const g = t.gain.gain, now = ctx.currentTime, from = g.value
    g.cancelScheduledValues(now)
    if (Math.abs(from - v) < 0.002 || seconds <= 0) g.setValueAtTime(v, now)
    else {
      const curve = new Float32Array(48)
      for (let i = 0; i < curve.length; i++) curve[i] = from + (v - from) * (0.5 - 0.5 * Math.cos((Math.PI * i) / (curve.length - 1)))
      g.setValueCurveAtTime(curve, now, seconds)
    }
  } else t.el.volume = Math.min(v, 1)
  if (done) t.timer = setTimeout(done, seconds * 1000 + 60)
}

/** where your own song (GARDEN.music) is, in seconds, while it is the one playing; null otherwise
 *  (sound off, not started, the second song playing, or the garden's piano piece instead).
 *  The sky lyrics follow it. */
export function songTime() {
  const t = tracks[0]
  if (!t || !on || cur !== 0 || t.el.paused || !GARDEN.music || !t.el.currentSrc.endsWith(GARDEN.music.replace(/^\.?\//, ''))) return null
  return t.el.currentTime
}

/** which song should be playing: 0 the first, 1 the second (GARDEN.music2). Changing it while the
 *  music is on lets the first song sigh away, a breath of quiet, and the other rise in its place. */
export function setSong(k) {
  if (k === cur) return
  if (!tracks.length) { cur = k; return }           // not started yet: Begin starts this one
  if (!tracks[k] || tracks[k].broken) return
  const from = tracks[cur], to = tracks[k]
  cur = k
  if (!on) return
  fade(from, 0, 7, () => { if (tracks[cur] !== from || !on) from.el.pause() })
  clearTimeout(to.timer)
  to.timer = setTimeout(() => {
    if (!on || tracks[cur] !== to) return
    to.el.play().catch(() => {})
    fade(to, LEVEL, 9)
  }, 2600)
}

/** turn the music (and the garden sounds under it) on or off, fading either way */
export function setMusic(v) {
  if (v && !tracks.length) setup()
  if (!tracks.length) return
  on = v
  if (cur >= tracks.length || tracks[cur].broken) cur = 0
  const t = tracks[cur]
  if (v) {
    ctx?.resume()
    t.el.play().catch(() => {})
    fade(t, LEVEL, 5)
  } else tracks.forEach((x) => fade(x, 0, 1.2, () => (!on || tracks[cur] !== x) && x.el.pause()))
  setAmbience(v, 0.3)
}
