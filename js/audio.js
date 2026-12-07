(function (global) {
  'use strict';

  const JumpEnergy = (global.JumpEnergy = global.JumpEnergy || {});

  // Bright C-major pentatonic scale spanning two octaves
  const PENTATONIC_HZ = [
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.0,  // A5
    1046.5, // C6
    1174.66,// D6
    1318.51 // E6
  ];

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.lastBlipAt = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.85;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : 0.85,
          this.ctx.currentTime,
          0.02
        );
      }
    }

    isMuted() {
      return this.muted;
    }

    _ready() {
      return Boolean(this.ctx && this.masterGain && !this.muted);
    }

    _playTone(freq, startOffset, duration, type, peakGain, slideToFreq) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime + (startOffset || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      if (slideToFreq) {
        osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain || 0.2, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    _playNoiseBurst(startOffset, duration, filterFreqStart, filterFreqEnd, peakGain) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime + (startOffset || 0);
      const sampleRate = this.ctx.sampleRate;
      const length = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreqStart, now);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(60, filterFreqEnd),
        now + duration
      );

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain || 0.25, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      source.start(now);
      source.stop(now + duration + 0.02);
    }

    playEnergyBlip(energyRatio, intensity) {
      if (!this._ready()) return;
      const nowMs = performance.now();
      if (nowMs - this.lastBlipAt < 135) return;
      this.lastBlipAt = nowMs;

      const clampedRatio = Math.max(0, Math.min(1, energyRatio || 0));
      const baseIdx = Math.min(
        PENTATONIC_HZ.length - 1,
        Math.floor(clampedRatio * (PENTATONIC_HZ.length - 1))
      );
      const jitter = Math.random() < 0.35 && baseIdx + 1 < PENTATONIC_HZ.length ? 1 : 0;
      const freq = PENTATONIC_HZ[baseIdx + jitter];
      const vol = Math.min(0.24, 0.08 + (intensity || 0.5) * 0.14);

      this._playTone(freq, 0, 0.18, 'sine', vol, freq * 1.03);
      this._playTone(freq * 2, 0.01, 0.12, 'triangle', vol * 0.35);
    }

    playMilestone(step) {
      if (!this._ready()) return;
      const rootMap = {
        25: [523.25, 659.25, 783.99],
        50: [587.33, 739.99, 880.0],
        75: [659.25, 783.99, 1046.5],
        90: [783.99, 987.77, 1318.51]
      };
      const notes = rootMap[step] || [523.25, 659.25, 783.99];
      notes.forEach((hz, idx) => {
        this._playTone(hz, idx * 0.075, 0.28, 'triangle', 0.2);
      });
    }

    playCountdownBeep(number) {
      if (!this._ready()) return;
      const freq = number === 1 ? 1046.5 : number === 2 ? 880.0 : 783.99;
      this._playTone(freq, 0, 0.28, 'triangle', 0.28);
      this._playTone(freq * 1.5, 0.01, 0.22, 'sine', 0.14);
    }

    playRocketLaunch() {
      if (!this._ready()) return;
      // Thruster rumble + filtered whoosh
      this._playNoiseBurst(0, 2.2, 220, 1800, 0.32);
      this._playTone(92, 0, 1.8, 'sawtooth', 0.12, 165);

      // Joyful fanfare chord progression
      const fanfare = [
        [523.25, 0.12, 0.25],
        [659.25, 0.24, 0.25],
        [783.99, 0.36, 0.28],
        [1046.5, 0.50, 0.65],
        [783.99, 0.66, 0.22],
        [1046.5, 0.80, 0.85]
      ];
      fanfare.forEach(([hz, delay, dur]) => {
        this._playTone(hz, delay, dur, 'triangle', 0.22);
        this._playTone(hz * 0.5, delay, dur, 'sine', 0.12);
      });

      // Firework pops
      this._playNoiseBurst(1.15, 0.22, 2400, 500, 0.16);
      this._playNoiseBurst(1.55, 0.24, 2800, 600, 0.16);
      this._playTone(1318.51, 1.2, 0.4, 'sine', 0.16);
      this._playTone(1567.98, 1.6, 0.45, 'sine', 0.16);
    }

    playCakeCelebration() {
      if (!this._ready()) return;
      // Magical harp glissando sparkle
      const gliss = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
      gliss.forEach((hz, idx) => {
        this._playTone(hz, idx * 0.055, 0.42, 'sine', 0.18);
      });

      // Cheerful party melody
      const melody = [
        [783.99, 0.52, 0.2],
        [783.99, 0.72, 0.2],
        [880.0,  0.94, 0.32],
        [783.99, 1.28, 0.3],
        [1046.5, 1.60, 0.45],
        [987.77, 2.08, 0.65]
      ];
      melody.forEach(([hz, delay, dur]) => {
        this._playTone(hz, delay, dur, 'triangle', 0.2);
      });

      // Party popper pops
      this._playNoiseBurst(0.08, 0.18, 2600, 700, 0.14);
      this._playNoiseBurst(0.95, 0.18, 3000, 800, 0.12);
    }
  }

  JumpEnergy.AudioEngine = AudioEngine;
})(window);
