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
  // the day you met ('YYYY-MM-DD'). With it, the opening counts the weeks in a lifetime and which
  // week of yours this is, and the ending shows how many you've filled.
  met: '',
  lifetimeYears: 80,
  born: [],                       // optional: both birthdays, so the ending can count the weeks left
  letter: [],                     // optional: a letter shown at the end, one string per paragraph
  epilogueNote: '',               // optional: your own last line over the endless field (replaces the default)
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
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
function showDate(s) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(s || '')
  if (!m) return s
  const [y, mo, d] = [+m[1], +m[2], m[3] ? +m[3] : 0]
  const met = /^(\d{4})-(\d{2})-(\d{2})$/.exec(GARDEN.met || '')
  const year = met && +met[1] === y ? '' : ` ${y}`
  if (!d) return `${MONTHS[mo - 1]}${year}`
  let label = `${d} ${MONTHS[mo - 1]}${year}`
  if (met) {
    const day = Math.round((Date.UTC(y, mo - 1, d) - Date.UTC(+met[1], +met[2] - 1, +met[3])) / 864e5) + 1
    if (day >= 1) label += day === 1 ? ' · Day 1' : ` · Week ${Math.ceil(day / 7)}`
  }
  return label
}

export const MEMORIES = MEMORY_LIST.map((m) => ({ ...m, date: showDate(m.date) }))
