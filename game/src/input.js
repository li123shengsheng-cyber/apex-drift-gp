// Keyboard + touch input. Arrows/WASD drive, Space is the handbrake, P pauses, M mutes, R restarts.
export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }
  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  takePress(...codes) {
    for (const c of codes) if (this.pressed.has(c)) { this.pressed.delete(c); return true; }
    return false;
  }
  clearPresses() { this.pressed.clear(); }
  get throttle() { return this.down('ArrowUp', 'KeyW') ? 1 : 0; }
  get brake() { return this.down('ArrowDown', 'KeyS') ? 1 : 0; }
  get steer() {
    return (this.down('ArrowLeft', 'KeyA') ? -1 : 0) + (this.down('ArrowRight', 'KeyD') ? 1 : 0);
  }
  get handbrake() { return this.down('Space'); }
  // Test/autopilot hook: screenshot staging drives through this object.
  setVirtual(v) { this.virtual = v; }
  read() {
    if (this.virtual) return this.virtual;
    return { throttle: this.throttle, brake: this.brake, steer: this.steer, handbrake: this.handbrake };
  }
}
