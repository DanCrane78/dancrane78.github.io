// paper pilot presets: the live paper's 12 material names, with pilot-voice settings of my own (cutoff, detune, attack, release). not the live 0.33.0 presets.
export const MATERIALS = ['paper', 'linen', 'timber', 'slate', 'brick', 'concrete', 'steel', 'copper', 'marble', 'gravel', 'sand', 'clay'];
export const PRESETS = MATERIALS.map((name, i) => ({ name, params: { cutoff: 500 + i * 260, detune: 0.002 + (i % 4) * 0.002, attack: 0.01 + (i % 3) * 0.03, release: 0.15 + (i % 5) * 0.08 } }));
