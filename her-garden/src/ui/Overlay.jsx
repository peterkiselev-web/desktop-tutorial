import { useEffect, useRef } from 'react'
import { useValley } from '../store'
import { setAmbience } from '../audio/ambience'
import { GARDEN, MEMORIES } from '../memories'
import { SPOTS, SPACING, P_FINALE } from '../memory/layout'
import { goToMemory, nextMemory, prevMemory, restart, openPhoto } from '../memory/nav'
import { photoURL } from '../memory/photos'

const Icon = {
  soundOn: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" /></svg>,
  soundOff: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9.5l5 5M22 9.5l-5 5" fill="none" /></svg>,
  full: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" /></svg>,
  prev: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" fill="none" /></svg>,
  next: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6" fill="none" /></svg>,
  close: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" /></svg>,
  photo: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="none" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" fill="none" /></svg>,
}

// an optional song (GARDEN.music) plays instead of the synthesised garden sounds
let song = null
function setSound(on) {
  if (!GARDEN.music) return setAmbience(on)
  song ??= Object.assign(new Audio(photoURL(GARDEN.music)), { loop: true, volume: 0.7 })
  if (on) song.play().catch(() => {})
  else song.pause()
}

export default function Overlay() {
  const { started, scrolled, focus, sound, memory, lightbox, finale, set } = useValley()
  const toggleSound = () => { setSound(!sound); set({ sound: !sound }) }
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())
  const m = memory >= 0 ? MEMORIES[memory] : null
  const lb = lightbox !== null ? MEMORIES[lightbox] : null
  const closeRef = useRef()

  useEffect(() => { document.title = `${GARDEN.title} · for ${GARDEN.forName}` }, [])
  useEffect(() => { if (lb) closeRef.current?.focus() }, [lightbox])

  return (
    <div className="ui">
      <header className="bar">
        <span className="brand">{GARDEN.title}<small>For {GARDEN.forName}</small></span>
        <nav>
          <button className="pill" onClick={toggleSound} aria-pressed={sound} title={GARDEN.music ? 'Our song' : 'Garden sounds'}>
            {sound ? Icon.soundOn : Icon.soundOff}<span>{sound ? 'Sound on' : 'Sound off'}</span>
          </button>
          <button className="pill icon" onClick={toggleFull} aria-label="Fullscreen" title="Fullscreen">{Icon.full}</button>
        </nav>
      </header>

      {/* the opening title, while the camera glides down into the garden */}
      <div className={`intro ${started ? '' : 'on'}`} aria-hidden={started}>
        <span className="for">For {GARDEN.forName}</span>
        <h1>{GARDEN.title}</h1>
        <p>{GARDEN.subtitle}</p>
      </div>

      <div className={`scroll-hint ${started && scrolled < 0.02 && !focus && lightbox === null ? 'on' : ''}`}>
        <span className="track"><span className="dot" /></span>
        <span>Scroll or swipe up to walk · tap a flower</span>
      </div>

      {/* the timeline: one dot per memory, in the order you walk past them */}
      <nav className={`timeline ${started ? 'on' : ''}`} aria-label="Memories" style={{ '--gapf': SPACING / P_FINALE }}>
        <span className="rail"><span style={{ transform: `scaleY(${Math.min(scrolled / P_FINALE, 1)})` }} /></span>
        {SPOTS.map((s) => (
          <button key={s.i} className={`stop ${memory === s.i ? 'here' : ''} ${scrolled > s.p - 0.005 ? 'past' : ''}`}
            style={{ top: `${(s.p / P_FINALE) * 100}%` }} onClick={() => goToMemory(s.i)}
            aria-label={[MEMORIES[s.i].date, MEMORIES[s.i].title].filter(Boolean).join(': ')}>
            <span className="label">{MEMORIES[s.i].date || MEMORIES[s.i].title}</span>
          </button>
        ))}
        <button className={`stop end ${finale ? 'here' : ''}`} style={{ top: '100%' }} onClick={() => nextMemory()} aria-label="The end of the path">♥</button>
      </nav>

      <div className={`dock ${started && lightbox === null && !focus ? 'on' : ''}`}>
        <article className={`card ${m && !finale ? 'on' : ''}`} aria-live="polite">
          {m && (
            <>
              <span className="kicker">{m.date}<span>{memory + 1} / {MEMORIES.length}</span></span>
              <h2>{m.title}</h2>
              {m.text && <p>{m.text}</p>}
              {m.photo && <button className="pill" onClick={() => openPhoto(memory)}>{Icon.photo}<span>See the photo</span></button>}
            </>
          )}
        </article>
        <div className={`finale ${finale ? 'on' : ''}`}>
          <p>{GARDEN.finaleNote}</p>
          <button className="pill" onClick={restart}>Walk through it again</button>
        </div>
        <div className="steps">
          <button className="pill icon" onClick={prevMemory} aria-label="Previous memory" disabled={scrolled < 0.01}>{Icon.prev}</button>
          {!finale && <button className="pill" onClick={nextMemory}>
            <span>{memory === MEMORIES.length - 1 ? 'Onward' : memory >= 0 ? 'Next memory' : 'Walk on'}</span>{Icon.next}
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
