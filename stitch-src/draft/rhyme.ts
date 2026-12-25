/* Rhyme and syllable help for tricky writing.
   Everything here runs on the phone: a word bank grouped by
   sound, and a spelling-to-sound key that decides what rhymes
   with what. English spelling lies often enough that the key
   carries a list of the usual suspects (love/move, heart/part,
   home/alone). It is a guide, not a judge: the writer's ear
   wins. No connection, no account, nothing leaves the device,
   so it merges into dep. with the rest of draft. */

export function countWord(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  let stem = w;
  // silent final e, but keep -le after a consonant ("table", "little")
  if (stem.endsWith("e") && !/[^aeiouy]le$/.test(stem)) stem = stem.slice(0, -1);
  const groups = stem.match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function syllablesInLine(line: string): number {
  return line
    .split(/\s+/)
    .filter(Boolean)
    .reduce((sum, word) => sum + countWord(word), 0);
}

export function cleanWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/'s$/, "")
    .replace(/n't$/, "nt")
    .replace(/[^a-z]/g, "");
}

export function wordsIn(line: string): string[] {
  return line
    .split(/\s+/)
    .map(cleanWord)
    .filter((word) => word.length > 0);
}

export function endWord(line: string): string {
  const words = wordsIn(line);
  return words[words.length - 1] ?? "";
}

/* Whole words whose spelling points at the wrong sound.
   The key is vowel-code + ending, e.g. "AYt" for late,
   "OHm" for home, "Uv" for love. */
const WORD_KEY: Record<string, string> = {
  love: "Uv", glove: "Uv", above: "Uv", dove: "Uv", shove: "Uv", of: "Uv",
  move: "OOv", prove: "OOv", groove: "OOv", improve: "OOv", remove: "OOv",
  approve: "OOv", behoove: "OOv",
  rove: "OHv", stove: "OHv", drove: "OHv", wove: "OHv", clove: "OHv", cove: "OHv",
  heart: "ARt", hearth: "ARth",
  earth: "ERth", breath: "Eth", death: "Eth", breathe: "EEth",
  said: "Ed", says: "Ez", again: "AYn", against: "AYnst",
  friend: "End", friends: "Endz",
  blood: "Ud", flood: "Ud",
  good: "UHd", wood: "UHd", stood: "UHd", could: "UHd", would: "UHd",
  should: "UHd", hood: "UHd", understood: "UHd",
  book: "UHk", look: "UHk", took: "UHk", shook: "UHk", cook: "UHk",
  hook: "UHk", foot: "UHt", wool: "UHl", pull: "UHl", full: "UHl",
  bull: "UHl", push: "UHsh", bush: "UHsh", put: "UHt",
  give: "Iv", forgive: "Iv", outlive: "Iv", olive: "Iv",
  have: "Av", gone: "On", done: "Un", one: "Un", none: "Un", son: "Un",
  won: "Un", ton: "Un", come: "Um", some: "Um", become: "Um", overcome: "Um",
  welcome: "Umkum", income: "Um", outcome: "Um",
  money: "Unee", honey: "Unee", monkey: "Ungkee", donkey: "Ongkee",
  mother: "Uther", brother: "Uther", another: "Uther", other: "Uther",
  cover: "Uver", lover: "Uver", discover: "Uver", recover: "Uver",
  tongue: "Ung", young: "Ung", among: "Ung", month: "Unth",
  nothing: "Uthing", something: "Uthing", dozen: "Uzn", cousin: "Uzn",
  double: "Ubel", trouble: "Ubel", country: "Untree", touch: "Uch",
  enough: "Uf", rough: "Uf", tough: "Uf", cough: "Of", though: "OH",
  through: "OO", thought: "AWt", bought: "AWt", brought: "AWt",
  caught: "AWt", taught: "AWt", sought: "AWt", fought: "AWt", ought: "AWt",
  height: "Yt", great: "AYt", straight: "AYt", eight: "AYt", weight: "AYt",
  head: "Ed", dead: "Ed", bread: "Ed", thread: "Ed", spread: "Ed",
  instead: "Ed", dread: "Ed", tread: "Ed", ahead: "Ed", lead: "EEd",
  read: "EEd", tear: "AIR", bear: "AIR", wear: "AIR", swear: "AIR",
  there: "AIR", where: "AIR", here: "EER",
  war: "OR", warm: "ORm", swarm: "ORm", ward: "ORd", warn: "ORn",
  quart: "ORt", quarter: "ORter",
  laugh: "ARf", laughter: "ARfter", aunt: "ARnt", dance: "ARns",
  chance: "ARns", romance: "ARns", advance: "ARns", plant: "ARnt",
  grant: "ARnt", chant: "ARnt", slant: "ARnt", branch: "ARnch",
  demand: "ARnd", command: "ARnd", reprimand: "ARnd",
  pass: "ARs", class: "ARs", glass: "ARs", grass: "ARs", brass: "ARs",
  mass: "ARs", last: "ARst", fast: "ARst", past: "ARst", cast: "ARst",
  vast: "ARst", blast: "ARst", ask: "ARsk", task: "ARsk", mask: "ARsk",
  bath: "ARth", path: "ARth", after: "ARfter", master: "ARster",
  disaster: "ARster", plaster: "ARster", answer: "ARnser", dancer: "ARnser",
  lost: "Ost", cost: "Ost", frost: "Ost", across: "Os",
  you: "OO", two: "OO", too: "OO", do: "OO", who: "OO", shoe: "OO",
  soul: "OHl", whole: "OHl", bowl: "OHl",
  eye: "Y", i: "Y", buy: "Y", guy: "Y", goodbye: "Y", july: "Y",
  reply: "Y", apply: "Y", supply: "Y", deny: "Y", defy: "Y", rely: "Y",
  machine: "EEn", magazine: "EEn", routine: "EEn", marine: "EEn",
  serene: "EEn", sardine: "EEn", tangerine: "EEn", trampoline: "EEn",
  quarantine: "EEn", nicotine: "EEn", caffeine: "EEn", protein: "EEn",
  vaccine: "EEn", limousine: "EEn", figurine: "EEn", tambourine: "EEn",
  examine: "In", imagine: "In", engine: "In", medicine: "In",
  discipline: "In", genuine: "In", famine: "In", determine: "In",
  message: "Ij", village: "Ij", image: "Ij", luggage: "Ij", baggage: "Ij",
  cottage: "Ij", sausage: "Ij", passage: "Ij", damage: "Ij", manage: "Ij",
  package: "Ij", language: "Ij", marriage: "Ij", carriage: "Ij",
  average: "Ij", heritage: "Ij", pilgrimage: "Ij", orphanage: "Ij",
  courage: "Urij", encourage: "Urij", storage: "Orij", porridge: "Orij",
  orange: "Orinj",
  private: "It", climate: "It", ultimate: "It", delicate: "It",
  chocolate: "It", desperate: "It", moderate: "It", accurate: "It",
  fortunate: "It", intimate: "It", estimate: "It", separate: "It",
  promise: "Is", premise: "Is", practise: "Is", practice: "Is",
  notice: "Is", service: "Is", office: "Is", justice: "Is", malice: "Is",
  palace: "Is", necklace: "Is", apprentice: "Is", police: "EEs",
  please: "EEz", breeze: "EEz", freeze: "EEz", squeeze: "EEz",
  disease: "EEz", ease: "EEz", tease: "EEz", release: "EEz",
  increase: "EEs", peace: "EEs", piece: "EEs", fleece: "EEs",
  cease: "EEs", lease: "EEs", cheese: "EEs", these: "EEz",
  dose: "OHs", close: "OHs", verbose: "OHs",
  lose: "OOz", choose: "OOz", whose: "OOz", shoes: "OOz", blues: "OOz",
  clues: "OOz", news: "OOz", views: "OOz", cruise: "OOz", bruise: "OOz",
  build: "Ild", guilt: "Ilt", biscuit: "It", circuit: "It",
  field: "EEld", shield: "EEld", yield: "EEld", chief: "EEf",
  thief: "EEf", grief: "EEf", brief: "EEf", priest: "EEst",
  fierce: "EErs", pierce: "EErs", believe: "EEv", relieve: "EEv",
  receive: "EEv", deceive: "EEv", perceive: "EEv", conceive: "EEv",
  pretty: "Itee", busy: "Izee", business: "Is", women: "Imin",
  woman: "Umin", people: "EEpel", little: "Itel", middle: "Idel",
  rhythm: "Ithem", system: "Istem", mystery: "Istee", sympathy: "Ithee",
  hour: "OWer", flour: "OWer", sour: "OWer", devour: "OWer",
  power: "OWer", tower: "OWer", flower: "OWer", shower: "OWer",
  encounter: "OWnter", allow: "OW", somehow: "OW", anyhow: "OW",
  only: "OHnlee", holy: "OHlee", lonely: "OHnlee", slowly: "OHlee",
  wind: "Ind", live: "Iv", lives: "Ivz", minute: "Init",
  hundred: "Undred", sacred: "Id", naked: "Id", wicked: "Id",
  beloved: "Id", aged: "AYjid", blessed: "Est", crooked: "Id",
  rugged: "Id", jagged: "Id", ragged: "Id", wretched: "Id", kindred: "Id",
  hatred: "Id", learned: "ERnid", during: "OOing", sure: "OR",
  poor: "OR", door: "OR", floor: "OR", your: "OR", four: "OR",
  word: "ERd", worse: "ERs", worst: "ERst", world: "ERld",
  first: "ERst", thirst: "ERst", burst: "ERst",
  busybody: "Izee", bury: "Eree", buried: "Ereed",
  choir: "Yer", aisle: "Yl", island: "Ylend", iron: "Yern",
  lion: "Yen", quiet: "Yet", science: "Yens", client: "Yent",
  giant: "Yent", violet: "Ylet", diamond: "Ymend", diary: "Yree",
  poetry: "OHetree", being: "EEing", seeing: "EEing", fleeing: "EEing",
  doing: "OOing", going: "OHing", knowing: "OHing", showing: "OHing",
  growing: "OHing", flowing: "OHing", glowing: "OHing",
  orange2: "Orinj",
  heard: "ERd", learn: "ERn", search: "ERch", pearl: "ERl", early: "ERlee",
  earn: "ERn", yearn: "ERn", rehearse: "ERs", verse: "ERs", curse: "ERs",
  nurse: "ERs", purse: "ERs", guitar: "AR", avatar: "AR", memoir: "AR",
  reservoir: "AR", jaguar: "AR", own: "OHn", blown: "OHn", known: "OHn",
  grown: "OHn", shown: "OHn", thrown: "OHn", flown: "OHn", sewn: "OHn",
  mown: "OHn", sown: "OHn", unknown: "OHn", overgrown: "OHn",
  renown: "OWn", downtown: "OWn", sundown: "OWn", breakdown: "OWn",
  sensitive: "Itiv", positive: "Itiv", relative: "Itiv", negative: "Itiv",
  primitive: "Itiv", definitive: "Itiv", competitive: "Itiv",
  repetitive: "Itiv", inquisitive: "Itiv", representative: "Ativ",
  imaginative: "Ativ", decorative: "Ativ", alternative: "Ativ",
  narrative: "Ativ", tour: "OOer", roar: "OR", soar: "OR", key: "EE",
  obey: "AY", survey: "AY", convey: "AY", purvey: "AY", disobey: "AY",
  foreign: "Orin", sovereign: "Ovrin", their: "AIR", heir: "AIR",
  seize: "EEz", leisure: "Ezher", weird: "Eerd", comb: "OHm",
  tomb: "OOm", womb: "OOm", queue: "OO", valley: "Alee", alley: "Alee",
  turkey: "ERkee", journey: "ERnee", kidney: "Idnee", chimney: "Imnee",
};

/* Words whose last syllable carries the stress even though
   they end in -er/-or: prefer, occur and friends. */
const STRESSED_ER = new Set([
  "prefer", "occur", "refer", "deter", "confer", "infer", "transfer",
  "inter", "aver", "incur", "recur", "demur", "defer", "astir",
]);

function isVowelAt(word: string, index: number): boolean {
  const ch = word[index] ?? "";
  if ("aeiou".includes(ch)) return true;
  // y and w after a vowel are part of its sound: day, clown.
  if ((ch === "y" || ch === "w") && index > 0 && "aeiou".includes(word[index - 1] ?? "")) {
    return true;
  }
  // y counts as a vowel when it is not starting the word and
  // does not follow a vowel ("happy", "rhythm", "sky").
  if (ch === "y" && index > 0 && !"aeiouy".includes(word[index - 1] ?? "")) {
    return true;
  }
  return false;
}

type VowelGroup = { start: number; end: number; text: string };

function vowelGroups(word: string): VowelGroup[] {
  const groups: VowelGroup[] = [];
  let i = 0;
  while (i < word.length) {
    if (isVowelAt(word, i)) {
      let j = i + 1;
      while (j < word.length && isVowelAt(word, j)) {
        const soFar = word.slice(i, j);
        if (soFar.length >= 2 && soFar !== "ea" && soFar !== "ei") break;
        if (soFar.length >= 3 && soFar !== "eig") break;
        if (soFar.length >= 4) break;
        j++;
      }
      groups.push({ start: i, end: j, text: word.slice(i, j) });
      i = j;
    } else {
      i++;
    }
  }
  return groups;
}

function normaliseCoda(raw: string): string {
  let coda = raw;
  coda = coda.replace(/tch/g, "ch").replace(/dge/g, "j").replace(/ge$/, "j");
  coda = coda.replace(/ph/g, "f").replace(/ck/g, "k").replace(/x/g, "ks");
  coda = coda.replace(/mb$/, "m").replace(/gn$/, "n").replace(/gh/g, "");
  coda = coda.replace(/ce$/, "s");
  coda = coda.replace(/c/g, "k").replace(/q/g, "k");
  // doubled letters sound single: fall/all, bell/tell
  coda = coda.replace(/(.)\1+/g, "$1");
  return coda;
}

/* The vowel sound, as a code, from its spelling and what
   follows it. magicE means a silent e lengthened it
   (home, name, time). */
function vowelCode(
  group: string,
  codaRaw: string,
  word: string,
  magicE: boolean,
): string {
  const coda = normaliseCoda(codaRaw);
  if (magicE && group.length === 1) {
    if (group === "a") return "AY";
    if (group === "e") return "EE";
    if (group === "i") return "Y";
    if (group === "o") return "OH";
    if (group === "u") return "OO";
    if (group === "y") return "Y";
  }
  switch (group) {
    case "ai":
    case "ay":
    case "eigh":
    case "aigh":
      return "AY";
    case "ei":
      // vein/reign/weight are AY; seize/ceiling are EE.
      return /^(n|l|ght|gh)/.test(codaRaw) ? "AY" : "EE";
    case "ey":
      // grey/they/prey are AY; monkey/valley/journey are EE.
      return countWord(word) > 1 ? "EE" : "AY";
    case "ea":
    case "ee":
    case "eo":
      return "EE";
    case "ie":
      return /^[vfld]/.test(coda) ? "EE" : "Y";
    case "oa":
    case "oe":
    case "eau":
      return "OH";
    case "ow":
      // tomorrow/window end soft; how/now do not. A longer word
      // ending -ow is nearly always the soft one.
      return word.endsWith("ow") && countWord(word) > 1 ? "OH" : "OW";
    case "ou":
      return "OW";
    case "oo":
      return "OO";
    case "oi":
    case "oy":
      return "OY";
    case "au":
    case "aw":
      return "AW";
    case "eu":
    case "ew":
    case "ue":
    case "ui":
      return "OO";
    case "igh":
      return "Y";
    case "ia":
    case "io":
    case "iu":
      return "OH";
    case "a":
      if (coda.startsWith("r")) return "AR";
      if (/^l($|[^aeiou])/.test(codaRaw) || codaRaw === "lk" || codaRaw === "lm") return "AW";
      return "A";
    case "e":
      if (coda.startsWith("r")) return "ER";
      return "E";
    case "i":
      if (codaRaw.startsWith("ght")) return "Y";
      if (coda.startsWith("r")) return "ER";
      if (/^(ld|nd|mb)$/.test(codaRaw)) return "Y";
      return "I";
    case "o":
      if (coda.startsWith("r")) return "OR";
      if (/^(ld|ll|lk|st)$/.test(codaRaw)) return "OH";
      if (codaRaw === "") return "OH";
      return "O";
    case "u":
      if (coda.startsWith("r")) return "ER";
      return "U";
    case "y":
      return codaRaw === "" ? "Y" : "I";
    default:
      // Longer vowel piles: go by their first letters.
      if (group.startsWith("eau")) return "OH";
      if (group.startsWith("eigh")) return "AY";
      if (group.startsWith("igh")) return "Y";
      if (group.startsWith("a")) return "AY";
      if (group.startsWith("e")) return "EE";
      if (group.startsWith("o")) return "OH";
      if (group.startsWith("u")) return "OO";
      return "I";
  }
}

/* Key for a stem ending in a consonant sound, used by the
   -ed/-ing/-ly/-ness endings below. */
function stemKey(word: string): string {
  return rhymeKey(word);
}

export function rhymeKey(rawWord: string): string {
  const word = cleanWord(rawWord);
  if (!word) return "";
  const known = WORD_KEY[word];
  if (known) return known;

  // -tion/-sion/-cian: station, nation, musician
  if (/tion$/.test(word)) return "shun";
  if (/sion$/.test(word)) return "zhun";
  if (/cian$/.test(word)) return "shun";
  if (/ought$|aught$/.test(word)) return "AWt";

  // walked/wanted/agreed: the ending joins the stem's sound.
  if (/ied$/.test(word) && word.length > 3) {
    return `${stemKey(`${word.slice(0, -3)}y`)}d`;
  }
  if (/[^aeiou]ed$/.test(word)) {
    const stem = word.slice(0, -2);
    if (/[aeiouy]/.test(stem) && stem.length >= 2) {
      const key = stemKey(stem.endsWith("e") ? stem : stem);
      if (/(t|d)$/.test(key)) return `${key}ed`;
      return `${key}${/(p|k|f|s|ch|sh)$/.test(key) ? "t" : "d"}`;
    }
  }
  // watches/wishes/boxes/classes: -es adds its own syllable.
  if (/(ch|sh|s|x|z)es$/.test(word) && word.length > 4) {
    return `${stemKey(word.slice(0, -2))}iz`;
  }
  // writing/morning/calling: -ing joins the stem, so writing
  // rhymes with fighting, not with sing. Plain -ing words
  // (sing, thing) have no vowel in the stem and fall through.
  if (/ing$/.test(word) && word.length > 4) {
    let stem = word.slice(0, -3);
    if (/[aeiouy]/.test(stem) && stem.length >= 3) {
      // doubled consonant was protecting a short vowel: hopping
      if (/(.)\1$/.test(stem) && !"lsfz".includes(stem[stem.length - 1] ?? "")) {
        stem = stem.slice(0, -1);
      } else if (/[^aeiou][aeiou][^aeiouwy]$/.test(stem) && !/(er|en|el|on|in|an)$/.test(stem)) {
        // a dropped silent e: writing, making, hoping. Not
        // morning/calling/feeling, whose stems are whole.
        const candidate = `${stem}e`;
        if (/(t|k|p|v|z|s|m|n|l|r|d|g|b)$/.test(stem) && countWord(candidate) === countWord(stem)) {
          stem = candidate;
        }
      }
      return `${stemKey(stem)}ing`;
    }
  }
  // slowly/quickly/gently: -ly joins the stem.
  if (/ly$/.test(word) && word.length > 3) {
    const stem = word.slice(0, -2);
    if (/[aeiouy]/.test(stem) && !stem.endsWith("i")) {
      return `${stemKey(stem)}lee`;
    }
  }
  // syllable/terrible, massive/active/native: the ending
  // joins the stem, it does not swallow it.
  if (/(able|ible|uble)$/.test(word) && word.length > 5) {
    const stem = word.slice(0, -4);
    if (/[aeiouy]/.test(stem)) return `${stemKey(stem)}bel`;
  }
  if (/ive$/.test(word) && word.length > 4) {
    const stressed = ["alive", "arrive", "survive", "strive", "thrive", "revive", "derive", "contrive", "deprive"];
    if (!stressed.includes(word)) {
      const stem = word.slice(0, -3);
      if (/[aeiouy]/.test(stem)) return `${stemKey(`${stem}e`)}iv`;
    }
  }
  // darkness/homeless/movement/beautiful: ending joins stem.
  for (const suffix of ["ness", "less", "ment", "ship", "hood", "ful"]) {
    if (word.endsWith(suffix) && word.length > suffix.length + 2) {
      const stem = word.slice(0, -suffix.length);
      if (/[aeiouy]/.test(stem)) return `${stemKey(stem)}${suffix}`;
    }
  }
  // Unstressed -y: happy/story/city. The sound before it is
  // part of the rhyme, so happy rhymes with sappy, not story.
  if (word.endsWith("y") && countWord(word) > 1) {
    const groups = vowelGroups(word.slice(0, -1));
    const prev = groups[groups.length - 1];
    if (prev) {
      const between = word.slice(prev.end, -1);
      return `${vowelCode(prev.text, between, word, false)}${normaliseCoda(between)}ee`;
    }
  }
  // Unstressed -er/-or/-ar/-our: mother/teacher/colour. The
  // sound before it is part of the rhyme. Stressed ones
  // (her, prefer) fall through to the plain tail.
  const erMatch = word.match(/(er|or|ar|our)$/);
  if (erMatch && countWord(word) > 1 && !STRESSED_ER.has(word)) {
    const stem = word.slice(0, word.length - (erMatch[1]?.length ?? 2));
    const groups = vowelGroups(stem);
    const prev = groups[groups.length - 1];
    if (prev && stem.length >= 2) {
      const between = stem.slice(prev.end);
      return `${vowelCode(prev.text, between, stem, false)}${normaliseCoda(between)}er`;
    }
  }
  // -are/-ere/-ire/-ore/-ure endings carry their own sound.
  if (/are$/.test(word) && word.length > 3) return "AIR";
  if (/ere$/.test(word) && word.length > 3) return "EER";
  if (/ire$/.test(word) && word.length > 3) return "Yer";
  if (/ore$/.test(word) && word.length > 3) return "OR";
  if (/ure$/.test(word) && word.length > 3) return "OOer";

  // Plain tail: from the last vowel group to the end, with a
  // silent e lengthening the vowel before it (home, name).
  let stem = word;
  let magicE = false;
  if (stem.endsWith("e") && stem.length > 2 && !/[^aeiouy]le$/.test(stem)) {
    const before = stem.slice(0, -1);
    const groups = vowelGroups(before);
    const last = groups[groups.length - 1];
    // magic e only when one consonant sits between vowel and e
    if (last && before.length - last.end === 1) magicE = true;
    stem = before;
  }
  const groups = vowelGroups(stem);
  const last = groups[groups.length - 1];
  if (!last) return stem;
  let codaRaw = stem.slice(last.end).replace(/(.)\1+/g, "$1");
  let vowel = vowelCode(last.text, codaRaw, word, magicE);
  // part/fern/born: the r is inside the vowel code (AR/ER/OR),
  // so it leaves the coda. air/near: ai/ea before r is its
  // own sound (AIR/EER).
  if (codaRaw.startsWith("r")) {
    if (["AR", "ER", "OR"].includes(vowel)) {
      codaRaw = codaRaw.slice(1);
    } else if (["ai", "ay", "ei", "ey"].includes(last.text)) {
      vowel = "AIR";
      codaRaw = codaRaw.slice(1);
    } else if (["ea", "ee", "ie"].includes(last.text)) {
      vowel = "EER";
      codaRaw = codaRaw.slice(1);
    } else if (["oa", "oo", "au", "aw"].includes(last.text)) {
      vowel = "OR";
      codaRaw = codaRaw.slice(1);
    }
  }
  let coda = normaliseCoda(codaRaw);
  // days/gaze, ways/phase: a final s after a vowel sounds z,
  // apart from the short hard ones.
  if (
    coda === "s" &&
    /[aeiouy]s$/.test(word) &&
    !["this", "yes", "gas", "us", "plus", "bus", "chaos", "atlas"].includes(word)
  ) {
    coda = "z";
  }
  if (codaRaw === "se" && /(ose|ase|ese|ise|use)$/.test(word)) {
    // rose/nose/please sound z; case/place/house keep s.
    if (/(rose|nose|those|chose|hose|prose|pose|suppose|compose|expose|oppose|propose|disclose|froze|doze|goes)$/.test(word)) {
      coda = "z";
    }
  }
  return `${vowel}${coda}`;
}

const VOWEL_CODES = [
  "AIR", "EER", "AY", "EE", "OH", "OW", "OO", "OY", "AW", "AR",
  "ER", "OR", "UH", "Y", "A", "E", "I", "O", "U",
];

export function splitKey(key: string): { vowel: string; coda: string } {
  for (const code of VOWEL_CODES) {
    if (key.startsWith(code)) return { vowel: code, coda: key.slice(code.length) };
  }
  // Keys built from a stem (writing -> Yting, mother -> Uther)
  // start with the stem's vowel code too, so this still holds.
  return { vowel: key, coda: "" };
}

const CLOSE_VOWELS: Record<string, string[]> = {
  A: ["AR", "AY"], AR: ["A", "AW"], AY: ["A", "E"], E: ["EE", "AY"],
  EE: ["E", "Y"], I: ["Y", "E", "ER"], Y: ["I", "EE"], O: ["OH", "AW", "U"],
  OH: ["O", "OW"], OW: ["OH", "AW"], AW: ["O", "AR"], U: ["UH", "OO", "O"],
  UH: ["U", "OO"], OO: ["U", "UH"], ER: ["AIR", "EER"], AIR: ["ER", "EER"],
  EER: ["EE", "AIR"], OR: ["AW", "OH"], OY: ["OW"],
};

const CLOSE_CODA: Record<string, string[]> = {
  m: ["n"], n: ["m"], t: ["d"], d: ["t"], f: ["v"], v: ["f"],
  k: ["g"], g: ["k"], p: ["b"], b: ["p"], s: ["z"], z: ["s"],
};

function codaDistance(a: string, b: string): number {
  const rows: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    const row = rows[i] ?? [];
    const prev = rows[i - 1] ?? [];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
  }
  return rows[a.length]?.[b.length] ?? 99;
}

/* 2 = perfect, 1 = near (slant), 0 = no rhyme worth naming. */
export function rhymeStrength(a: string, b: string): number {
  const ka = rhymeKey(a);
  const kb = rhymeKey(b);
  if (!ka || !kb) return 0;
  if (ka === kb) return 2;
  const sa = splitKey(ka);
  const sb = splitKey(kb);
  // same vowel, ending a letter apart: home/alone, night/life,
  // day/rain. Same vowel alone is not enough: elephants does
  // not near-rhyme with gladness.
  if (
    sa.vowel === sb.vowel &&
    (sa.coda === "" || sb.coda === "" || codaDistance(sa.coda, sb.coda) <= 1)
  ) {
    return 1;
  }
  // same ending, neighbouring vowel: love/move, cat/late.
  // A long shared ending is a near rhyme on its own:
  // darkness/sadness, wanted/started, syllable/terrible.
  if (sa.coda === sb.coda && sa.coda !== "") {
    if (
      sa.coda.length >= 3 ||
      (CLOSE_VOWELS[sa.vowel]?.includes(sb.vowel) ?? false)
    ) {
      return 1;
    }
  }
  // endings that are cousins, one letter apart: orange/courage,
  // home/gone. writing/sing is too far: the shared bit is
  // short and the endings differ by more than a letter.
  if (
    sa.vowel === sb.vowel ||
    (CLOSE_VOWELS[sa.vowel]?.includes(sb.vowel) ?? false)
  ) {
    const ca = sa.coda;
    const cb = sb.coda;
    const shorter = ca.length <= cb.length ? ca : cb;
    const longer = ca.length <= cb.length ? cb : ca;
    if (
      shorter.length >= 2 &&
      longer.endsWith(shorter) &&
      longer.length - shorter.length <= 1
    ) {
      return 1;
    }
    if (
      ca.length > 0 &&
      cb.length > 0 &&
      ca.slice(0, -1) === cb.slice(0, -1) &&
      (CLOSE_CODA[ca[ca.length - 1] ?? ""]?.includes(cb[cb.length - 1] ?? "") ?? false)
    ) {
      return 1;
    }
    // One letter inserted or swapped in the ending:
    // orange/courage (rinj/rij). writing/sing is two away.
    if (ca.length >= 2 && cb.length >= 2 && codaDistance(ca, cb) <= 1) {
      return 1;
    }
  }
  // A long shared ending on the whole key: darkness/sadness,
  // beautiful/wonderful, orange/courage. Not -ing: writing
  // does not near-rhyme with sing.
  let shared = 0;
  while (
    shared < ka.length &&
    shared < kb.length &&
    ka[ka.length - 1 - shared] === kb[kb.length - 1 - shared]
  ) {
    shared++;
  }
  const suffix = ka.slice(ka.length - shared);
  if (
    shared >= 3 &&
    suffix !== "ing" &&
    Math.abs(countWord(a) - countWord(b)) <= 1
  ) {
    return 1;
  }
  if (
    shared >= 2 &&
    /[aeiou]/.test(suffix) &&
    (sa.vowel === sb.vowel ||
      (CLOSE_VOWELS[sa.vowel]?.includes(sb.vowel) ?? false)) &&
    Math.abs(countWord(a) - countWord(b)) <= 1
  ) {
    return 1;
  }
  return 0;
}

/* The word bank, grouped by sound, common words first.
   Suggestions come from here, so a word only appears if it
   earns its place in a song. Tricky endings get their near
   misses too: orange finds porridge and storage. */
const FAMILIES: string[] = [
  "day way say stay play away today okay grey they prey weigh obey betray display delay relay portray bouquet ricochet cabaret ballet crochet buffet",
  "late wait hate fate gate date state straight weight eight great create debate relate hesitate separate celebrate communicate appreciate complicate concentrate demonstrate educate estimate fortunate intimate moderate accurate delicate private climate ultimate chocolate desperate candidate",
  "name game same flame shame blame frame claim tame came became aim fame lame maim proclaim reclaim acclaim nickname surname first name",
  "rain pain plain train brain chain remain explain refrain lane plane sane vain vein reign again domain contain sustain obtain complain campaign champagne hurricane aeroplane",
  "days ways gaze maze haze phase raise praise stays plays always sideways nowadays highways doorways stairways",
  "place face race grace space chase trace embrace replace disgrace erase base case lace pace ace interface fireplace bookcase staircase",
  "change strange range arrange exchange derange grange orange2",
  "age page stage cage rage wage engage outrage backstage rampage teenage message village image luggage baggage cottage sausage passage damage manage package language marriage carriage average heritage courage storage porridge",
  "made shade blade trade grade fade parade serenade lemonade marmalade barricade escapade masquerade arcade decade upgrade downgrade handmade homemade",
  "safe waif chafe strafe unsafe",
  "wave save brave grave gave cave slave pave behave forgave deprave enclave microwave shockwave airwave",
  "me be see free tree sea key knee flee agree degree three she he we flee glee plea spree debris guarantee refugee absentee nominee employee committee",
  "street beat heat seat feet meet sweet complete repeat defeat concrete elite delete cheat treat wheat neat fleet greet sheet eat meat heartbeat drumbeat downbeat upbeat obsolete athlete concrete",
  "dream team seem theme scream stream extreme redeem gleam beam cream scheme daydream upstream downstream mainstream self esteem",
  "seen green queen scene mean clean between machine unseen lean bean keen screen teen serene marine routine magazine fifteen sixteen seventeen eighteen nineteen sardine tangerine trampoline quarantine nicotine caffeine protein vaccine limousine figurine tambourine",
  "sleep deep keep weep steep creep sheep leap heap cheap asleep oversleep beauty sleep",
  "please breeze freeze squeeze knees trees seas keys ease tease disease release peace piece fleece cease lease cheese police increase decrease expertise masterpiece centrepiece",
  "feel real deal steal heal wheel steel kneel reveal conceal appeal ideal meal seal peel heel surreal ordeal commonweal",
  "need feed seed bleed speed greed indeed succeed proceed agreed deed weed freed stampede centipede millipede",
  "leave believe receive deceive achieve sleeve grieve weave eve relieve retrieve perceive conceive reprieve make believe",
  "here near fear dear year clear hear appear disappear frontier sincere volunteer engineer career beer cheer deer peer sheer steer atmosphere hemisphere interfere persevere pioneer mountaineer auctioneer",
  "care air hair fair chair stair share spare dare bare rare square prepare despair repair affair aware declare compare nightmare prayer there where wear bear swear elsewhere nowhere somewhere anywhere wheelchair pushchair affair",
  "my by why sky fly try cry dry high sigh lie die tie goodbye july reply apply supply deny defy rely eye buy guy shy spy pry fry butterfly lullaby alibi magnify satisfy identify qualify simplify amplify multiply rectify justify testify certify notify occupy",
  "night light right bright flight tight fight sight slight tonight delight excite invite polite write white quite bite kite spite height might midnight moonlight sunlight daylight starlight twilight spotlight highlight flashlight candlelight satellite appetite overnight forthright upright downright outright",
  "time rhyme climb crime prime chime mime sublime sometime lifetime anytime paradigm daytime nighttime springtime summertime overtime meantime pastime maritime",
  "line fine mine sign shine wine nine divine design define combine decline pine vine spine twine assign resign align online sunshine valentine outline headline deadline sideline coastline borderline storyline pipeline clothesline assembly line",
  "while smile style file mile pile tile exile profile meanwhile worthwhile fragile hostile versatile juvenile mercantile crocodile turnstile lifestyle hairstyle freestyle",
  "alive five drive arrive survive strive dive hive thrive revive derive contrive deprive nosedive skydive test drive hard drive",
  "side hide ride wide pride slide guide decide divide inside outside beside bride tide stride abide confide coincide subside provide reside preside worldwide countryside seaside riverside fireside bedside roadside hillside",
  "life knife wife strife rife wildlife midlife nightlife still life lowlife",
  "eyes lies skies flies tries cries size prize rise wise surprise disguise sunrise exercise compromise recognise organise realise analyse paralyse advertise merchandise exercise enterprise otherwise likewise clockwise anticlockwise",
  "go no show know low grow slow snow flow glow blow throw below hello so oh row tow sew though dough toe foe woe plateau although tomorrow sorrow borrow follow hollow shadow window widow meadow yellow mellow fellow pillow willow billow armadillo manifesto buffalo tornado potato tomato volcano mosquito tornado",
  "home roam foam comb dome gnome poem chrome loam tome aerodrome hippodrome palindrome syndrome monochrome",
  "alone phone tone bone stone own shown known grown thrown blown zone loan moan groan throne clone prone monotone telephone microphone saxophone megaphone xylophone headphones milestone cornerstone grindstone cobblestone gravestone tombstone",
  "soul whole roll control toll stroll goal coal bowl pole hole role scroll console patrol enrol goalpost payroll bankroll eggroll steamroller",
  "old cold hold gold told fold bold sold scold unfold behold household threshold stronghold stranglehold chokehold withhold uphold foretold blindfold marigold",
  "rose nose close those goes shows knows flows grows throws clothes pose chose suppose compose expose oppose propose disclose froze doze overdose diagnose decompose juxtapose superimpose grandiose morose verbose",
  "note wrote quote vote boat coat float throat remote devote promote goat moat tote anecdote antidote footnote keynote scapegoat raincoat overcoat undercoat petticoat",
  "hope cope scope slope rope soap envelope telescope microscope periscope stethoscope kaleidoscope horoscope gyroscope",
  "how now cow brow vow allow somehow anyhow plough endow disallow",
  "town down crown brown drown clown frown gown renown downtown sundown breakdown meltdown showdown countdown touchdown hoedown uptown midtown ghost town",
  "out doubt shout about without throughout route scout sprout trout pout stout devout burnout blackout whiteout fallout handout lookout lookout dropout",
  "loud proud crowd cloud allowed aloud shroud endowed overcrowd thundercloud",
  "house mouse spouse blouse grouse louse lighthouse warehouse penthouse greenhouse courthouse powerhouse madhouse dollhouse treehouse outhouse inhouse",
  "you blue true through two too do who shoe clue glue queue view new few dew knew flew grew drew threw crew brew stew screw pursue rescue avenue continue tattoo shampoo kangaroo rendezvous barbecue interview overview preview review renew subdue imbue construe misconstrue residue revenue venue statue virtue issue tissue",
  "room doom gloom bloom boom zoom tomb womb perfume costume assume resume consume presume groom loom mushroom bedroom bathroom classroom ballroom storeroom showroom boardroom newsroom living room dining room waiting room dressing room",
  "moon soon tune june noon spoon swoon balloon afternoon cartoon cocoon immune opportune prune dune rune lagoon typhoon monsoon honeymoon full moon harvest moon supermoon",
  "cool fool pool tool rule school cruel jewel fuel dual ghoul stool drool spool whirlpool cesspool carpool Liverpool",
  "move prove groove improve remove approve behoove",
  "mood food rude dude include conclude exclude intrude protrude renewed viewed screwed brewed feud lewd nude crude sued glued queued solitude gratitude attitude altitude latitude longitude magnitude multitude platitude interlude prelude",
  "shoes blues clues choose lose whose muse fuse confuse refuse excuse use news views cruise bruise snooze ooze enthuse amuse abuse accuse diffuse infuse transfuse recluse obtuse profuse",
  "good wood stood could would should hood understood neighbourhood childhood falsehood likelihood brotherhood sisterhood motherhood fatherhood adulthood priesthood sainthood",
  "pull full bull wool handful spoonful mouthful bucketful armful",
  "cat hat flat that chat bat fat mat pat rat sat scat brat combat format habitat democrat diplomat acrobat aristocrat bureaucrat technocrat copycat wildcat bobcat polecat doormat welcome mat",
  "am ham jam lamb dam gram slam cram tram exam programme telegram diagram sham scam clam spam kilogram milligram centigram monogram hologram",
  "man can plan ran fan pan van span scan ban clan began japan caravan policeman fireman postman chairman spokesman snowman superman batman spiderman superman handyman ferryman journeyman",
  "hand land sand stand band brand grand understand demand command expand strand planned scanned england scotland ireland holland finland iceland greenland newfoundland hinterland wonderland neverland fatherland motherland homeland woodland grassland wetland marshland farmland parkland",
  "sang rang hang bang gang slang clang sprang boomerang overhang underhang harangue meringue",
  "bank thank rank tank blank drank sank crank flank prank riverbank sandbank snowbank piggybank databank",
  "map tap cap gap lap nap rap slap trap snap strap clap scrap chap handicap overlap mishap bootstrap mousetrap rattrap flytrap deathtrap nightcap kneecap hubcap madcap recap",
  "jazz has as gas pass class glass grass brass mass alas embarrass hourglass wineglass sunglasses looking glass hourglass",
  "car far star bar scar guitar bizarre bazaar avatar jaguar ajar memoir reservoir superstar rockstar popstar filmstar handlebar crowbar sandbar rebar",
  "dark park mark shark spark bark stark remark embark landmark arc lark hark benchmark watermark birthmark trademark hallmark postmark skylark aardvark",
  "arm farm harm charm alarm disarm firearm forearm warm swarm platform transform perform uniform inform reform conform deform lukewarm brainstorm snowstorm thunderstorm firestorm",
  "heart part start art smart chart apart depart restart impart counterpart sweetheart brokenhearted openhearted kindhearted lighthearted heavyhearted downhearted fainthearted lionhearted chickenhearted",
  "hard card yard guard regard discard backyard graveyard lifeguard scarred barred postcard wildcard scorecard placard hazard wizard blizzard buzzard leotard unitard",
  "bed red head dead said bread thread spread instead dread shed led fed wed bled fled shred tread ahead widespread overhead forehead gingerbread shortbread cornbread flatbread daybed bunkbed waterbed riverbed seabed flowerbed deathbed sickbed",
  "tell bell fell hell sell shell smell spell well dwell swell farewell hotel motel personnel carousel parallel dumbbell doorbell cowbell bluebell harebell bombshell eggshell nutshell seashell tortoiseshell wishing well stairwell inkwell oilwell",
  "men ten pen when then den hen glen wren specimen oxygen citizen garden children kitchen written hidden forbidden sudden wooden golden broken spoken stolen frozen chosen forgotten gotten rotten cotton button mutton glutton",
  "friend end send bend spend mend tend depend pretend weekend extend attend defend descend blend trend lend fend boyfriend girlfriend godsend dividend recommend comprehend apprehend reprehend",
  "went sent spent meant rent tent bent cent percent event prevent represent accident incident innocent different confident resident president precedent evident eloquent frequent consequent subsequent eloquent magnificent significant",
  "yes less mess dress guess press stress bless chess success confess address process progress access excess princess witness business happiness loneliness emptiness darkness sadness madness gladness kindness weakness sickness thickness stillness quietness",
  "best rest test west guest chest nest quest arrest request suggest protest digest invest interest forest honest modest harvest northwest southwest northeast southeast manifest contest detest attest behest conquest bequest",
  "get let set met yet bet net wet pet fret regret forget upset silhouette cigarette alphabet etiquette brunette cassette marionette clarinet castanet bayonet minaret parapet",
  "ever never clever lever sever endeavour whatever whenever wherever however together forever weather feather leather whether heather tether gather rather father mother brother another other cover lover discover recover hover bother smother brother",
  "it bit hit sit fit lit quit split admit commit permit submit kit wit pit grit slit knit outfit benefit opposite definite infinite favourite delicate chocolate separate desperate moderate accurate fortunate intimate estimate private climate ultimate",
  "in win thin skin grin begin within sin pin tin chin spin twin bin fin gin kin shin violin discipline origin medicine examine imagine engine genuine famine determine heroine tambourine limousine figurine magazine machine routine marine serene",
  "sing ring thing king wing spring string bring swing sting cling fling morning warning calling falling darling ceiling feeling meaning breathing dreaming screaming evening lightning fighting writing hiding riding sliding deciding dividing providing everything anything nothing something wedding bedding heading reading leading bleeding needing feeding speeding",
  "think drink sink link pink blink shrink wink stink ink rink brink distinct extinct instinct precinct succinct",
  "ship lip trip slip grip drip hip tip zip chip whip strip flip clip skip dip rip snip equip eclipse friendship relationship membership leadership ownership sponsorship championship craftsmanship workmanship",
  "this kiss miss bliss dismiss abyss swiss hiss reminisce prejudice precipice artifice edifice orifice",
  "list mist twist exist resist insist persist wrist fist gist consist enlist playlist checklist bucket list waiting list mailing list shopping list",
  "switch pitch ditch witch stitch hitch rich which sandwich ostrich twitch glitch snitch enrich bewitch outwit",
  "give live forgive outlive olive active captive motive native relative positive sensitive expensive decisive creative negative alternative narrative decorative imaginative representative massive passive aggressive impressive expressive obsessive possessive successive",
  "six mix fix tricks bricks sticks kicks picks flicks politics mathematics lyrics physics athletics gymnastics aerobatics acrobatics dramatics semantics pragmatics",
  "hot not got lot shot spot pot dot rot knot plot trot forgot robot apricot jackpot snapshot mascot boycott",
  "on gone upon don con anon phenomenon marathon pentagon hexagon octagon crayon reason season treason prison horizon poison weapon pardon abandon london",
  "top drop stop shop hop pop crop chop flop swap prop backdrop rooftop workshop teardrop eavesdrop snowdrop raindrop gumdrop lollipop barbershop bookshop sweetshop pawnshop sweatshop",
  "box fox socks rocks clocks blocks shocks stocks locks docks paradox orthodox detox mailbox letterbox postbox toolbox shoebox icebox jukebox beatbox sandbox matchbox",
  "more door floor before your four for core score store shore sore wore tore bore pore lore adore ignore explore restore implore folklore hardcore offshore seashore underscore therefore wherefore evermore furthermore paramour troubadour dinosaur carnivore herbivore omnivore",
  "lord chord sword board hoard aboard reward toward awkward record afford concord overlord dashboard keyboard cardboard skateboard billboard cupboard blackboard whiteboard surfboard snowboard motherboard",
  "born torn worn corn horn thorn scorn mourn adorn forlorn newborn popcorn unicorn acorn outworn stillborn firstborn",
  "horse course source force divorce remorse endorse resource discourse coarse racehorse workhorse seahorse dark horse clothes horse rocking horse",
  "lost cost frost exhaust holocaust",
  "law saw draw flaw claw straw raw jaw paw withdraw outlaw seesaw coleslaw chainsaw jigsaw hacksaw",
  "all call fall ball wall small tall hall stall crawl drawl sprawl install recall overall waterfall basketball football eyeball fireball snowball cannonball meatball mothball pinball screwball oddball freefall downfall windfall rainfall snowfall nightfall landfall shortfall pitfall",
  "thought brought bought caught taught sought fought ought naught distraught overwrought onslaught",
  "talk walk chalk stalk hawk balk smalltalk crosstalk boardwalk sidewalk catwalk cakewalk moonwalk spacewalk",
  "dawn lawn drawn yawn pawn spawn brawn withdrawn predawn",
  "cause pause clause applause because jaws laws claws flaws straws menopause",
  "sun run fun done one none son won ton gun begun undone outrun rerun stun bun nun pun spun shun london abandon pardon weapon reason season treason prison horizon poison",
  "blood flood mud bud dud thud stud spud scud rosebud tastebud",
  "love glove above dove shove of",
  "hug bug rug dug mug plug shrug slug snug tug jug thug smug ladybug firebug bedbug humbug jitterbug",
  "come some drum hum thumb numb dumb crumb rum gum mum plum slum strum become overcome welcome income outcome awesome freedom kingdom random phantom symptom bottom autumn album problem system rhythm",
  "lunch bunch punch crunch brunch hunch munch honey bunch",
  "young tongue sung rung hung lung among stung swung wrung clung flung unsung far flung",
  "drunk sunk junk trunk punk bunk chunk funk shrunk stunk skunk",
  "up cup pup setup backup makeup breakup lineup hookup syrup gallop develop envelop hiccup buttercup",
  "us bus plus fuss cuss discuss chorus virus focus cactus octopus genius nervous jealous precious delicious ambitious suspicious religious obvious serious curious furious glorious mysterious",
  "just must dust rust trust bust adjust disgust robust unjust mistrust wanderlust stardust sawdust moondust",
  "but cut shut gut nut hut rut strut rebut shortcut haircut coconut peanut walnut chestnut hazelnut doughnut",
  "her bird word burn learn turn heard fur sir stir blur occur prefer refer deter confer infer transfer enter mother brother another other cover lover discover recover teacher singer writer dancer remember december ember september november member forever together weather feather leather whether",
  "word heard third absurd preferred occurred transferred stirred blurred conferred deterred",
  "burn turn learn earn yearn fern stern concern return discern adjourn pattern lantern western eastern northern southern modern govern cavern tavern stubborn",
  "first thirst burst worst curse purse nurse verse universe reverse rehearse diverse immerse disperse converse traverse adverse perverse",
  "earth birth worth mirth dearth girth berth rebirth afterbirth",
  "world curled hurled swirled unfurled underworld dreamworld",
  "power tower flower hour shower sour flour devour encounter",
  "story glory sorry worry hurry bury carry marry vary library dictionary anniversary ordinary necessary secondary temporary contemporary imaginary",
  "happy sappy snappy crappy flappy",
  "tricky sticky picky icky finicky panicky",
  "city pity pretty witty gritty committee",
  "melody comedy remedy tragedy parody rhapsody custody",
  "beautiful wonderful colourful powerful grateful careful cheerful fearful tearful handful spoonful mouthful bucketful armful dutiful plentiful merciful bountiful fanciful pitiful sorrowful",
  "syllable terrible horrible possible edible audible visible flexible sensible responsible impossible incredible credible legible eligible negligible tangible intangible convertible reversible",
  "elephant relevant elegant arrogant ignorant tolerant intolerant significant magnificent",
  "orange porridge storage courage encourage foraging",
  "silver river shiver quiver deliver whatever whenever wherever however",
  "window shadow meadow widow yellow mellow fellow pillow willow",
  "morning warning calling falling darling ceiling feeling meaning breathing dreaming screaming evening",
  "remember december ember september november member dismember",
  "forever together weather feather leather whether heather tether",
  "tomorrow sorrow borrow follow hollow shadow",
  "station nation relation creation education information conversation imagination generation population organisation celebration demonstration investigation communication",
  "music magic tragic logic basic public plastic elastic fantastic dramatic romantic gigantic",
  "dancing romancing advancing enhancing entrancing",
  "walking talking stalking chalking",
  "waiting hating dating skating creating debating relating",
  "leaving believing receiving deceiving achieving grieving weaving",
  "shining whining dining lining mining signing designing defining combining declining",
  "burning turning learning earning yearning returning concerning",
  "falling calling balling crawling installing recalling",
  "dreaming screaming streaming beaming gleaming scheming",
  "feeling dealing stealing healing wheeling kneeling revealing concealing appealing",
  "hiding riding sliding deciding dividing providing residing presiding",
  "writing fighting lighting exciting inviting reciting igniting",
  "loving shoving gloving",
  "moving proving grooving improving removing approving",
  "coming humming drumming strumming becoming overcoming",
  "running sunning stunning shunning",
  "sitting hitting fitting splitting admitting committing permitting submitting",
  "getting letting setting betting netting forgetting regretting upsetting",
  "winning grinning thinning skinning beginning spinning twinning",
  "singing ringing bringing swinging stinging clinging flinging",
  "thinking drinking sinking linking blinking shrinking winking stinking",
  "kissing missing dismissing reminiscing",
  "listening glistening christening",
  "happening reckoning reasoning seasoning poisoning imprisoning",
  "opening reopening softening listening glistening",
  "darkness sadness madness gladness kindness weakness sickness thickness stillness quietness happiness loneliness emptiness",
  "homeless hopeless careless fearless tearless sleepless restless endless friendless nameless shameless blameless aimless timeless priceless worthless useless ruthless breathless speechless",
  "movement moment government environment entertainment advertisement apartment department compartment",
  "friendship relationship membership leadership ownership sponsorship championship craftsmanship workmanship",
  "childhood neighbourhood brotherhood sisterhood motherhood fatherhood adulthood priesthood sainthood falsehood likelihood",
  "butterfly lullaby alibi magnify satisfy identify qualify simplify amplify multiply rectify justify testify certify notify occupy",
  "holiday yesterday birthday weekday someday anyway getaway runaway castaway hideaway breakaway takeaway throwaway",
  "saturday friday monday tuesday wednesday thursday sunday",
  "january february march april may june july august september october november december",
  "england scotland ireland holland finland iceland greenland newfoundland",
  "london paris berlin dublin madrid lisbon athens vienna prague warsaw budapest amsterdam brussels copenhagen stockholm oslo helsinki reykjavik",
];

export type RhymeSuggestion = { word: string; syllables: number };

const BANK: RhymeSuggestion[] = (() => {
  const seen = new Set<string>();
  const out: RhymeSuggestion[] = [];
  for (const family of FAMILIES) {
    for (const raw of family.split(/\s+/)) {
      const word = cleanWord(raw.replace(/2$/, ""));
      if (!word || seen.has(word)) continue;
      seen.add(word);
      out.push({ word, syllables: countWord(word) });
    }
  }
  return out;
})();

export function bankSize(): number {
  return BANK.length;
}

/* Suggestions for a tricky word: perfect rhymes first, then
   near ones. syllableFilter 0 means any length, 3 means
   three or more. The word itself never suggests itself. */
export function findRhymes(
  target: string,
  syllableFilter: number,
): { perfect: RhymeSuggestion[]; near: RhymeSuggestion[] } {
  const word = cleanWord(target);
  if (!word) return { perfect: [], near: [] };
  const perfect: RhymeSuggestion[] = [];
  const near: RhymeSuggestion[] = [];
  for (const candidate of BANK) {
    if (candidate.word === word) continue;
    if (
      syllableFilter > 0 &&
      (syllableFilter >= 3
        ? candidate.syllables < 3
        : candidate.syllables !== syllableFilter)
    ) {
      continue;
    }
    const strength = rhymeStrength(word, candidate.word);
    if (strength === 2) perfect.push(candidate);
    else if (strength === 1) near.push(candidate);
  }
  const byLength = (a: RhymeSuggestion, b: RhymeSuggestion) =>
    Math.abs(a.syllables - countWord(word)) -
      Math.abs(b.syllables - countWord(word)) ||
    a.word.localeCompare(b.word);
  perfect.sort(byLength);
  const nearScore = (candidate: RhymeSuggestion): number => {
    const ka = rhymeKey(word);
    const kb = rhymeKey(candidate.word);
    let shared = 0;
    while (
      shared < ka.length &&
      shared < kb.length &&
      ka[ka.length - 1 - shared] === kb[kb.length - 1 - shared]
    ) {
      shared++;
    }
    const a = splitKey(ka);
    const b = splitKey(kb);
    return shared * 2 + (a.vowel === b.vowel ? 1 : 0);
  };
  near.sort(
    (x, y) => nearScore(y) - nearScore(x) || byLength(x, y),
  );
  return { perfect: perfect.slice(0, 36), near: near.slice(0, 24) };
}

/* ---------- analysing the pad ---------- */

export type LineRhyme = {
  letter: string;
  slant: boolean;
  familySize: number;
  endWord: string;
  syllables: number;
  rhymesWith: number[];
  sameEndWordAs: number[];
};

export type SectionRhyme = {
  scheme: string;
  syllablePattern: number[];
  lineIndexes: number[];
};

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function analyseSections(
  lines: string[],
  sections: { start: number; end: number; markerLine: number | null }[],
  isMarker: (line: string) => boolean,
): { byLine: Map<number, LineRhyme>; sections: SectionRhyme[] } {
  const byLine = new Map<number, LineRhyme>();
  const sectionResults: SectionRhyme[] = [];

  for (const section of sections) {
    const lyricIndexes: number[] = [];
    for (let i = section.start; i < section.end; i++) {
      const value = lines[i] ?? "";
      if (i === section.markerLine || isMarker(value)) continue;
      if (value.trim() === "") continue;
      lyricIndexes.push(i);
    }
    type Family = { letter: string; members: number[]; endWords: string[] };
    const families: Family[] = [];
    const assigned = new Map<number, { family: Family; slant: boolean }>();

    for (const index of lyricIndexes) {
      const word = endWord(lines[index] ?? "");
      let placed: { family: Family; slant: boolean } | null = null;
      if (word) {
        for (const family of families) {
          const strength = Math.max(
            ...family.endWords.map((other) => rhymeStrength(word, other)),
          );
          if (strength === 2) {
            placed = { family, slant: false };
            break;
          }
        }
        if (!placed) {
          for (const family of families) {
            const strength = Math.max(
              ...family.endWords.map((other) => rhymeStrength(word, other)),
            );
            if (strength === 1) {
              placed = { family, slant: true };
              break;
            }
          }
        }
      }
      if (!placed) {
        const family: Family = {
          letter: LETTERS[families.length % LETTERS.length] ?? "?",
          members: [],
          endWords: [],
        };
        families.push(family);
        placed = { family, slant: false };
      }
      placed.family.members.push(index);
      if (word) placed.family.endWords.push(word);
      assigned.set(index, placed);
    }

    for (const index of lyricIndexes) {
      const value = lines[index] ?? "";
      const word = endWord(value);
      const placed = assigned.get(index);
      const family = placed?.family;
      byLine.set(index, {
        letter: placed?.slant
          ? (family?.letter ?? "?").toLowerCase()
          : (family?.letter ?? "?"),
        slant: placed?.slant ?? false,
        familySize: family?.members.length ?? 1,
        endWord: word,
        syllables: syllablesInLine(value),
        rhymesWith: (family?.members ?? []).filter((m) => m !== index),
        sameEndWordAs: lyricIndexes.filter(
          (m) => m !== index && word !== "" && endWord(lines[m] ?? "") === word,
        ),
      });
    }

    sectionResults.push({
      scheme: lyricIndexes
        .map((index) => byLine.get(index)?.letter ?? "?")
        .join(" "),
      syllablePattern: lyricIndexes.map((index) =>
        syllablesInLine(lines[index] ?? ""),
      ),
      lineIndexes: lyricIndexes,
    });
  }

  return { byLine, sections: sectionResults };
}

/* Rhymes hiding inside one line: night/light, home/roam. */
export function internalRhymes(line: string): string[][] {
  const words = [...new Set(wordsIn(line).filter((w) => w.length > 2))];
  const groups: string[][] = [];
  const used = new Set<string>();
  for (const word of words) {
    if (used.has(word)) continue;
    const group = words.filter(
      (other) => other !== word && rhymeStrength(word, other) === 2,
    );
    if (group.length > 0) {
      const full = [word, ...group];
      full.forEach((w) => used.add(w));
      groups.push(full);
    }
  }
  return groups;
}
