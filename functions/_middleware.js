/* the password on the cloudflare pages copy, for evaluators. github pages never runs this.
   set the secret STITCH_PASSWORD (12 letters or more) on the pages project. until it is set, nothing opens. changing it signs everyone out. */
const enc = new TextEncoder(), DAYS = 60;
const mac = async (key, text) => { const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('') };
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 };
const HEAD = { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'same-origin' };
const page = (say, form, status) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>stitch song. beta.</title><style>body{margin:0;background:#e8e2d8;color:#231a15;font:20px/1.4 Jost,Futura,"Century Gothic",system-ui,sans-serif;padding:12vh 7%}main{max-width:26rem}h1{font-size:34px;font-weight:500;margin:0 0 8px}label{display:block;margin:24px 0 6px}input,button{font:inherit;width:100%;box-sizing:border-box;min-height:52px;padding:8px 14px;border:1px solid #231a15;border-radius:0;background:#e8e2d8;color:#231a15}button{margin-top:12px;background:#8a5240;border-color:#8a5240;color:#e8e2d8}:focus-visible{outline:3px solid #8a5240;outline-offset:3px}</style><main><h1>stitch song. beta.</h1><p role="status">${say}</p>${form ? '<form method="post" action="/enter"><label for="p">password. it came in your email.</label><input id="p" name="p" type="password" autocomplete="current-password" required><button>open.</button></form>' : ''}</main></html>`, { status, headers: HEAD });

export async function onRequest({ request, env, next }) {
  const pass = String((env && env.STITCH_PASSWORD) || ''), url = new URL(request.url);
  if (pass.length < 12) return page('not open yet.', false, 503);
  const good = await mac(pass, 'stitch song evaluators');
  if (url.pathname === '/enter') {
    if (request.method !== 'POST') return Response.redirect(url.origin + '/stitch/', 303);
    const typed = String((await request.formData().catch(() => new FormData())).get('p') || '').trim();
    if (!same(await mac(typed || '-', 'stitch song evaluators'), good)) { await new Promise(r => setTimeout(r, 800)); return page('that password isn’t right. try again.', true, 401) }
    return new Response(null, { status: 303, headers: { location: '/stitch/', 'cache-control': 'no-store', 'set-cookie': `stitch=${good}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` } });
  }
  const has = ((request.headers.get('cookie') || '').match(/(?:^|;\s*)stitch=([0-9a-f]{64})/) || [])[1] || '';
  if (!same(has, good)) return page('for the people trying it out.', true, 401);
  if (url.pathname === '/') return Response.redirect(url.origin + '/stitch/', 302);
  const res = await next(), out = new Response(res.body, res); out.headers.set('x-robots-tag', 'noindex'); return out;
}
