// shared panel slots (PAR-11): names, order, defaults and true-bypass contract for effects, utility and bus panels. dsp for each lands in its own slice.
export const PANELS = {
  effects: ['shift', 'diffuse', 'space', 'chaos'],
  utility: ['tiles', 'magnet', 'throat', 'place'],
  bus: ['bloom', 'pocket', 'peel', 'unmix'],
};
export const MACRO_DEFAULT = { amount: 0, mix: 0, bypass: true }; // every slot starts bypassed, amount 0
export const defaultPanelState = () => Object.fromEntries(Object.entries(PANELS).map(([g, names]) => [g, names.map((name) => ({ name, ...MACRO_DEFAULT }))]));
// true bypass: a bypassed slot routes input straight to output, no node in the path.
export const routeFor = (slot) => (slot.bypass || slot.amount === 0 ? 'bypass' : 'process');
export function setSlot(state, group, name, patch) { const s = state[group]?.find((x) => x.name === name); if (!s) throw new Error(`no slot ${group}/${name}`); Object.assign(s, patch); return state; }
