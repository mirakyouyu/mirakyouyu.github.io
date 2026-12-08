// 効果音。いまは Web Audio の合成音(仮)。後で play(name) の中身を音声ファイルに差し替える。
let ctx = null;
let enabled = true;

export function setEnabled(v) { enabled = v; }
export function unlock() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume(); // iOS は復帰後 'interrupted' になる
  } catch (e) { /* 音なしで続行 */ }
}

function tone({ freq = 440, to = null, dur = 0.1, type = 'sine', gain = 0.2, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}

function noise({ dur = 0.08, gain = 0.3, freq = 1200, delay = 0, q = 1 }) {
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(ctx.destination); src.start(t);
}

const SOUNDS = {
  tap: () => tone({ freq: 660, dur: 0.05, gain: 0.08 }),
  cast: () => { noise({ dur: 0.25, freq: 700, gain: 0.25 }); tone({ freq: 300, to: 120, dur: 0.3, gain: 0.08 }); },
  reel: () => { for (let i = 0; i < 6; i++) noise({ dur: 0.03, freq: 3000, gain: 0.12, delay: i * 0.04 }); },
  escape: () => tone({ freq: 400, to: 180, dur: 0.4, type: 'triangle', gain: 0.12 }),
  catch1: () => { tone({ freq: 523, dur: 0.12, gain: 0.12 }); tone({ freq: 784, dur: 0.18, gain: 0.12, delay: 0.1 }); },
  catch_rare: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, dur: 0.25, type: 'triangle', gain: 0.12, delay: i * 0.08 })),
  sell: () => { tone({ freq: 1200, dur: 0.06, type: 'square', gain: 0.05 }); tone({ freq: 1800, dur: 0.12, type: 'square', gain: 0.05, delay: 0.06 }); },
  buy: () => [660, 880, 1100].forEach((f, i) => tone({ freq: f, dur: 0.12, type: 'square', gain: 0.05, delay: i * 0.07 })),
  upgrade: () => { [523, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.14, type: 'triangle', gain: 0.12, delay: i * 0.07 })); noise({ dur: 0.2, freq: 4000, gain: 0.06, delay: 0.2 }); },
  levelup: () => [392, 523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.2, type: 'triangle', gain: 0.12, delay: i * 0.09 })),
  unlock_spot: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.26, type: 'triangle', gain: 0.12, delay: i * 0.1 })); tone({ freq: 1568, dur: 0.5, gain: 0.06, delay: 0.55 }); },
};

export function play(name) {
  if (!enabled || !ctx) return;
  try { SOUNDS[name]?.(); } catch (e) { /* 無視 */ }
}
