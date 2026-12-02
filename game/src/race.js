// Race rules: car physics with drift, AI rivals on the racing line, lap/checkpoint timing,
// live positions, countdown and finish. Pure logic — rendering lives in render.js.
import { AI_CARS, CAR, PLAYER_STYLE, RACE_LAPS } from './config.js';

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Car {
  constructor(track, style, startIndex, lateral, isPlayer, skill = 1) {
    const p = track.pointAt(startIndex);
    this.style = style; this.isPlayer = isPlayer; this.skill = skill;
    this.x = p.x + -p.ty * lateral; this.y = p.y + p.tx * lateral;
    this.angle = Math.atan2(p.ty, p.tx);
    this.vx = 0; this.vy = 0; this.speed = 0;
    this.trackIndex = startIndex; this.lap = 1; this.passedHalf = false;
    this.progress = 0; this.finished = false; this.finishTime = null;
    this.drifting = false; this.offRoad = false; this.skid = [];
    this.wobble = Math.random() * Math.PI * 2;
  }
}

export class Race {
  constructor(track) {
    this.track = track; this.reset();
  }
  reset() {
    const t = this.track; const n = t.points.length;
    const start = 0;
    const grid = [
      { style: PLAYER_STYLE, idx: start, lat: -20, player: true, skill: 1 },
      ...AI_CARS.map((s, i) => ({ style: s, idx: start - 14 - i * 13, lat: i % 2 ? 20 : -20, player: false, skill: s.skill })),
    ];
    this.cars = grid.map((g) => new Car(t, g.style, ((g.idx % n) + n) % n, g.lat, g.player, g.skill));
    this.player = this.cars[0];
    this.phase = PHASE_COUNTDOWN; this.countdown = 3.999; this.lastBeep = 4;
    this.time = 0; this.lapStart = 0; this.currentLap = 0; this.lastLap = null; this.bestLap = null;
    this.lapTimes = []; this.message = ''; this.messageT = 0; this.events = [];
  }
  get position() { return this.standings().indexOf(this.player) + 1; }
  rankKey(car) { return (car.lap - 1) * 100000 + car.progress; }
  /** Finished cars rank by finish time; everyone else by race progress. */
  standings() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return this.rankKey(b) - this.rankKey(a);
    });
  }

  step(dt, input) {
    this.events = [];
    if (this.phase === PHASE_COUNTDOWN) {
      this.countdown -= dt;
      const whole = Math.ceil(this.countdown);
      if (whole !== this.lastBeep && whole >= 0) { this.lastBeep = whole; this.events.push(whole === 0 ? 'go' : 'beep'); }
      if (this.countdown <= 0) { this.phase = PHASE_RACING; this.events.push('go'); }
      return this.events;
    }
    if (this.phase !== PHASE_RACING) return this.events;
    this.time += dt; this.currentLap = this.time - this.lapStart;
    if (this.messageT > 0) this.messageT -= dt;
    for (const car of this.cars) {
      if (car.finished) { this.driveAI(car, dt, 0.55); continue; }
      if (car.isPlayer) this.drivePlayer(car, dt, input); else this.driveAI(car, dt, 1);
      this.updateProgress(car);
    }
    this.collide();
    return this.events;
  }

  drivePlayer(car, dt, input) {
    const near = this.track.nearest(car.x, car.y, car.trackIndex);
    car.trackIndex = near.index;
    car.offRoad = !this.track.onRoad(car.x, car.y, near.index);
    this.applyDrive(car, dt, input);
  }
  applyDrive(car, dt, input) {
    const fwdX = Math.cos(car.angle), fwdY = Math.sin(car.angle);
    let speed = car.vx * fwdX + car.vy * fwdY;
    if (input.throttle) speed += CAR.accel * dt;
    if (input.brake) speed += (speed > 10 ? -CAR.brake * dt : -CAR.reverse * dt * 0.4);
    // Drag + rolling resistance; grass is much slower.
    speed -= speed * (car.offRoad ? CAR.grassDrag : CAR.drag) * dt;
    if (!input.throttle && !input.brake) speed -= Math.sign(speed) * Math.min(Math.abs(speed), CAR.rollDrag * dt);
    const cap = car.offRoad ? CAR.grassMax : CAR.maxSpeed;
    speed = Math.max(-60, Math.min(cap + 40, speed));
    if (input.handbrake) speed -= speed * 1.1 * dt;
    // Steering: more lock at low speed, less at high speed; drift loosens the rear.
    const steerAuthority = Math.min(1, Math.abs(speed) / 60) * (1 - Math.min(0.45, Math.abs(speed) / 900));
    car.angle += input.steer * CAR.steerRate * steerAuthority * Math.sign(speed || 1) * dt;
    car.drifting = input.handbrake && Math.abs(speed) > 90;
    const grip = car.drifting ? 3.2 : CAR.grip;
    const nfX = Math.cos(car.angle), nfY = Math.sin(car.angle);
    // Blend velocity toward the heading direction (grip), preserving magnitude.
    const along = car.vx * nfX + car.vy * nfY;
    const sideX = car.vx - along * nfX, sideY = car.vy - along * nfY;
    const keep = Math.exp(-grip * dt);
    car.vx = speed * nfX + sideX * keep; car.vy = speed * nfY + sideY * keep;
    car.x += car.vx * dt; car.y += car.vy * dt;
    car.speed = Math.hypot(car.vx, car.vy);
    if (car.drifting && car.speed > 60) {
      car.skid.push({ x: car.x - nfX * 12, y: car.y - nfY * 12, life: 1.6 });
      if (car.skid.length > 90) car.skid.shift();
    }
    for (const s of car.skid) s.life -= dt;
    car.skid = car.skid.filter((s) => s.life > 0);
  }

  driveAI(car, dt, paceScale) {
    const t = this.track; const n = t.points.length;
    const near = t.nearest(car.x, car.y, car.trackIndex);
    car.trackIndex = near.index;
    const look = near.index + 10 + Math.floor(car.speed / 22);
    const target = t.pointAt(look);
    const wob = Math.sin(this.time * 0.7 + car.wobble) * 6;
    const tx = target.x + -target.ty * (car.style.offset + wob), ty = target.y + target.tx * (car.style.offset + wob);
    const desired = Math.atan2(ty - car.y, tx - car.x);
    car.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, wrapAngle(desired - car.angle)));
    // Corner-aware target speed from upcoming curvature.
    let curve = 0;
    for (let i = 0; i < 14; i += 2) curve = Math.max(curve, Math.abs(t.pointAt(near.index + i).curve));
    const targetSpeed = CAR.maxSpeed * car.skill * paceScale * (curve > 0.16 ? 0.52 : curve > 0.09 ? 0.72 : 1);
    const fwdX = Math.cos(car.angle), fwdY = Math.sin(car.angle);
    let speed = car.vx * fwdX + car.vy * fwdY;
    speed += Math.max(-CAR.brake, Math.min(CAR.accel * 0.92, (targetSpeed - speed) * 2.2)) * dt;
    car.vx = fwdX * speed; car.vy = fwdY * speed;
    car.x += car.vx * dt; car.y += car.vy * dt;
    car.speed = Math.abs(speed);
    car.offRoad = false;
  }

  updateProgress(car) {
    const n = this.track.points.length;
    const near = this.track.nearest(car.x, car.y, car.trackIndex);
    const prev = car.trackIndex; car.trackIndex = near.index;
    let delta = near.index - prev;
    if (delta > n / 2) delta -= n; if (delta < -n / 2) delta += n;
    car.progress += delta;
    if (near.index > n * 0.4 && near.index < n * 0.6) car.passedHalf = true;
    // Lap line is sample 0; crossing it forward with the halfway checkpoint done completes a lap.
    if (car.passedHalf && prev > n * 0.85 && near.index < n * 0.15 && delta > 0) {
      car.passedHalf = false; car.lap += 1;
      if (car.isPlayer) this.onPlayerLap();
      if (car.lap > RACE_LAPS && !car.finished) {
        car.finished = true; car.finishTime = this.time;
        if (car.isPlayer) { this.phase = PHASE_FINISHED; this.events.push('win'); }
      }
    }
  }

  onPlayerLap() {
    const lapTime = this.currentLap;
    if (lapTime > 5) {
      this.lapTimes.push(lapTime);
      this.lastLap = lapTime;
      if (this.bestLap === null || lapTime < this.bestLap) { this.bestLap = lapTime; this.message = 'BEST LAP!'; }
      else this.message = 'LAP ' + Math.min(this.player.lap, RACE_LAPS) + ' — keep pushing!';
      this.messageT = 2.4; this.events.push('lap');
    }
    this.lapStart = this.time; this.currentLap = 0;
  }

  collide() {
    for (let i = 0; i < this.cars.length; i++) for (let j = i + 1; j < this.cars.length; j++) {
      const a = this.cars[i], b = this.cars[j];
      const dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 26) {
        const push = (26 - d) / 2, nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          a.vx += nx * rel * 0.5; a.vy += ny * rel * 0.5; b.vx -= nx * rel * 0.5; b.vy -= ny * rel * 0.5;
          if (a.isPlayer || b.isPlayer) this.events.push('crash');
        }
      }
    }
  }
}

export function formatTime(sec) {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return '--:--.---';
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60), ms = Math.floor((sec % 1) * 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
export function speedKmh(car) { return Math.round(Math.abs(car.speed) * 0.62); }
