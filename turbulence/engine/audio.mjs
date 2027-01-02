import { rackInput } from '../../shared/inkseam/rack.mjs';
// realtime side: the worklet runs the very same Steps class that the export renders.
export async function createEngine(ctx, moduleUrl = new URL('./worklet.js', import.meta.url)) {
  await ctx.audioWorklet.addModule(moduleUrl); const node = new AudioWorkletNode(ctx, 'turbulence-voice', { numberOfInputs: 0, outputChannelCount: [2] });
  const out = ctx.createGain(); out.gain.value = 0.9; let level = 0; node.port.onmessage = ({ data }) => { level = data.level; }; node.connect(out); out.connect(rackInput(ctx));
  return { node, get level() { return level; }, on: (note, o = {}) => node.port.postMessage({ t: 'on', note, velocity: o.velocity ?? 100 }), off: (note) => node.port.postMessage({ t: 'off', note }), alloff: () => node.port.postMessage({ t: 'alloff' }), params: (p) => node.port.postMessage({ t: 'params', p }) };
}
