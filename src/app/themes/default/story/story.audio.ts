import type { SceneCue } from './scene/scene';
import {
  drumBar,
  midiToHz,
  Mood,
  notesAt,
  NoteEvent,
  resume,
  STEP_S,
  stepsMissed,
} from './story.music.logic';

/**
 * Música y efectos de un nivel, sintetizados con Web Audio: sin archivos.
 *
 * La música la programa main con un `setTimeout` que agenda un poquito por
 * delante. Si main se congela, nadie agenda y la música se corta de verdad;
 * al soltarse sigue desde ahora (`resume`). Es la misma lección que el reloj
 * y el pulso, pero con el oído.
 *
 * With `drum` there is somebody else playing: a bar of drum that main gave whole to the audio
 * thread, once. That one goes on with him busy.
 */
export interface LevelAudio {
  /** Cambia lo que suena según la situación. */
  mood(mood: Mood): void;
  /** Un efecto de sonido. */
  cue(cue: AudioCue): void;
  setMuted(muted: boolean): void;
  /** How many times the music was cut, because main came late to it. Null if nobody hears it. */
  cuts(): number | null;
  /** The level is on pause, or nobody is watching: it goes silent, and later goes on from there. */
  hold(on: boolean): void;
  destroy(): void;
}

/** Los efectos: los de la escena, más los de la pantalla. */
export type AudioCue = SceneCue | { kind: 'choose' | 'win' | 'ice' | 'hatch' };

/** Enough for main to do a small piece of a job in between, and no more: he has to be missed. */
const LOOKAHEAD_S = 0.16;
const TICK_MS = 25;
/** A major scale, in semitones. From its last note on, it stays there. */
const UP = [0, 2, 4, 5, 7, 9, 11, 12, 14];

/** La preferencia de sonido de la persona (`'off'` = silencio), recordada entre visitas. */
export const SOUND_KEY = 'wwp-story-sound';

export function createLevelAudio({ drum }: { drum: boolean }): LevelAudio | null {
  const Ctx = globalThis.AudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  let isMuted = false;
  let held = false;
  const master = ctx.createGain();
  master.gain.value = 0.7;
  master.connect(ctx.destination);
  const musicBus = ctx.createGain();
  musicBus.gain.value = 0.32;
  musicBus.connect(master);
  const sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.8;
  sfxBus.connect(master);

  // Leaving the screen with that same touch closes it before it wakes up: nobody is listening.
  const wake = () => void ctx.resume().catch(() => undefined);

  // El navegador no deja sonar hasta que la persona toca algo. Si se llegó con
  // un clic (desde el índice) ya se puede; si no, arranca con el primer toque.
  const unlock = () => {
    if (ctx.state === 'suspended' && !isMuted && !held) wake();
  };
  addEventListener('pointerdown', unlock, true);
  addEventListener('keydown', unlock, true);

  const noise = (() => {
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  })();

  // ── Piezas ──
  /** Una envolvente rápida: ataque, caída exponencial. */
  const env = (at: number, peak: number, decay: number, attack = 0.005) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    return g;
  };
  const panTo = (node: AudioNode, pan: number, bus: AudioNode) => {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    node.connect(p).connect(bus);
  };
  const tone = (
    type: OscillatorType,
    freq: number,
    at: number,
    peak: number,
    decay: number,
    bus: AudioNode,
    pan = 0,
    glideTo?: number,
  ) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + decay);
    const g = env(at, peak, decay);
    o.connect(g);
    panTo(g, pan, bus);
    o.start(at);
    o.stop(at + decay + 0.05);
    return o;
  };
  const hiss = (
    at: number,
    peak: number,
    decay: number,
    filter: BiquadFilterType,
    freq: number,
  ) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    const g = env(at, peak, decay, 0.002);
    src.connect(f).connect(g).connect(sfxBus);
    src.start(at, Math.random() * 0.5);
    src.stop(at + decay + 0.05);
  };

  // ── Voces de la música ──
  const play = (n: NoteEvent, at: number) => {
    const dur = n.steps * STEP_S;
    switch (n.voice) {
      case 'lead': {
        // Marimba: fundamental redonda y un armónico de golpe que se apaga rápido.
        const f = midiToHz(n.midi);
        tone('sine', f, at, 0.5, dur * 1.6, musicBus, -0.35);
        tone('sine', f * 4, at, 0.12, 0.08, musicBus, -0.35);
        break;
      }
      case 'bass':
        tone('triangle', midiToHz(n.midi), at, 0.55, dur * 0.9, musicBus, -0.1);
        break;
      case 'shaker': {
        const src = ctx.createBufferSource();
        src.buffer = noise;
        const f = ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = 6500;
        const g = env(at, 0.18, 0.05, 0.002);
        src.connect(f).connect(g);
        panTo(g, -0.2, musicBus);
        src.start(at, Math.random() * 0.5);
        src.stop(at + 0.1);
        break;
      }
      case 'worker': {
        // El worker: un arpegio cuadrado y suave, a la derecha (donde está).
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = midiToHz(n.midi);
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 1700;
        const g = env(at, 0.16, dur * 1.4);
        o.connect(f).connect(g);
        panTo(g, 0.45, musicBus);
        o.start(at);
        o.stop(at + dur * 1.4 + 0.05);
        break;
      }
      case 'bell': {
        const f = midiToHz(n.midi);
        tone('sine', f, at, 0.22, 1.4, musicBus, 0.1);
        tone('sine', f * 2.76, at, 0.06, 0.5, musicBus, 0.1);
        break;
      }
    }
  };

  // ── El reloj de la música: lo lleva main ──
  let currentMood: Mood = 'main';
  let step = 0;
  let nextTime = ctx.currentTime + 0.1;
  let cuts = 0;
  let timer = 0;
  if (drum) {
    const bar = drumBar(ctx.sampleRate);
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, bar.length, ctx.sampleRate);
    src.buffer.copyToChannel(bar, 0);
    src.loop = true;
    const loud = ctx.createGain();
    loud.gain.value = 1.5; // he is alone for a while, and he has to be heard
    src.connect(loud).connect(musicBus);
    src.start(nextTime);
  }
  const schedule = () => {
    if (ctx.state === 'running') {
      if (nextTime < ctx.currentTime) {
        cuts++;
        const missed = drum ? stepsMissed(nextTime, ctx.currentTime) : 0;
        step += missed;
        nextTime = resume(nextTime + missed * STEP_S, ctx.currentTime);
      }
      while (nextTime < ctx.currentTime + LOOKAHEAD_S) {
        for (const n of notesAt(step, currentMood)) play(n, nextTime);
        step++;
        nextTime += STEP_S;
      }
    }
    timer = window.setTimeout(schedule, TICK_MS);
  };
  schedule();

  // ── Efectos ──
  const sfx = (c: AudioCue) => {
    const t = ctx.currentTime + 0.005;
    switch (c.kind) {
      case 'hit': {
        // Golpe: un bombo que baja y un poco de polvo.
        const f = Math.min(c.force, 1);
        tone('sine', 150, t, 0.25 + f * 0.6, 0.18 + f * 0.2, sfxBus, 0, 45);
        hiss(t, 0.05 + f * 0.25, 0.12 + f * 0.15, 'lowpass', 900);
        break;
      }
      case 'poke':
        if (c.who === 'worker') {
          // Bip-bop de máquina.
          tone('square', 988, t, 0.12, 0.07, sfxBus, 0.4);
          tone('square', 740, t + 0.08, 0.12, 0.09, sfxBus, 0.4);
        } else if (c.angry) {
          tone('sawtooth', 160, t, 0.18, 0.22, sfxBus, -0.3, 110);
        } else {
          // Boing de gelatina.
          const o = tone('sine', 260, t, 0.45, 0.32, sfxBus, -0.3);
          o.frequency.exponentialRampToValueAtTime(620, t + 0.07);
          o.frequency.exponentialRampToValueAtTime(380, t + 0.3);
        }
        break;
      case 'twinkle':
        tone('sine', 1760, t, 0.12, 0.25, sfxBus, 0.2);
        tone('sine', 2637, t + 0.05, 0.08, 0.25, sfxBus, 0.2);
        break;
      case 'lamp':
        tone('sine', 1320, t, 0.22, 0.9, sfxBus);
        tone('sine', 3560, t, 0.06, 0.3, sfxBus);
        break;
      case 'lift':
        tone('sine', 380, t, 0.25, 0.42, sfxBus, -0.3, 900);
        break;
      case 'take':
        // One note per touch that waited, going up: he gets to them in order.
        tone('triangle', midiToHz(72 + UP[Math.min(c.n, UP.length - 1)]), t, 0.22, 0.16, sfxBus);
        break;
      case 'fall':
        // Silbido de caída de dibujo animado.
        tone('sine', 1500, t, 0.18, 0.42, sfxBus, -0.2, 320);
        break;
      case 'ice':
        // The ice of the page breaks: a crack, and the pieces.
        hiss(t, 0.32, 0.18, 'highpass', 3000);
        [2093, 2637, 3520].forEach((f, i) =>
          tone('sine', f, t + 0.05 + i * 0.06, 0.09, 0.22, sfxBus, 0.3),
        );
        break;
      case 'knock':
        for (const at of [t, t + 0.16]) tone('triangle', 210, at, 0.5, 0.07, sfxBus, 0.5, 130);
        break;
      case 'door':
        tone('sawtooth', 170, t, 0.07, 0.35, sfxBus, 0.6, 240);
        break;
      case 'catch':
        tone('triangle', 784, t, 0.25, 0.12, sfxBus, 0.3);
        tone('triangle', 988, t + 0.07, 0.25, 0.18, sfxBus, 0.3);
        break;
      case 'deliver':
        [84, 88, 91, 96].forEach((m, i) =>
          tone('sine', midiToHz(m), t + i * 0.07, 0.2, 0.35, sfxBus, 0.2),
        );
        break;
      case 'fumble':
        [55, 54, 53].forEach((m, i) =>
          tone('sawtooth', midiToHz(m), t + i * 0.22, 0.1, 0.2, sfxBus, 0.3),
        );
        break;
      case 'snip':
        // Two blades that meet.
        hiss(t, 0.16, 0.05, 'highpass', 4200);
        tone('triangle', 2300, t + 0.02, 0.06, 0.05, sfxBus, -0.1, 1500);
        break;
      case 'clank':
        for (const f of [1240, 1870]) tone('square', f, t, 0.07, 0.22, sfxBus, -0.1);
        break;
      case 'piece':
        // As many as he makes: how often he stops can be heard.
        tone('sine', 620, t, 0.09, 0.05, sfxBus, -0.2, 420);
        break;
      case 'cheer':
        hiss(t, 0.15, 0.4, 'highpass', 5000);
        break;
      case 'hatch':
        // The lid creaks and falls back, and somebody pops out.
        tone('sawtooth', 130, t, 0.08, 0.26, sfxBus, 0.15, 210);
        tone('triangle', 190, t + 0.24, 0.4, 0.09, sfxBus, 0.15, 110);
        tone('sine', 330, t + 0.3, 0.26, 0.2, sfxBus, 0.15, 740);
        break;
      case 'choose':
        tone('sine', 520, t, 0.2, 0.09, sfxBus, 0, 900);
        break;
      case 'win':
        // Fanfarria: arpegio que sube y un acorde que queda.
        [72, 76, 79, 84].forEach((m, i) =>
          tone('square', midiToHz(m), t + i * 0.09, 0.08, 0.16, sfxBus),
        );
        for (const m of [72, 76, 79, 84])
          tone('triangle', midiToHz(m), t + 0.36, 0.14, 1.1, sfxBus);
        break;
    }
  };

  return {
    mood(mood) {
      currentMood = mood;
    },
    cue(c) {
      if (!isMuted && ctx.state === 'running') sfx(c);
    },
    setMuted(m) {
      isMuted = m;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(m ? 0 : 0.7, now, 0.05);
      if (!m && !held) wake();
    },
    cuts: () => (isMuted || ctx.state !== 'running' ? null : cuts),
    hold(on) {
      held = on;
      if (on) void ctx.suspend();
      else if (!isMuted) wake();
    },
    destroy() {
      clearTimeout(timer);
      removeEventListener('pointerdown', unlock, true);
      removeEventListener('keydown', unlock, true);
      void ctx.close();
    },
  };
}
