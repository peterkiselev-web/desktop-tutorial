// =====================================================================
//  YOUR GARDEN: this is the only file you need to edit.
// =====================================================================
//
//  1. Put your photos in the folder  public/memories/
//     Use JPG, PNG or WebP (not HEIC). About 1600 px on the long side is plenty.
//  2. Add one entry per memory to MEMORIES below, OLDEST FIRST.
//     Every entry becomes a flower along the path, in that order, so walking
//     through the garden walks through your story up to today.
//  3. Save. While `npm run dev` is running the page reloads by itself.
//
//  Optional extras on a memory:
//    color: 'pink' | 'peach' | 'coral' | 'lavender' | 'cream' | 'rose' | 'gold'
//    focus: [x, y]  which part of the photo shows in the round flower,
//                   from 0 to 1 (default [0.5, 0.45], a little above the middle).
//                   Example: [0.5, 0.25] keeps faces near the top of a tall photo.
//    chapter: 'The day we met'   starts a new chapter at this memory: its title appears as she walks in.
//    date: '2021-03-14' shows as "14 March", plus the week of your relationship once `met` is set.
//          '2021-03' shows the month; any other text ('Summer') shows as written.
//
//  KEEPING IT PRIVATE: this repository is public. To keep your photos and words out of it,
//  copy this file to  src/memories.private.js  and put your photos in  public/memories/ours/ .
//  git ignores both, and while memories.private.js exists the garden uses it instead of this file.
//
//  Everything below is sample text. Replace it with your own words.

// your private copy, if there is one (an empty match when the file doesn't exist)
const own = Object.values(import.meta.glob('./memories.private.js', { eager: true }))[0]

export const GARDEN = own?.GARDEN ?? {
  forName: 'You',                 // the opening line reads "For You": put her name here
  title: 'Our Garden',
  subtitle: 'Every flower holds a memory of us',
  finaleWords: 'I love you',      // the fireflies write this in the night sky at the end (keep it short)
  finaleNote: 'And the garden keeps growing, one day at a time.',
  // your song, e.g. 'music/our-song.mp3' (file in public/music/). Without one, or if it can't play,
  // the garden's own piano piece plays (public/music/garden-theme.mp3).
  music: '',
  // optional: a second song the walk crossfades into partway, e.g. 'music/second-song.mp3', from the
  // title of the chapter named in musicFrom (or, with a number, from that memory). Left empty,
  // musicFrom picks the chapter nearest the middle of the walk.
  music2: '',
  musicFrom: '',
  // the day you met ('YYYY-MM-DD'). With it, the opening counts the weeks in a lifetime and which
  // week of yours this is, and the ending shows how many you've filled.
  met: '',
  lifetimeYears: 80,
  born: [],                       // optional: both birthdays, so the ending can count the weeks left
  letter: [],                     // optional: a letter shown at the end, one string per paragraph
  epilogueNote: '',               // optional: your own last line over the endless field (replaces the default)
  // optional, needs `met`: count the walk in days. 10 puts "Day 10", "Day 20"... on the memories
  // nearest those days, and dated memories show their own day. 0 keeps weeks.
  dayMarks: 0,
  // optional, needs `met`: the day you're counting toward, e.g. 100. Past the last memory a row of
  // empty flowers stands waiting, one for each day still to go, under "Coming up". Once that day
  // has passed it counts to the next one (200, 300...). 0 leaves it out.
  countdown: 0,
  // optional: your song's words, shown in the sky in time with the music (only with your own
  // song in `music`). One line each, as '[m:ss.xx] words', or '[m:ss.xx] words | translation'.
  // The page  ?lyrics=tap  helps you time them: paste the words, play, tap as each line starts.
  lyrics: '',
}

const MEMORY_LIST = own?.MEMORIES ?? [
  {
    chapter: 'The beginning',
    date: 'March 2021',
    title: 'The day we met',
    text: 'Write a line or two about this moment: where you were, what she wore, what you laughed about.',
    photo: 'memories/01.jpg',
  },
  {
    date: 'April 2021',
    title: 'Our first date',
    text: 'The place, the nerves, the thing you still remember her saying.',
    photo: 'memories/02.jpg',
  },
  {
    date: 'August 2021',
    title: 'Our first trip',
    text: 'A memory from the road. Keep it short so it reads well on a phone.',
    photo: 'memories/03.jpg',
  },
  {
    date: 'December 2021',
    title: 'Our first winter',
    text: 'Holidays, cold hands, warm drinks.',
    photo: 'memories/04.jpg',
  },
  {
    date: 'June 2022',
    title: 'One year of us',
    text: 'What changed in that first year, and what never did.',
    photo: 'memories/05.jpg',
  },
  {
    date: 'May 2023',
    title: 'Our place',
    text: 'The day the keys were ours, or any moment that felt like home.',
    photo: 'memories/06.jpg',
  },
  {
    date: 'September 2024',
    title: 'The adventure',
    text: 'Somewhere new, together.',
    photo: 'memories/07.jpg',
  },
  {
    date: 'Today',
    title: 'Still my favourite',
    text: 'Where you are now, and everything still ahead.',
    photo: 'memories/08.jpg',
  },
]

// A date written as '2021-03-14' shows as "14 March · Week 3" (the week counted from `met`),
// '2021-03' as "March". The year is added when it differs from the year you met.
// Anything else ('Week 2', 'Summer') shows exactly as written.
//
// With GARDEN.dayMarks set (say 10), the walk counts days instead: a dated memory shows its day
// ("14 March", Day 15), and the memory nearest every 10th day shows "Day 10", "Day 20" and so on.
// Undated memories get their day worked out from the dated ones around them, so the numbers
// always go up as she walks and never contradict a real date.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const MET = /^(\d{4})-(\d{2})-(\d{2})$/.exec(GARDEN.met || '')
const MET_UTC = MET ? Date.UTC(+MET[1], +MET[2] - 1, +MET[3]) : null
const DAYS = (GARDEN.dayMarks | 0) > 0 && MET_UTC !== null
function readDate(s) {
  const wk = /^week\s+(\d+)$/i.exec((s || '').trim())
  if (wk && MET_UTC !== null) return { label: s, week: +wk[1] }
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(s || '')
  if (!m) return { label: s }
  const [y, mo, d] = [+m[1], +m[2], m[3] ? +m[3] : 0]
  const year = MET && +MET[1] === y ? '' : ` ${y}`
  if (!d) return { label: `${MONTHS[mo - 1]}${year}` }
  let label = `${d} ${MONTHS[mo - 1]}${year}`
  const day = MET_UTC !== null ? Math.round((Date.UTC(y, mo - 1, d) - MET_UTC) / 864e5) + 1 : 0
  if (day < 1) return { label }
  if (DAYS) return { label, day }
  return { label: label + (day === 1 ? ' · Day 1' : ` · Week ${Math.ceil(day / 7)}`) }
}

const READ = MEMORY_LIST.map((m) => readDate(m.date))
/** which day of yours each memory shows (null for most): its real day, or a "Day 10" style mark */
const SHOWN = (() => {
  const shown = READ.map((r) => r.day ?? null)
  if (!DAYS) return shown
  const n = READ.length, every = GARDEN.dayMarks | 0
  // a rough day for every memory: dated ones exactly, 'Week 2' ones mid-week, the rest spread
  // evenly between the nearest known ones on either side (none after the last known one)
  const est = READ.map((r) => r.day ?? (r.week ? r.week * 7 - 3 : null))
  for (let i = 1; i < n; i++) if (est[i] !== null && est[i - 1] !== null) est[i] = Math.max(est[i], est[i - 1])
  for (let i = 0; i < n; i++) {
    if (est[i] !== null) continue
    let a = i - 1, b = i + 1
    while (a >= 0 && est[a] === null) a--
    while (b < n && est[b] === null) b++
    if (a < 0 || b >= n) continue
    est[i] = est[a] + ((est[b] - est[a]) * (i - a)) / (b - a)
  }
  // the real days on either side of each memory: a mark must fall strictly between them
  const before = [], after = []
  for (let i = 0, last = 0; i < n; i++) { before[i] = last; if (READ[i].day) last = READ[i].day }
  for (let i = n - 1, next = Infinity; i >= 0; i--) { after[i] = next; if (READ[i].day) next = READ[i].day }
  const known = est.filter((e) => e !== null)
  const top = known.length ? Math.max(...known) : 0
  for (let d = every; d <= top; d += every) {
    if (shown.includes(d)) continue                 // a dated memory already shows this day
    let best = -1, bd = Infinity
    for (let i = 0; i < n; i++) {
      if (shown[i] !== null || est[i] === null || !(before[i] < d && d < after[i])) continue
      const w = READ[i].week
      if (w && (d < w * 7 - 6 || d > w * 7)) continue  // 'Week 2' means days 8 to 14
      if (Math.abs(est[i] - d) < bd) { bd = Math.abs(est[i] - d); best = i }
    }
    if (best >= 0 && bd <= every / 2) shown[best] = d
  }
  return shown
})()

export const MEMORIES = MEMORY_LIST.map((m, i) => ({ ...m, date: READ[i].label, day: SHOWN[i] }))
