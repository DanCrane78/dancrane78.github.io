import { renderLoop } from './render.mjs'; import { measure } from './mix.mjs';
onmessage = async ({ data: m }) => { try { const loop = await renderLoop(m.id, m.part, m.spine, m.sr); if (m.listen) loop.heard = measure(loop, m.sr); postMessage({ n: m.n, loop }, loop.channels.map((c) => c.buffer)); } catch (e) { postMessage({ n: m.n, error: String(e?.message || e) }); } };
