// render.js — everything the player sees: the sunset lake circuit, the cars,
// skid marks and sparks, the HUD (lap, speed, position, times), the minimap,
// and the menu / countdown / results screens. All art is drawn with canvas
// primitives; there are no image assets.

import { COUNT, CUM, LAKE, POINTS, ROAD_HALF, SCENERY, START_ALONG, START_POINT, START_TANGENT, TRACK_LENGTH, WORLD_H, WORLD_W, pointAt, tangentAt } from './track.js';
import { TOTAL_LAPS } from './track.js';
import { formatTime, ordinal, positionOf, standings } from './race.js';
import { CAR_H, CAR_W } from './car.js';

const SKY_TOP = '#2b1e4d';
const SKY_BOT = '#ff9a5c';
const GRASS_A = '#3f7a34';
const GRASS_B = '#356b2c';
const SAND = '#d9b380';
const ASPHALT = '#3a3a40';
const CURB_RED = '#e23b3b';
const CURB_WHITE = '#f2ede2';

export function makeRenderer(canvas) {
  return {
    canvas,
    ctx: canvas.getContext('2d'),
    skidMarks: [],
    sparks: [],
    scale: 1,
    ox: 0,
    oy: 0,
  };
}

export function fitView(r) {
  const w = r.canvas.width;
  const h = r.canvas.height;
  const topBar = 64;
  const s = Math.min((w - 24) / WORLD_W, (h - topBar - 16) / WORLD_H);
  r.scale = s;
  r.ox = (w - WORLD_W * s) / 2;
  r.oy = topBar + (h - topBar - WORLD_H * s) / 2;
}

function worldPath(ctx, pts, close) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
}

export function addSkidMark(r, x, y, angle) {
  r.skidMarks.push({ x, y, angle, life: 1 });
  if (r.skidMarks.length > 420) r.skidMarks.splice(0, r.skidMarks.length - 420);
}

export function addSparks(r, x, y) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 60 + Math.random() * 160;
    r.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.3 });
  }
}

function drawTrack(r) {
  const { ctx } = r;
  // Sunset sky backdrop with a low sun over the lake.
  const sky = ctx.createLinearGradient(0, 0, 0, r.canvas.height);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(0.55, '#7a3f6e');
  sky.addColorStop(1, SKY_BOT);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, r.canvas.width, r.canvas.height);

  ctx.save();
  ctx.translate(r.ox, r.oy);
  ctx.scale(r.scale, r.scale);

  // Grass island the circuit sits on, with a sandy beach rim.
  ctx.fillStyle = SAND;
  roundRect(ctx, -26, -26, WORLD_W + 52, WORLD_H + 52, 70);
  ctx.fill();
  ctx.fillStyle = GRASS_A;
  roundRect(ctx, -8, -8, WORLD_W + 16, WORLD_H + 16, 56);
  ctx.fill();
  // Mown stripes across the grass.
  ctx.fillStyle = GRASS_B;
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(-8, 60 + i * 170, WORLD_W + 16, 80);
  }

  // The lake inside the loop, with a sun glitter path.
  ctx.fillStyle = '#2f7fc4';
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5db3e8';
  ctx.beginPath();
  ctx.ellipse(LAKE.x - 30, LAKE.y - 20, LAKE.rx * 0.62, LAKE.ry * 0.55, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.ellipse(LAKE.x + 40, LAKE.y - 90, 46, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sun in the sky above the lake.
  ctx.fillStyle = '#ffcf7d';
  ctx.beginPath();
  ctx.arc(LAKE.x + 40, LAKE.y - 330, 34, 0, Math.PI * 2);
  ctx.fill();

  // Scenery: trees (canopy + trunk) and rocks, all off the road.
  for (const s of SCENERY) {
    if (s.kind === 'tree') {
      ctx.fillStyle = '#5c4326';
      ctx.fillRect(s.x - 3, s.y - 2, 6, 12);
      ctx.fillStyle = '#2c6b24';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 8, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f8a2f';
      ctx.beginPath();
      ctx.arc(s.x - s.r * 0.3, s.y - 12, s.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#8d8d94';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Road: wide dark asphalt, red/white curbs, pale edge lines, dashed centre.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  worldPath(ctx, POINTS, true);
  ctx.strokeStyle = CURB_RED;
  ctx.lineWidth = (ROAD_HALF + 12) * 2;
  ctx.stroke();
  worldPath(ctx, POINTS, true);
  ctx.strokeStyle = ASPHALT;
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  // Curb dashes: short white ticks along both edges.
  ctx.strokeStyle = CURB_WHITE;
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 26]);
  worldPath(ctx, POINTS, true);
  ctx.stroke();
  ctx.setLineDash([]);
  // Centre dashed line.
  ctx.strokeStyle = '#f5d76e';
  ctx.lineWidth = 4;
  ctx.setLineDash([30, 34]);
  worldPath(ctx, POINTS, true);
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish: a checkered band across the road.
  drawFinishLine(ctx);

  // Skid marks (fading dark arcs left by drifting cars).
  for (const m of r.skidMarks) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.fillStyle = `rgba(20,20,24,${0.5 * m.life})`;
    ctx.fillRect(-11, -3, 22, 5);
    ctx.restore();
  }
  // Sparks.
  for (const s of r.sparks) {
    ctx.fillStyle = `rgba(255, 214, 90, ${Math.min(1, s.life * 2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFinishLine(ctx) {
  const [sx, sy] = START_POINT;
  const [tx, ty] = START_TANGENT;
  const nx = -ty;
  const ny = tx;
  const cols = 8;
  const rows = 2;
  const cellW = (ROAD_HALF * 2) / cols;
  const cellH = 12;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.atan2(ty, tx));
  for (let c = 0; c < cols; c++) {
    for (let rr = 0; rr < rows; rr++) {
      ctx.fillStyle = (c + rr) % 2 === 0 ? '#111114' : '#f8f6ef';
      ctx.fillRect(-ROAD_HALF + c * cellW, -cellH + rr * cellH, cellW, cellH);
    }
  }
  // "SENJA" painted on the asphalt just past the line, clear of the cars.
  ctx.fillStyle = '#f8f6ef';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SENJA', 92, 8);
  ctx.restore();
  void nx; void ny;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, CAR_W / 2 + 3, CAR_H / 2 + 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a low wedge with a nose, so each car reads by silhouette.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.moveTo(CAR_W / 2, 0);
  ctx.lineTo(CAR_W / 2 - 7, -CAR_H / 2);
  ctx.lineTo(-CAR_W / 2 + 4, -CAR_H / 2);
  ctx.lineTo(-CAR_W / 2, -CAR_H / 2 + 4);
  ctx.lineTo(-CAR_W / 2, CAR_H / 2 - 4);
  ctx.lineTo(-CAR_W / 2 + 4, CAR_H / 2);
  ctx.lineTo(CAR_W / 2 - 7, CAR_H / 2);
  ctx.closePath();
  ctx.fill();
  // Cabin + windshield.
  ctx.fillStyle = '#1d2b3a';
  ctx.beginPath();
  ctx.roundRect(-4, -CAR_H / 2 + 3, 12, CAR_H - 6, 3);
  ctx.fill();
  // Racing stripe and number roundel.
  ctx.fillStyle = car.accent;
  ctx.fillRect(-CAR_W / 2 + 4, -2.5, CAR_W - 11, 5);
  ctx.fillStyle = '#f8f6ef';
  ctx.beginPath();
  ctx.arc(-CAR_W / 2 + 9, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111114';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.isPlayer ? '1' : String(car.aiSkill + 2), -CAR_W / 2 + 9, 0.5);
  // Drift smoke puff.
  if (car.drifting) {
    ctx.fillStyle = 'rgba(230,230,225,0.5)';
    ctx.beginPath();
    ctx.arc(-CAR_W / 2 - 4, (Math.random() - 0.5) * 10, 5 + Math.random() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(r, race, player, countdownLight) {
  const { ctx, canvas } = r;
  const w = canvas.width;
  // Top bar.
  ctx.fillStyle = 'rgba(12,10,24,0.82)';
  ctx.fillRect(0, 0, w, 64);
  ctx.fillStyle = '#ff9a5c';
  ctx.fillRect(0, 64, w, 3);

  ctx.textBaseline = 'alphabetic';
  // Title + track name.
  ctx.fillStyle = '#f8f6ef';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SENJA CIRCUIT', 16, 28);
  ctx.fillStyle = '#c9c2b8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Balap Danau · 3 lap · 4 mobil', 16, 50);

  // Lap counter.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('LAP', w * 0.42, 22);
  ctx.fillStyle = '#f8f6ef';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, w * 0.42, 54);

  // Speedometer.
  const kmh = Math.round(Math.abs(player.speed) * 0.62);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('KECEPATAN', w * 0.58, 22);
  ctx.fillStyle = '#f8f6ef';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${kmh}`, w * 0.58, 54);
  ctx.fillStyle = '#c9c2b8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('km/h', w * 0.58 + 34, 54);

  // Position.
  const pos = positionOf(race.cars, player);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('POSISI', w * 0.72, 22);
  ctx.fillStyle = '#f8f6ef';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(ordinal(pos), w * 0.72, 54);

  // Lap times.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#c9c2b8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Lap terakhir ${formatTime(player.lastLapMs)}`, w - 16, 26);
  ctx.fillText(`Lap terbaik ${formatTime(player.bestLapMs)}`, w - 16, 48);

  // Countdown lights under the bar.
  if (race.phase === 'countdown') {
    const cx = w / 2;
    const cy = 120;
    for (let i = 0; i < 3; i++) {
      const lit = countdownLight !== null && (3 - i) <= countdownLight;
      ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(cx + (i - 1) * 54, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111114';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (countdownLight === 3) {
      ctx.fillStyle = '#f8f6ef';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('3', cx, cy + 76);
    } else if (countdownLight === 2) {
      ctx.fillStyle = '#f8f6ef';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('2', cx, cy + 76);
    } else if (countdownLight === 1) {
      ctx.fillStyle = '#f8f6ef';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('1', cx, cy + 76);
    }
  }
  if (race.phase === 'racing' && race.raceMs < 900) {
    ctx.fillStyle = '#7ee787';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', w / 2, 170);
  }

  drawMinimap(r, race);
}

function drawMinimap(r, race) {
  const { ctx, canvas } = r;
  const mw = 210;
  const mh = 132;
  const mx = canvas.width - mw - 14;
  const my = canvas.height - mh - 14;
  ctx.fillStyle = 'rgba(12,10,24,0.82)';
  roundRect(ctx, mx - 8, my - 8, mw + 16, mh + 16, 10);
  ctx.fill();
  ctx.fillStyle = '#f8f6ef';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PETA TREK', mx, my - 12 + 8);
  const s = Math.min(mw / WORLD_W, (mh - 16) / WORLD_H);
  const ox = mx + (mw - WORLD_W * s) / 2;
  const oy = my + 8 + ((mh - 16) - WORLD_H * s) / 2;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);
  ctx.strokeStyle = '#8d8d94';
  ctx.lineWidth = 10 / s * 0.9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(POINTS[0][0], POINTS[0][1]);
  for (let i = 1; i < COUNT; i++) ctx.lineTo(POINTS[i][0], POINTS[i][1]);
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(car.x, car.y, car.isPlayer ? 26 : 18, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 8;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMenu(r, race) {
  const { ctx, canvas } = r;
  ctx.fillStyle = 'rgba(12,10,24,0.72)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('SENJA CIRCUIT', canvas.width / 2, 250);
  ctx.fillStyle = '#f8f6ef';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('Balap Danau — 3 lap mengelilingi danau saat senja', canvas.width / 2, 296);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#d8d2c6';
  ctx.fillText('Panah / WASD — gas, rem, belok    ·    R — ulang    ·    M — suara    ·    Klik / Enter — mulai', canvas.width / 2, 350);
  ctx.fillText('Kalahkan 3 rival: rem lebih awal di tikungan, pakai drift di tikungan tajam.', canvas.width / 2, 380);
  ctx.fillStyle = '#7ee787';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('▶  KLIK DI SINI ATAU TEKAN ENTER UNTUK MULAI', canvas.width / 2, 448);
  ctx.fillStyle = '#c9c2b8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Game orisinal — trek, mobil, suara, dan nama dibuat sendiri untuk bounty ini.', canvas.width / 2, 500);
}

function drawResults(r, race, player) {
  const { ctx, canvas } = r;
  ctx.fillStyle = 'rgba(12,10,24,0.78)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const board = standings(race.cars);
  const pos = positionOf(race.cars, player);
  ctx.textAlign = 'center';
  ctx.fillStyle = pos === 1 ? '#ffd27a' : '#f8f6ef';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(pos === 1 ? '🏆 MENANG! Kamu juara 1!' : `FINISH — Kamu ${ordinal(pos)}`, canvas.width / 2, 210);
  ctx.fillStyle = '#d8d2c6';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Lap terbaik kamu ${formatTime(player.bestLapMs)}`, canvas.width / 2, 252);
  const top = 300;
  ctx.font = 'bold 22px system-ui, sans-serif';
  board.forEach((car, i) => {
    const y = top + i * 44;
    ctx.fillStyle = car.isPlayer ? '#ffd27a' : '#f8f6ef';
    ctx.textAlign = 'left';
    ctx.fillText(`${ordinal(i + 1)}`, canvas.width / 2 - 260, y);
    ctx.fillStyle = car.color;
    ctx.fillRect(canvas.width / 2 - 200, y - 18, 26, 18);
    ctx.fillStyle = car.isPlayer ? '#ffd27a' : '#f8f6ef';
    ctx.fillText(car.name, canvas.width / 2 - 160, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishMs) : 'belum finish', canvas.width / 2 + 260, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7ee787';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Tekan R atau klik untuk balapan lagi', canvas.width / 2, top + 4 * 44 + 40);
}

export function renderFrame(r, race, player, countdownLight) {
  const { ctx } = r;
  // Age skid marks and sparks.
  for (const m of r.skidMarks) m.life -= 0.0022;
  r.skidMarks = r.skidMarks.filter((m) => m.life > 0);
  for (const s of r.sparks) {
    s.x += s.vx * 0.016;
    s.y += s.vy * 0.016;
    s.life -= 0.016;
  }
  r.sparks = r.sparks.filter((s) => s.life > 0);

  drawTrack(r);
  // Cars, back to front by race order so the leader draws last.
  ctx.save();
  ctx.translate(r.ox, r.oy);
  ctx.scale(r.scale, r.scale);
  const order = standings(race.cars).slice().reverse();
  for (const car of order) drawCar(ctx, car);
  ctx.restore();

  drawHud(r, race, player, countdownLight);
  if (race.phase === 'menu') drawMenu(r, race);
  if (race.phase === 'finished') drawResults(r, race, player);
}

export { CUM };
