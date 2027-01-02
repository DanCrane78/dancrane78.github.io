// canonical session model. the single source of truth for save/open and every daw writer (DAW-01).
// musical fields are validated; unknown fields at every level are preserved so newer files survive older builds.
export const SESSION_VERSION = 1;
export function newSession(over = {}) {
  return { inkseamSession: SESSION_VERSION, name: 'untitled', tempo: 120, timeSignature: [4, 4], key: { root: 'a', scale: 'minor', confidence: 0 },
    beat: null, tracks: [], markers: [], ...over };
}
export function newTrack(over = {}) { return { id: 'part-1', instrument: 'tear', kind: 'midi+audio', bars: 1, clips: [], ...over }; }
export function newClip(over = {}) { return { startBar: 0, bars: 1, notes: [], audio: null, ...over }; }
export function validateSession(s) {
  const errs = [];
  if (!s || s.inkseamSession !== SESSION_VERSION) errs.push('bad version');
  if (!(s.tempo >= 20 && s.tempo <= 400)) errs.push('tempo out of range');
  if (!Array.isArray(s.timeSignature) || s.timeSignature.length !== 2) errs.push('time signature');
  if (!Array.isArray(s.tracks)) errs.push('tracks');
  for (const t of s.tracks || []) for (const c of t.clips || []) for (const n of c.notes || []) {
    if (!(n.note >= 0 && n.note <= 127)) errs.push('note range'); if (!(n.startBeat >= 0 && n.beats > 0)) errs.push('note timing');
  }
  return errs;
}
// modules that own extra session state (the effects rack) register a getter here; serialise adds it unless the caller set the field.
export const sessionExtras = {};
export const serialise = (s) => { const x = {}; for (const [k, f] of Object.entries(sessionExtras)) if (s[k] === undefined) x[k] = f(); return JSON.stringify({ ...s, ...x }, null, 1); };
export function parse(text) { const s = JSON.parse(text); const e = validateSession(s); if (e.length) throw new Error('invalid session: ' + e.join(', ')); return s; }
// never a silent overwrite: callers get a fresh unique name when the target exists.
export function uniqueName(name, existing) { if (!existing.includes(name)) return name; let i = 2; while (existing.includes(`${name} ${i}`)) i++; return `${name} ${i}`; }
