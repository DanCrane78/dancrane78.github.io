// midi in, one shared implementation. notes in, velocity, channel pressure and pitch bend, per channel so an mpe controller's notes sound separately.
// it only calls what the instrument hands it, so it plays the same way everywhere. no midi device or no permission is a plain line, never an error page.
export async function mountMidiIn({ noteOn, noteOff, pressure, bend, say = () => {}, access } = {}) {
  const req = access || (navigator.requestMIDIAccess ? () => navigator.requestMIDIAccess() : null);
  if (!req) { say('midi in is not available in this browser.'); return null; }
  let ma; try { ma = await req(); } catch { say('midi in was not allowed.'); return null; }
  const held = new Map(); // channel+note -> note
  const handle = ({ data }) => { const [st, a = 0, b = 0] = data, cmd = st & 0xf0, ch = st & 15;
    if (cmd === 0x90 && b > 0) { held.set(ch * 128 + a, a); noteOn?.(a, b, ch); } else if (cmd === 0x80 || cmd === 0x90) { held.delete(ch * 128 + a); noteOff?.(a, ch); }
    else if (cmd === 0xd0) pressure?.(a / 127, ch); else if (cmd === 0xe0) bend?.(((b << 7 | a) - 8192) / 8192, ch); };
  const hook = () => { let n = 0; for (const i of ma.inputs.values()) { i.onmidimessage = handle; n++; } say(n ? `midi in. ${n} device${n > 1 ? 's' : ''}.` : 'midi in. no device plugged in.'); };
  hook(); ma.onstatechange = hook; return { handle, held };
}
