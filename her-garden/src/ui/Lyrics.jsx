// The song's words in the sky. GARDEN.lyrics holds one line each, '[m:ss.xx] words', optionally
// followed by ' | ' and a translation; each line drifts in above the garden as it is sung and fades
// as the next begins. They follow your own song only (not the garden's piano piece), and only
// while it is playing. LyricsTap (the page ?lyrics=tap) is how you time them.
import { useEffect, useRef, useState } from 'react'
import { GARDEN } from '../memories'
import { useValley, live } from '../store'
import { songTime } from '../audio/music'
import { photoURL } from '../memory/photos'
import { chapterAt, comingAt } from '../memory/layout'

const HOLD = 9   // a line stays at most this long (s) when the next one is far off (an instrumental break)

/** '[1:02.35] words | translation' lines -> [{ t, line, tr }], in time order. Lines without a time are skipped. */
export function parseLyrics(src) {
  const out = []
  for (const raw of String(src || '').split(/\r?\n/)) {
    const m = /^\s*\[(\d+):(\d{1,2}(?:[.:]\d+)?)\]\s*(.*)$/.exec(raw)
    if (!m) continue
    const [line, tr = ''] = m[3].split(/\s+\|\s+/)
    out.push({ t: +m[1] * 60 + parseFloat(m[2].replace(':', '.')), line: line.trim(), tr: tr.trim() })
  }
  return out.sort((a, b) => a.t - b.t)
}
/** the line being sung at time t (s), or -1 */
export function lineAt(lines, t) {
  if (t === null || t === undefined) return -1
  let i = -1
  for (let k = 0; k < lines.length && lines[k].t <= t; k++) i = k
  if (i < 0 || !lines[i].line) return -1
  const end = Math.min(i + 1 < lines.length ? lines[i + 1].t : Infinity, lines[i].t + HOLD)
  return t < end ? i : -1
}
const fmtTime = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`

function Line({ l, out }) {
  return (
    <div className={`lyric ${out ? 'out' : ''}`}>
      <p>{l.line}</p>
      {l.tr && <small>{l.tr}</small>}
    </div>
  )
}

/** the words in the sky while she walks */
export function SkyLyrics({ lines: given, time = songTime, always = false }) {
  const [lines] = useState(() => given ?? parseLyrics(GARDEN.lyrics))
  const [shown, setShown] = useState({ cur: -1, prev: -1 })
  const box = useRef()
  useEffect(() => {
    if (!lines.length) return
    let raf = 0, cur = -1
    const tick = () => {
      const st = useValley.getState()
      const walking = always || (st.started && st.lightbox === null && !st.focus && !st.finale && !st.epilogue)
      const i = walking ? lineAt(lines, time()) : -1
      if (i !== cur) { setShown({ cur: i, prev: cur }); cur = i }
      // make way for a chapter's title or the "Coming up" card, which use the same sky
      if (box.current && !always) {
        const card = Math.max(0.6 * (chapterAt(live.progress)?.o ?? 0), comingAt(live.progress))
        box.current.style.opacity = 1 - card
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [lines, time, always])
  if (!lines.length) return null
  return (
    <div ref={box} className="lyrics" aria-hidden="true">
      {shown.prev >= 0 && shown.prev !== shown.cur && <Line key={`p${shown.prev}`} l={lines[shown.prev]} out />}
      {shown.cur >= 0 && <Line key={`c${shown.cur}`} l={lines[shown.cur]} />}
    </div>
  )
}

/** ?lyrics=tap : paste the words, play the song, tap as each line begins, copy the timed lines */
export function LyricsTap() {
  const start = String(GARDEN.lyrics || '').split(/\r?\n/).map((s) => s.replace(/^\s*\[[^\]]*\]\s*/, '')).filter(Boolean).join('\n')
  const [text, setText] = useState(start)
  const [stage, setStage] = useState('paste')        // paste -> tap -> done
  const [times, setTimes] = useState([])
  const [now, setNow] = useState(0)
  const [copied, setCopied] = useState(false)
  const audio = useRef(null)
  const lines = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  const timed = lines.map((l, k) => (times[k] !== undefined ? `[${fmtTime(times[k])}] ${l}` : null)).filter(Boolean).join('\n')

  useEffect(() => {
    const a = new Audio(photoURL(GARDEN.music))
    a.preload = 'auto'
    audio.current = a
    let raf = 0
    const tick = () => { setNow(a.currentTime); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); a.pause() }
  }, [])
  const play = () => { const a = audio.current; a.currentTime = 0; a.play().catch(() => {}); setTimes([]); setCopied(false); setStage('tap') }
  const finish = () => { audio.current.pause(); setStage('done') }
  const tap = () => {
    if (stage !== 'tap') return
    const at = audio.current.currentTime
    setTimes((t) => [...t, at])
    if (times.length + 1 >= lines.length) setTimeout(finish, 600)
  }
  const undo = () => setTimes((t) => t.slice(0, -1))
  useEffect(() => {
    const key = (e) => { if (e.code === 'Space' && stage === 'tap') { e.preventDefault(); tap() } }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const copy = async () => {
    try { await navigator.clipboard.writeText(timed); setCopied(true) } catch { document.querySelector('.tap-out')?.select() }
  }
  const preview = useRef(null)
  const [previewing, setPreviewing] = useState(false)
  const playPreview = () => { const a = audio.current; a.currentTime = 0; a.play().catch(() => {}); setPreviewing(true) }
  if (!preview.current || preview.current.src !== timed) preview.current = { src: timed, lines: parseLyrics(timed) }

  const k = times.length
  return (
    <div className="tapper">
      <h1>Time the lyrics</h1>
      {!GARDEN.music && <p className="warn">There's no song set in GARDEN.music yet.</p>}
      {stage === 'paste' && (
        <>
          <p>Paste the words, one line of the song per line. For a translation under a line, add it after a <b>|</b>, like <i>first line | its English</i>.</p>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={12} placeholder="Paste the lyrics here" spellCheck={false} />
          <p>Then press start and tap the big button the moment each line begins. Space works too on a computer.</p>
          <button className="pill big" onClick={play} disabled={!lines.length}>Start the song</button>
        </>
      )}
      {stage === 'tap' && (
        <>
          <p className="clock">{fmtTime(now)} · line {Math.min(k + 1, lines.length)} of {lines.length}</p>
          <p className="last">{k > 0 ? lines[k - 1].split(' | ')[0] : ' '}</p>
          <button className="tap" onClick={tap}>
            <small>Tap when this line starts</small>
            <span>{lines[k]?.split(' | ')[0] ?? 'All done'}</span>
          </button>
          <div className="row">
            <button className="pill" onClick={undo} disabled={!k}>Undo last tap</button>
            <button className="pill" onClick={play}>Start over</button>
            <button className="pill" onClick={finish}>Finish here</button>
          </div>
        </>
      )}
      {stage === 'done' && (
        <>
          <p>Here are the timed lines. Copy them, then paste them into <b>lyrics</b> in memories.private.js, or send them to whoever looks after your garden.</p>
          <textarea className="tap-out" readOnly value={timed} rows={12} />
          <div className="row">
            <button className="pill big" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
            <button className="pill" onClick={playPreview}>Preview</button>
            <button className="pill" onClick={() => setStage('paste')}>Start again</button>
          </div>
          {previewing && <div className="tap-preview"><SkyLyrics key={timed} lines={preview.current.lines} time={() => (audio.current.paused ? null : audio.current.currentTime)} always /></div>}
        </>
      )}
    </div>
  )
}
