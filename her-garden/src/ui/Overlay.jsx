import { useEffect, useRef, useState } from 'react'
import { useValley, live } from '../store'
import { setMusic, setSong } from '../audio/music'
import { GARDEN, MEMORIES } from '../memories'
import { SPOTS, SPACING, P_FINALE, COMING, SONG_SWITCH, chapterAt, comingAt } from '../memory/layout'
import { SkyLyrics } from './Lyrics'
import { goToMemory, nextMemory, prevMemory, restart, openPhoto } from '../memory/nav'
import { photoURL } from '../memory/photos'
import { lifetime, fmt } from '../memory/lifetime'

const Icon = {
  soundOn: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" /></svg>,
  soundOff: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9.5l5 5M22 9.5l-5 5" fill="none" /></svg>,
  full: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" /></svg>,
  prev: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" fill="none" /></svg>,
  next: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6" fill="none" /></svg>,
  close: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" /></svg>,
  photo: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="none" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" fill="none" /></svg>,
}

const ORDINAL = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']

/** with a second song: which one the walk is in (a little give either side, so a pause right on the
 *  spot doesn't flip back and forth) */
function useSongByWalk() {
  useEffect(() => {
    if (SONG_SWITCH === null) return
    let raf = 0, k = 0
    const tick = () => {
      const p = live.progress
      if (k === 0 && p > SONG_SWITCH) k = 1
      else if (k === 1 && p < SONG_SWITCH - 0.006) k = 0
      setSong(k)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
}

/** a chapter's title, fading in and out as she walks through the gap before its first memory */
function ChapterCard() {
  const ref = useRef()
  const [c, setC] = useState(null)
  useEffect(() => {
    let raf = 0, shown = null
    const tick = () => {
      const st = useValley.getState()
      const at = st.started && st.lightbox === null && !st.focus ? chapterAt(live.progress) : null
      if (at && at.c !== shown) { shown = at.c; setC(at.c) }
      if (ref.current) ref.current.style.opacity = at ? at.o : 0
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div ref={ref} className="chapter" aria-live="polite">
      {c && <>
        <span className="kicker">Chapter {ORDINAL[c.n] ?? c.n + 1}</span>
        <h2>{c.title}</h2>
        <span className="flourish" aria-hidden="true" />
      </>}
    </div>
  )
}

/** past the last memory: the day you're counting toward, over the row of flowers still to fill */
function ComingCard() {
  const ref = useRef()
  useEffect(() => {
    if (!COMING) return
    let raf = 0
    const tick = () => {
      const st = useValley.getState()
      if (ref.current) ref.current.style.opacity = st.started && st.lightbox === null && !st.focus ? comingAt(live.progress) : 0
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  if (!COMING) return null
  const n = COMING.left
  return (
    <div ref={ref} className="chapter coming" aria-live="polite">
      <span className="kicker">{n ? 'Coming up' : 'Today'}</span>
      <h2>Our {COMING.target}-day anniversary</h2>
      <p>{COMING.date} · {n ? `${n === 1 ? 'one more flower' : `${n} more flowers`} to fill` : 'every flower filled'}</p>
      <span className="flourish" aria-hidden="true" />
    </div>
  )
}

const dayOf = (m) => (m?.day ? `Day ${m.day}` : '')

export default function Overlay() {
  const { began, started, scrolled, focus, sound, memory, lightbox, finale, epilogue, set } = useValley()
  const [L] = useState(() => lifetime())
  const toggleSound = () => { setMusic(!sound); set({ sound: !sound }) }
  const begin = () => { setMusic(true); set({ began: true, sound: true }) }
  const letter = GARDEN.letter?.filter(Boolean) ?? []
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())
  const m = memory >= 0 ? MEMORIES[memory] : null
  const lb = lightbox !== null ? MEMORIES[lightbox] : null
  const closeRef = useRef()

  useEffect(() => { document.title = `${GARDEN.title} · for ${GARDEN.forName}` }, [])
  useSongByWalk()
  useEffect(() => { if (lb) closeRef.current?.focus() }, [lightbox])

  return (
    <div className="ui">
      <header className={`bar ${began ? '' : 'hide'}`}>
        <span className="brand">{GARDEN.title}<small>For {GARDEN.forName}</small></span>
        <nav>
          <button className="pill" onClick={toggleSound} aria-pressed={sound} title={GARDEN.music ? 'Our song' : 'Garden sounds'}>
            {sound ? Icon.soundOn : Icon.soundOff}<span>{sound ? 'Sound on' : 'Sound off'}</span>
          </button>
          <button className="pill icon" onClick={toggleFull} aria-label="Fullscreen" title="Fullscreen">{Icon.full}</button>
        </nav>
      </header>

      {/* the opening: her name and a Begin button over the wide view of the garden. Begin starts the music */}
      <div className={`gate ${began ? '' : 'on'}`} aria-hidden={began}>
        <span className="for">For</span>
        <span className="name">{GARDEN.forName}</span>
        {L.week ? (
          <div className="life">
            <p>An average lifetime is about <b>{fmt(L.days)}</b> days.</p>
            <p>That's <b>{fmt(L.weeks)}</b> weeks.</p>
            <p className="ours">{GARDEN.dayMarks ? `Today is day ${fmt(L.day)} of ours.` : `This is week ${L.week} of ours.`}</p>
          </div>
        ) : (
          <><h1>{GARDEN.title}</h1><p>{GARDEN.subtitle}</p></>
        )}
        <button className="pill begin" onClick={begin} tabIndex={began ? -1 : 0}>Begin</button>
        <small>{Icon.soundOn}Best with your sound on</small>
      </div>

      {/* while the camera glides down into the garden */}
      <div className={`intro ${began && !started ? 'on' : ''}`} aria-hidden={!began || started}>
        <p>{GARDEN.subtitle}</p>
      </div>

      <SkyLyrics />
      <ChapterCard />
      <ComingCard />

      {/* the epilogue: the view rises over the whole field, full of empty flowers still to fill */}
      <div className={`epilogue ${epilogue ? 'on' : ''}`} aria-hidden={!epilogue}>
        {L.week ? (
          <>
            <p>A lifetime is about {fmt(L.weeks)} weeks.</p>
            <h2>We've filled {L.week}.</h2>
            <p>{GARDEN.epilogueNote || (L.left ? `About ${fmt(L.left)} are still waiting for us. Let's fill every one, together.` : 'All the rest are still out there, waiting for us to fill them together.')}</p>
          </>
        ) : (
          <>
            <h2>And so many more to come.</h2>
            <p>{GARDEN.epilogueNote || "Every empty flower out there is a memory we haven't made yet."}</p>
          </>
        )}
        <button className="pill" onClick={restart} tabIndex={epilogue ? 0 : -1}>Walk through it again</button>
      </div>

      <div className={`scroll-hint ${started && scrolled < 0.004 && !focus && lightbox === null ? 'on' : ''}`}>
        <span className="track"><span className="dot" /></span>
        <span>Scroll or swipe up to walk · tap a flower</span>
      </div>

      {/* the timeline: one dot per memory, in the order you walk past them */}
      <nav className={`timeline ${started && !epilogue ? 'on' : ''}`} aria-label="Memories" style={{ '--gapf': SPACING / P_FINALE }}>
        <span className="rail"><span style={{ transform: `scaleY(${Math.min(scrolled / P_FINALE, 1)})` }} /></span>
        {SPOTS.map((s) => (
          <button key={s.i} className={`stop ${memory === s.i ? 'here' : ''} ${scrolled > s.p - 0.005 ? 'past' : ''}`}
            style={{ top: `${(s.p / P_FINALE) * 100}%` }} onClick={() => goToMemory(s.i)}
            aria-label={[dayOf(MEMORIES[s.i]), MEMORIES[s.i].date, MEMORIES[s.i].title].filter(Boolean).join(': ')}>
            <span className="label">{dayOf(MEMORIES[s.i]) || MEMORIES[s.i].date || MEMORIES[s.i].title}</span>
          </button>
        ))}
        <button className={`stop end ${finale ? 'here' : ''}`} style={{ top: '100%' }} onClick={() => nextMemory()} aria-label="The end of the path">♥</button>
      </nav>

      <div className={`dock ${started && lightbox === null && !focus ? 'on' : ''}`}>
        <article className={`card ${m && !finale ? 'on' : ''}`} aria-live="polite">
          {m && (
            <>
              {m.day && <span className="day">{dayOf(m)}</span>}
              <span className="kicker">{m.date}<span>{memory + 1} / {MEMORIES.length}</span></span>
              <h2>{m.title}</h2>
              {m.text && <p>{m.text}</p>}
              {m.photo && <button className="pill" onClick={() => openPhoto(memory)}>{Icon.photo}<span>See the photo</span></button>}
            </>
          )}
        </article>
        <div className={`finale ${finale && !epilogue ? 'on' : ''} ${letter.length ? 'letter' : ''}`}>
          {letter.length ? <div className="letter-body">{letter.map((t, i) => <p key={i}>{t}</p>)}</div> : <p>{GARDEN.finaleNote}</p>}
        </div>
        <div className={`steps ${epilogue ? 'gone' : ''}`}>
          <button className="pill icon" onClick={prevMemory} aria-label="Previous memory" disabled={scrolled < 0.01}>{Icon.prev}</button>
          {!epilogue && <button className="pill" onClick={nextMemory}>
            <span>{finale ? 'Keep walking' : memory === MEMORIES.length - 1 ? 'Onward' : memory >= 0 ? 'Next memory' : 'Walk on'}</span>{Icon.next}
          </button>}
        </div>
      </div>

      <div className={`focus-card ${focus ? 'on' : ''}`}>
        {focus && (
          <>
            <strong>{focus.name}</strong>
            <em>{focus.latin}</em>
            <button className="pill" onClick={() => set({ focus: null })}>Return to the path</button>
          </>
        )}
      </div>

      {/* a memory's photo, full screen */}
      <div className={`lightbox ${lb ? 'on' : ''}`} onClick={(e) => e.target === e.currentTarget && set({ lightbox: null })} role="dialog" aria-modal="true" aria-hidden={!lb} aria-label={lb ? lb.title : undefined}>
        {lb && (
          <figure>
            <img src={photoURL(lb.photo)} alt={lb.title} />
            <figcaption>
              {lb.day && <span className="day">{dayOf(lb)}</span>}
              <span className="kicker">{lb.date}<span>{lightbox + 1} / {MEMORIES.length}</span></span>
              <h2>{lb.title}</h2>
              {lb.text && <p>{lb.text}</p>}
            </figcaption>
          </figure>
        )}
        <button ref={closeRef} className="pill icon close" onClick={() => set({ lightbox: null })} aria-label="Close">{Icon.close}</button>
        <button className="pill icon side prev" onClick={prevMemory} disabled={lightbox === 0} aria-label="Previous memory">{Icon.prev}</button>
        <button className="pill icon side next" onClick={() => (lightbox === MEMORIES.length - 1 ? set({ lightbox: null }) : nextMemory())} aria-label="Next memory">{Icon.next}</button>
      </div>
    </div>
  )
}
