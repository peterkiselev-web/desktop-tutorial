// The numbers for the opening and the ending: how many days and weeks are in a lifetime, which
// week of yours this is, and (if birthdays are given) how many weeks are left to fill.
// Worked out on the day she opens the page, so they stay true whenever she visits.
import { GARDEN } from '../memories'

const DAY = 86400000
const dayNumber = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY   // whole days, no clock-change surprises
const parse = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '')
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null
}

export function lifetime(now = new Date()) {
  const years = GARDEN.lifetimeYears || 80
  const days = Math.round(years * 365.25)              // 365 days a year, plus a leap day every four years
  const weeks = Math.round(days / 7)
  const met = parse(GARDEN.met)
  if (!met) return { years, days, weeks }
  const day = Math.max(1, dayNumber(now) - dayNumber(met) + 1)   // the day you met is day 1
  const week = Math.ceil(day / 7)
  // weeks left together: until the older of you turns `years` (only if birthdays are given)
  const born = (GARDEN.born || []).map(parse).filter(Boolean)
  let left = null
  if (born.length) {
    const oldest = new Date(Math.min(...born))
    const end = new Date(oldest.getFullYear() + years, oldest.getMonth(), oldest.getDate())
    left = Math.max(0, Math.floor((dayNumber(end) - dayNumber(now)) / 7))
  }
  return { years, days, weeks, day, week, left }
}

export const fmt = (n) => n.toLocaleString('en-GB')
