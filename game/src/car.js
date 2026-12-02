// car.js — car physics and the AI drivers.
// One model drives the player and the three rivals: a top-down arcade car
// with acceleration, braking, steering that bites harder at low speed, drift
// when the wheel is turned hard at speed, and a soft wall at the road edge.
// AI cars chase a look-ahead point on the centreline and brake for corners.

import { ROAD_HALF, TRACK_LENGTH, curvatureAhead, nearestOnTrack, pointAt, tangentAt } from './track.js';

export const CAR_W = 34;
export const CAR_H = 17;

export function makeCar(opts) {
  return {
    name: opts.name,
    color: opts.color,
    accent: opts.accent,
    isPlayer: !!opts.isPlayer,
    aiSkill: opts.aiSkill || 0,
    // Place on the grid behind the start line, staggered two by two.
    along: opts.gridAlong,
    lateral: opts.gridLateral || 0,
    x: 0, y: 0, angle: 0,
    speed: 0,
    steer: 0,
    throttle: 0,
    drifting: false,
    offTrack: false,
    sparks: 0,
    lap: 1,
    lapProgress: 0,
    checkpoints: 0,
    lastLapMs: null,
    bestLapMs: null,
    lapStartMs: 0,
    totalProgress: 0,
    finished: false,
    finishMs: null,
    trackIndex: 0,
    skid: 0,
  };
}

export function placeOnGrid(car) {
  const p = pointAt(car.along);
  const t = tangentAt(car.along);
  const nx = -t[1];
  const ny = t[0];
  car.x = p[0] + nx * car.lateral;
  car.y = p[1] + ny * car.lateral;
  car.angle = Math.atan2(t[1], t[0]);
  car.trackIndex = nearestOnTrack(car.x, car.y, 0).index;
}

// --- player input -> car controls -------------------------------------------
export function applyPlayerInput(car, input, dt) {
  const up = input.up ? 1 : 0;
  const down = input.down ? 1 : 0;
  car.throttle = up - down * 0.7;
  const targetSteer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const steerRate = 5.2 * dt;
  car.steer += Math.max(-steerRate, Math.min(steerRate, targetSteer - car.steer));
}

// --- AI driver ---------------------------------------------------------------
export function applyAiInput(car, dt) {
  const ahead = 60 + Math.abs(car.speed) * 0.55;
  const curve = curvatureAhead(car.lapProgress, ahead + 90);
  // Each rival has its own racing line offset and top speed.
  const line = Math.sin(car.aiSkill * 7.3) * 26;
  const target = pointAt(car.lapProgress + ahead);
  const t = tangentAt(car.lapProgress + ahead);
  const tx = target[0] + -t[1] * line;
  const ty = target[1] + t[0] * line;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const targetSteer = Math.max(-1, Math.min(1, diff * 2.4));
  const steerRate = 4.6 * dt;
  car.steer += Math.max(-steerRate, Math.min(steerRate, targetSteer - car.steer));
  // Brake early for corners; the slower rivals brake earlier.
  const topSpeed = 315 + car.aiSkill * 30;
  const cornerCap = curve > 0.22 ? 185 + car.aiSkill * 16 : topSpeed;
  car.throttle = car.speed < cornerCap ? 1 : 0.12;
}

// --- shared physics step ------------------------------------------------------
export function stepCar(car, dt) {
  const maxSpeed = car.isPlayer ? 445 : 315 + car.aiSkill * 30;
  const accel = car.throttle > 0 ? 320 : 0;
  const braking = car.throttle < 0 ? 460 : 0;
  car.speed += (accel * Math.max(0, car.throttle) - braking * Math.max(0, -car.throttle)) * dt;
  // Drag and rolling resistance.
  car.speed -= car.speed * (car.offTrack ? 1.5 : 0.22) * dt;
  // Reverse is capped and slow.
  if (car.speed < -120) car.speed = -120;
  if (car.speed > maxSpeed) car.speed = maxSpeed;

  // Steering bites with speed, but a hard wheel at speed makes the car drift.
  const grip = 2.55;
  const driftAmount = Math.abs(car.steer) > 0.82 && Math.abs(car.speed) > 250 ? 1 : 0;
  car.drifting = driftAmount === 1;
  const turnRate = car.steer * grip * (car.speed / 220) * (driftAmount ? 1.35 : 1);
  car.angle += turnRate * dt * (car.speed >= 0 ? 1 : -1);
  if (driftAmount) car.skid = 1; else car.skid = Math.max(0, car.skid - dt * 3);

  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  // Drift slides the car sideways a little instead of gripping fully.
  const slide = driftAmount ? 0.22 : 0;
  const px = car.x + nx * car.speed * dt - ny * car.speed * slide * dt * car.steer;
  const py = car.y + ny * car.speed * dt + nx * car.speed * slide * dt * car.steer;
  car.x = px;
  car.y = py;

  // Road edge: heavy drag off the asphalt, a soft wall at the verge.
  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = near.dist > ROAD_HALF;
  if (near.dist > ROAD_HALF + 30) {
    const t = tangentAt(near.along);
    const nx2 = -t[1];
    const ny2 = t[0];
    const side = Math.sign(near.signed) || 1;
    const c = pointAt(near.along);
    car.x = c[0] + nx2 * side * (ROAD_HALF + 28);
    car.y = c[1] + ny2 * side * (ROAD_HALF + 28);
    if (Math.abs(car.speed) > 140) car.sparks = 1;
    car.speed *= 0.62;
  }
  if (car.sparks > 0) car.sparks = Math.max(0, car.sparks - dt * 2.4);

  // Lap progress along the centreline (metres from the start line, wrapped).
  let along = near.along;
  let delta = along - car.lapProgress;
  if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
  if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
  car.lapProgress = along;
  car.totalProgress += Math.max(0, delta);
  return near;
}

// Push two overlapping cars apart so the field cannot stack.
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 34;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const ux = dx / d;
    const uy = dy / d;
    a.x -= ux * push;
    a.y -= uy * push;
    b.x += ux * push;
    b.y += uy * push;
    const avg = (a.speed + b.speed) / 2;
    a.speed = avg * 0.94;
    b.speed = avg * 0.94;
  }
}
