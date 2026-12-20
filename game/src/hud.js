// HUD and screens: compass tape, speed/altitude tapes, artificial horizon,
// throttle/fuel/hull/temp bars with flags, mission panel with ring pips and
// combo, minimap, target arrow, warnings, title with sortie cards, help
// overlay and the scored debrief. Instruments are flown, not decorative.

import { MISSIONS, medalFor } from './config.js';
import { clamp } from './rng.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(10,22,40,0.62)'; ctx.fill();
  ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(160,210,255,0.45)'; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#eaf4ff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align;
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

export function drawHud(ctx, mission, course, f, W, H, opts) {
  const u = H / 720;
  drawCompass(ctx, f, W, u);
  drawTape(ctx, 26 * u, H * 0.3, 'SPD', Math.round(f.speed / 9.5), 'kt', f.speed / 9.5, 0, 130, u, f.stalled ? '#ff6b6b' : '#7df0ff');
  drawTape(ctx, W - 92 * u, H * 0.3, 'ALT', Math.round(f.alt), 'ft', f.alt, 0, 2600, u, '#ffd166');
  drawHorizon(ctx, f, W, H, u);
  if (!opts.cockpit) drawBars(ctx, f, W, H, u);
  drawMissionPanel(ctx, mission, course, f, W, u);
  drawMinimap(ctx, mission, course, f, W, H, u);
  drawTargetArrow(ctx, mission, course, f, W, H, u);
  drawWarnings(ctx, f, W, H, u);
  drawMessages(ctx, f, W, H, u);
  if (opts.tutorial && f.time < 14 && !f.finished) {
    panel(ctx, W / 2 - 265 * u, H * 0.845, 530 * u, 44 * u);
    text(ctx, 'W/S throttle · ↑↓ pitch · ←→ bank · thread the glowing ring', W / 2, H * 0.845 + 29 * u, 17 * u, '#ffe9b8', 'center');
  }
  if (opts.paused) {
    ctx.fillStyle = 'rgba(6,14,28,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, H * 0.46, 54 * u, '#ffffff', 'center', 800);
    text(ctx, 'P resume · R restart sortie · H help', W / 2, H * 0.52, 20 * u, '#bfe0ff', 'center');
  }
}

function drawCompass(ctx, f, W, u) {
  const w = 420 * u, x = W / 2 - w / 2, y = 16 * u;
  panel(ctx, x, y, w, 46 * u);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 8, y + 4, w - 16, 38 * u); ctx.clip();
  const pxPerDeg = 3.2 * u;
  for (let d = -70; d <= 70; d += 5) {
    const hdg = ((Math.round(f.heading / 5) * 5 + d) % 360 + 360) % 360;
    const sx = W / 2 + (hdg - f.heading + (hdg - f.heading > 180 ? -360 : hdg - f.heading < -180 ? 360 : 0)) * pxPerDeg;
    if (sx < x + 6 || sx > x + w - 6) continue;
    const major = hdg % 30 === 0;
    ctx.strokeStyle = major ? '#ffffff' : 'rgba(190,220,255,0.6)';
    ctx.lineWidth = major ? 2.4 : 1.3;
    ctx.beginPath(); ctx.moveTo(sx, y + 30 * u); ctx.lineTo(sx, y + (major ? 16 : 22) * u); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[hdg] || String(hdg / 10).padStart(2, '0');
      text(ctx, label, sx, y + 14 * u, 14 * u, hdg === 0 ? '#ffd166' : '#d9ecff', 'center');
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(W / 2 - 8 * u, y + 44 * u); ctx.lineTo(W / 2 + 8 * u, y + 44 * u); ctx.lineTo(W / 2, y + 33 * u); ctx.closePath(); ctx.fill();
  text(ctx, `${String(Math.round(f.heading)).padStart(3, '0')}°`, W / 2, y + 60 * u, 16 * u, '#ffd166', 'center');
}

function drawTape(ctx, x, y, label, value, unit, raw, lo, hi, u, color) {
  const w = 66 * u, h = 210 * u;
  panel(ctx, x, y, w, h);
  text(ctx, label, x + w / 2, y + 22 * u, 14 * u, '#9fc4e8', 'center');
  ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 28 * u, w - 8, h - 74 * u); ctx.clip();
  const step = (hi - lo) / 10;
  for (let v = Math.floor(lo / step) * step; v <= hi; v += step) {
    const ty = y + h / 2 - (v - raw) / (hi - lo) * h * 1.7;
    if (ty < y + 26 * u || ty > y + h - 44 * u) continue;
    ctx.strokeStyle = 'rgba(200,230,255,0.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + w - 18 * u, ty); ctx.lineTo(x + w - 7 * u, ty); ctx.stroke();
    text(ctx, String(Math.round(v)), x + w - 22 * u, ty + 5 * u, 12.5 * u, '#cfe6ff', 'right', 600);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,209,102,0.92)';
  ctx.beginPath(); ctx.roundRect(x + 5 * u, y + h / 2 - 17 * u, w - 10 * u, 34 * u, 7 * u); ctx.fill();
  text(ctx, String(value), x + w / 2, y + h / 2 + 8 * u, 21 * u, '#14213a', 'center', 800);
  text(ctx, unit, x + w / 2, y + h - 12 * u, 13 * u, color, 'center');
}

function drawHorizon(ctx, f, W, H, u) {
  const cx = 92 * u, cy = H - 108 * u, r = 62 * u;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-f.bank);
  const pitchPx = f.pitch * 26 * u + f.vy * 0.012 * u;
  ctx.fillStyle = '#3a7bd5'; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a38'; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6;
  for (const d of [-30, -15, 15, 30]) {
    ctx.beginPath(); ctx.moveTo(-r * 0.34, pitchPx + d * u); ctx.lineTo(r * 0.34, pitchPx + d * u); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(180,220,255,0.8)'; ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + r * 0.16);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy); ctx.stroke();
  text(ctx, `G ${f.g.toFixed(1)} · VSI ${f.vy >= 0 ? '+' : ''}${Math.round(f.vy)}`, cx, cy + r + 24 * u, 14.5 * u, '#bfe0ff', 'center');
}

function drawBars(ctx, f, W, H, u) {
  const x = W / 2 - 230 * u, y = H - 64 * u, w = 460 * u;
  panel(ctx, x - 14 * u, y - 34 * u, w + 28 * u, 86 * u);
  const bars = [
    ['THR', f.throttle, '#7df0ff'], ['FUEL', f.fuel / 100, f.fuel < 18 ? '#ff6b6b' : '#8affc1'],
    ['HULL', f.hull / 100, f.hull < 40 ? '#ff6b6b' : '#ffd166'],
    ['TEMP', clamp((f.temp - 30) / 100, 0, 1), f.temp > 105 ? '#ff6b6b' : '#ffb37a'],
  ];
  bars.forEach(([label, frac, color], i) => {
    const bx = x + i * (w / 4), bw = w / 4 - 16 * u;
    text(ctx, label, bx, y - 12 * u, 12.5 * u, '#9fc4e8');
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(bx, y - 4 * u, bw, 11 * u, 5 * u); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(bx, y - 4 * u, bw * clamp(frac, 0, 1), 11 * u, 5 * u); ctx.fill();
  });
  const flags = [
    ['FLAPS', f.flaps], ['FLOATS', f.floats], ['BOOST', f.boost], ['BRAKE', f.brake],
  ];
  flags.forEach(([label, on], i) => {
    const fx = x + i * (w / 4);
    ctx.beginPath(); ctx.roundRect(fx, y + 16 * u, w / 4 - 16 * u, 24 * u, 7 * u);
    ctx.fillStyle = on ? 'rgba(255,209,102,0.92)' : 'rgba(255,255,255,0.13)'; ctx.fill();
    text(ctx, label, fx + (w / 4 - 16 * u) / 2, y + 33 * u, 13.5 * u, on ? '#14213a' : '#8fb4d8', 'center', 800);
  });
}

function drawMissionPanel(ctx, mission, course, f, W, u) {
  const w = 300 * u, x = W - w - 22 * u, y = 16 * u;
  panel(ctx, x, y, w, 118 * u);
  text(ctx, mission.short, x + 16 * u, y + 28 * u, 17 * u, mission.accent);
  text(ctx, `${f.score.toLocaleString('en-US')}`, x + w - 16 * u, y + 30 * u, 24 * u, '#ffffff', 'right', 800);
  // Ring pips.
  for (let i = 0; i < mission.rings; i++) {
    const seg = course.segs.find((s) => s.ring && s.ring.id === i);
    const px = x + 22 * u + i * 30 * u, py = y + 56 * u;
    ctx.beginPath(); ctx.arc(px, py, 10 * u, 0, Math.PI * 2);
    ctx.lineWidth = 3.4 * u;
    ctx.strokeStyle = seg?.ring.taken ? '#8affc1' : seg?.ring.missed ? '#ff6b6b' : mission.accent;
    ctx.stroke();
    if (seg?.ring.taken) { ctx.fillStyle = 'rgba(138,255,193,0.35)'; ctx.fill(); }
  }
  const remain = Math.max(0, mission.par - f.time);
  text(ctx, `combo ×${f.combo.toFixed(2)}`, x + 16 * u, y + 94 * u, 16 * u, '#ffe9b8');
  text(ctx, f.time < mission.par ? `par ${remain.toFixed(0)}s` : `+${(f.time - mission.par).toFixed(0)}s over par`,
    x + w - 16 * u, y + 94 * u, 15 * u, f.time < mission.par ? '#bfe0ff' : '#ffb37a', 'right');
  text(ctx, `wind ${f.windX >= 0 ? '→' : '←'} ${Math.abs(f.windX * 14).toFixed(0)} kt${f.inThermal ? ' · THERMAL LIFT' : ''}`,
    x + 16 * u, y + 112 * u, 13.5 * u, f.inThermal ? '#ffb37a' : '#9fc4e8');
}

function drawMinimap(ctx, mission, course, f, W, H, u) {
  const w = 150 * u, h = 190 * u, x = W - w - 22 * u, y = H - h - 96 * u;
  panel(ctx, x, y, w, h);
  text(ctx, 'CHART', x + w / 2, y + 20 * u, 12.5 * u, '#9fc4e8', 'center');
  // Course spine bent by cumulative curve, rings as dots, strip at top.
  let cx = x + w / 2, dx = 0;
  const pts = [];
  course.segs.forEach((seg, i) => {
    dx += seg.curve * 0.55; cx += dx * 0.16;
    cx = clamp(cx, x + 14 * u, x + w - 14 * u);
    pts.push([cx, y + h - 16 * u - (i / course.segs.length) * (h - 44 * u), seg]);
  });
  ctx.strokeStyle = 'rgba(125,240,255,0.75)'; ctx.lineWidth = 2.6 * u;
  ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke();
  for (const [px, py, seg] of pts) {
    if (seg.ring) {
      ctx.beginPath(); ctx.arc(px + seg.ring.x * 16 * u, py, 4.4 * u, 0, Math.PI * 2);
      ctx.fillStyle = seg.ring.taken ? '#8affc1' : seg.ring.missed ? '#ff6b6b' : mission.accent; ctx.fill();
    }
    if (seg.strip && seg.index % 22 === 0) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 13 * u, py - 2.4 * u, 26 * u, 4.8 * u);
    }
  }
  const prog = clamp(f.z / course.length, 0, 1);
  const pi = Math.min(pts.length - 1, Math.floor(prog * pts.length));
  const [px, py] = pts[pi];
  ctx.save(); ctx.translate(px + f.x * 16 * u, py); ctx.rotate(f.bank * 0.5);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(0, -9 * u); ctx.lineTo(6.5 * u, 7 * u); ctx.lineTo(-6.5 * u, 7 * u); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawTargetArrow(ctx, mission, course, f, W, H, u) {
  const next = course.segs.find((s) => s.ring && !s.ring.taken && !s.ring.missed && (s.index + 0.5) * 180 > f.z);
  const stripZ = course.stripStart * 180;
  const target = next
    ? { z: (next.index + 0.5) * 180, x: next.ring.x, alt: next.ring.alt, label: `RING ${f.rings + 1}` }
    : { z: stripZ + 900, x: 0, alt: 0, label: mission.strip === 'carrier' ? 'DECK' : 'STRIP' };
  const dist = Math.max(0, Math.round((target.z - f.z) / 95));
  const dx = target.x - f.x, dy = target.alt - f.alt;
  const ang = Math.atan2(-dy / 900, dx || 0.001);
  const cx = W / 2, cy = H * 0.155;
  panel(ctx, cx - 118 * u, cy - 24 * u, 236 * u, 48 * u, 24 * u);
  ctx.save(); ctx.translate(cx - 82 * u, cy); ctx.rotate(clamp(ang, -1.2, 1.2) * (Math.abs(dx) < 0.12 ? 0 : 1));
  ctx.fillStyle = mission.accent;
  ctx.beginPath(); ctx.moveTo(15 * u, 0); ctx.lineTo(-9 * u, -8 * u); ctx.lineTo(-4 * u, 0); ctx.lineTo(-9 * u, 8 * u);
  ctx.closePath(); ctx.fill(); ctx.restore();
  text(ctx, `${target.label} · ${dist}m · ${Math.round(target.alt)}ft`, cx + 24 * u, cy + 6 * u, 15.5 * u, '#eaf4ff', 'center');
}

function drawWarnings(ctx, f, W, H, u) {
  const warns = [];
  if (f.stalled) warns.push(['STALL', '#ff6b6b']);
  if (f.temp > 105) warns.push(['ENGINE HOT', '#ffb37a']);
  if (f.fuel < 18) warns.push(['LOW FUEL', '#ffd166']);
  if (f.alt < 300 && f.speed > 420) warns.push(['TERRAIN', '#ff9e6b']);
  warns.forEach(([label, color], i) => {
    const y = H * 0.24 + i * 40 * u;
    if (Math.sin(performance.now() / 160) > -0.25) {
      panel(ctx, W / 2 - 92 * u, y, 184 * u, 34 * u, 9 * u);
      text(ctx, `⚠ ${label}`, W / 2, y + 24 * u, 17 * u, color, 'center', 800);
    }
  });
}

function drawMessages(ctx, f, W, H, u) {
  f.messages.filter((m) => f.time - m.at < 3.4).slice(-3).forEach((m, i) => {
    const alpha = clamp(1 - (f.time - m.at - 2.6) / 0.8, 0, 1);
    ctx.globalAlpha = alpha;
    text(ctx, m.text, W / 2, H * 0.335 + i * 30 * u, 20 * u,
      m.tone === 'good' ? '#8affc1' : m.tone === 'warn' ? '#ffb37a' : '#eaf4ff', 'center', 800);
    ctx.globalAlpha = 1;
  });
}

export function drawTitle(ctx, W, H, t, selected, difficulty, best) {
  const u = H / 720;
  ctx.fillStyle = 'rgba(6,16,34,0.52)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'AURORA ARCHIPELAGO', W / 2, H * 0.145, 62 * u, '#ffffff', 'center', 800);
  text(ctx, 'seaplane mail over glowing islands · volcano thermals · carrier deck · lighthouse night',
    W / 2, H * 0.145 + 38 * u, 19 * u, '#cfe9ff', 'center', 600);
  const cardW = Math.min(218 * u, (W - 90 * u) / 5), cardH = 196 * u;
  const startX = W / 2 - (cardW * 5 + 44 * u) / 2, y = H * 0.30;
  MISSIONS.forEach((m, i) => {
    const x = startX + i * (cardW + 11 * u);
    const sel = i === selected;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 16 * u);
    ctx.fillStyle = sel ? 'rgba(14,36,64,0.92)' : 'rgba(10,24,46,0.74)'; ctx.fill();
    ctx.lineWidth = sel ? 3.4 : 1.4; ctx.strokeStyle = sel ? m.accent : 'rgba(160,210,255,0.4)'; ctx.stroke();
    const g = ctx.createLinearGradient(0, y, 0, y + 74 * u);
    g.addColorStop(0, m.sky[0]); g.addColorStop(1, m.sky[2]);
    ctx.save(); ctx.beginPath(); ctx.roundRect(x + 8 * u, y + 8 * u, cardW - 16 * u, 66 * u, 10 * u); ctx.clip();
    ctx.fillStyle = g; ctx.fillRect(x, y, cardW, 82 * u);
    ctx.fillStyle = m.sea[1]; ctx.fillRect(x, y + 52 * u, cardW, 30 * u);
    ctx.fillStyle = m.land[0];
    ctx.beginPath(); ctx.ellipse(x + cardW / 2, y + 58 * u, cardW * 0.36, 15 * u, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = m.accent; ctx.lineWidth = 4 * u;
    ctx.beginPath(); ctx.arc(x + cardW / 2, y + 36 * u, 17 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    text(ctx, `${i + 1}`, x + 14 * u, y + 24 * u, 17 * u, '#ffffff', 'left', 800);
    wrapText(ctx, m.name, x + cardW / 2, y + 104 * u, cardW - 34 * u, 17.5 * u, '#ffffff', 21 * u);
    text(ctx, `${m.rings} rings · par ${m.par}s`, x + cardW / 2, y + cardH - 40 * u, 14.5 * u, '#bfe0ff', 'center', 600);
    const b = best[m.id];
    text(ctx, b ? `best ${b.score.toLocaleString('en-US')} · ${b.medal}` : 'not flown yet',
      x + cardW / 2, y + cardH - 16 * u, 14.5 * u, b ? '#ffd166' : '#8fb4d8', 'center', 700);
  });
  const m = MISSIONS[selected];
  panel(ctx, W / 2 - 430 * u, y + cardH + 22 * u, 860 * u, 92 * u, 16 * u);
  text(ctx, m.brief, W / 2, y + cardH + 56 * u, 20 * u, '#ffe9b8', 'center');
  text(ctx, `Difficulty: ${difficulty.name} (V) · score ×${difficulty.mult} · medals ${m.medals.join(' / ')}`,
    W / 2, y + cardH + 88 * u, 16.5 * u, '#bfe0ff', 'center', 600);
  const pulse = 0.72 + Math.sin(t * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER / click a sortie to fly', W / 2, H * 0.925, 24 * u, '#ffffff', 'center', 800);
  ctx.globalAlpha = 1;
  text(ctx, 'W/S throttle · ↑↓ pitch · ←→/AD bank · Q/E rudder · Shift boost · F flaps · G floats · B brake · C camera · H help',
    W / 2, H * 0.962, 15.5 * u, '#9fc4e8', 'center', 600);
  return { startX, cardW, cardH, y };
}

function wrapText(ctx, str, cx, y, maxW, size, color, lineH) {
  ctx.font = `700 ${size}px ${FONT}`;
  const words = str.split(' '); const lines = []; let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  lines.slice(0, 2).forEach((l, i) => text(ctx, l, cx, y + i * lineH, size, color, 'center'));
}

export function drawHelp(ctx, W, H) {
  const u = H / 720;
  ctx.fillStyle = 'rgba(6,14,28,0.72)'; ctx.fillRect(0, 0, W, H);
  const w = 680 * u, h = 520 * u, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 20 * u);
  text(ctx, 'PILOT NOTES — Wren W-2 seaplane', W / 2, y + 52 * u, 27 * u, '#ffd166', 'center', 800);
  const lines = [
    ['Fly', 'W/S throttle · ↑↓ pitch · ←→ or A/D bank · Q/E rudder · mouse drag steers, wheel throttle'],
    ['Sortie', 'Thread every glowing ring: dead centre builds the combo multiplier, a miss resets it.'],
    ['Style', 'Low-and-fast over water, knife-edge banks and near misses pay style points.'],
    ['Stall', 'Slow + nose-high + steep bank stalls: controls go mushy, nose drops. Flaps (F) buy margin.'],
    ['Boost', 'Shift/Space: fast, thirsty, cooks the engine. Past the redline it cuts until it cools.'],
    ['Fuel', 'A decision, not a timer: run dry and you glide. Fuel and hull brought home both score.'],
    ['Landing', 'Floats down (G), flaps out, slow and centred on the lit strip. Sink + speed are graded.'],
    ['Carrier', 'The deck is narrow: centreline, floats, and B brake or you roll long.'],
    ['Thermals', 'Volcano sortie: fly the amber spirals to climb without burning fuel.'],
    ['Keys', '1–5 sortie · V difficulty · C camera · P pause · M mute · R restart · H close help'],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, x + 36 * u, y + 102 * u + i * 41 * u, 17 * u, '#7df0ff');
    wrapLeft(ctx, v, x + 150 * u, y + 102 * u + i * 41 * u, w - 186 * u, 16.5 * u);
  });
}
function wrapLeft(ctx, str, x, y, maxW, size) {
  ctx.font = `600 ${size}px ${FONT}`;
  const words = str.split(' '); let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(ctx, line, x, ly, size, '#eaf4ff', 'left', 600); ly += size * 1.25; line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(ctx, line, x, ly, size, '#eaf4ff', 'left', 600);
}

export function drawDebrief(ctx, mission, f, W, H, best) {
  const u = H / 720;
  ctx.fillStyle = 'rgba(6,14,28,0.58)'; ctx.fillRect(0, 0, W, H);
  const w = 640 * u, h = 540 * u, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 22 * u);
  const medal = medalFor(mission, f.score);
  text(ctx, f.landed ? `${mission.name} — ${f.landed.grade}` : mission.name,
    W / 2, y + 58 * u, 29 * u, '#ffffff', 'center', 800);
  if (f.crashed) text(ctx, f.crashed, W / 2, y + 94 * u, 17.5 * u, '#ffb37a', 'center', 600);
  text(ctx, f.score.toLocaleString('en-US'), W / 2, y + 158 * u, 62 * u, '#ffd166', 'center', 800);
  text(ctx, medal === '—' ? 'no medal yet' : `${medal} MEDAL`, W / 2, y + 192 * u, 20 * u,
    medal === 'GOLD' ? '#ffd700' : medal === 'SILVER' ? '#dfe8f2' : '#e8a56b', 'center', 800);
  const rows = [
    ['Rings', `${f.rings}/${mission.rings} (${f.centres} dead centre)`],
    ['Best combo', `×${f.bestCombo.toFixed(2)}`],
    ['Style points', `${Math.round(f.style).toLocaleString('en-US')} · ${f.nearMisses} near misses`],
    ['Landing', f.landed ? `${f.landed.grade} · sink ${f.landed.sink} · ${f.landed.speedKt} kt · +${f.landed.points}` : 'did not arrive'],
    ['Fuel / hull home', `${Math.round(f.fuel)}% / ${Math.round(f.hull)}%`],
    ['Time', `${f.time.toFixed(1)}s (par ${mission.par}s) · ${f.difficulty.name} ×${f.difficulty.mult}`],
    ['Campaign best', best ? `${best.score.toLocaleString('en-US')} · ${best.medal}` : '—'],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 238 * u + i * 38 * u;
    text(ctx, k, x + 52 * u, ry, 17.5 * u, '#9fc4e8');
    text(ctx, v, x + w - 52 * u, ry, 17.5 * u, '#ffffff', 'right');
  });
  text(ctx, 'ENTER next sortie · R refly · 1–5 pick a sortie', W / 2, y + h - 30 * u, 18 * u, '#ffe9b8', 'center');
}
