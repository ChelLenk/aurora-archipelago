// Flight model for the Wren W-2 seaplane: throttle and turn discipline,
// stall, G, engine heat, fuel, hull, wind and gusts, thermals, flaps and
// floats, combo/style scoring and graded landings on water, ash or deck.

import { SEG, SCORE } from './config.js';
import { clamp, lerp } from './rng.js';
import { segmentAt, groundHeight } from './world.js';

export function newFlight(mission, difficulty) {
  return {
    z: 0, x: 0, alt: 650, speed: 0, throttle: 0.55, bank: 0, pitch: 0,
    vy: 0, heading: mission.id === 'aurora' ? 12 : 318,
    fuel: 100, hull: 100, temp: 42, boost: false, flaps: false, floats: true,
    brake: false, stalled: false, g: 1, windX: 0, gust: 0, time: 0,
    score: 0, combo: 1, bestCombo: 1, rings: 0, centres: 0, style: 0,
    nearMisses: 0, landed: null, crashed: null, finished: false,
    messages: [], shake: 0, splash: 0, difficulty,
  };
}

export function say(f, text, tone = 'info') {
  f.messages.push({ text, tone, at: f.time });
  if (f.messages.length > 4) f.messages.shift();
}

const MAX_SPEED = 1180; // world units per second at full throttle, clean

export function stepFlight(f, course, mission, input, dt) {
  if (f.finished) return;
  f.time += dt;
  const diff = f.difficulty;
  const seg = segmentAt(course, f.z);
  const ground = groundHeight(seg, f.x);
  const agl = f.alt - ground;

  // Wind: a steady crosswind per sortie plus breathing gusts (Ace bites).
  f.windX = mission.wind * diff.wind * Math.sin(f.time * 0.11 + mission.rings);
  f.gust = Math.sin(f.time * 1.7) * Math.sin(f.time * 0.63 + 2) * diff.gust;

  // Throttle, boost heat and fuel. Boost is fast and thirsty; cook the
  // engine past the redline and it cuts until it cools.
  if (input.throttleUp) f.throttle = clamp(f.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) f.throttle = clamp(f.throttle - dt * 0.55, 0, 1);
  f.boost = input.boost && f.fuel > 0 && f.temp < 118;
  const burn = (0.22 + f.throttle * 0.75 + (f.boost ? 1.5 : 0)) * diff.burn;
  f.fuel = clamp(f.fuel - burn * dt, 0, 100);
  f.temp = clamp(f.temp + ((f.boost ? 16 : f.throttle * 5 - 4.5)) * dt, 30, 130);
  const engineCut = f.temp >= 118 || f.fuel <= 0;
  if (engineCut && f.temp >= 118 && !f.warnedHot) { say(f, 'ENGINE HOT — throttle back!', 'warn'); f.warnedHot = true; }
  if (f.temp < 95) f.warnedHot = false;
  if (f.fuel < 18 && !f.warnedFuel) { say(f, 'LOW FUEL — glide home counts too', 'warn'); f.warnedFuel = true; }

  // Pitch and bank answer at every speed, but go mushy near the stall.
  const speedFrac = f.speed / MAX_SPEED;
  const authority = clamp(0.35 + speedFrac * 1.1, 0.35, 1.25);
  const pitchTarget = (input.pitchUp ? 1 : 0) + (input.pitchDown ? -1 : 0);
  const bankTarget = ((input.bankRight ? 1 : 0) - (input.bankLeft ? 1 : 0)) * 1.05
    + (input.mouseBank || 0);
  f.pitch = lerp(f.pitch, pitchTarget, clamp(dt * 3.2 * authority, 0, 1));
  f.bank = lerp(f.bank, clamp(bankTarget, -1.25, 1.25), clamp(dt * 3.6 * authority, 0, 1));
  f.g = 1 / Math.max(0.32, Math.cos(f.bank)) + Math.max(0, f.pitch) * speedFrac * 0.7;

  // Stall: slow, nose-high or steep-banked. The nose drops until speed
  // returns; flaps buy margin at the price of drag.
  const stallSpeed = MAX_SPEED * (f.flaps ? 0.24 : 0.32) * Math.sqrt(Math.max(1, f.g));
  f.stalled = f.speed > 40 && f.speed < stallSpeed && agl > 60;
  if (f.stalled && !f.warnedStall) { say(f, 'STALL — nose down, add power', 'warn'); f.warnedStall = true; }
  if (!f.stalled) f.warnedStall = false;

  // Speed: thrust against drag from flaps, floats, bank and climb.
  const drag = 0.16 + (f.flaps ? 0.14 : 0) + (f.floats ? 0.05 : 0)
    + Math.abs(f.bank) * 0.1 + Math.max(0, f.pitch) * 0.22;
  const thrust = engineCut ? 0 : f.throttle * (f.boost ? 1.32 : 1);
  const target = MAX_SPEED * clamp(thrust - drag + 0.16, 0, 1.18)
    - f.pitch * 260 * speedFrac + (f.stalled ? -180 : 0);
  f.speed = clamp(lerp(f.speed, Math.max(0, target), clamp(dt * 0.55, 0, 1)), 0, MAX_SPEED * 1.22);

  // Vertical: pitch climbs, bank sinks, thermals lift, ground effect floats.
  let lift = f.pitch * 430 * authority + (speedFrac - 0.42) * 260;
  if (f.stalled) lift -= 780;
  if (seg.thermal && Math.abs(f.x) < 0.9 && agl > 120) {
    lift += 950; f.score += SCORE.thermal * dt; f.inThermal = true;
  } else f.inThermal = false;
  if (agl < 260 && agl > 0) lift += (260 - agl) * 0.55; // ground effect
  f.vy = lerp(f.vy, lift, clamp(dt * 1.9, 0, 1));
  f.alt += f.vy * dt;

  // Lateral: bank turns you, rudder crabs, wind and gusts push, and the
  // course curve throws you outward if you do not bank into it.
  const turn = Math.sin(f.bank) * (0.55 + speedFrac * 0.75);
  const rudder = ((input.rudderRight ? 1 : 0) - (input.rudderLeft ? 1 : 0)) * 0.32;
  f.x += (turn + rudder + f.windX * 0.14 + f.gust * 0.05
    - seg.curve * speedFrac * 0.34) * dt * 1.55;
  f.heading = (f.heading + Math.sin(f.bank) * dt * 26 + seg.curve * dt * 4 + 360) % 360;
  f.z += f.speed * dt;
  f.shake = clamp(Math.abs(f.gust) * 0.4 + (speedFrac > 1.02 ? 1.4 : 0)
    + (f.stalled ? 1.1 : 0), 0, 2.2);

  // Style: low-and-fast over the water, knife-edge holds, near misses.
  if (agl > 40 && agl < 300 && speedFrac > 0.72 && !seg.strip) {
    f.style += SCORE.lowFast * dt * f.combo; f.score += SCORE.lowFast * dt * f.combo;
  }
  if (Math.abs(f.bank) > 0.95 && speedFrac > 0.55) {
    f.style += SCORE.knifeEdge * dt; f.score += SCORE.knifeEdge * dt;
  }

  checkRing(f, course, mission);
  checkCollisions(f, course, seg, agl);
  checkTouchdown(f, course, mission, seg, ground, agl, input);
  if (f.z >= course.length - SEG * 2 && !f.finished) {
    f.finished = true;
    f.crashed = f.landed ? null : 'Ran out of course — ditch and swim home.';
    if (!f.landed) { f.hull = Math.max(0, f.hull - 25); }
    finishScoring(f, mission);
  }
}

function checkRing(f, course, mission) {
  const seg = segmentAt(course, f.z);
  const ring = seg.ring;
  if (!ring || ring.taken || ring.missed) return;
  const ringZ = (seg.index + 0.5) * SEG;
  if (f.z < ringZ) return;
  const dx = f.x - ring.x, dy = (f.alt - ring.alt) / 900;
  const dist = Math.hypot(dx, dy);
  if (dist <= ring.radius) {
    const centre = dist < 0.2;
    f.combo = clamp(f.combo + (centre ? 0.5 : 0.25), 1, 2.5);
    f.bestCombo = Math.max(f.bestCombo, f.combo);
    const gain = Math.round((SCORE.ring + (centre ? SCORE.centreBonus : 0)) * f.combo);
    f.score += gain; f.rings++; if (centre) f.centres++;
    ring.taken = true;
    say(f, centre ? `DEAD CENTRE +${gain} · combo ×${f.combo.toFixed(2)}` : `Ring ${f.rings}/${mission.rings} +${gain}`, 'good');
  } else {
    ring.missed = true; f.combo = 1;
    say(f, `Ring missed — combo reset (${f.rings}/${mission.rings})`, 'warn');
  }
}

function checkCollisions(f, course, seg, agl) {
  if (agl > 520) return;
  for (const s of seg.sprites) {
    if (s.kind === 'buoy' || s.kind === 'whale' || s.kind === 'boat' || s.kind === 'thermal') continue;
    const tall = s.kind === 'lighthouse' ? 1500 : s.kind === 'volcano' ? 2600 : 620 * s.scale;
    if (Math.abs(f.x - s.x) < 0.13 && agl < tall && f.speed > 150) {
      if (f.time - (f.lastHit || -9) < 1.2) continue;
      f.lastHit = f.time;
      f.hull = clamp(f.hull - 9, 0, 100); f.shake = 2.2; f.combo = 1;
      say(f, `Clipped a ${s.kind} — hull ${Math.round(f.hull)}%`, 'warn');
      if (f.hull <= 0) { f.finished = true; f.crashed = 'Hull bent beyond flying. The lagoon keeps the mail.'; }
    } else if (Math.abs(f.x - s.x) < 0.34 && agl < tall && f.speed > 650
      && f.time - (f.lastNear || -9) > 2.5) {
      f.lastNear = f.time; f.nearMisses++;
      f.score += SCORE.nearMiss; f.style += SCORE.nearMiss;
      say(f, `Near miss +${SCORE.nearMiss}`, 'good');
    }
  }
}

function checkTouchdown(f, course, mission, seg, ground, agl, input) {
  if (f.alt > ground + 26 || f.speed < 30) { if (f.alt < ground + 26) f.alt = ground + 26; return; }
  const onStrip = Boolean(seg.strip);
  const sink = -f.vy;
  const speedKt = f.speed / 9.5;
  if (!onStrip) {
    // Water or rough field away from the strip: a ditching, not a landing.
    if (Math.abs(f.x) > 1.15 && sink < 420 && speedKt < 95) {
      f.splash = 1; f.hull = clamp(f.hull - 10, 0, 100);
      f.alt = ground + 30; f.vy = 240; f.speed *= 0.82;
      say(f, 'Skipped off the water — hull −10', 'warn');
      return;
    }
    f.finished = true;
    f.crashed = Math.abs(f.x) <= 1.15
      ? 'Arrived in the island scrub, short of the strip.'
      : 'Ditched hard away from the strip.';
    f.hull = Math.max(0, f.hull - 40);
    finishScoring(f, mission);
    return;
  }
  // On the strip: grade the arrival the way a check pilot would.
  const centred = Math.abs(f.x) < (mission.strip === 'carrier' ? 0.34 : 0.62);
  let grade, points;
  if (sink < 130 && speedKt < 78 && centred && f.floats) { grade = 'GREASED IT'; points = SCORE.landing.greased; }
  else if (sink < 260 && speedKt < 92 && centred) { grade = 'SMOOTH'; points = SCORE.landing.smooth; }
  else if (sink < 460 && speedKt < 112) { grade = 'FIRM'; points = SCORE.landing.firm; }
  else { grade = 'HEAVY'; points = SCORE.landing.heavy; f.hull = clamp(f.hull - 18, 0, 100); }
  if (!f.floats && mission.strip !== 'carrier') { grade += ' (floats up!)'; points = Math.round(points * 0.4); f.hull = clamp(f.hull - 12, 0, 100); }
  if (mission.strip === 'carrier' && !input.brake && speedKt > 70) say(f, 'No brake — rolling long on deck!', 'warn');
  f.landed = { grade, points, sink: Math.round(sink), speedKt: Math.round(speedKt) };
  f.score += points;
  f.finished = true;
  finishScoring(f, mission);
}

export function finishScoring(f, mission) {
  if (f.scored) return;
  f.scored = true;
  f.score += Math.round(f.fuel * SCORE.fuelHome + f.hull * SCORE.hullHome);
  if (f.time < mission.par && f.landed) f.score += Math.round((mission.par - f.time) * SCORE.parBonus);
  f.score = Math.round(f.score * f.difficulty.mult);
}
