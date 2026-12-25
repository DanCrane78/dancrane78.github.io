/* the one thing sleeve. can't do on the phone alone: a browser can't call cloudflare's image api itself.
   where this site has the small /flux route (functions/flux.js), the request passes through it with your own key.
   where it hasn't, the key never leaves the phone and sleeve. says to copy the prompt instead. */
type Flux = { ok: boolean; image: string | null; error: string | null };
const none = "flux can't run from this address yet, and your key hasn't left this phone. copy the prompt, run it in your cloudflare dashboard, then import the picture.";

export const api = {
  async fluxGenerate(args: { accountId: string; token: string; prompt: string; steps: number; seed: number }): Promise<Flux> {
    if (!navigator.onLine) return { ok: false, image: null, error: "there's no signal. your own image still works." };
    const there = await fetch("/flux", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!there || there.flux !== 1) return { ok: false, image: null, error: none };
    const r = await fetch("/flux", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(130_000) });
    return (await r.json()) as Flux;
  },
};
