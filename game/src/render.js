// All drawing: the circuit, cars with drift smoke and skid marks, HUD (lap counter, speed
// readout, position, times), title / countdown / finish screens.
import { FIELD, RACE_LAPS, ROAD_WIDTH } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED, formatTime, speedKmh } from './race.js';
import { makeRng } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export class Renderer {
  constructor(ctx, track, seed) {
    this.ctx = ctx; this.track = track;
    const rng = makeRng(seed * 7919 + 13);
    this.trees = [];
    for (let i = 0; i < 90; i++) {
      const x = 20 + rng() * (FIELD.width - 40), y = 20 + rng() * (FIELD.height - 40);
      const near = track.nearest(x, y, undefined);
      if (near.dist > ROAD_WIDTH / 2 + 34) this.trees.push({ x, y, r: 9 + rng() * 10, tone: rng() });
    }
    this.crowd = Array.from({ length: 260 }, () => rng());
  }

  draw(race, screen, t) {
    const c = this.ctx;
    c.save();
    this.drawGround(c, t);
    this.drawTrack(c);
    for (const car of race.cars) this.drawSkids(c, car);
    // Draw rivals first, player last (on top).
    for (const car of race.cars) if (!car.isPlayer) this.drawCar(c, car, t);
    this.drawCar(c, race.player, t);
    c.restore();
    if (screen === SCREEN_TITLE) this.drawTitle(c, race, t);
    else if (screen === SCREEN_OVER) { this.drawHud(c, race); this.drawFinish(c, race); }
    else { this.drawHud(c, race); if (race.phase === PHASE_COUNTDOWN) this.drawCountdown(c, race); }
  }

  drawGround(c, t) {
    c.fillStyle = '#2e7d3f'; c.fillRect(0, 0, FIELD.width, FIELD.height);
    c.fillStyle = 'rgba(255,255,255,0.045)';
    for (let i = 0; i < 8; i++) if (i % 2 === 0) c.fillRect(i * 120, 0, 120, FIELD.height);
    for (const tree of this.trees) {
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.beginPath(); c.ellipse(tree.x + 3, tree.y + 5, tree.r, tree.r * 0.7, 0, 0, 7); c.fill();
      c.fillStyle = tree.tone > 0.5 ? '#1d5c2a' : '#256b33';
      c.beginPath(); c.arc(tree.x, tree.y, tree.r, 0, 7); c.fill();
      c.fillStyle = '#2f8a44';
      c.beginPath(); c.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.55, 0, 7); c.fill();
    }
    void t;
  }

  drawTrack(c) {
    const pts = this.track.points, n = pts.length;
    const path = (width, style) => {
      c.strokeStyle = style; c.lineWidth = width; c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath();
      pts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
      c.closePath(); c.stroke();
    };
    path(ROAD_WIDTH + 16, '#c9cdd4');            // gravel shoulder
    // Red/white kerbs: alternating segments under the asphalt edge.
    for (let i = 0; i < n; i += 4) {
      const a = pts[i], b = pts[Math.min(i + 4, n - 1)];
      c.strokeStyle = (i / 4) % 2 ? '#e8e8e8' : '#d23b3b';
      c.lineWidth = ROAD_WIDTH + 8; c.lineCap = 'butt';
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    path(ROAD_WIDTH, '#3c4149');                  // asphalt
    path(ROAD_WIDTH - 10, '#434954');
    // Centre dashes.
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3; c.setLineDash([16, 22]);
    c.beginPath(); pts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y))); c.closePath(); c.stroke();
    c.setLineDash([]);
    this.drawStartLine(c);
    this.drawTyreStacks(c);
  }

  /** Red/white tyre stacks on the sharpest corners — they read instantly in a screenshot. */
  drawTyreStacks(c) {
    const pts = this.track.points, n = pts.length;
    for (let i = 0; i < n; i += 2) {
      if (Math.abs(pts[i].curve) < 0.17) continue;
      const p = pts[i];
      const side = pts[i].curve > 0 ? 1 : -1;
      const x = p.x + -p.ty * side * (ROAD_WIDTH / 2 + 13), y = p.y + p.tx * side * (ROAD_WIDTH / 2 + 13);
      for (let s = 0; s < 3; s++) {
        c.fillStyle = s % 2 ? '#e8e8e8' : '#d23b3b';
        c.beginPath(); c.arc(x, y - s * 3.4, 6.4, 0, 7); c.fill();
        c.fillStyle = '#22252b'; c.beginPath(); c.arc(x, y - s * 3.4, 2.6, 0, 7); c.fill();
      }
      i += 10; // space the stacks out along a corner
    }
  }

  drawStartLine(c) {
    const p = this.track.pointAt(0);
    const nx = -p.ty, ny = p.tx, half = ROAD_WIDTH / 2;
    const rows = 3, cols = 8, cw = (half * 2) / cols, ch = 7;
    c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(p.ty, p.tx));
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      c.fillStyle = (r + col) % 2 ? '#111' : '#f5f5f5';
      c.fillRect(-ch * rows / 2 + r * ch, -half + col * cw, ch, cw);
    }
    c.restore();
    c.fillStyle = '#fff'; c.font = 'bold 11px system-ui'; c.textAlign = 'center';
    c.fillText('START / FINISH', p.x + nx * (half + 14), p.y + ny * (half + 14));
  }

  drawSkids(c, car) {
    c.fillStyle = 'rgba(20,20,20,0.35)';
    for (const s of car.skid) { c.beginPath(); c.arc(s.x, s.y, 3.2, 0, 7); c.fill(); }
  }

  drawCar(c, car, t) {
    c.save(); c.translate(car.x, car.y); c.rotate(car.angle);
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath(); c.ellipse(2, 4, 17, 9, 0, 0, 7); c.fill();
    if (car.drifting) {
      c.fillStyle = 'rgba(240,240,240,0.5)';
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-16 - i * 5, (i - 1) * 6, 4 + i * 1.6, 0, 7); c.fill(); }
    }
    // Wheels
    c.fillStyle = '#14161a';
    for (const [wx, wy] of [[9, -10], [9, 10], [-9, -10], [-9, 10]]) c.fillRect(wx - 4, wy - 2.5, 8, 5);
    // Body — distinct silhouette: long nose, rear wing.
    c.fillStyle = car.style.color;
    c.beginPath();
    c.moveTo(17, 0); c.lineTo(10, -7); c.lineTo(-6, -8.5); c.lineTo(-14, -7); c.lineTo(-14, 7); c.lineTo(-6, 8.5); c.lineTo(10, 7);
    c.closePath(); c.fill();
    c.fillStyle = car.style.accent; c.fillRect(-13.5, -8.5, 4.5, 17); // rear wing
    c.fillStyle = '#18222e'; c.beginPath(); c.ellipse(1, 0, 6.5, 5, 0, 0, 7); c.fill(); // cockpit
    c.fillStyle = '#9fd8ef'; c.beginPath(); c.ellipse(3.4, 0, 3, 3.4, 0, 0, 7); c.fill(); // helmet/windscreen
    c.fillStyle = '#fff'; c.font = 'bold 8px system-ui'; c.textAlign = 'center';
    c.fillText(car.isPlayer ? '1' : car.style.name[0], -1.5, 3);
    c.restore();
    // Name tag for rivals
    if (!car.isPlayer) {
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(car.x - 17, car.y - 30, 34, 12);
      c.fillStyle = '#fff'; c.font = 'bold 8px system-ui'; c.textAlign = 'center';
      c.fillText(car.style.name, car.x, car.y - 21);
    } else {
      c.fillStyle = '#ffd83d';
      c.beginPath(); c.moveTo(car.x, car.y - 24 - Math.sin(t * 5) * 2); c.lineTo(car.x - 6, car.y - 33 - Math.sin(t * 5) * 2); c.lineTo(car.x + 6, car.y - 33 - Math.sin(t * 5) * 2); c.closePath(); c.fill();
    }
  }

  drawHud(c, race) {
    const p = race.player;
    c.fillStyle = 'rgba(8,14,10,0.72)'; c.fillRect(0, 0, FIELD.width, 46);
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = 'bold 20px system-ui';
    c.fillText(`LAP ${Math.min(p.lap, RACE_LAPS)}/${RACE_LAPS}`, 16, 31);
    c.font = 'bold 20px system-ui'; c.textAlign = 'center';
    c.fillText(`POS ${race.position}/4`, 300, 31);
    c.font = '15px system-ui'; c.fillStyle = '#cfe8d4';
    c.fillText(`TIME ${formatTime(race.time)}`, 480, 30);
    c.fillText(`BEST ${formatTime(race.bestLap)}`, 660, 30);
    c.fillText(`LAST ${formatTime(race.lastLap)}`, 830, 30);
    // Speed readout, bottom-right — big and unmissable.
    c.fillStyle = 'rgba(8,14,10,0.72)'; c.fillRect(FIELD.width - 178, FIELD.height - 74, 162, 58);
    c.fillStyle = p.offRoad ? '#ffb02e' : '#fff'; c.textAlign = 'right';
    c.font = 'bold 34px system-ui'; c.fillText(`${speedKmh(p)}`, FIELD.width - 62, FIELD.height - 32);
    c.font = 'bold 13px system-ui'; c.fillText('km/h', FIELD.width - 22, FIELD.height - 32);
    if (p.offRoad) { c.font = 'bold 12px system-ui'; c.fillText('OFF TRACK!', FIELD.width - 22, FIELD.height - 56); }
    // Lap progress bar, bottom-left.
    c.fillStyle = 'rgba(8,14,10,0.72)'; c.fillRect(16, FIELD.height - 52, 210, 36);
    c.fillStyle = '#7ee787'; c.font = 'bold 11px system-ui'; c.textAlign = 'left';
    c.fillText('LAP PROGRESS', 26, FIELD.height - 36);
    c.fillStyle = '#2c4634'; c.fillRect(26, FIELD.height - 30, 190, 7);
    c.fillStyle = '#ffd83d';
    const frac = ((p.progress % this.track.points.length) + this.track.points.length) % this.track.points.length / this.track.points.length;
    c.fillRect(26, FIELD.height - 30, 190 * frac, 7);
    if (race.messageT > 0 && race.message) {
      c.fillStyle = '#ffd83d'; c.font = 'bold 26px system-ui'; c.textAlign = 'center';
      c.fillText(race.message, FIELD.width / 2, 92);
    }
  }

  drawCountdown(c, race) {
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, FIELD.width, FIELD.height);
    const n = Math.ceil(race.countdown);
    c.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      c.fillStyle = race.countdown < 3 - i ? '#37e05a' : '#39423c';
      c.beginPath(); c.arc(FIELD.width / 2 - 44 + i * 44, 120, 15, 0, 7); c.fill();
    }
    c.fillStyle = '#fff'; c.font = 'bold 84px system-ui';
    c.fillText(n > 0 ? String(n) : 'GO!', FIELD.width / 2, 250);
    c.font = '18px system-ui'; c.fillText('Lights out in… hold your line!', FIELD.width / 2, 286);
  }

  drawTitle(c, race, t) {
    void race; void t;
    c.fillStyle = 'rgba(5,12,8,0.62)'; c.fillRect(0, 0, FIELD.width, FIELD.height);
    c.textAlign = 'center';
    c.fillStyle = '#ffd83d'; c.font = 'bold 62px system-ui';
    c.fillText('APEX DRIFT GP', FIELD.width / 2, 218);
    c.fillStyle = '#fff'; c.font = '22px system-ui';
    c.fillText('Three laps. Four cars. One chequered flag.', FIELD.width / 2, 262);
    c.font = '17px system-ui'; c.fillStyle = '#cfe8d4';
    c.fillText('Drive: ↑ ↓ ← → or WASD   ·   Handbrake / drift: SPACE   ·   Pause: P   ·   Restart: R', FIELD.width / 2, 330);
    c.fillText('Brake early for the hairpin, drift the S-curves, stay off the grass.', FIELD.width / 2, 360);
    c.fillStyle = '#37e05a'; c.font = 'bold 24px system-ui';
    c.fillText('Press ENTER or click to race', FIELD.width / 2, 428);
    c.fillStyle = '#9db8a4'; c.font = '14px system-ui';
    c.fillText('Beat VEX, MIRA and ORCA to the finish line — your lap times and best lap are kept.', FIELD.width / 2, 470);
  }

  drawFinish(c, race) {
    c.fillStyle = 'rgba(5,12,8,0.93)'; c.fillRect(150, 110, FIELD.width - 300, 400);
    c.strokeStyle = '#ffd83d'; c.lineWidth = 2; c.strokeRect(150, 110, FIELD.width - 300, 400);
    c.textAlign = 'center'; c.fillStyle = '#ffd83d'; c.font = 'bold 38px system-ui';
    c.fillText(race.position === 1 ? '🏆 YOU WIN!' : 'FINISH!', FIELD.width / 2, 168);
    c.fillStyle = '#fff'; c.font = '20px system-ui';
    c.fillText(`You finished P${race.position} of 4`, FIELD.width / 2, 204);
    c.font = '16px system-ui'; c.textAlign = 'left';
    race.standings().forEach((car, i) => {
      c.fillStyle = car.isPlayer ? '#ffd83d' : '#dfe9e1';
      const time = car.finishTime !== null ? formatTime(car.finishTime) : 'racing…';
      c.fillText(`${i + 1}.  ${car.style.name}`, 220, 258 + i * 34);
      c.textAlign = 'right'; c.fillText(time, 740, 258 + i * 34); c.textAlign = 'left';
    });
    c.fillStyle = '#cfe8d4'; c.font = '15px system-ui'; c.textAlign = 'center';
    c.fillText(`Your laps: ${race.lapTimes.map(formatTime).join('  ·  ') || '—'}`, FIELD.width / 2, 420);
    c.fillText(`Best lap: ${formatTime(race.bestLap)}`, FIELD.width / 2, 448);
    c.fillStyle = '#37e05a'; c.font = 'bold 18px system-ui';
    c.fillText('Press R or click to race again', FIELD.width / 2, 486);
  }
}
