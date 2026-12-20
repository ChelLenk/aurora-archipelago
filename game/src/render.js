// Renderer: a perspective island chain drawn segment by segment — sea,
// sand, island, landing strip — with vector scenery (palms, pines, houses,
// boats, ships, a lighthouse, whale sharks, a volcano), glowing mail
// rings, thermals, aurora sky, and the Wren W-2 seaplane large in frame.
// Chase and cockpit cameras; every pixel is drawn in code, no assets.

import { SEG, DRAW } from './config.js';
import { clamp, lerp } from './rng.js';

export function projectCourse(course, f, W, H) {
  const base = clamp(Math.floor(f.z / SEG), 0, course.segs.length - 1);
  const horizon = H * 0.40 - f.pitch * H * 0.045 + Math.sin(f.bank) * H * 0.012;
  const camY = f.alt + 560;
  const rows = [];
  let relX = 0, dx = 0;
  for (let n = 0; n <= DRAW; n++) {
    const seg = course.segs[Math.min(base + n, course.segs.length - 1)];
    relX += dx; dx += seg.curve * 3.4;
    const dz = n * SEG + 950;
    const scale = 950 / dz;
    const cx = W / 2 + scale * (relX - f.x * 2600) * 0.92;
    const seaY = horizon + scale * camY * 0.92;
    const landY = horizon + scale * (camY - seg.y) * 0.92;
    rows.push({ seg, n, scale, cx, seaY, landY, w: scale * seg.width * 0.92, horizon });
  }
  return rows;
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function drawSky(ctx, mission, f, W, H, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, mission.sky[0]); g.addColorStop(0.55, mission.sky[1]); g.addColorStop(1, mission.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  if (mission.night > 0.25) { // stars
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const x = (i * 173.3) % W, y = (i * 97.7) % (H * 0.42);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i));
      ctx.globalAlpha = tw * mission.night;
      ctx.fillRect(x, y, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }
  if (mission.id === 'aurora') drawAurora(ctx, W, H, t);

  // Sun or moon with a halo, drifting slowly against the heading.
  const sx = W * (0.72 - (f.heading % 60) / 300), sy = H * mission.sunY;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.34);
  halo.addColorStop(0, mission.night > 0.6 ? 'rgba(200,230,255,0.5)' : 'rgba(255,240,190,0.75)');
  halo.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H * 0.7);
  ctx.beginPath(); ctx.arc(sx, sy, mission.night > 0.6 ? 26 : 38, 0, Math.PI * 2);
  ctx.fillStyle = mission.sun; ctx.fill();
  if (mission.night > 0.6) { // moon shadow bite
    ctx.beginPath(); ctx.arc(sx + 13, sy - 7, 22, 0, Math.PI * 2);
    ctx.fillStyle = mission.sky[0]; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
  }

  // Clouds: soft stacked ellipses at three depths.
  for (let i = 0; i < 14; i++) {
    const depth = 0.4 + (i % 3) * 0.3;
    const cx = ((i * 389 + t * 6 * depth - f.z * 0.004 * depth) % (W + 420) + W + 420) % (W + 420) - 210;
    const cy = H * (0.08 + (i % 5) * 0.055);
    const s = (46 + (i % 4) * 22) * depth;
    ctx.fillStyle = mission.night > 0.5 ? 'rgba(40,60,110,0.55)' : 'rgba(255,255,255,0.78)';
    for (const [ox, oy, r] of [[0, 0, 1], [-0.8, 0.18, 0.7], [0.85, 0.15, 0.75], [0.2, -0.3, 0.65]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * s, cy + oy * s * 0.5, s * r, s * r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Distant island silhouettes on the horizon, two parallax ridges.
  for (const [par, alpha, base] of [[0.012, 0.35, 0.415], [0.03, 0.55, 0.435]]) {
    ctx.beginPath(); ctx.moveTo(0, H * base);
    for (let x = 0; x <= W; x += 32) {
      const k = x / W * 9 + f.z * par * 0.01 + par * 400;
      const y = H * base - Math.max(0, Math.sin(k) * 0.6 + Math.sin(k * 2.7) * 0.4) * H * 0.075;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H * 0.5); ctx.lineTo(0, H * 0.5); ctx.closePath();
    ctx.fillStyle = mission.night > 0.5 ? `rgba(16,42,66,${alpha})` : `rgba(46,90,110,${alpha})`;
    ctx.fill();
  }

  // A distant traffic plane and a bird flock share the sky.
  const tx = ((t * 26) % (W + 300)) - 150, ty = H * 0.2 + Math.sin(t * 0.7) * 12;
  ctx.save(); ctx.translate(tx, ty); ctx.scale(0.55, 0.55);
  ctx.fillStyle = mission.night > 0.5 ? 'rgba(180,210,240,0.8)' : 'rgba(60,80,110,0.75)';
  poly(ctx, [[-34, 0], [30, -4], [44, 0], [30, 5], [-30, 6]], ctx.fillStyle);
  poly(ctx, [[-2, -2], [10, -20], [20, -20], [12, -2]], ctx.fillStyle);
  poly(ctx, [[-30, 0], [-42, -13], [-34, -14], [-24, -3]], ctx.fillStyle);
  ctx.restore();
  ctx.strokeStyle = mission.night > 0.5 ? 'rgba(190,225,255,0.8)' : 'rgba(40,60,80,0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const bx = W * 0.18 + i * 34 + Math.sin(t + i) * 6, by = H * 0.16 + Math.abs(i - 3) * 13 + Math.cos(t * 2 + i) * 3;
    const flap = Math.sin(t * 7 + i * 1.4) * 6;
    ctx.beginPath(); ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx, by - 5, bx + 11, by + flap); ctx.stroke();
  }
}

function drawAurora(ctx, W, H, t) {
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const y = H * (0.06 + band * 0.055)
        + Math.sin(x / W * 5.2 + t * 0.35 + band * 1.7) * H * 0.045
        + Math.sin(x / W * 11 + t * 0.6) * H * 0.016;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = W; x >= 0; x -= 24) {
      const y = H * (0.17 + band * 0.055)
        + Math.sin(x / W * 5.2 + t * 0.35 + band * 1.7) * H * 0.045;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, H * 0.03, 0, H * 0.3);
    const cols = [['rgba(70,255,190,0.5)', 'rgba(70,255,190,0)'],
      ['rgba(90,200,255,0.4)', 'rgba(90,200,255,0)'],
      ['rgba(200,120,255,0.32)', 'rgba(200,120,255,0)']][band];
    g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
    ctx.fillStyle = g; ctx.fill();
  }
}

export function drawCourse(ctx, mission, course, f, W, H, t) {
  const rows = projectCourse(course, f, W, H);
  // Sea base under everything.
  const seaG = ctx.createLinearGradient(0, H * 0.4, 0, H);
  seaG.addColorStop(0, mission.sea[1]); seaG.addColorStop(1, mission.sea[0]);
  ctx.fillStyle = seaG; ctx.fillRect(0, H * 0.4, W, H * 0.6);

  for (let i = rows.length - 2; i >= 0; i--) {
    const a = rows[i], b = rows[i + 1];
    if (a.seaY < H * 0.38 && b.seaY < H * 0.38) continue;
    const alt = a.seg.index % 2 === 0;
    // Water sparkle bands.
    poly(ctx, [[0, b.seaY], [W, b.seaY], [W, a.seaY], [0, a.seaY]], mission.sea[0]);
    if (alt) poly(ctx, [[0, b.seaY], [W, b.seaY], [W, a.seaY], [0, a.seaY]], 'rgba(255,255,255,0.055)');
    if (alt && a.scale > 0.05) {
      ctx.fillStyle = mission.night > 0.5 ? 'rgba(140,230,210,0.16)' : 'rgba(255,255,255,0.2)';
      for (let s = 0; s < 5; s++) {
        const sx = ((a.seg.index * 271 + s * 389) % 1000) / 1000 * W;
        ctx.fillRect(sx, a.seaY - 1.5, 26 * a.scale + 6, 2.2);
      }
    }
    // Island: sand rim, then land, with a darker centre ridge.
    if (a.seg.strip !== 'carrier') poly(ctx, [[b.cx - b.w * 1.14, b.landY], [b.cx + b.w * 1.14, b.landY],
      [a.cx + a.w * 1.14, a.landY], [a.cx - a.w * 1.14, a.landY]], mission.sand);
    if (!(a.seg.strip === 'carrier' || a.seg.strip === 'lagoon')) {
      poly(ctx, [[b.cx - b.w, b.landY], [b.cx + b.w, b.landY],
        [a.cx + a.w, a.landY], [a.cx - a.w, a.landY]], mission.land[0]);
      if (alt) poly(ctx, [[b.cx - b.w, b.landY], [b.cx + b.w, b.landY],
        [a.cx + a.w, a.landY], [a.cx - a.w, a.landY]], 'rgba(0,0,0,0.07)');
    }
    if (a.seg.y > 260) {
      poly(ctx, [[b.cx - b.w * 0.42, b.landY], [b.cx + b.w * 0.42, b.landY],
        [a.cx + a.w * 0.42, a.landY], [a.cx - a.w * 0.42, a.landY]],
        alt ? mission.rock : mission.land[1]);
    }
    if (a.seg.strip) drawStrip(ctx, mission, a, b, alt, t);
    // Fog eats the far course into the sky colour.
    const fogA = clamp((a.n - 40) / 70, 0, 0.45);
    if (fogA > 0.02) {
      ctx.fillStyle = `${mission.fog}${fogA})`;
      ctx.fillRect(0, Math.min(a.seaY, b.seaY) - 2, W, Math.abs(a.seaY - b.seaY) + 4);
    }
  }
  // Scenery and rings, far to near so near objects overlap correctly.
  for (let i = rows.length - 2; i >= 0; i--) {
    const row = rows[i];
    if (row.scale < 0.016) continue;
    for (const s of row.seg.sprites) drawSprite(ctx, mission, row, s, W, H, t);
    if (row.seg.ring && !row.seg.ring.taken) drawRing(ctx, mission, row, f, t);
  }
  return rows;
}

function drawStrip(ctx, mission, a, b, alt, t) {
  const kind = a.seg.strip;
  const half = kind === 'carrier' ? 0.30 : 0.46;
  const deck = kind === 'carrier' ? (alt ? '#3d4457' : '#454e63')
    : kind === 'ash' ? (alt ? '#4a423c' : '#544a42')
    : (alt ? '#1a7fa8' : '#1f8fb8'); // lagoon water strip, a shade apart
  poly(ctx, [[b.cx - b.w * half, b.landY], [b.cx + b.w * half, b.landY],
    [a.cx + a.w * half, a.landY], [a.cx - a.w * half, a.landY]], deck);
  // Edge lights / buoys and centreline dashes.
  const blink = Math.sin(t * 5 + a.seg.index) > 0;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(a.cx + side * a.w * half, a.landY, Math.max(1.6, a.scale * 15), 0, Math.PI * 2);
    ctx.fillStyle = kind === 'lagoon' ? (blink ? '#ffe45e' : '#ff9e3c') : (blink ? '#7df0ff' : '#ffe45e');
    ctx.fill();
  }
  if (alt) {
    ctx.fillStyle = kind === 'carrier' ? 'rgba(255,255,255,0.9)' : 'rgba(255,244,200,0.85)';
    const dw = Math.max(1.5, a.w * 0.035);
    poly(ctx, [[b.cx - dw, b.landY], [b.cx + dw, b.landY], [a.cx + dw, a.landY], [a.cx - dw, a.landY]], ctx.fillStyle);
  }
  if (kind === 'carrier' && a.seg.index % 6 === 0) { // arresting wires
    ctx.strokeStyle = 'rgba(20,24,36,0.85)'; ctx.lineWidth = Math.max(1.5, a.scale * 7);
    ctx.beginPath(); ctx.moveTo(a.cx - a.w * half, a.landY); ctx.lineTo(a.cx + a.w * half, a.landY); ctx.stroke();
  }
}

function drawRing(ctx, mission, row, f, t) {
  const ring = row.seg.ring;
  const x = row.cx + ring.x * row.w;
  const y = row.horizon + row.scale * (f.alt + 560 - ring.alt) * 0.92;
  const r = Math.min(330, row.scale * 920);
  if (r < 5 || y < -r || y > 1400) return;
  const pulse = 1 + Math.sin(t * 4 + ring.id * 1.7) * 0.035;
  const next = !ring.missed;
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = ring.missed ? 'rgba(255,90,90,0.7)' : mission.accent;
  ctx.shadowBlur = Math.min(34, r * 0.22);
  ctx.lineWidth = Math.max(2.5, r * 0.075);
  ctx.strokeStyle = ring.missed ? 'rgba(255,110,110,0.55)' : mission.accent;
  ctx.beginPath(); ctx.ellipse(0, 0, r * pulse, r * 0.84 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1.2, r * 0.028);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.88 * pulse, r * 0.74 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  // Four lit studs and a mail pennant at the top, so a ring reads as a goal.
  ctx.fillStyle = '#ffffff';
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + t * 0.8;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * pulse, Math.sin(a) * r * 0.84 * pulse, Math.max(2, r * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  if (r > 26 && next) {
    ctx.fillStyle = mission.accent;
    poly(ctx, [[0, -r * 0.84], [r * 0.34, -r * 0.72], [0, -r * 0.6]], mission.accent);
  }
  ctx.restore();
}

function drawSprite(ctx, mission, row, s, W, H, t) {
  const onWater = ['boat', 'buoy', 'whale', 'ship'].includes(s.kind);
  const x = row.cx + s.x * row.w;
  const y = onWater ? row.seaY : row.landY;
  const u = Math.min(150, row.scale * 400 * s.scale); // sprite unit in px, capped near camera
  if (row.n < 3 && s.kind !== 'buoy') return;
  if (s.kind === 'balloon' && row.n < 8) return;
  if (x < -u * 3 || x > W + u * 3 || y < H * 0.3) return;
  ctx.save(); ctx.translate(x, y);
  const dark = mission.night > 0.5;
  switch (s.kind) {
    case 'palm': {
      ctx.strokeStyle = dark ? '#2c4a3a' : '#7a5a38'; ctx.lineWidth = Math.max(1.5, u * 0.07);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(u * 0.16, -u * 0.7, u * 0.34, -u * 1.25); ctx.stroke();
      ctx.strokeStyle = dark ? '#1f6b4a' : '#2e9e5b'; ctx.lineWidth = Math.max(1.5, u * 0.06);
      for (let k = 0; k < 7; k++) {
        const a = -0.25 - k * 0.42;
        ctx.beginPath(); ctx.moveTo(u * 0.34, -u * 1.25);
        ctx.quadraticCurveTo(u * 0.34 + Math.cos(a) * u * 0.55, -u * 1.25 + Math.sin(a) * u * 0.4 - u * 0.22,
          u * 0.34 + Math.cos(a) * u * 0.95, -u * 1.25 + Math.sin(a) * u * 0.55 + u * 0.28);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a6a42';
      ctx.beginPath(); ctx.arc(u * 0.3, -u * 1.18, u * 0.09, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pine': {
      ctx.fillStyle = dark ? '#14382c' : '#1f6b45';
      for (let k = 0; k < 3; k++) {
        const wdt = u * (0.62 - k * 0.16), top = -u * (0.55 + k * 0.5);
        poly(ctx, [[-wdt, -u * k * 0.42], [wdt, -u * k * 0.42], [0, top - u * 0.55]], ctx.fillStyle);
      }
      ctx.fillStyle = '#5e4630'; ctx.fillRect(-u * 0.05, -u * 0.12, u * 0.1, u * 0.14);
      break;
    }
    case 'house': {
      ctx.fillStyle = dark ? '#31405e' : '#fdf3e0';
      ctx.fillRect(-u * 0.42, -u * 0.55, u * 0.84, u * 0.55);
      poly(ctx, [[-u * 0.55, -u * 0.55], [u * 0.55, -u * 0.55], [0, -u * 1.0]],
        dark ? '#7a3a4a' : '#c4503c');
      ctx.fillStyle = '#ffe9a3';
      ctx.fillRect(-u * 0.28, -u * 0.42, u * 0.18, u * 0.2);
      ctx.fillRect(u * 0.12, -u * 0.42, u * 0.18, u * 0.2);
      break;
    }
    case 'rock': {
      poly(ctx, [[-u * 0.6, 0], [-u * 0.25, -u * 0.75], [u * 0.2, -u * 0.95], [u * 0.62, 0]],
        dark ? '#33405a' : '#8a7f72');
      poly(ctx, [[-u * 0.25, -u * 0.75], [u * 0.2, -u * 0.95], [u * 0.1, 0], [-u * 0.2, 0]],
        dark ? '#42536e' : '#a3978a');
      break;
    }
    case 'boat': {
      const bob = Math.sin(t * 1.6 + s.seed * 9) * u * 0.05;
      ctx.translate(0, bob);
      poly(ctx, [[-u * 0.55, 0], [u * 0.55, 0], [u * 0.36, u * 0.24], [-u * 0.36, u * 0.24]],
        dark ? '#5e3a4a' : '#b84a3c');
      ctx.strokeStyle = dark ? '#aebfd4' : '#6b4a2e'; ctx.lineWidth = Math.max(1.2, u * 0.045);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -u * 1.05); ctx.stroke();
      poly(ctx, [[0, -u * 1.05], [0, -u * 0.1], [u * 0.5, -u * 0.1]], dark ? '#cfdcee' : '#ffffff');
      poly(ctx, [[0, -u * 0.95], [0, -u * 0.1], [-u * 0.38, -u * 0.1]], dark ? '#9fb4cc' : '#ffe3a3');
      break;
    }
    case 'buoy': {
      const bob = Math.sin(t * 2.2 + s.seed * 12) * u * 0.06;
      ctx.translate(0, bob);
      poly(ctx, [[-u * 0.2, 0], [u * 0.2, 0], [u * 0.1, -u * 0.5], [-u * 0.1, -u * 0.5]], '#e8503c');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-u * 0.14, -u * 0.34, u * 0.28, u * 0.13);
      if (Math.sin(t * 3 + s.seed * 20) > 0.3) {
        ctx.beginPath(); ctx.arc(0, -u * 0.58, u * 0.09, 0, Math.PI * 2);
        ctx.fillStyle = '#ffe45e'; ctx.shadowColor = '#ffe45e'; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
      }
      break;
    }
    case 'whale': {
      const swim = Math.sin(t * 0.8 + s.seed * 7);
      ctx.fillStyle = dark ? '#2a4a6e' : '#3a6b9e';
      ctx.beginPath(); ctx.ellipse(0, u * 0.05, u * 0.95, u * 0.24, 0, Math.PI, Math.PI * 2); ctx.fill();
      poly(ctx, [[u * 0.85, 0], [u * 1.3, -u * (0.34 + swim * 0.12)], [u * 1.22, u * 0.06]], ctx.fillStyle);
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; // spotted back + spout
      for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(-u * 0.6 + k * u * 0.24, -u * 0.14, u * 0.045, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = 'rgba(220,245,255,0.8)'; ctx.lineWidth = Math.max(1.2, u * 0.05);
      ctx.beginPath(); ctx.moveTo(-u * 0.72, -u * 0.2);
      ctx.quadraticCurveTo(-u * 0.8, -u * 0.75, -u * 0.55, -u * 0.95); ctx.stroke();
      break;
    }
    case 'ship': {
      poly(ctx, [[-u * 1.5, 0], [u * 1.5, 0], [u * 1.2, u * 0.34], [-u * 1.2, u * 0.34]],
        dark ? '#2c3648' : '#4a5568');
      ctx.fillStyle = dark ? '#3d4a63' : '#e8e2d4';
      ctx.fillRect(-u * 0.5, -u * 0.62, u * 0.85, u * 0.62);
      ctx.fillStyle = '#ffe9a3';
      for (let k = 0; k < 4; k++) ctx.fillRect(-u * 0.38 + k * u * 0.2, -u * 0.46, u * 0.11, u * 0.13);
      ctx.strokeStyle = dark ? '#8fa5c0' : '#5e6b7d'; ctx.lineWidth = Math.max(1.2, u * 0.05);
      ctx.beginPath(); ctx.moveTo(u * 0.7, 0); ctx.lineTo(u * 0.7, -u * 1.15); ctx.stroke();
      ctx.fillStyle = '#ff5e4a'; ctx.beginPath(); ctx.arc(u * 0.7, -u * 1.18, u * 0.07, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'lighthouse': {
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = k % 2 ? '#e8503c' : '#fdf6ec';
        const wdt = u * (0.34 - k * 0.035);
        ctx.fillRect(-wdt / 2, -u * (0.55 + k * 0.55), wdt, u * 0.56);
      }
      ctx.fillStyle = '#2c3648'; ctx.fillRect(-u * 0.2, -u * 2.95, u * 0.4, u * 0.3);
      poly(ctx, [[-u * 0.28, -u * 2.95], [u * 0.28, -u * 2.95], [0, -u * 3.35]], '#2c3648');
      const beam = Math.sin(t * 0.9 + s.seed * 6);
      const bg = ctx.createLinearGradient(0, -u * 2.8, beam * u * 7, -u * 2.2);
      bg.addColorStop(0, 'rgba(255,240,180,0.55)'); bg.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = bg;
      poly(ctx, [[0, -u * 2.8], [beam * u * 7, -u * 3.3], [beam * u * 7, -u * 1.7]], bg);
      ctx.beginPath(); ctx.arc(0, -u * 2.8, u * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#fff3b0'; ctx.shadowColor = '#ffe45e'; ctx.shadowBlur = 22; ctx.fill(); ctx.shadowBlur = 0;
      break;
    }
    case 'balloon': {
      const by = -u * 2.6 + Math.sin(t * 0.7 + s.seed * 8) * u * 0.22;
      ctx.save();
      ctx.beginPath(); ctx.ellipse(0, by, u * 0.58, u * 0.68, 0, 0, Math.PI * 2); ctx.clip();
      ['#e8503c', '#ffd166', '#2ec4b6', '#7a4a8f', '#e8503c'].forEach((col, k) => {
        ctx.fillStyle = col;
        ctx.fillRect(-u * 0.6 + k * u * 0.24, by - u * 0.72, u * 0.24, u * 1.44);
      });
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.ellipse(-u * 0.22, by - u * 0.3, u * 0.16, u * 0.34, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(60,40,30,0.55)'; ctx.lineWidth = Math.max(1, u * 0.03);
      ctx.beginPath(); ctx.ellipse(0, by, u * 0.58, u * 0.68, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(60,40,30,0.8)'; ctx.lineWidth = Math.max(1, u * 0.03);
      ctx.beginPath(); ctx.moveTo(-u * 0.3, by + u * 0.55); ctx.lineTo(-u * 0.16, by + u * 1.05);
      ctx.moveTo(u * 0.3, by + u * 0.55); ctx.lineTo(u * 0.16, by + u * 1.05); ctx.stroke();
      ctx.fillStyle = '#8a6a42'; ctx.fillRect(-u * 0.19, by + u * 1.05, u * 0.38, u * 0.3);
      break;
    }
    case 'thermal': {
      ctx.strokeStyle = 'rgba(255,190,120,0.75)';
      for (let k = 0; k < 3; k++) {
        const yy = -((t * 90 + k * 130 + s.seed * 200) % 390) / 390 * u * 3.4;
        ctx.lineWidth = Math.max(1.4, u * 0.05);
        ctx.beginPath();
        ctx.ellipse(Math.sin(t * 2 + k * 2.1) * u * 0.22, yy, u * (0.34 + k * 0.1), u * 0.13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'volcano': {
      poly(ctx, [[-u * 1.5, 0], [-u * 0.34, -u * 1.9], [u * 0.34, -u * 1.9], [u * 1.5, 0]],
        dark ? '#3a3040' : '#6b4a44');
      poly(ctx, [[-u * 0.34, -u * 1.9], [u * 0.34, -u * 1.9], [u * 0.55, -u * 1.45], [-u * 0.55, -u * 1.45]],
        '#8a5a4a');
      ctx.fillStyle = '#ff7a2e'; // lava lake + rivulets, pulsing
      ctx.beginPath(); ctx.ellipse(0, -u * 1.88, u * 0.3, u * 0.09, 0, 0, Math.PI * 2);
      ctx.shadowColor = '#ff7a2e'; ctx.shadowBlur = 26 + Math.sin(t * 3) * 8; ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ff9e3c'; ctx.lineWidth = Math.max(1.6, u * 0.07);
      for (const off of [-0.3, 0.08, 0.42]) {
        ctx.beginPath(); ctx.moveTo(off * u, -u * 1.8);
        ctx.quadraticCurveTo(off * u * 1.7, -u * 1.1, off * u * 2.4, -u * 0.15); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(230,225,235,0.5)'; // smoke plume
      for (let k = 0; k < 5; k++) {
        const yy = -u * (2.1 + k * 0.42) - Math.sin(t + k) * u * 0.05;
        ctx.beginPath(); ctx.ellipse(u * k * 0.17, yy, u * (0.3 + k * 0.13), u * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

// The Wren W-2: twin-float seaplane seen from behind-above, banking with
// the pilot, prop blurred, nav lights lit, spray when she skims the water.
export function drawPlane(ctx, f, W, H, t, cockpit) {
  if (cockpit) return drawCockpit(ctx, f, W, H, t);
  const shakeX = (Math.sin(t * 47) * f.shake * 2.2), shakeY = Math.cos(t * 53) * f.shake * 1.8;
  const px = W / 2 + Math.sin(f.bank) * 46 + shakeX;
  const py = H * 0.715 - f.pitch * 34 + Math.sin(t * 2.1) * 4 + shakeY;
  const s = H / 720;

  // Shadow on the water below, shrinking with altitude.
  const shScale = clamp(1.25 - f.alt / 2400, 0.3, 1.15);
  ctx.save();
  ctx.translate(W / 2 - f.bank * 60, H * 0.93);
  ctx.scale(shScale, shScale * 0.3);
  ctx.fillStyle = 'rgba(8,30,50,0.34)';
  ctx.beginPath(); ctx.ellipse(0, 0, 150 * s, 44 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(f.bank * 0.62);
  ctx.scale(s, s);
  const hull = '#fdf6ec', stripe = '#e8503c', teal = '#177e8c', dark = '#2c3648';

  // Wings with teal tips and lit nav lights (red port, green starboard).
  poly(ctx, [[-196, -16], [-52, -34], [52, -34], [196, -16], [188, 4], [48, -8], [-48, -8], [-188, 4]], hull);
  poly(ctx, [[-196, -16], [-150, -23], [-146, -2], [-188, 4]], teal);
  poly(ctx, [[196, -16], [150, -23], [146, -2], [188, 4]], teal);
  poly(ctx, [[-196, -16], [-150, -23], [-148, -12], [-192, -6]], stripe);
  poly(ctx, [[196, -16], [150, -23], [148, -12], [192, -6]], stripe);
  for (const [x, col] of [[-196, '#ff4a4a'], [196, '#4aff8a']]) {
    ctx.beginPath(); ctx.arc(x, -8, 6, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 18; ctx.fill(); ctx.shadowBlur = 0;
  }
  // Ailerons deflect with bank.
  const ail = Math.sin(f.bank) * 13;
  poly(ctx, [[-146, -2], [-70, -8], [-70, 2 + ail], [-146, 6 + ail]], '#e8dcc8');
  poly(ctx, [[146, -2], [70, -8], [70, 2 - ail], [146, 6 - ail]], '#e8dcc8');

  // Twin floats on struts, spray when low over water.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = dark; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(side * 26, 22); ctx.lineTo(side * 62, 66);
    ctx.moveTo(side * 52, 14); ctx.lineTo(side * 62, 66); ctx.stroke();
    const fy = f.floats ? 74 : 52;
    poly(ctx, [[side * 62 - 17, fy], [side * 62 + 17, fy], [side * 62 + 11, fy + 17], [side * 62 - 11, fy + 17]], teal);
    poly(ctx, [[side * 62 - 17, fy], [side * 62 + 17, fy], [side * 62 + 15, fy + 6], [side * 62 - 15, fy + 6]], stripe);
  }
  if (f.alt < 330 && f.speed > 380) {
    ctx.fillStyle = 'rgba(235,250,255,0.85)';
    for (let i = 0; i < 26; i++) {
      const a = (i * 137.5 + t * 240) % 360 * Math.PI / 180;
      const r = 60 + (i * 53 % 90);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 1.5, 84 + Math.abs(Math.sin(a)) * 26, 2.6 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fuselage, canopy, tail and rudder.
  const bodyG = ctx.createLinearGradient(0, -70, 0, 60);
  bodyG.addColorStop(0, '#ffffff'); bodyG.addColorStop(0.6, hull); bodyG.addColorStop(1, '#d9c9ae');
  poly(ctx, [[-34, 44], [-40, -18], [-22, -58], [22, -58], [40, -18], [34, 44], [0, 58]], bodyG);
  poly(ctx, [[-40, 6], [40, 6], [37, 22], [-37, 22]], stripe);
  const canG = ctx.createLinearGradient(0, -62, 0, -18);
  canG.addColorStop(0, '#bfe9ff'); canG.addColorStop(1, '#2a6b9e');
  poly(ctx, [[-24, -20], [-18, -54], [18, -54], [24, -20], [0, -12]], canG);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  poly(ctx, [[-16, -50], [-4, -52], [-10, -24], [-19, -24]], 'rgba(255,255,255,0.75)');
  // Pilot silhouette with scarf streaming in the slipstream.
  ctx.beginPath(); ctx.arc(0, -34, 11, 0, Math.PI * 2); ctx.fillStyle = '#5e4630'; ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, -28);
  ctx.quadraticCurveTo(30, -22 + Math.sin(t * 9) * 6, 52, -12 + Math.cos(t * 11) * 8); ctx.stroke();
  // Tailplane + fin with the archipelago roundel.
  poly(ctx, [[-86, 40], [-18, 30], [18, 30], [86, 40], [80, 54], [-80, 54]], hull);
  poly(ctx, [[-86, 40], [-58, 35], [-56, 52], [-80, 54]], teal);
  poly(ctx, [[86, 40], [58, 35], [56, 52], [80, 54]], teal);
  const rud = clamp(f.bank, -1, 1) * 10;
  poly(ctx, [[-7, 34], [0, -6], [12 + rud, 2], [14 + rud, 40], [2, 46]], stripe);
  ctx.beginPath(); ctx.arc(4 + rud * 0.5, 16, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd166'; ctx.fill();
  ctx.beginPath(); ctx.arc(4 + rud * 0.5, 16, 4, 0, Math.PI * 2);
  ctx.fillStyle = teal; ctx.fill();

  // Propeller blur disc ahead of the nose, strobing with throttle.
  ctx.save(); ctx.translate(0, -66); ctx.scale(1, 0.34);
  ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(230,240,250,${0.10 + f.throttle * 0.13})`; ctx.fill();
  ctx.strokeStyle = `rgba(60,70,90,${0.25 + f.throttle * 0.3})`; ctx.lineWidth = 5;
  const pa = t * (14 + f.throttle * 46);
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(pa + k * 2.1) * 12, Math.sin(pa + k * 2.1) * 12);
    ctx.lineTo(Math.cos(pa + k * 2.1) * 56, Math.sin(pa + k * 2.1) * 56);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -64, 10, 0, Math.PI * 2); ctx.fillStyle = dark; ctx.fill();

  if (f.boost) { // exhaust flames on boost
    for (const side of [-1, 1]) {
      const fl = 26 + Math.sin(t * 41 + side) * 10;
      poly(ctx, [[side * 30, 30], [side * 40, 34], [side * 34, 34 + fl]], 'rgba(255,150,50,0.85)');
      poly(ctx, [[side * 32, 32], [side * 38, 35], [side * 34, 35 + fl * 0.6]], 'rgba(255,220,120,0.95)');
    }
  }
  if (f.hull < 55) { // damage smoke
    ctx.fillStyle = 'rgba(70,70,80,0.4)';
    for (let i = 0; i < 6; i++) {
      const yy = -50 - i * 17 - (t * 60 % 17);
      ctx.beginPath(); ctx.arc(Math.sin(t * 3 + i * 2) * 9, yy, 8 + i * 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawCockpit(ctx, f, W, H, t) {
  const s = H / 720;
  // Nose and prop ahead, glareshield below, lit gauges either side.
  ctx.save();
  ctx.translate(W / 2 + Math.sin(f.bank) * 30, H * 0.795 - f.pitch * 26);
  ctx.rotate(f.bank * 0.3); ctx.scale(s, s);
  poly(ctx, [[-150, 130], [-64, -30], [64, -30], [150, 130]], '#fdf6ec');
  poly(ctx, [[-150, 130], [-64, -30], [-30, -30], [-60, 130]], '#e8dcc8');
  poly(ctx, [[-64, -30], [64, -30], [52, 6], [-52, 6]], '#e8503c');
  ctx.save(); ctx.translate(0, -44); ctx.scale(1, 0.3);
  ctx.beginPath(); ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(230,240,250,${0.08 + f.throttle * 0.1})`; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -42, 15, 0, Math.PI * 2); ctx.fillStyle = '#2c3648'; ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#1c2434';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.845);
  ctx.quadraticCurveTo(W / 2, H * 0.775, W, H * 0.845);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a3550'; ctx.fillRect(0, H * 0.845, W, 4);
  const gauges = [
    ['SPD', f.speed / 11.8, 0, 124], ['ALT', f.alt / 10, 0, 260],
    ['HDG', f.heading, 0, 360], ['FUEL', f.fuel, 0, 100],
    ['HULL', f.hull, 0, 100], ['TEMP', f.temp, 30, 130],
  ];
  gauges.forEach(([label, val, lo, hi], i) => {
    const gx = W * (0.14 + i * 0.145), gy = H * 0.925, r = H * 0.052;
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#101828'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#8fa5c0'; ctx.stroke();
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI * 0.75 + k / 8 * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78);
      ctx.lineTo(gx + Math.cos(a) * r * 0.92, gy + Math.sin(a) * r * 0.92);
      ctx.strokeStyle = '#cfdcee'; ctx.lineWidth = 2; ctx.stroke();
    }
    const frac = clamp((val - lo) / (hi - lo), 0, 1);
    const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(a) * r * 0.8, gy + Math.sin(a) * r * 0.8);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.fillStyle = '#e8f2ff'; ctx.font = `700 ${Math.round(H * 0.02)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(label, gx, gy + r * 0.62);
  });
  // Yoke that turns with bank.
  ctx.save(); ctx.translate(W / 2, H * 0.955); ctx.rotate(f.bank * 0.7);
  ctx.strokeStyle = '#0e1420'; ctx.lineWidth = H * 0.016; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-W * 0.055, 0); ctx.lineTo(W * 0.055, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, H * 0.05); ctx.stroke();
  ctx.restore();
}

export { lerp };
