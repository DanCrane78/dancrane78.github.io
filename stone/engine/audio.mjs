import { rackInput } from '../../shared/inkseam/rack.mjs';
// realtime side: the worklet runs the very same Stone class that the export renders.
export async function createEngine(ctx, moduleUrl = new URL('./worklet.js', import.meta.url)) {
  await ctx.audioWorklet.addModule(moduleUrl); const node = new AudioWorkletNode(ctx, 'stone-voice', { numberOfInputs: 0, outputChannelCount: [2] });
  const out = ctx.createGain(); out.gain.value = 0.9; let level = 0, hits = 0; node.port.onmessage = ({ data }) => { level = data.level; hits = data.hits; }; node.connect(out); out.connect(rackInput(ctx));
  return { node, get level() { return level; }, get hits() { return hits; }, on: (note, o = {}) => node.port.postMessage({ t: 'on', note, velocity: o.velocity ?? 100 }), at: (note, velocity, time) => node.port.postMessage({ t: 'at', note, velocity, time }), clear: () => node.port.postMessage({ t: 'clear' }), off: (note) => node.port.postMessage({ t: 'off', note }), alloff: () => node.port.postMessage({ t: 'alloff' }), params: (p) => node.port.postMessage({ t: 'params', p }), guests: (list) => node.port.postMessage({ t: 'guests', list }), brush: (b) => node.port.postMessage({ t: 'brush', b }), clearBrushes: () => node.port.postMessage({ t: 'clearBrushes' }) };
}
