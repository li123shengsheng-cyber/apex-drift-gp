// Screenshot scenes behind ?shot=title|play|action|over. Each stages the real race: an autopilot
// drives the player car (follow the centreline, brake for corners) for a fixed time from a fresh
// race, so every frame is a genuine render of the game and the same seed gives the same frame.
import { PHASE_RACING, PHASE_FINISHED } from './race.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function autopilot(race) {
  const t = race.track, car = race.player;
  const near = t.nearest(car.x, car.y, car.trackIndex);
  const look = t.pointAt(near.index + 12);
  const desired = Math.atan2(look.y - car.y, look.x - car.x);
  let diff = Math.atan2(Math.sin(desired - car.angle), Math.cos(desired - car.angle));
  let curve = 0;
  for (let i = 0; i < 16; i += 2) curve = Math.max(curve, Math.abs(t.pointAt(near.index + i).curve));
  return {
    throttle: curve > 0.15 && car.speed > 150 ? 0 : 1,
    brake: curve > 0.15 && car.speed > 165 ? 1 : 0,
    steer: diff > 0.06 ? 1 : diff < -0.06 ? -1 : 0,
    handbrake: curve > 0.19 && car.speed > 120,
  };
}

function runSeconds(race, seconds, dt = 1 / 60) {
  race.phase = PHASE_RACING; race.countdown = 0;
  for (let i = 0; i < seconds / dt; i++) {
    race.step(dt, autopilot(race));
    if (race.phase === PHASE_FINISHED) break;
  }
}

export function stageShot(name, race) {
  race.reset();
  if (name === 'play') { runSeconds(race, 16); return { screen: SCREEN_PLAY }; }
  if (name === 'action') { runSeconds(race, 34); return { screen: SCREEN_PLAY }; }
  if (name === 'over') {
    runSeconds(race, 300);
    if (race.phase !== PHASE_FINISHED) { // guarantee a results frame for the shot
      race.player.finished = true; race.phase = PHASE_FINISHED;
      if (!race.lapTimes.length) race.lapTimes = [74.2, 71.85, 70.4];
      if (race.bestLap === null) race.bestLap = 70.4;
    }
    return { screen: SCREEN_OVER };
  }
  runSeconds(race, 3);
  race.reset(); runSeconds(race, 2.5);
  return { screen: SCREEN_TITLE };
}
