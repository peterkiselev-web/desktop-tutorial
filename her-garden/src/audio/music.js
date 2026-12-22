// The music. Your own song (GARDEN.music) plays if its file is there; otherwise, or if it cannot be
// played, the garden's own piano piece does (public/music/garden-theme.mp3, made by tools/compose.py).
// The garden sounds (wind, leaves, birds) play softly underneath. Browsers only allow sound after a
// tap or click, so this starts from the Begin button.
import { GARDEN } from '../memories'
import { photoURL } from '../memory/photos'
import { setAmbience } from './ambience'

export const THEME = 'music/garden-theme.mp3'
const LEVEL = 0.8
let el = null, ctx = null, gain = null, on = false, fadeTimer = 0

function setup() {
  const sources = [GARDEN.music, THEME].filter(Boolean)
  let k = 0
  el = new Audio()
  el.loop = true
  el.preload = 'auto'
  el.addEventListener('error', () => {
    if (++k >= sources.length) return
    el.src = photoURL(sources[k])
    if (on) el.play().catch(() => {})
  })
  el.src = photoURL(sources[0])
  if (import.meta.env.DEV) window.__music = el   // for checking playback while developing
  // iPhones: play even when the ring/silent switch is on silent (Safari 16.4 and later)
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch { /* older browsers */ }
  // route through Web Audio so the volume can fade (phones ignore the element's own volume)
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    gain = ctx.createGain()
    gain.gain.value = 0
    ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination)
  } catch {
    ctx = null
  }
  // pause while the page is hidden (another tab, phone locked) and pick up again on return
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) el.pause()
    else if (on) el.play().catch(() => {})
  })
}

function fadeTo(v, seconds, done) {
  clearTimeout(fadeTimer)
  if (ctx) {
    const t = ctx.currentTime
    gain.gain.cancelScheduledValues(t)
    gain.gain.setValueAtTime(gain.gain.value, t)
    gain.gain.linearRampToValueAtTime(v, t + seconds)
  } else el.volume = Math.min(v, 1)
  if (done) fadeTimer = setTimeout(done, seconds * 1000 + 50)
}

/** where your own song (GARDEN.music) is, in seconds, while it is playing; null otherwise
 *  (sound off, not started, or the garden's piano piece playing instead). The sky lyrics follow it. */
export function songTime() {
  if (!el || !on || el.paused || !GARDEN.music || !el.currentSrc.endsWith(GARDEN.music.replace(/^\.?\//, ''))) return null
  return el.currentTime
}

/** turn the music (and the garden sounds under it) on or off, fading either way */
export function setMusic(v) {
  if (v && !el) setup()
  if (!el) return
  on = v
  if (v) {
    ctx?.resume()
    el.play().catch(() => {})
    fadeTo(LEVEL, 5)
  } else fadeTo(0, 1.2, () => !on && el.pause())
  setAmbience(v, 0.3)
}
