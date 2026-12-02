// track.js — Senja Circuit: the closed kidney-shaped "Danau Senja" loop.
// Builds the centreline from control points with a closed Catmull-Rom spline,
// samples it into a dense polyline, and answers geometry questions the race
// needs: nearest point on the line, lap progress, curvature ahead, and the
// start/finish line. No code is borrowed from any other game.

export const WORLD_W = 1680;
export const WORLD_H = 1040;
export const ROAD_HALF = 58;
export const TOTAL_LAPS = 3;

// Control points of the kidney loop, clockwise, in world coordinates.
// The dent on the lower edge (points near 760,760 / 900,700) makes the
// bean shape; the lake sits in the middle of the loop.
const CONTROL = [
  [330, 470], [360, 280], [560, 170], [840, 150], [1120, 180],
  [1330, 300], [1400, 520], [1330, 740], [1150, 880], [900, 900],
  [760, 760], [640, 830], [430, 850], [280, 700],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense centreline samples plus cumulative arc length.
export const POINTS = [];
{
  const n = CONTROL.length;
  const per = 48;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let k = 0; k < per; k++) POINTS.push(catmullRom(p0, p1, p2, p3, k / per));
  }
}
export const COUNT = POINTS.length;

export const CUM = [0];
for (let i = 1; i <= COUNT; i++) {
  const a = POINTS[i - 1];
  const b = POINTS[i % COUNT];
  CUM.push(CUM[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
export const TRACK_LENGTH = CUM[COUNT];

export function pointAt(distance) {
  const d = ((distance % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let lo = 0;
  let hi = COUNT;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (CUM[mid + 1] < d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, COUNT - 1);
  const seg = CUM[i + 1] - CUM[i] || 1;
  const t = (d - CUM[i]) / seg;
  const a = POINTS[i];
  const b = POINTS[(i + 1) % COUNT];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export function tangentAt(distance) {
  const a = pointAt(distance - 4);
  const b = pointAt(distance + 4);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

// Nearest centreline sample to (x, y); returns { index, dist, signed, along }.
// `signed` is the lateral offset (positive = left of travel direction).
// `hint` is the caller's previous index, so the search stays local and cheap.
export function nearestOnTrack(x, y, hint = 0) {
  let best = hint;
  let bestD = Infinity;
  const span = 40;
  for (let k = -span; k <= span; k++) {
    const i = (((hint + k) % COUNT) + COUNT) % COUNT;
    const dx = POINTS[i][0] - x;
    const dy = POINTS[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the local window lost the car (teleport / start), fall back to a full scan.
  if (bestD > ROAD_HALF * ROAD_HALF * 9) {
    for (let i = 0; i < COUNT; i++) {
      const dx = POINTS[i][0] - x;
      const dy = POINTS[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const p = POINTS[best];
  const q = POINTS[(best + 1) % COUNT];
  const tx = q[0] - p[0];
  const ty = q[1] - p[1];
  const len = Math.hypot(tx, ty) || 1;
  const rx = x - p[0];
  const ry = y - p[1];
  const signed = (rx * -ty + ry * tx) / len;
  return { index: best, dist: Math.sqrt(bestD), signed, along: CUM[best] };
}

// How sharply the road bends `ahead` metres past `along` (0 = straight).
export function curvatureAhead(along, ahead) {
  const t0 = tangentAt(along + ahead * 0.25);
  const t1 = tangentAt(along + ahead);
  const cross = t0[0] * t1[1] - t0[1] * t1[0];
  const dot = t0[0] * t1[0] + t0[1] * t1[1];
  return Math.abs(Math.atan2(cross, dot));
}

// Start/finish sits on the top straight, at the first control point's arc.
export const START_ALONG = CUM[Math.round(COUNT * 0.14)];
export const START_POINT = pointAt(START_ALONG);
export const START_TANGENT = tangentAt(START_ALONG);

// Lake ellipse in the middle of the loop (inside the kidney).
export const LAKE = { x: 830, y: 520, rx: 300, ry: 195 };

// Scenery: trees and rocks placed off the road, fixed so every run looks alike.
export const SCENERY = (() => {
  const items = [];
  let seed = 20261202;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 90; i++) {
    const x = 60 + rnd() * (WORLD_W - 120);
    const y = 60 + rnd() * (WORLD_H - 120);
    const near = nearestOnTrack(x, y, 0);
    if (near.dist < ROAD_HALF + 46) continue;
    // Never plant scenery in the lake.
    const lx = (x - LAKE.x) / (LAKE.rx + 30);
    const ly = (y - LAKE.y) / (LAKE.ry + 30);
    if (lx * lx + ly * ly < 1) continue;
    items.push({ x, y, r: 9 + rnd() * 13, kind: rnd() < 0.72 ? 'tree' : 'rock' });
  }
  return items;
})();
