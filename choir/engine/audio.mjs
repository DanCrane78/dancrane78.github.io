import { rackInput } from '../../shared/inkseam/rack.mjs';
// realtime side: worklet voice -> shared limiter settings (recording.mjs LIMITER) -> out. the analyser taps after the limiter so tests hear what the listener hears.
import { LIMITER } from '../../shared/inkseam/recording.mjs';
export async function createEngine(ctx, moduleUrl = new URL('./worklet.js', import.meta.url)) {
  await ctx.audioWorklet.addModule(moduleUrl); const node = new AudioWorkletNode(ctx, 'choir-voice', { numberOfInputs: 0, outputChannelCount: [2] });
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = LIMITER.thresholdDb; lim.ratio.value = Math.min(20, LIMITER.ratio); lim.attack.value = LIMITER.attack; lim.release.value = LIMITER.release; lim.knee.value = 0;
  const out = ctx.createGain(); out.gain.value = 0.9; const an = ctx.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = 0; let sampled = false, level = 0, held = [], clampedNote = null;
  node.port.onmessage = ({ data }) => { if (data.level != null) { level = data.level; held = data.held || []; } if ('clamped' in data) clampedNote = data.clamped; if ('sample' in data) sampled = data.sample; };
  node.connect(lim); lim.connect(out); out.connect(an); out.connect(rackInput(ctx));
  const bandDb = (lo, hi) => { const a = new Float32Array(an.frequencyBinCount); an.getFloatFrequencyData(a); const hz = ctx.sampleRate / an.fftSize; let e = 0; for (let i = Math.ceil(lo / hz); i <= Math.floor(hi / hz) && i < a.length; i++) e += 10 ** (a[i] / 10); return 10 * Math.log10(e + 1e-20); };
  return { node, analyser: an, bandDb, get level() { return level; }, get held() { return held; }, get sampled() { return sampled; }, get clampedNote() { return clampedNote; },
    on: (note) => node.port.postMessage({ t: 'on', note }), off: (note) => node.port.postMessage({ t: 'off', note }), params: (p) => node.port.postMessage({ t: 'params', p }), sample: (buf, srcSr, root, over = false) => node.port.postMessage({ t: 'sample', buf, srcSr, root, over }) };
}
