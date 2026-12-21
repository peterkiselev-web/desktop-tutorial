import { create } from 'zustand'

// tiny shared state for UI <-> 3D. Per-frame values live in refs/uniforms, never here.
export const useValley = create((set) => ({
  began: false,        // she pressed Begin (the music starts and the intro flight sets off)
  started: false,      // intro flight finished
  scrolled: 0,         // 0..1 journey progress (coarse, for the UI)
  focus: null,         // { name, latin, position } while exploring a flower
  sound: false,
  memory: -1,          // index of the memory flower you are standing at, -1 between memories
  lightbox: null,      // index of the memory whose photo is open full screen
  finale: false,       // reached the end of the path
  epilogue: false,     // walked on past the end: the view rises over the whole field
  set: (p) => set(p),
}))

// per-frame shared values (no React re-renders)
export const live = {
  time: 0,
  progress: 0,         // smoothed position along the path, 0..1
  memory: -1,          // the memory flower you are standing at (same as the store's, without re-renders)
  zoom: 0,             // 0..1 how far the epilogue's rise over the field has gone
  pointer: { x: 0, y: -100, z: 0, active: 0 },
  flowerHeads: [],     // [{ x, y, z, type, scale }]: butterflies land on these, clicks pick them
  headSets: {},        // flowerHeads is the union of these (3D flowers + photo flowers)
}
export function setHeads(key, list) {
  live.headSets[key] = list
  live.flowerHeads = Object.values(live.headSets).flat()
}
