// World building: one island-chain course per sortie. A course is a list of
// segments (curve, island elevation, width, scenery, rings, thermals) that
// ends in a landing strip — lagoon water, an ash field, or a carrier deck.

import { SEG } from './config.js';
import { makeRng, clamp, easeInOut, lerp } from './rng.js';

export function buildCourse(mission, seed) {
  const rng = makeRng(seed * 7919 + mission.length * 131 + mission.rings * 17);
  const segs = [];
  const total = mission.length;
  let curve = 0, hill = 0, width = 2050;

  const push = (n, c, h, w) => {
    const start = segs.length;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 1 : i / (n - 1);
      segs.push({
        index: segs.length,
        curve: easeInOut(curve, c, t),
        y: easeInOut(hill, h, t),
        width: easeInOut(width, w, t),
        sprites: [], ring: null, thermal: false, strip: null, passed: false,
      });
    }
    curve = c; hill = h; width = w;
    return start;
  };

  // Departure straight over the home lagoon, then a chain of bends and
  // climbs; the last stretch straightens onto the landing strip.
  push(14, 0, 0, 2200);
  while (segs.length < total - 34) {
    const n = 16 + Math.floor(rng() * 18);
    const c = (rng() * 2 - 1) * 3.4 * mission.curve;
    const h = (rng() * 620 - 80) * mission.hills;
    const w = 1450 + rng() * 1250;
    push(Math.min(n, total - 34 - segs.length), c, h, w);
    push(8 + Math.floor(rng() * 8), 0, hill * 0.4, 2000 + rng() * 500);
  }
  push(Math.max(6, total - 22 - segs.length), 0, 0, 2350);
  const stripStart = segs.length;
  push(22, 0, 0, mission.strip === 'carrier' ? 1500 : 2100);
  for (let i = stripStart; i < segs.length; i++) segs[i].strip = mission.strip;

  // Rings spaced down the course, alternating sides and heights so the
  // pilot must bank, climb and dive rather than hold one line.
  const first = 26, last = stripStart - 16;
  for (let r = 0; r < mission.rings; r++) {
    const at = Math.floor(first + (last - first) * (r + 0.5) / mission.rings + (rng() - 0.5) * 6);
    const side = r % 2 === 0 ? 1 : -1;
    segs[clamp(at, 10, segs.length - 30)].ring = {
      id: r, x: side * (0.25 + rng() * 0.75),
      alt: lerp(mission.ringAlt[0], mission.ringAlt[1], rng()),
      radius: 0.62, taken: false, missed: false,
    };
  }

  // Scenery: palms and pines on the islands, boats and buoys on the water,
  // houses in clusters, ships down the fleet line, whales in the lagoon.
  for (let i = 6; i < segs.length - 4; i++) {
    const s = segs[i];
    const roll = rng();
    const kind = mission.objects[Math.floor(rng() * mission.objects.length)];
    if (roll < 0.52) {
      const onLand = kind === 'palm' || kind === 'pine' || kind === 'house' || kind === 'rock';
      const side = rng() < 0.5 ? -1 : 1;
      s.sprites.push({
        kind, x: side * (onLand ? 0.72 + rng() * 0.5 : 1.6 + rng() * 2.4),
        scale: 0.8 + rng() * 0.9, seed: rng(),
      });
      if (rng() < 0.3) s.sprites.push({ kind, x: -side * (0.7 + rng() * 1.4), scale: 0.7 + rng() * 0.8, seed: rng() });
    }
    if (mission.id === 'volcano' && i % 26 === 12) { s.thermal = true; s.sprites.push({ kind: 'thermal', x: 0, scale: 1, seed: rng() }); }
    if (mission.id === 'aurora' && i % 48 === 30) s.sprites.push({ kind: 'lighthouse', x: i % 96 === 30 ? -1.35 : 1.35, scale: 1.25, seed: rng() });
    if (mission.id === 'carrier' && i % 30 === 16) s.sprites.push({ kind: 'ship', x: i % 60 === 16 ? -2.1 : 2.1, scale: 1.15, seed: rng() });
    if (i % 57 === 40 && mission.id !== 'aurora') s.sprites.push({ kind: 'balloon', x: (rng() - 0.5) * 3, scale: 1, seed: rng() });
  }
  // The volcano itself, looming beside the mid-course climb.
  if (mission.id === 'volcano') {
    const at = Math.floor(segs.length * 0.52);
    segs[at].sprites.push({ kind: 'volcano', x: -1.5, scale: 3.2, seed: 0.5 });
    segs[at + 3].thermal = true;
  }
  return { segs, stripStart, length: segs.length * SEG, rng };
}

export function segmentAt(course, z) {
  const i = clamp(Math.floor(z / SEG), 0, course.segs.length - 1);
  return course.segs[i];
}

// Island elevation under a lateral offset: full height mid-island, falling
// to the waterline at the sand edge, so low flight over land is a decision.
export function groundHeight(seg, lateral) {
  const t = clamp(1 - Math.abs(lateral) / 1.25, 0, 1);
  return seg.y * t * t;
}
