// route inventory. verified on main 1 jan 2027: no paper/tear/timber/forest/choir folders; paper is external.
module.exports = {
  PAPER_LIVE: process.env.PAPER_URL || 'https://paper-synth.dan-85a.workers.dev', PAPER_BASE_VERSION: '0.33.0',
  LOCAL_ROUTES: ['/beta/', '/bass/'],               // existing, smoke only
  INSTRUMENT_ROUTES: { tear: '/tear/', choir: '/choir/', paper: '/paper/', timber: '/timber/', forest: '/forest/', thread: '/thread/', steps: '/steps/', turbulence: '/turbulence/', stone: '/stone/', hollow: '/hollow/', scissors: '/scissors/' },            // added by the chunk that builds them; parity runs only on routes that exist
};
