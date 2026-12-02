// main.js — Senja Circuit entry point: builds the field, runs the loop,
// and wires menu / countdown / race / results together.
// A `?shot=cover|drift|finish` URL parameter jumps straight to a staged
// race state so the maker can photograph the real game; it changes nothing
// about how the game plays.

import { START_ALONG, TRACK_LENGTH, pointAt, tangentAt } from './track.js';
import { applyAiInput, applyPlayerInput, makeCar, placeOnGrid, separateCars, stepCar } from './car.js';
import { PHASE, makeRace, ordinal, positionOf, startCountdown, tickCountdown, updateLap } from './race.js';
import { addSkidMark, addSparks, fitView, makeRenderer, renderFrame } from './render.js';
import { bindInput, consumePresses, makeInput } from './input.js';
import { beep, ensureAudio, makeAudio, playCountdownBeeps, playFinishFanfare, setMuted, updateEngineSound } from './audio.js';

const canvas = document.getElementById('game');
const renderer = makeRenderer(canvas);
const input = makeInput();
bindInput(input, canvas);
const audio = makeAudio();

const GRID = [
  { name: 'Kamu', color: '#e23b3b', accent: '#ffd27a', isPlayer: true, along: START_ALONG - 42, lateral: -26 },
  { name: 'Rani', color: '#2f7fe0', accent: '#ffffff', aiSkill: 2, along: START_ALONG - 42, lateral: 26 },
  { name: 'Dimas', color: '#f2a81d', accent: '#111114', aiSkill: 1, along: START_ALONG - 84, lateral: -26 },
  { name: 'Sinta', color: '#37b24d', accent: '#ffffff', aiSkill: 0, along: START_ALONG - 84, lateral: 26 },
];

const cars = GRID.map((g) => makeCar(g));
for (const car of cars) placeOnGrid(car);
const player = cars[0];
const race = makeRace(cars);

let paused = false;
let countdownLight = null;
let lastTs = 0;
let fanfarePlayed = false;
// A staged screenshot state is frozen: the frame renders but nothing moves,
// so the photograph shows exactly the state the maker staged.
let staged = false;

function resetGrid() {
  // Grid slots: two rows of two, behind the start line, staggered by lane.
  const slots = [START_ALONG - 42, START_ALONG - 42, START_ALONG - 84, START_ALONG - 84];
  const lats = [-26, 26, -26, 26];
  cars.forEach((car, i) => {
    car.along = slots[i];
    car.lateral = lats[i];
    car.speed = 0;
    car.steer = 0;
    car.finished = false;
    placeOnGrid(car);
  });
  renderer.skidMarks = [];
  renderer.sparks = [];
  fanfarePlayed = false;
}

function beginRace() {
  ensureAudio(audio);
  staged = false;
  resetGrid();
  startCountdown(race, 0);
  countdownLight = 3;
  playCountdownBeeps(audio);
}

// --- screenshot staging (?shot=...) ------------------------------------------
// Each stage is a real game state rendered by the same code the player sees:
// cover = racing just past the start line, drift = mid-corner with tyre
// marks, finish = the results screen after a finished race.
function stageShot(kind) {
  staged = true;
  resetGrid();
  if (kind === 'cover') {
    race.phase = PHASE.RACING;
    race.raceMs = 9000;
    for (const car of cars) {
      const along = START_ALONG + 260 - (car.isPlayer ? 0 : 30 + car.aiSkill * 40);
      car.lap = 1;
      car.lapProgress = along;
      car.totalProgress = 260;
      car.speed = 300 + (car.isPlayer ? 60 : car.aiSkill * 20);
      car.lapStartMs = 0;
      car.along = along;
      placeOnGrid(car);
      car.speed = 300 + (car.isPlayer ? 60 : car.aiSkill * 20);
    }
    player.lastLapMs = 48250;
    player.bestLapMs = 48250;
  } else if (kind === 'drift') {
    race.phase = PHASE.RACING;
    race.raceMs = 32000;
    const corner = TRACK_LENGTH * 0.62;
    for (const car of cars) {
      const along = corner - (car.isPlayer ? 0 : 60 + car.aiSkill * 70);
      car.along = along;
      car.lap = 1;
      car.lapProgress = along;
      car.totalProgress = along - START_ALONG;
      car.checkpoints = 2;
      placeOnGrid(car);
      car.speed = car.isPlayer ? 340 : 280 + car.aiSkill * 20;
      car.drifting = car.isPlayer;
    }
    player.lastLapMs = 51200;
    player.bestLapMs = 47800;
    // Pre-drawn tyre marks through the corner, left by the drift.
    for (let i = 0; i < 26; i++) {
      const a = corner - 190 + i * 8;
      const px = placePoint(a, -14 + Math.sin(i * 0.4) * 8);
      addSkidMark(renderer, px[0], px[1], px[2]);
    }
    addSparks(renderer, player.x + 20, player.y + 8);
  } else if (kind === 'finish') {
    race.phase = PHASE.FINISHED;
    race.raceMs = 158400;
    const order = [0, 1, 2, 3];
    order.forEach((ci, i) => {
      const car = cars[ci];
      car.finished = true;
      car.finishMs = 148000 + i * 4200;
      car.lap = 3;
      car.lapProgress = START_ALONG + 40;
      car.totalProgress = TRACK_LENGTH;
      car.along = START_ALONG + 60 - i * 46;
      car.lateral = i % 2 === 0 ? -20 : 20;
      placeOnGrid(car);
      car.speed = 0;
      car.lastLapMs = 49400 - i * 300;
      car.bestLapMs = 47100 - i * 200;
    });
    player.finishMs = 148000;
  }
}

function placePoint(along, lateral) {
  const p = pointAt(along);
  const t = tangentAt(along);
  return [p[0] + -t[1] * lateral, p[1] + t[0] * lateral, Math.atan2(t[1], t[0])];
}

function frame(ts) {
  requestAnimationFrame(frame);
  const dtMs = lastTs ? Math.min(50, ts - lastTs) : 16;
  lastTs = ts;
  const dt = dtMs / 1000;
  const press = consumePresses(input);

  if (press.mute) setMuted(audio, !audio.muted);
  if (press.pause && race.phase === PHASE.RACING) paused = !paused;

  if (!staged) {
    if (race.phase === PHASE.MENU) {
    if (press.clicked || press.enter) beginRace();
  } else if (race.phase === PHASE.COUNTDOWN) {
    countdownLight = tickCountdown(race, dtMs);
    if (race.phase === PHASE.RACING) {
      race.raceMs = 0;
      countdownLight = null;
      beep(audio, 880, 300);
    }
  } else if (race.phase === PHASE.RACING && !paused) {
    race.raceMs += dtMs;
    applyPlayerInput(player, input, dt);
    for (const car of cars) {
      if (!car.isPlayer) applyAiInput(car, dt);
      const before = { x: car.x, y: car.y };
      stepCar(car, dt);
      updateLap(car, race.raceMs);
      if (car.drifting && Math.abs(car.speed) > 200) {
        addSkidMark(renderer, (before.x + car.x) / 2, (before.y + car.y) / 2, car.angle);
      }
      if (car.sparks > 0) addSparks(renderer, car.x, car.y);
    }
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) separateCars(cars[i], cars[j]);
    }
    if (player.finished && !fanfarePlayed) {
      fanfarePlayed = true;
      playFinishFanfare(audio);
    }
    if (cars.every((c) => c.finished)) race.phase = PHASE.FINISHED;
    if (press.restart) beginRace();
  } else if (race.phase === PHASE.FINISHED) {
    if (press.restart || press.clicked || press.enter) beginRace();
  }
  }

  updateEngineSound(audio, player.speed, player.drifting, race.phase === PHASE.RACING);
  renderFrame(renderer, race, player, race.phase === PHASE.COUNTDOWN ? countdownLight : null);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = 1280;
  canvas.height = 800;
  void dpr;
  fitView(renderer);
}

window.addEventListener('resize', resize);
resize();

// Screenshot staging must run after the first resize so the view is fitted.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot === 'cover' || shot === 'drift' || shot === 'finish') {
  // Defer one frame so placeOnGrid uses the fitted view.
  requestAnimationFrame(() => {
    stageShot(shot);
    renderFrame(renderer, race, player, null);
  });
}
requestAnimationFrame(frame);

// Expose a tiny handle for automated smoke tests (no network involved).
window.__senja = { race, cars, player, PHASE, ordinal, positionOf };
