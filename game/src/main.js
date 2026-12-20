// Aurora Archipelago — game flow: title with five sortie cards, flying,
// pause/help, debrief with campaign bests in localStorage, and deterministic
// ?shot= scenes (cover / volcano / carrier / night / title) that the
// entry screenshots are rendered from. ?seed=N replays a sky.

import { MISSIONS, DIFFICULTIES } from './config.js';
import { buildCourse } from './world.js';
import { newFlight, stepFlight, say } from './flight.js';
import { drawSky, drawCourse, drawPlane } from './render.js';
import { drawHud, drawTitle, drawHelp, drawDebrief } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { clamp } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261220);
const shot = params.get('shot');

let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

const audio = makeAudio();
let state = 'title'; // title | flying | debrief
let selected = 0, diffIndex = 1, cockpit = false, paused = false, help = false;
let mission = MISSIONS[0], course = null, flight = null, titleCards = null;
let best = {};
try { best = JSON.parse(localStorage.getItem('aurora-archipelago-best') || '{}'); } catch { best = {}; }

function startSortie(index) {
  selected = clamp(index, 0, MISSIONS.length - 1);
  mission = MISSIONS[selected];
  course = buildCourse(mission, seed + selected * 101);
  flight = newFlight(mission, DIFFICULTIES[diffIndex]);
  flight.speed = 520; flight.throttle = 0.62;
  state = 'flying'; paused = false; help = false;
  say(flight, `${mission.name} — ${mission.rings} rings, then land`, 'info');
  audio.unlock(); audio.click();
}

function finishSortie() {
  state = 'debrief';
  const prev = best[mission.id];
  if (!prev || flight.score > prev.score) {
    best[mission.id] = { score: flight.score, medal: medalName(flight.score) };
    try { localStorage.setItem('aurora-archipelago-best', JSON.stringify(best)); } catch { /* private mode */ }
  }
  if (flight.landed) { audio.thump(flight.landed.grade === 'HEAVY'); audio.fanfare(); }
  else audio.splash();
}
function medalName(score) {
  if (score >= mission.medals[2]) return 'GOLD';
  if (score >= mission.medals[1]) return 'SILVER';
  if (score >= mission.medals[0]) return 'BRONZE';
  return '—';
}

const input = makeInput(canvas, {
  sortie(i) { if (i >= 0 && i < MISSIONS.length) { selected = i; if (state !== 'title') startSortie(i); else audio.click(); } },
  flaps() { if (flight && state === 'flying') { flight.flaps = !flight.flaps; say(flight, flight.flaps ? 'Flaps out — slower stall, more drag' : 'Flaps up — clean and fast'); audio.click(); } },
  floats() { if (flight && state === 'flying') { flight.floats = !flight.floats; say(flight, flight.floats ? 'Floats down for landing' : 'Floats up — less drag, no water landing'); audio.click(); } },
  camera() { cockpit = !cockpit; audio.click(); },
  difficulty() { diffIndex = (diffIndex + 1) % DIFFICULTIES.length; if (state === 'title') audio.click(); },
  help() { help = !help; },
  pause() { if (state === 'flying') paused = !paused; },
  mute() { audio.setMuted(!audio.muted); },
  restart() { if (state !== 'title') startSortie(selected); },
  confirm() {
    if (state === 'title') startSortie(selected);
    else if (state === 'debrief') startSortie((selected + 1) % MISSIONS.length);
  },
  wheel(d) { if (flight && state === 'flying') flight.throttle = clamp(flight.throttle + d, 0, 1); },
  click(e) {
    audio.unlock();
    if (state === 'title' && titleCards) {
      const { startX, cardW, cardH, y } = titleCards;
      for (let i = 0; i < MISSIONS.length; i++) {
        const x = startX + i * (cardW + 11 * (H / 720));
        if (e.clientX >= x && e.clientX <= x + cardW && e.clientY >= y && e.clientY <= y + cardH) {
          if (selected === i) startSortie(i); else { selected = i; audio.click(); }
          return;
        }
      }
    } else if (state === 'debrief') startSortie((selected + 1) % MISSIONS.length);
  },
});

// Deterministic screenshot scenes: pose the plane mid-sortie with the ring,
// terrain and instruments all in frame, exactly as a player would see it.
function poseShot(name) {
  const poses = {
    cover:   { mission: 0, zFrac: 0.30, x: -0.18, alt: 760, bank: 0.34, pitch: 0.12, speed: 860, rings: 3, combo: 2.25, score: 6840, cockpit: false },
    volcano: { mission: 1, zFrac: 0.43, x: 0.22, alt: 1420, bank: -0.42, pitch: 0.3, speed: 790, rings: 3, combo: 1.75, score: 5920, cockpit: false },
    carrier: { mission: 2, zFrac: 0.86, x: 0.05, alt: 430, bank: 0.1, pitch: -0.08, speed: 640, rings: 6, combo: 2.5, score: 9210, cockpit: true },
    night:   { mission: 3, zFrac: 0.38, x: -0.3, alt: 980, bank: 0.48, pitch: 0.06, speed: 830, rings: 4, combo: 2.0, score: 7640, cockpit: false },
    title:   { mission: 3, zFrac: 0.2, x: 0, alt: 900, bank: 0.2, pitch: 0, speed: 800, rings: 0, combo: 1, score: 0, cockpit: false },
  };
  const p = poses[name] || poses.cover;
  selected = p.mission; mission = MISSIONS[p.mission];
  course = buildCourse(mission, seed + p.mission * 101);
  flight = newFlight(mission, DIFFICULTIES[1]);
  Object.assign(flight, {
    z: course.length * p.zFrac, x: p.x, alt: p.alt, bank: p.bank, pitch: p.pitch,
    speed: p.speed, throttle: 0.78, rings: p.rings, combo: p.combo,
    bestCombo: p.combo, score: p.score, time: 41, fuel: 76, hull: 94, temp: 71,
    flaps: name === 'carrier', floats: true, heading: (318 + p.mission * 24) % 360,
  });
  // Mark earlier rings taken so the pips and chart tell the story.
  let marked = 0;
  for (const seg of course.segs) {
    if (seg.ring && marked < p.rings) { seg.ring.taken = true; marked++; }
  }
  cockpit = p.cockpit;
  state = name === 'title' ? 'title' : 'flying';
  flight.messages = [{ text: name === 'carrier' ? 'Deck in sight — floats, flaps, centreline' : `Ring ${p.rings + 1} ahead — combo ×${p.combo.toFixed(2)}`, tone: 'good', at: 40.6 }];
}
if (shot) poseShot(shot);
else { mission = MISSIONS[3]; course = buildCourse(mission, seed + 303); flight = newFlight(mission, DIFFICULTIES[1]); Object.assign(flight, { z: course.length * 0.22, alt: 950, speed: 820, bank: 0.24, throttle: 0.74 }); }

let last = performance.now(), stallBeep = 0, ringWatch = 0;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  const t = now / 1000;

  if (state === 'flying' && !paused && !help && !shot) {
    const ringsBefore = flight.rings;
    stepFlight(flight, course, mission, input, dt);
    if (flight.rings > ringsBefore) audio.ring(flight.centres > ringWatch);
    ringWatch = flight.centres;
    if (flight.stalled && now - stallBeep > 650) { audio.stall(); stallBeep = now; }
    if (flight.finished) finishSortie();
  }
  if (state === 'title' && !shot) { // slow aurora flyby behind the cards
    flight.z += 260 * dt; flight.bank = Math.sin(t * 0.24) * 0.3;
    if (flight.z > course.length * 0.8) flight.z = course.length * 0.12;
  }
  audio.update(flight.throttle, flight.speed / 1180, state === 'flying' && !paused);

  ctx.save();
  if (flight.shake > 0.05 && state === 'flying') {
    ctx.translate(Math.sin(t * 61) * flight.shake * 1.6, Math.cos(t * 57) * flight.shake * 1.3);
  }
  drawSky(ctx, mission, flight, W, H, shot ? 12.5 : t);
  drawCourse(ctx, mission, course, flight, W, H, shot ? 12.5 : t);
  drawPlane(ctx, flight, W, H, shot ? 12.5 : t, cockpit && state !== 'title');
  ctx.restore();

  // Vignette + G grey-out at the edges.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  const gAlpha = state === 'flying' ? clamp((flight.g - 2.1) * 0.22, 0, 0.5) : 0;
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(4,10,22,${0.34 + gAlpha})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

  if (state === 'flying' || state === 'debrief') {
    drawHud(ctx, mission, course, flight, W, H, { paused, tutorial: selected === 0, cockpit });
  }
  if (state === 'title') titleCards = drawTitle(ctx, W, H, shot ? 12.5 : t, selected, DIFFICULTIES[diffIndex], best);
  if (state === 'debrief') drawDebrief(ctx, mission, flight, W, H, best[mission.id]);
  if (help) drawHelp(ctx, W, H);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
