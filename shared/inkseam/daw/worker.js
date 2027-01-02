// runs an export off the page, so playing never stutters and cancel is instant.
import { buildBundle } from './bundle.mjs';
onmessage = async ({ data: job }) => { try { const r = await buildBundle(job, { onStep: (done, total, text) => postMessage({ t: 'step', done, total, text }), dictionary: async () => (await fetch(new URL('./aaf-dictionary.json', import.meta.url))).json() }); postMessage({ t: 'done', name: r.name, blob: new Blob(r.parts, { type: 'application/zip' }), manifest: r.manifest }); } catch (e) { postMessage({ t: 'fail', message: e.message }); } };
