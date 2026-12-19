// ============================================================================
// Procedural Urban Trail Skate & BMX SFX Synthesizer (Web Audio API)
// ============================================================================
(function (global) {
  'use strict';

  const COMBO_HZ = [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 1046.5];

  class TrailAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuf = null;
      this.lastGrindTs = 0;
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        const len = this.ctx.sampleRate * 0.4;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _ready() {
      if (this.muted) return false;
      if (!this.ctx) this.unlock();
      return !!(this.ctx && this.ctx.state === 'running');
    }

    // Skateboard foot push scrape OR BMX pedal stroke click
    pushStep(isBmx) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (isBmx) {
        // Subtle crisp chain/ratchet click on each pedal power stroke
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(720, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.025);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.055, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.035);
      } else {
        // Crisp sneaker-on-asphalt skate push brush!
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(1100, now);
        f.frequency.exponentialRampToValueAtTime(620, now + 0.085);
        f.Q.value = 1.4;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.095, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        src.connect(f).connect(g).connect(this.ctx.destination);
        src.start(now);
        src.stop(now + 0.1);
      }
    }

    pop(isBmx, bigAir) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isBmx ? 240 : 410, now);
      osc.frequency.exponentialRampToValueAtTime(isBmx ? 82 : 125, now + (bigAir ? 0.09 : 0.065));
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(bigAir ? 0.25 : 0.19, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    trick(comboCount) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const hz = COMBO_HZ[Math.min(COMBO_HZ.length - 1, Math.max(0, comboCount - 1))];
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, now);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.18, now + 0.1);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    flipComplete() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [659.25, 987.77].forEach((hz, i) => {
        const t = now + i * 0.04;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    }

    grindSnap() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1120, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    grindTick() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastGrindTs < 0.085) return;
      this.lastGrindTs = now;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 3400 + Math.random() * 800;
      f.Q.value = 3.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      src.connect(f).connect(g).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.075);
    }

    land(grade, banked) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      // Tire/wheel touchdown thump
      const thump = this.ctx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(145, now);
      thump.frequency.exponentialRampToValueAtTime(52, now + 0.075);
      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.18, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      thump.connect(tg).connect(this.ctx.destination);
      thump.start(now);
      thump.stop(now + 0.085);

      if (grade === 'perfect') {
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
          const t = now + i * 0.04;
          const osc = this.ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(hz, t);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.11, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + 0.26);
        });
      } else if (banked > 0) {
        [440, 587.33].forEach((hz, i) => {
          const t = now + i * 0.045;
          const osc = this.ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(hz, t);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.08, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
          osc.connect(g).connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + 0.2);
        });
      }
    }

    checkpoint() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [587.33, 880].forEach((hz, i) => {
        const t = now + i * 0.07;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    }

    finish() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((hz, i) => {
        const t = now + i * 0.065;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.13, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    }

    bail() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.26);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.19, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.29);
    }

    // Crisp OlliOlli2 Urethane 180° Revert Wheel Screech!
    revert() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(2400, now);
      f.frequency.exponentialRampToValueAtTime(1250, now + 0.16);
      f.Q.value = 5.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(f).connect(g).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.19);
    }

    // Crisp mid-air sneaker-on-griptape Catch Stomp!
    catchStomp() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    // Subtle crisp manual balance click
    manual() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }
  }

  global.TrailAudio = TrailAudio;
})(window);
