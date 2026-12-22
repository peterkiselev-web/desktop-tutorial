# Our Garden

A walk through a 3D flower garden where every special flower holds a photo of us, from the day we met
to today. It opens on her name, how many weeks there are in a lifetime and which week of yours this
is; Begin starts the music and the view glides down into the flowers. Scroll (or swipe up on a phone)
to walk the path. Chapter titles appear between groups of memories. Each memory flower opens as you
reach it, sparkles, the view turns to face it, and its date and story appear. Tap the flower to see
the photo full screen. The light goes from golden hour at the first memories to sunset at the latest
ones. Past the last photo, empty flowers line the path, night falls, and the fireflies write a message
in the sky. Keep scrolling and the view rises at first light over the whole field, full of empty
flowers: the weeks still to fill.

Animals live in the flowers along the way: the creator's rabbits, and foxes that trot, sit and pounce, hamsters that
wash their faces and stuff their cheeks, and teddy bears having carrot picnics on gingham blankets. A fox and a bear
also go about together as a couple: they sit side by side on the path where a chapter starts and again among the
"Coming up" flowers, turning to each other now and then with a little heart floating up, and as she walks on they
stroll ahead of her, stopping to wait for her, before sitting down together in the flowers. Another pair wanders
about early in the walk.
Where a chapter begins, one of them waits on the path and scampers (or waddles) off as you walk up.

Built on **Her Garden** by [@arpita_techai](https://instagram.com/arpita_techai)
([original code](https://github.com/Argupta99/creative-code-reels/tree/main/her-garden)).
The garden, flowers, sky, fireflies and the reel are hers; the memory flowers, timeline, photo view,
chapters, music, day-to-night walk, finale, epilogue and the foxes, hamsters, bears and fox-and-bear couples were added on top.

## Run it (VS Code)

You need **Node.js 18+** (https://nodejs.org).

```bash
cd her-garden
npm install
npm run dev
```

Then open **http://localhost:5173/** in Chrome. That is the walkable garden with your memories.

The creator's original links still work too:

| Link | What you see |
|---|---|
| http://localhost:5173/ | **your garden**: scroll to walk through the memories |
| http://localhost:5173/?reel&code | the creator's 20-second reel, with code typing underneath |
| http://localhost:5173/?reel | the reel full screen |

Add `?q=medium` or `?q=low` if the computer is slow (phones get `medium` automatically).

## Make it yours

Everything personal lives in one file. This repository is public, so keep your real memories in
a private copy that git ignores:

1. Copy `src/memories.js` to **`src/memories.private.js`** and put your photos in
   **`public/memories/ours/`**. git ignores both, so they never reach GitHub, and while
   `memories.private.js` exists the garden uses it instead of the samples in `memories.js`.
   Use JPG, PNG or WebP. iPhone photos are often HEIC, which browsers can't show: export or share
   them as JPG first. About 1600 px on the long side is plenty.
2. In `src/memories.private.js`, add one entry per memory, **oldest first**:
   ```js
   { date: 'March 2021', title: 'The day we met', text: 'A line or two about it.', photo: 'memories/ours/01.jpg' },
   ```
   Any number of memories works; they spread out evenly along the path. A memory with no `date`
   shows its title on the timeline instead.
3. Set `forName` (her name), the title, the words the fireflies write (`finaleWords`) and the closing line.
4. Optional:
   - `color: 'lavender'` on a memory picks its petals: pink, peach, coral, lavender, cream, rose or gold.
   - `focus: [0.5, 0.25]` chooses which part of the photo shows in the round flower (0 to 1 across and down).
   - `chapter: 'The day we met'` on a memory starts a chapter there: the walk leaves a gap before it
     and the title appears as she walks in.
   - `music: 'memories/ours/song.mp3'` in `GARDEN` plays your song from Begin onward, looping (put the
     MP3 there; that folder is private). Without it, or if it can't play, the garden's own piano piece
     plays: `public/music/garden-theme.mp3`, an original made by `tools/compose.py`.
   - `music2: 'memories/ours/song2.mp3'` adds a second song: partway through, the first one fades away,
     a breath of quiet, and the second rises from its start. `musicFrom: 'Chapter title'` says where
     (as that chapter's title comes up; a number means that memory); left empty, it's the chapter
     nearest the middle of the walk. Walking back past it brings the first song back.
   - `met: '2025-06-14'` (the day you met) turns on the weeks: the opening says how many days and weeks are in a
     lifetime of `lifetimeYears` (80) and which week of yours this is, worked out on the day she opens
     it; the ending says how many you have filled. Add both birthdays as `born: ['YYYY-MM-DD', ...]`
     and the ending also counts the weeks left until the older of you turns 80.
   - `letter: ['First paragraph', 'Second']` shows your letter at the end, under the fireflies.
   - `dayMarks: 10` (with `met`) counts the walk in days: a memory dated `'2025-07-02'` shows its day
     of yours, and the memory nearest every 10th day shows "Day 10", "Day 20"... Undated memories get
     their day from the dated ones around them, so the numbers always go up and never contradict a date.
     The opening then says "Today is day N of ours".
   - `countdown: 100` (with `met`) plants a row past the last memory: one empty flower for each day still
     to go until day 100, each showing its number, under "Coming up: our 100-day anniversary". After
     day 100 it counts to 200, and so on.
   - `lyrics` shows your song's words in the sky in time with it, one line each as `'[1:02.35] words'`
     (add `' | translation'` for a second, smaller line). To time them, open the page with
     **`?lyrics=tap`**: paste the words, press start, tap as each line begins, then copy the result
     into `lyrics`. Keep the words in `memories.private.js`, not in the public repository.

The photos in `public/memories/` are placeholders labelled "your photo here", used only when there
is no `memories.private.js`.

## Controls

| | Computer | Phone |
|---|---|---|
| Walk | scroll, or arrow keys / space to jump memory to memory | swipe up and down (about one memory a swipe), or the Next memory button |
| Look around | drag | swipe sideways |
| See a photo | click the memory flower or "See the photo" | tap the flower or "See the photo" |
| Jump to a memory | the dots on the right | the dots on the right |

Handy while editing: `?p=0.5` starts halfway along the path, skipping the Begin screen (0 is the start,
1 the end of the path, 1.12 the top of the epilogue).

## Sharing it with her

`npm run build` makes a `dist/` folder: a finished website that works from any folder or web host.

**Privacy:** the GitHub repository this lives in is **public**, and its GitHub Pages site publishes
whatever is on `main`. Photos committed to this repo can be seen by anyone, even on a branch. That is
why `memories.private.js` and `public/memories/ours/` are in `.gitignore`. A build made on your
computer does include them (`dist/memories/ours/`), so share that `dist/` folder only with people
you mean to show the photos to. Anyone with the link to wherever you host it can see them.

### A private link with a password (Vercel)

`middleware.js` puts a password page in front of the whole site when it is hosted on Vercel
(it is ignored everywhere else). Vercel checks the password on its server, so the page, the code
and the photos are only sent after the right password. The lock page shows no names or photos.

From this folder, on your own computer (with your photos in place):

```bash
npx vercel login                                # sign in in the browser
npx vercel link --yes --project our-garden      # creates the project
npx vercel env add GARDEN_PASSWORD production   # type the password when asked
npx vercel build --prod                         # builds here, with your private photos
npx vercel deploy --prebuilt --prod             # uploads only the built site; prints the link
```

Capitals, spaces, dashes and dots in the password are ignored, so it is easy to type on a phone.
Optional: `GARDEN_HINT` adds a hint line under the box. To change the password, change the variable
in the Vercel project settings and deploy again; everyone then has to enter the new one.

## Files

- `src/memories.js`: sample memories and words, and the switch to your private copy
- `src/memories.private.js` (not in git): your memories and words, the file you edit
- `src/memory/`: the memory flowers, their layout and chapters, sparkles, photo loading, day-to-night,
  the finale, the lifetime numbers and the epilogue's field of empty flowers
- `src/audio/`: the music player and the creator's garden sounds
- `tools/compose.py`: writes `public/music/garden-theme.mp3` (needs Python with numpy, and ffmpeg)
- `src/creatures/`: the rabbits, foxes, hamsters and bears, and `Duos.jsx`, the fox and the bear together (where
  they wait: `STAGES`, `BEARS`, `DUOS` in `src/memory/layout.js`)
- `src/camera/CameraDirector.jsx`: walking, swiping, turning to each memory
- `src/ui/Overlay.jsx`, `src/styles.css`: title, captions, timeline, photo view
- `src/night/`: the creator's reel (camera, time of day, night flowers, fireflies, code editor)
- `src/world/`, `src/garden/`, `src/flowers/`: the creator's valley (terrain, sky, flowers)
