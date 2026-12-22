// ============================================================================
// Procedural Web Audio SFX for VOXEL VERT JAM (Halfpipe)
// Features: Wood-ramp roll rumble, transition pump whoosh, coping launch ping,
// ascending GEAR 1->5 OVERDRIVE turbo shift chimes, crowd cheers, trick chimes!
// ============================================================================
(function (global) {
  'use strict';

  class VertAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this._noiseBuf = null;
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _getNoise() {
      if (this._noiseBuf) return this._noiseBuf;
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 0.6, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this._noiseBuf = buf;
      return buf;
    }

    _tone(type, f0, f1, dur, vol, delay) {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    _noise(dur, freq, q, vol, delay) {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime + (delay || 0);
      const src = this.ctx.createBufferSource();
      src.buffer = this._getNoise();
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(freq, t);
      flt.Q.setValueAtTime(q || 1.2, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    }

    pump(gear, charge) {
      const c = charge || 0;
      const base = 130 + gear * 28 + c * 150;
      this._tone('triangle', base, base * 1.38, 0.11, 0.085);
      this._noise(0.08, 520 + gear * 110 + c * 320, 1.6, 0.04);
    }

    pumpMax() {
      this._tone('sine', 587, 880, 0.14, 0.09);
      this._tone('triangle', 880, 1175, 0.16, 0.07, 0.04);
    }

    levelLock() {
      // Crisp magnetic "snap-to-upright" lock click!
      this._tone('triangle', 740, 988, 0.06, 0.085);
      this._tone('sine', 1320, 1480, 0.07, 0.055, 0.015);
    }

    catchStomp() {
      // Crisp grip-tape foot catch sound before hitting transition!
      this._noise(0.05, 1900, 2.2, 0.09);
      this._tone('triangle', 260, 420, 0.07, 0.09);
    }

    launch(gear, megaPop, maxPump) {
      // Metallic steel coping ping + vert air whoosh!
      const pitch = 240 + gear * 55 + (maxPump ? 60 : 0);
      this._tone('triangle', pitch, pitch * 1.9, 0.16, 0.14);
      this._tone('sine', 780 + gear * 90, 1340 + gear * 130, 0.14, 0.08);
      this._noise(0.18, 980 + gear * 180, 1.1, megaPop ? 0.10 : 0.055);
      if (maxPump) {
        this._tone('sine', 523, 1046, 0.24, 0.11, 0.03);
        this._tone('triangle', 784, 1568, 0.22, 0.09, 0.07);
      } else if (megaPop) {
        this._tone('sine', 660, 1100, 0.18, 0.08, 0.04);
      }
    }

    gearUp(newGear) {
      // Escalating Turbo Shift Musical Arpeggio! (Gear 2 -> 5 OVERDRIVE!)
      const roots = [0, 330, 392, 440, 523.25, 659.25];
      const f = roots[Math.min(5, Math.max(1, newGear))];
      this._tone('sawtooth', f * 0.5, f, 0.14, 0.075);
      this._tone('triangle', f, f * 1.25, 0.16, 0.12, 0.04);
      this._tone('sine', f * 1.5, f * 2.0, 0.24, 0.11, 0.09);
      if (newGear >= 5) {
        this._tone('sine', f * 2.0, f * 2.5, 0.35, 0.12, 0.15);
      }
    }

    gearDown() {
      this._tone('sawtooth', 340, 130, 0.22, 0.07);
    }

    trick(mult, sig) {
      const base = 420 + Math.min(8, mult) * 62;
      this._tone('triangle', base, base * 1.38, 0.12, 0.11);
      if (sig) {
        this._tone('sine', base * 1.5, base * 2.1, 0.22, 0.11, 0.05);
      }
    }

    spinDone(deg) {
      // Crisp rising whoosh-chime for Horizontal 180 / 360 / 540 / 720 Spin!
      const step = Math.min(4, Math.round(deg / 180));
      const base = 460 + step * 115;
      this._tone('triangle', base, base * 1.42, 0.14, 0.10);
      this._tone('sine', base * 1.5, base * 2.0, 0.15, 0.075, 0.03);
    }

    comicImpact(isPerfect) {
      // Punchy American-Comic "BAM!!" impact chord on landed trick freeze-frame!
      this._tone('sawtooth', 140, 62, 0.16, 0.14);
      this._noise(0.11, 880, 1.0, 0.10);
      const chord = isPerfect ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
      chord.forEach((f, i) => {
        this._tone('triangle', f, f * 1.03, 0.24, 0.09, i * 0.025);
      });
    }

    flipDone(flips) {
      const base = 520 + flips * 130;
      this._tone('sine', base, base * 1.5, 0.18, 0.12);
      this._tone('triangle', base * 1.25, base * 1.85, 0.16, 0.08, 0.05);
    }

    revert() {
      this._noise(0.16, 2200, 2.6, 0.09);
      this._tone('triangle', 320, 480, 0.11, 0.06);
    }

    lineCombo() {
      [587.3, 739.99, 880, 1174.66].forEach((f, i) => {
        this._tone('sine', f, f * 1.04, 0.18, 0.09, i * 0.045);
      });
    }

    land(grade, gear) {
      // Wooden ramp impact thump
      this._tone('sine', 130, 52, 0.11, 0.14);
      this._noise(0.08, 420, 1.0, 0.08);
      if (grade === 'perfect') {
        const base = 440 + gear * 45;
        this._tone('triangle', base, base * 1.5, 0.22, 0.13, 0.02);
        this._tone('sine', base * 1.5, base * 2.0, 0.28, 0.11, 0.07);
        this.crowdCheer(0.65 + gear * 0.1);
      } else if (grade === 'clean') {
        this._tone('triangle', 392, 523, 0.14, 0.09, 0.02);
        if (gear >= 3) this.crowdCheer(0.4);
      } else {
        this._tone('sawtooth', 190, 145, 0.12, 0.06, 0.02);
      }
    }

    crowdCheer(intensity) {
      const v = Math.min(0.14, 0.05 * (intensity || 0.7));
      this._noise(0.42, 1150, 1.8, v, 0.04);
      this._noise(0.36, 1780, 2.4, v * 0.7, 0.08);
    }

    bail() {
      this._tone('sawtooth', 180, 48, 0.30, 0.15);
      this._noise(0.28, 360, 0.9, 0.14);
    }

    finish() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this._tone('triangle', f, f * 1.02, 0.26, 0.12, i * 0.075);
      });
      this.crowdCheer(1.2);
    }

    finalOverdrive() {
      // SSX-style booming drop + cosmic rising fanfare on AIR 6 MAX PUMP LAUNCH!
      this._tone('sawtooth', 98, 42, 0.36, 0.16);
      this._noise(0.28, 1200, 0.9, 0.12);
      [523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
        this._tone('triangle', f, f * 1.12, 0.34, 0.11, i * 0.045);
      });
      this.crowdCheer(1.5);
    }

    finisherTrick() {
      // Electric rainbow chord for beyond-human FINAL FINISHER tricks!
      [587.33, 880, 1174.66, 1760].forEach((f, i) => {
        this._tone('sine', f, f * 1.28, 0.32, 0.11, i * 0.035);
      });
      this._noise(0.18, 2800, 2.2, 0.08, 0.04);
    }

    fireworkLaunch() {
      this._tone('sine', 520, 1680, 0.34, 0.055);
      this._noise(0.22, 2400, 3.0, 0.04);
    }

    fireworkBoom() {
      // Deep sky boom + sparkling crackle tails!
      this._tone('sine', 120, 32, 0.38, 0.18);
      this._noise(0.32, 480, 0.8, 0.15);
      for (let i = 0; i < 4; i++) {
        this._noise(0.08, 2200 + i * 520, 2.8, 0.065, 0.10 + i * 0.06);
      }
    }

    bmxPivot() {
      // Crisp BMX freehub ratchet + front-tire pivot chirp!
      this._tone('triangle', 460, 680, 0.07, 0.08);
      this._noise(0.09, 1850, 2.5, 0.075);
      this._tone('sine', 820, 1080, 0.08, 0.06, 0.04);
    }
  }

  global.VertAudio = VertAudio;
})(window);
