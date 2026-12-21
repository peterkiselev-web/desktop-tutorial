// Password gate for a private copy of the garden hosted on Vercel.
//
// Vercel runs this before every request (Routing Middleware), so nothing,
// not the page, the code or a single photo, is served until the right
// password has been entered. Elsewhere (npm run dev, GitHub Pages, a zip)
// this file is ignored.
//
// Settings, in the Vercel project's Environment Variables:
//   GARDEN_PASSWORD  required. Forgiving on phones: capitals, spaces, dashes,
//                    dots and underscores are ignored, so "Blue Moon" and
//                    "bluemoon" both work. Change it, then redeploy, and
//                    everyone has to enter the new one.
//   GARDEN_HINT      optional line shown under the box, e.g. "Where we met".
//
// The lock page shows no names or photos, so a link preview reveals nothing.

export const config = { runtime: 'nodejs' }

const COOKIE = 'garden'
const MAX_AGE = 60 * 60 * 24 * 120 // stay unlocked on that device for 120 days
const enc = new TextEncoder()

const norm = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[\s\-_.]+/g, '')

async function seal(password) {
  const key = await crypto.subtle.importKey('raw', enc.encode(norm(password)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode('her-garden/unlocked/v1')))
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('')
}

function same(a, b) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

function readCookie(req, name) {
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim()
  }
  return ''
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const NO_INDEX = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' }

function lockPage({ wrong = false, hint = '' } = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#140f22">
<title>A garden for you</title>
<meta property="og:title" content="A garden for you">
<meta property="og:description" content="Someone planted a garden for you.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Great+Vibes&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{display:grid;place-items:center;padding:24px;color:#fbeff3;
  font:18px/1.5 'Cormorant Garamond',Georgia,serif;
  background:radial-gradient(120% 70% at 50% 110%,#c8576e 0%,#6b2f5c 28%,#2a1a44 58%,#120d20 100%) fixed;overflow:hidden}
.sky{position:fixed;inset:0;pointer-events:none}
.sky i{position:absolute;width:3px;height:3px;border-radius:50%;background:#ffe9b8;
  box-shadow:0 0 8px 2px #ffd48a;opacity:0;animation:drift 9s ease-in-out infinite}
@keyframes drift{0%{opacity:0;transform:translateY(0)}30%{opacity:.9}100%{opacity:0;transform:translateY(-120px)}}
main{position:relative;width:min(420px,100%);text-align:center}
h1{font:400 clamp(44px,12vw,68px)/1.05 'Great Vibes',cursive;margin:0 0 10px;
  text-shadow:0 2px 24px rgba(255,170,190,.45)}
p{margin:0 0 26px;font-style:italic;opacity:.85}
form{display:grid;gap:12px}
input{width:100%;font:500 18px/1 'Cormorant Garamond',Georgia,serif;letter-spacing:.04em;text-align:center;
  color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:15px 20px;outline:none}
input:focus{border-color:#ffd2dc;box-shadow:0 0 0 4px rgba(255,190,205,.18)}
input::placeholder{color:rgba(255,240,245,.55)}
button{font:600 15px/1 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#3a1830;
  background:linear-gradient(#fff3f6,#ffd6e0);border:0;border-radius:999px;padding:16px 20px;cursor:pointer;
  box-shadow:0 8px 30px rgba(255,150,180,.35)}
button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.msg{min-height:1.5em;margin:14px 0 0;font-style:italic}
.wrong{color:#ffc2cf}
.hint{opacity:.7;font-size:16px}
@media (prefers-reduced-motion:reduce){.sky i{animation:none;opacity:.6}}
</style>
</head>
<body>
<div class="sky" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${30 + ((i * 53) % 65)}%;animation-delay:${((i * 0.73) % 9).toFixed(2)}s"></i>`).join('')}</div>
<main>
  <h1>A garden for you</h1>
  <p>Enter the password to step inside.</p>
  <form method="post" action="/__unlock">
    <label for="pw" style="position:absolute;left:-9999px">Password</label>
    <input id="pw" name="password" type="password" placeholder="Password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required autofocus>
    <button type="submit">Open the gate</button>
  </form>
  <div class="msg ${wrong ? 'wrong' : 'hint'}">${wrong ? 'Not quite. Try again.' : hint ? esc(hint) : ''}</div>
</main>
</body>
</html>`
}

function locked(req, wrong) {
  const hint = process.env.GARDEN_HINT || ''
  const wantsPage = req.method === 'GET' && /text\/html|\*\/\*/.test(req.headers.get('accept') || '')
  return new Response(wantsPage || wrong ? lockPage({ wrong, hint }) : 'Locked', {
    status: wantsPage ? 200 : 401,
    headers: { 'Content-Type': wantsPage || wrong ? 'text/html; charset=utf-8' : 'text/plain', ...NO_INDEX },
  })
}

export default async function middleware(req) {
  const password = process.env.GARDEN_PASSWORD
  if (!password) return new Response('This garden is not open yet.', { status: 503, headers: NO_INDEX }) // fail closed
  const url = new URL(req.url)
  const key = await seal(password)

  if (url.pathname === '/__unlock') {
    if (req.method !== 'POST') return Response.redirect(new URL('/', url), 303)
    let given = ''
    try { given = (await req.formData()).get('password') } catch {}
    await new Promise((r) => setTimeout(r, 600)) // slows down guessing
    if (!norm(given) || !same(await seal(given), key)) return locked(req, true)
    return new Response(null, {
      status: 303,
      headers: {
        Location: '/',
        'Set-Cookie': `${COOKIE}=${key}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
        ...NO_INDEX,
      },
    })
  }

  if (same(readCookie(req, COOKIE), key)) {
    return new Response(null, { headers: { 'x-middleware-next': '1' } }) // let the request through
  }
  return locked(req, false)
}
