import type { PlayerId } from './types';

const MUTE_STORAGE_KEY = 'trilaga_numerasi_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // Ignore storage quota errors
    }
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public click() {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(540 * jitter, 0.06, 'sine', 0.08, 0, 660 * jitter);
  }

  public buzzer(playerId: PlayerId) {
    const base = playerId === 'A' ? 392 : playerId === 'B' ? 493.88 : 587.33;
    this.playTone(base, 0.11, 'triangle', 0.15, 0);
    this.playTone(base * 1.25, 0.16, 'triangle', 0.14, 0.07);
  }

  public pieceSnap() {
    this.playTone(320, 0.07, 'sine', 0.16, 0, 480);
    this.playTone(640, 0.14, 'triangle', 0.14, 0.06, 780);
  }

  public correct() {
    this.playTone(523.25, 0.13, 'triangle', 0.15, 0);
    this.playTone(659.25, 0.13, 'triangle', 0.15, 0.08);
    this.playTone(783.99, 0.24, 'triangle', 0.17, 0.16);
  }

  public wrong() {
    this.playTone(230, 0.16, 'sawtooth', 0.09, 0, 185);
    this.playTone(175, 0.24, 'sawtooth', 0.09, 0.12, 130);
  }

  public burned() {
    this.playTone(220, 0.15, 'square', 0.07, 0, 175);
    this.playTone(165, 0.18, 'square', 0.07, 0.12, 125);
    this.playTone(120, 0.32, 'sawtooth', 0.08, 0.25, 88);
  }

  public rocketLaunch() {
    this.playTone(220, 0.22, 'sawtooth', 0.08, 0, 740);
    this.playTone(140, 0.2, 'triangle', 0.1, 0, 420);
  }

  public explosionHit() {
    this.playTone(180, 0.22, 'sawtooth', 0.12, 0, 52);
    this.playTone(587.33, 0.12, 'triangle', 0.13, 0.04);
    this.playTone(880, 0.24, 'triangle', 0.15, 0.11);
  }

  public explosionMiss() {
    this.playTone(195, 0.2, 'triangle', 0.11, 0, 75);
    this.playTone(140, 0.18, 'sine', 0.09, 0.06, 65);
  }

  public tick(urgent = false) {
    this.playTone(urgent ? 920 : 640, 0.055, 'sine', urgent ? 0.11 : 0.06);
  }

  public fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, i === notes.length - 1 ? 0.45 : 0.14, 'triangle', 0.16, i * 0.1);
    });
  }

  public podiumStep(rank: 3 | 2 | 1) {
    if (rank === 3) {
      this.playTone(392, 0.16, 'triangle', 0.14, 0, 440);
      this.playTone(493.88, 0.22, 'sine', 0.12, 0.08);
    } else if (rank === 2) {
      this.playTone(493.88, 0.16, 'triangle', 0.16, 0, 554.37);
      this.playTone(659.25, 0.24, 'sine', 0.14, 0.08);
    } else {
      this.championFanfare();
    }
  }

  public podiumRoll() {
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const delay = i * 0.055;
      const freq = 150 + i * 24;
      this.playTone(freq, 0.05, 'triangle', 0.045 + i * 0.008, delay, freq * 1.12);
    }
  }

  public championFanfare() {
    // Bold rising brass-like triad + octave shimmer
    const melody = [
      { f: 523.25, d: 0.13, t: 0, g: 0.17 },
      { f: 659.25, d: 0.13, t: 0.09, g: 0.17 },
      { f: 783.99, d: 0.14, t: 0.18, g: 0.18 },
      { f: 1046.5, d: 0.58, t: 0.28, g: 0.2 },
    ];
    for (const m of melody) {
      this.playTone(m.f, m.d, 'triangle', m.g, m.t);
      this.playTone(m.f * 0.5, m.d, 'sine', m.g * 0.55, m.t);
    }
    // Confetti sparkle pops
    [1318.5, 1567.98, 2093].forEach((f, idx) => {
      this.playTone(f, 0.18, 'sine', 0.08, 0.34 + idx * 0.07);
    });
  }
}

export const sound = new SoundEngine();
