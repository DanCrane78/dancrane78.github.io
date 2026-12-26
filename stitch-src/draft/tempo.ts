/* Tempo estimation from a decoded instrumental, entirely on device.
   Builds an onset envelope (energy + transient emphasis), then
   autocorrelates it over the plausible beat-period range. The phase of
   the winning period against the envelope gives a first-beat estimate.
   It is a guess with a confidence, never a certainty: the caller shows
   it plainly and lets the writer confirm, halve, double or tap instead. */

export type TempoEstimate = {
  bpm: number;
  /** 0..1, how much to trust the estimate. */
  confidence: number;
  /** Seconds into the track where the beat grid starts. */
  firstBeat: number;
};

type DecodedAudio = {
  sampleRate: number;
  duration: number;
  numberOfChannels: number;
  getChannelData: (channel: number) => Float32Array;
};

const MIN_BPM = 40;
const MAX_BPM = 200;
const MAX_SECONDS = 90;

const BAR = 1; // how much a repeating bar counts
export function estimateTempo(buffer: DecodedAudio): TempoEstimate | null {
  const sampleRate = buffer.sampleRate;
  if (!sampleRate || buffer.duration < 4) return null;

  const channels: Float32Array[] = [];
  for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++) {
    channels.push(buffer.getChannelData(c));
  }
  if (channels.length === 0) return null;

  const totalSamples = Math.min(
    channels[0]?.length ?? 0,
    Math.floor(sampleRate * MAX_SECONDS),
  );
  if (totalSamples < sampleRate * 4) return null;

  /* Onset envelope at ~5ms hops. Level mixes plain energy with the
     energy of the sample-to-sample difference, which emphasises drum
     transients and hats over sustained bass and pads. */
  const hop = Math.max(64, Math.round(sampleRate * 0.005));
  const hopSeconds = hop / sampleRate;
  const frames = Math.floor(totalSamples / hop);
  const onset = new Float32Array(frames);
  const energyLevels = new Float32Array(frames);
  const energy = new Float32Array(frames), change = new Float32Array(frames);
  let maxLevel = 0;
  for (let f = 0; f < frames; f++) {
    const from = f * hop;
    const to = Math.min(totalSamples, from + hop);
    let sumSq = 0;
    let sumDiffSq = 0;
    let count = 0;
    for (const channel of channels) {
      let prevSample = from > 0 ? (channel[from - 1] ?? 0) : 0;
      for (let i = from; i < to; i++) {
        const sample = channel[i] ?? 0;
        sumSq += sample * sample;
        const diff = sample - prevSample;
        sumDiffSq += diff * diff;
        prevSample = sample;
        count += 1;
      }
    }
    if (count === 0) continue;
    energyLevels[f] = Math.sqrt(sumSq / count);
    energy[f] = sumSq / count;
    change[f] = sumDiffSq / count;
  }
  /* The level is read over 25 ms, longer than one swing of a low bass
     note. Read hop by hop, a held bass note looks like a drum roll. */
  const W = 5, level = new Float32Array(frames);
  let e = 0, d = 0;
  for (let f = 0; f < frames; f++) {
    e += (energy[f] ?? 0) - (energy[f - W] ?? 0);
    d += (change[f] ?? 0) - (change[f - W] ?? 0);
    level[f] = Math.sqrt(Math.max(0, e) / W) + 1.5 * Math.sqrt(Math.max(0, d) / W);
    maxLevel = Math.max(maxLevel, level[f] ?? 0);
  }
  const FLOOR = Math.max(0.0001, maxLevel * 0.02);
  for (let f = W; f < frames; f++) onset[f] = Math.max(0, Math.log((level[f] ?? 0) + FLOOR) - Math.log((level[f - W] ?? 0) + FLOOR) - 0.05);
  if (maxLevel < 0.003) return null; // effectively silent

  /* Light smoothing so a transient split across hops still lines up,
     and clip freak peaks (one crash) so they cannot run the show. */
  const sorted = Float32Array.from(onset).sort();
  const cap = Math.max(0.05, (sorted[Math.floor(sorted.length * 0.95)] ?? 0) * 1.5);
  const envelope = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const a = Math.min(cap, onset[Math.max(0, i - 1)] ?? 0);
    const b = Math.min(cap, onset[i] ?? 0);
    const c = Math.min(cap, onset[Math.min(frames - 1, i + 1)] ?? 0);
    envelope[i] = 0.25 * a + 0.5 * b + 0.25 * c;
  }
  let mean = 0;
  for (let i = 0; i < frames; i++) mean += envelope[i] ?? 0;
  mean /= frames;
  for (let i = 0; i < frames; i++) envelope[i] = (envelope[i] ?? 0) - mean;

  /* Normalised autocorrelation for every lag we might need, including
     double and four-times lags for the checks below. */
  const minLag = Math.max(8, Math.floor(60 / (MAX_BPM * hopSeconds)));
  const maxLag = Math.ceil(60 / (MIN_BPM * hopSeconds));
  const acMaxLag = Math.min(frames - 1, maxLag * 4 + 4);
  const ac = new Float32Array(acMaxLag + 1);
  for (let lag = minLag; lag <= acMaxLag; lag++) {
    let dot = 0;
    let energyA = 0;
    let energyB = 0;
    const n = frames - lag;
    for (let i = 0; i < n; i++) {
      const a = envelope[i] ?? 0;
      const b = envelope[i + lag] ?? 0;
      dot += a * b;
      energyA += a * a;
      energyB += b * b;
    }
    const denom = Math.sqrt(energyA * energyB);
    ac[lag] = denom > 0 ? dot / denom : 0;
  }

  /* Score each candidate period: its own correlation, a bonus when the
     double period also lines up (that is what a real beat does), and a
     mild prior favouring the tempos songs usually sit at. The prior is
     what usually settles half-time versus double-time. */
  const score = new Float32Array(maxLag + 1);
  let bestLag = -1;
  let bestScore = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpm = 60 / (lag * hopSeconds);
    const octavesFrom110 = Math.log2(bpm / 110);
    const prior = Math.exp(-0.5 * (octavesFrom110 / 1.1) ** 2);
    const harmonic = lag * 2 <= acMaxLag ? (ac[lag * 2] ?? 0) : 0;
    // four beats make a bar, and bars repeat. a period one and a half
    // times the beat can fit a syncopated kick, but not the bar.
    const bar = lag * 4 <= acMaxLag ? Math.max(ac[lag * 4 - 1] ?? 0, ac[lag * 4] ?? 0, ac[lag * 4 + 1] ?? 0) : 0;
    score[lag] = ((ac[lag] ?? 0) + 0.35 * Math.max(0, harmonic) + BAR * Math.max(0, bar)) * prior;
    if ((score[lag] ?? 0) > bestScore) {
      bestScore = score[lag] ?? 0;
      bestLag = lag;
    }
  }
  if (bestLag < 0) return null;

  /* Parabolic refinement so the answer is not stuck on hop steps. */
  let refinedLag = bestLag;
  const sPrev = score[bestLag - 1] ?? bestScore;
  const sNext = score[bestLag + 1] ?? bestScore;
  const curve = sPrev - 2 * bestScore + sNext;
  if (curve < 0) {
    const delta = (0.5 * (sPrev - sNext)) / curve;
    if (Number.isFinite(delta)) refinedLag = bestLag + Math.max(-1, Math.min(1, delta));
  }
  /* Produced instrumentals sit on a whole bpm, so settle on the best
     whole number near the peak rather than a hop-quantised fraction. */
  const acAt = (lag: number): number => {
    const lo = Math.floor(lag);
    const frac = lag - lo;
    return (ac[lo] ?? 0) * (1 - frac) + (ac[lo + 1] ?? 0) * frac;
  };
  const roughBpm = 60 / (refinedLag * hopSeconds);
  let bpm = Math.round(roughBpm);
  let bestIntegerScore = -Infinity;
  for (let candidate = Math.max(MIN_BPM, bpm - 3); candidate <= bpm + 3; candidate++) {
    const lag = 60 / (candidate * hopSeconds);
    const octaves = Math.log2(candidate / 110);
    const prior = Math.exp(-0.5 * (octaves / 1.1) ** 2);
    const value = (acAt(lag) + 0.35 * Math.max(0, acAt(lag * 2)) + BAR * Math.max(0, acAt(lag * 4))) * prior;
    if (value > bestIntegerScore) {
      bestIntegerScore = value;
      bpm = candidate;
    }
  }
  if (bpm < MIN_BPM || bpm > 240) return null;
  const periodSeconds = 60 / bpm;

  /* Confidence: raw correlation at the winner plus its margin over the
     best unrelated candidate (neighbours and half/double excluded). */
  let secondScore = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const ratio = lag / bestLag;
    const related =
      Math.abs(ratio - 1) < 0.06 ||
      Math.abs(ratio - 0.5) < 0.03 ||
      Math.abs(ratio - 2) < 0.12;
    if (!related) secondScore = Math.max(secondScore, score[lag] ?? 0);
  }
  const margin = bestScore > 0 ? Math.max(0, (bestScore - secondScore) / bestScore) : 0;
  const rawAc = Math.max(0, ac[bestLag] ?? 0);
  const confidence = Math.max(
    0.05,
    Math.min(0.97, 0.1 + 0.62 * rawAc + 0.45 * margin),
  );

  /* First beat: fold the envelope onto one beat period and take the
     phase where the onsets pile up. This lands on the beat grid; which
     beat is bar one is still the writer's call, hence the nudge. */
  const bins = Math.max(8, Math.round(periodSeconds / hopSeconds));
  const folded = new Float32Array(bins);
  /* Phase from plain energy onsets, not the transient envelope: hats
     live on the offbeat and would pull the grid half a beat over. */
  const phaseFrames = Math.min(frames, Math.floor(12 / hopSeconds));
  let prevEnergy = 0.0001;
  for (let i = 0; i < phaseFrames; i++) {
    const energy = energyLevels[i] ?? 0;
    const rise = Math.log(energy + 0.0001) - Math.log(prevEnergy + 0.0001);
    prevEnergy = energy;
    const value = Math.sqrt(Math.max(0, Math.min(1.5, rise)));
    if (value <= 0) continue;
    const phase = (i * hopSeconds) % periodSeconds;
    const bin = Math.min(bins - 1, Math.floor(phase / hopSeconds));
    folded[bin] = (folded[bin] ?? 0) + value;
  }
  let bestBin = 0;
  let bestBinScore = -Infinity;
  for (let bin = 0; bin < bins; bin++) {
    let total = 0;
    for (let k = -2; k <= 2; k++) {
      const weight = 3 - Math.abs(k);
      total += weight * (folded[(bin + k + bins) % bins] ?? 0);
    }
    if (total > bestBinScore) {
      bestBinScore = total;
      bestBin = bin;
    }
  }
  const firstBeat = Math.max(0, (bestBin + 0.5) * hopSeconds);

  return { bpm, confidence, firstBeat };
}
