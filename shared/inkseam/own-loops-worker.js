// plays the suite's own loops in, off the page.
import { renderPart } from './own-loops.mjs';
onmessage = async ({ data: { id, set, part, o } }) => { try { const p = await renderPart(set, part, o); postMessage({ id, ok: true, part: p }, p.channels.map((c) => c.buffer)); } catch (e) { postMessage({ id, ok: false, error: String(e?.message || e) }); } };
