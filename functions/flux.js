/* sleeve.'s flux route, for the cloudflare pages copy of this site only (github pages can't run it, and sleeve. says so there).
   a browser can't call cloudflare's image api itself, so the picture request passes through here with the artist's own key.
   the account id and token are used for that one request and never stored, logged or sent back. */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const no = error => json({ ok: false, image: null, error });

export const onRequestGet = () => json({ flux: 1 });
export async function onRequestPost({ request }) {
  const from = request.headers.get('origin');
  if (from && from !== new URL(request.url).origin) return json({ ok: false, image: null, error: 'not from here.' }, 403);
  const a = await request.json().catch(() => null), str = v => typeof v === 'string' ? v.trim() : '';
  if (!a) return no('that request could not be read. try again.');
  const accountId = str(a.accountId), token = str(a.token), prompt = str(a.prompt), steps = Math.min(8, Math.max(1, Math.round(Number(a.steps)) || 4)), seed = Math.min(2147483647, Math.max(0, Math.round(Number(a.seed)) || 0));
  if (!/^[a-zA-Z0-9]{16,64}$/.test(accountId)) return no('that account id does not look right. copy it again from your cloudflare dashboard.');
  if (!/^[\x21-\x7e]{10,256}$/.test(token)) return no('that token does not look right. copy it again from your cloudflare dashboard.');
  if (!prompt || prompt.length > 2048) return no('the prompt is empty or too long.');
  let res;
  try {
    res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, steps, seed }), signal: AbortSignal.timeout(120000) });
  } catch (e) { return no('could not reach cloudflare. check your connection and try again.') }
  const r = await res.json().catch(() => null), image = r && r.result && r.result.image;
  if (res.ok && typeof image === 'string' && image.length > 100 && image.length < 30000000 && /^[A-Za-z0-9+/=\s]+$/.test(image)) return json({ ok: true, image, error: null });
  const detail = String((r && r.errors && r.errors[0] && r.errors[0].message) || '').slice(0, 200);
  if (res.status === 401 || res.status === 403) return no('cloudflare refused the key. check the account id and token, and that the token can use workers ai.');
  if (res.status === 429 || /neuron|quota|limit/i.test(detail)) return no("today's free cloudflare allowance looks used up. it resets at midnight utc. your own image still works.");
  return no(detail ? `cloudflare said: ${detail}` : `cloudflare answered ${res.status}. try again, or copy the prompt and run it in your dashboard.`);
}
