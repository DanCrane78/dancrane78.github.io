import { rackInput } from '../../shared/inkseam/rack.mjs';
// realtime side: the worklet runs the very same TearVoice that the export renders.
export async function createEngine(ctx, moduleUrl = new URL('./worklet.js', import.meta.url)) {
  await ctx.audioWorklet.addModule(moduleUrl); const node = new AudioWorkletNode(ctx, 'tear-voice', { numberOfInputs: 0, outputChannelCount: [2] });
  const out = ctx.createGain(); out.gain.value = 0.9; const an = ctx.createAnalyser(); an.fftSize = 1024; let level = 0; node.port.onmessage = ({ data }) => { level = data.level; };
  node.connect(out); out.connect(an); out.connect(rackInput(ctx));
  return { node, analyser: an, get level() { return level; }, on: (note, o = {}) => node.port.postMessage({ t: 'on', note, accent: !!o.accent, slide: !!o.slide }), off: () => node.port.postMessage({ t: 'off' }), params: (p) => node.port.postMessage({ t: 'params', p }) };
}
