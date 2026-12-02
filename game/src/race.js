// race.js — the race state machine: countdown, laps, timing, standings.
// A lap only counts after the car has passed the three quarter checkpoints
// in order, so cutting across the infield can never steal a lap.

import { START_ALONG, TRACK_LENGTH } from './track.js';
import { TOTAL_LAPS } from './track.js';

export const PHASE = {
  MENU: 'menu',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  FINISHED: 'finished',
};

export function makeRace(cars) {
  return {
    phase: PHASE.MENU,
    cars,
    countdownMs: 0,
    countdownStep: 3,
    raceMs: 0,
    raceStartMs: 0,
    winner: null,
    finishedCount: 0,
    message: '',
  };
}

export function startCountdown(race, nowMs) {
  race.phase = PHASE.COUNTDOWN;
  race.countdownMs = 0;
  race.countdownStep = 3;
  race.raceMs = 0;
  race.finishedCount = 0;
  race.winner = null;
  for (const car of race.cars) {
    car.lap = 1;
    car.lapProgress = START_ALONG - 60;
    car.checkpoints = 0;
    car.lastLapMs = null;
    car.bestLapMs = null;
    car.finished = false;
    car.finishMs = null;
    car.totalProgress = 0;
    car.speed = 0;
    car.lapStartMs = nowMs;
  }
}

// Advance the countdown; returns the light to show (3, 2, 1, 0 = GO).
export function tickCountdown(race, dtMs) {
  race.countdownMs += dtMs;
  const step = Math.floor(race.countdownMs / 800);
  if (step >= 3) {
    race.phase = PHASE.RACING;
    race.raceStartMs = race.countdownMs;
    for (const car of race.cars) car.lapStartMs = 0;
    return 0;
  }
  return 3 - step;
}

export function formatTime(ms) {
  if (ms == null || !isFinite(ms)) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const rem = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(rem).padStart(3, '0')}`;
}

// Checkpoints at 25/50/75% of the lap; the start line only counts a lap
// when all three were passed since the last crossing.
export function updateLap(car, nowMs) {
  if (car.finished) return;
  const frac = car.lapProgress / TRACK_LENGTH;
  const nextCp = (car.checkpoints + 1) / 4;
  if (car.checkpoints < 3 && frac >= nextCp) car.checkpoints++;
  // Crossed the line: progress wrapped from near 1 back to near 0.
  if (car.checkpoints === 3 && frac < 0.06 && car.totalProgress > TRACK_LENGTH * 0.8) {
    const lapMs = nowMs - car.lapStartMs;
    car.lastLapMs = lapMs;
    if (car.bestLapMs == null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lapStartMs = nowMs;
    car.checkpoints = 0;
    car.totalProgress = 0;
    if (car.lap >= TOTAL_LAPS) {
      car.finished = true;
      car.finishMs = nowMs;
      car.lap = TOTAL_LAPS;
    } else {
      car.lap++;
    }
  }
}

// Race position: finished cars first (by finish time), then by lap and progress.
export function standings(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.totalProgress - a.totalProgress;
  });
}

export function positionOf(cars, car) {
  return standings(cars).indexOf(car) + 1;
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
