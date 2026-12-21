# Our Garden

A walk through a 3D flower garden where every special flower holds a photo of us, from the day we met
to today. Scroll (or swipe up on a phone) to walk the path. Each memory flower opens as you reach it,
the view turns to face it, and its date and story appear. Tap the flower to see the photo full screen.
The light goes from golden hour at the first memories to sunset at the latest ones, then night falls,
the fireflies come out, and they write a message in the sky.

Built on **Her Garden** by [@arpita_techai](https://instagram.com/arpita_techai)
([original code](https://github.com/Argupta99/creative-code-reels/tree/main/her-garden)).
The garden, flowers, sky, fireflies and the reel are hers; the memory flowers, timeline, photo view,
day-to-night walk and finale on the walk were added on top.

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
   - `music: 'music/our-song.mp3'` in `GARDEN` plays your song when the sound button is pressed
     (put the file in `public/music/`).

The photos in `public/memories/` are placeholders labelled "your photo here", used only when there
is no `memories.private.js`.

## Controls

| | Computer | Phone |
|---|---|---|
| Walk | scroll, or arrow keys / space to jump memory to memory | swipe up and down, or the Next memory button |
| Look around | drag | swipe sideways |
| See a photo | click the memory flower or "See the photo" | tap the flower or "See the photo" |
| Jump to a memory | the dots on the right | the dots on the right |

Handy while editing: `?p=0.5` starts halfway along the path (0 is the start, 1 is the end).

## Sharing it with her

`npm run build` makes a `dist/` folder: a finished website that works from any folder or web host.

**Privacy:** the GitHub repository this lives in is **public**, and its GitHub Pages site publishes
whatever is on `main`. Photos committed to this repo can be seen by anyone, even on a branch. That is
why `memories.private.js` and `public/memories/ours/` are in `.gitignore`. A build made on your
computer does include them (`dist/memories/ours/`), so share that `dist/` folder only with people
you mean to show the photos to. Anyone with the link to wherever you host it can see them.

## Files

- `src/memories.js`: sample memories and words, and the switch to your private copy
- `src/memories.private.js` (not in git): your memories and words, the file you edit
- `src/memory/`: the memory flowers, their layout on the path, photo loading, day-to-night, the finale
- `src/camera/CameraDirector.jsx`: walking, swiping, turning to each memory
- `src/ui/Overlay.jsx`, `src/styles.css`: title, captions, timeline, photo view
- `src/night/`: the creator's reel (camera, time of day, night flowers, fireflies, code editor)
- `src/world/`, `src/garden/`, `src/flowers/`: the creator's valley (terrain, sky, flowers)
