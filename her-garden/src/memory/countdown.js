// "Coming up": the day you're counting toward (GARDEN.countdown, e.g. 100), how many days are left,
// and its date. Worked out on the day she opens the page, like the opening's numbers. Once the day
// has passed it counts toward the next one (200, 300...); on the day itself `left` is 0.
import { GARDEN } from '../memories'
import { lifetime } from './lifetime'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function countdown(now = new Date()) {
  const every = GARDEN.countdown | 0
  const L = lifetime(now)
  const met = /^(\d{4})-(\d{2})-(\d{2})$/.exec(GARDEN.met || '')
  if (every <= 0 || !L.day || !met) return null
  const target = Math.ceil(L.day / every) * every
  const on = new Date(+met[1], +met[2] - 1, +met[3] + target - 1)   // the day you met is day 1
  const year = on.getFullYear() !== now.getFullYear() ? ` ${on.getFullYear()}` : ''
  return { target, today: L.day, left: target - L.day, date: `${on.getDate()} ${MONTHS[on.getMonth()]}${year}` }
}

export const COUNTDOWN = countdown()
