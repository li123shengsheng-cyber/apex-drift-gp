// Boot: canvas sizing, the fixed-step loop, screen flow (title → countdown → race → finish),
// pause/mute/restart, and the ?shot= staging used for screenshots.
import { FIELD, STEP } from './config.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Track } from './track.js';
import { Race, PHASE_FINISHED, PHASE_RACING } from './race.js';
import { Renderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { seedFromQuery } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = seedFromQuery(location.search);

const track = new Track();
const race = new Race(track);
const renderer = new Renderer(ctx, track, seed);
const input = new Input();
const sound = new Sound();

let screen = SCREEN_TITLE;
let paused = false;

function resize() {
  const scale = Math.min(innerWidth / FIELD.width, innerHeight / FIELD.height);
  canvas.width = FIELD.width; canvas.height = FIELD.height;
  canvas.style.width = `${FIELD.width * scale}px`; canvas.style.height = `${FIELD.height * scale}px`;
  canvas.style.left = `${(innerWidth - FIELD.width * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - FIELD.height * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', resize); resize();

function startRace() { race.reset(); screen = SCREEN_PLAY; paused = false; sound.unlock(); }

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, race);
  screen = staged.screen;
  // Draw repeatedly: a late resize (headless capture does this) resets the canvas bitmap,
  // so a single draw can be wiped before the screenshot is taken.
  const drawShot = () => renderer.draw(race, screen, 1.2);
  drawShot();
  requestAnimationFrame(drawShot);
  setTimeout(drawShot, 250);
  addEventListener('resize', drawShot);
  status.textContent = `Apex Drift GP screenshot scene: ${shot}`;
} else {
  let acc = 0, last = performance.now(), elapsed = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000); last = now; elapsed += dt;
    if (input.takePress('KeyM')) { sound.muted = !sound.muted; }
    if (screen === SCREEN_TITLE && (input.takePress('Enter') || clicked)) { clicked = false; startRace(); }
    else if (screen !== SCREEN_TITLE && input.takePress('KeyR')) startRace();
    if (screen === SCREEN_PLAY && input.takePress('KeyP')) paused = !paused;
    if (screen === SCREEN_PLAY && !paused) {
      acc += dt;
      while (acc >= STEP) {
        const events = race.step(STEP, input.read());
        for (const e of events) {
          if (e === 'beep') sound.beep(false);
          if (e === 'go') sound.beep(true);
          if (e === 'lap') sound.lap();
          if (e === 'crash') sound.crash();
          if (e === 'win') sound.win();
        }
        acc -= STEP;
        if (race.phase === PHASE_FINISHED) { screen = SCREEN_OVER; break; }
      }
      sound.setEngine(Math.min(1, race.player.speed / 335), race.phase === PHASE_RACING);
      status.textContent = `Lap ${Math.min(race.player.lap, 3)} of 3, position ${race.position} of 4, speed ${Math.round(race.player.speed * 0.62)} kilometres per hour`;
    } else sound.setEngine(0, false);
    renderer.draw(race, screen, elapsed);
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 40px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    }
  }
  let clicked = false;
  addEventListener('pointerdown', () => { sound.unlock(); clicked = true; if (screen === SCREEN_OVER) startRace(); });
  requestAnimationFrame(frame);
}
