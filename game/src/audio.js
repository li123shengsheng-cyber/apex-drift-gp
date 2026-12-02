// Synthesized WebAudio: engine hum tied to speed, countdown beeps, lap chime, crash thud.
// No audio files. Everything is created lazily after the first user gesture; safe to call always.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.engineOsc = null; this.engineGain = null; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.engineOsc = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      this.engineGain.gain.value = 0;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      this.engineOsc.connect(lp); lp.connect(this.engineGain); this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
    } catch { this.ctx = null; }
  }
  tone(freq, dur, type = 'square', vol = 0.12, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  beep(final) { this.tone(final ? 880 : 440, final ? 0.35 : 0.16, 'square', 0.14); }
  lap() { this.tone(660, 0.12, 'triangle', 0.14); this.tone(990, 0.2, 'triangle', 0.14, 0.1); }
  crash() { this.tone(90, 0.22, 'sawtooth', 0.2); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, i * 0.13)); }
  setEngine(speedRatio, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const target = this.muted || !racing ? 0 : 0.028 + speedRatio * 0.02;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, this.ctx.currentTime, 0.08);
  }
}
