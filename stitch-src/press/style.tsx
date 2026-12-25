// writing dropdowns, in about (step 4 on sheet). choices save with the
// sheet and are recorded in the look guide.

import { useEffect, useId } from "react";
import {
  AUDIENCES,
  BIO_LENGTHS,
  CRAZY_STYLES,
  ERA_STYLES,
  GENRES,
  TONES,
  VOICES,
  WRITING_STYLES,
  crazyDef,
  eraDef,
  googleFontUrl,
  type SheetData,
  type Writing,
} from "./press";

export const selectCls =
  "w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base focus:border-[var(--accent)] focus:outline-none";

export function StyleSelect({
  label,
  value,
  onChange,
  options,
  hint,
  idPrefix = "",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { id: string; label: string }[];
  hint?: string;
  idPrefix?: string;
}) {
  const uid = useId().replace(/[^a-z0-9]+/gi, "");
  const id = `${idPrefix}s-${uid}`;
  return (
    <div className="mt-4">
      <label htmlFor={id} className="text-sm text-[var(--accent)]">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${selectCls} mt-1`}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && <p className="mt-1 text-sm text-[var(--dim)]">{hint}</p>}
    </div>
  );
}

export function WritingControls({
  data,
  update,
  compact = false,
  say,
  idPrefix = "",
  aboutOnly = false,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  compact?: boolean;
  say?: (msg: string) => void;
  idPrefix?: string;
  /** about section: writing, tone, length, audience, era, crazy only. */
  aboutOnly?: boolean;
}) {
  const w = data.writing;
  const set = (patch: Partial<Writing>) => update({ writing: { ...w, ...patch } });
  const genre = data.prep.genre.trim();
  const genreOptions = [
    { id: "", label: "not set." },
    ...GENRES.map((g) => ({ id: g, label: `${g}.` })),
    ...(genre && !GENRES.includes(genre) ? [{ id: genre, label: `${genre}. (typed in pack)` }] : []),
  ];
  const styleHint = WRITING_STYLES.find((s) => s.id === w.style)?.hint;
  const era = eraDef(w.era);
  const crazy = crazyDef(w.crazy);

  return (
    <div>
      <div className={aboutOnly ? "grid grid-cols-2 gap-x-3" : "grid gap-x-6 sm:grid-cols-2"}>
        <StyleSelect
          idPrefix={idPrefix}
          label="writing style."
          value={w.style}
          onChange={(v) => set({ style: v as Writing["style"] })}
          options={WRITING_STYLES}
          hint={styleHint}
        />
        <StyleSelect
          idPrefix={idPrefix}
          label="tone."
          value={w.tone}
          onChange={(v) => set({ tone: v as Writing["tone"] })}
          options={TONES}
        />
        <StyleSelect
          idPrefix={idPrefix}
          label="bio length."
          value={w.bioLength}
          onChange={(v) => set({ bioLength: v as Writing["bioLength"] })}
          options={BIO_LENGTHS.map((b) => ({ id: b.id, label: `${b.label} ${b.aim}.` }))}
        />
        <StyleSelect
          idPrefix={idPrefix}
          label="audience."
          value={w.audience}
          onChange={(v) => set({ audience: v as Writing["audience"] })}
          options={AUDIENCES}
        />
        <StyleSelect
          idPrefix={idPrefix}
          label="voice."
          value={w.voice}
          onChange={(v) => set({ voice: v as Writing["voice"] })}
          options={VOICES}
        />
        <StyleSelect
          idPrefix={idPrefix}
          label="genre."
          value={genre}
          onChange={(v) => update({ prep: { ...data.prep, genre: v } })}
          options={genreOptions}
          hint="also fills release details in pack."
        />
        <StyleSelect
          idPrefix={idPrefix}
          label="crazy style. (social, cover, poster)"
          value={w.crazy}
          onChange={(v) => set({ crazy: v as Writing["crazy"], era: v ? "" : w.era })}
          options={[{ id: "", label: "none. keep it clean." }, ...CRAZY_STYLES]}
          hint={crazy ? "applies to templates, artwork prompts and captions." : undefined}
        />
        <StyleSelect
          idPrefix={idPrefix}
          label="musical era. (up to 1950s)"
          value={w.era}
          onChange={(v) => set({ era: v as Writing["era"], crazy: v ? "" : w.crazy })}
          options={[
            { id: "", label: "none." },
            ...ERA_STYLES.map((e) => ({ id: e.id, label: `${e.label} ${e.years}.` })),
          ]}
          hint={era ? `${era.font.toLowerCase()}, ${era.effect}.` : undefined}
        />
      </div>

      <button
        type="button"
        aria-pressed={w.readablePress}
        onClick={() => set({ readablePress: !w.readablePress })}
        className={`mt-5 w-full border px-4 py-3 text-left ${
          w.readablePress
            ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
            : "border-[var(--text)]"
        }`}
      >
        {w.readablePress
          ? "readable press version. on. crazy stays on social, cover and poster."
          : "readable press version. off. crazy reaches the press sheet too."}
      </button>

      {!compact && era && <EraPreview data={data} update={update} say={say} />}
    </div>
  );
}

/** era preview: the name in era type and colours, with the guide notes. */
export function EraPreview({
  data,
  update,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  say?: (msg: string) => void;
}) {
  const era = eraDef(data.writing.era);

  useEffect(() => {
    if (!era) return;
    const id = `era-font-${era.id}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = googleFontUrl(era.font);
    document.head.appendChild(link);
  }, [era]);

  if (!era) return null;
  const artist = (data.artist.trim() || "your name").toLowerCase();
  const release = data.release.title.trim().toLowerCase();

  const apply = () => {
    update({
      guide: {
        ...data.guide,
        paper: era.paper,
        ink: era.ink,
        accent: era.accent,
        font: era.font,
        fontSource: "google",
        imagery: era.imagery,
        voiceDo: `${era.voice}.`,
        voiceDont: "no invented numbers. no modern slang in era dress. body text stays readable.",
      },
    });
    say?.(`${era.label} applied to your look guide.`);
  };

  return (
    <div className="mt-5">
      <div
        className="border border-[var(--border)] p-6 text-center"
        style={{ background: era.paper, color: era.ink }}
      >
        <div
          className="text-4xl leading-tight sm:text-5xl"
          style={{ fontFamily: `"${era.font}", Georgia, serif` }}
        >
          {artist}
          {data.guide.fullStops ? "." : ""}
        </div>
        {release && (
          <div className="mt-2 text-lg" style={{ color: era.accent }}>
            “{release}”
          </div>
        )}
        <div className="mx-auto mt-4 h-1 w-24" style={{ background: era.accent }} />
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed">
          {data.oneLine.trim() || "your one line goes here."}
        </p>
        <p className="mt-3 text-sm" style={{ color: era.accent }}>
          {era.label} {era.years}. {era.font.toLowerCase()}.
        </p>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 text-base sm:grid-cols-2">
        <div>
          <dt className="text-sm text-[var(--accent)]">colours.</dt>
          <dd className="mt-1 flex items-center gap-2">
            {[era.paper, era.ink, era.accent].map((c) => (
              <span key={c} className="flex items-center gap-1 text-sm">
                <span className="h-4 w-4 border border-black/20" style={{ background: c }} aria-hidden />
                {c}
              </span>
            ))}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--accent)]">texture and effects.</dt>
          <dd className="mt-1">{era.effect}.</dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--accent)]">layout.</dt>
          <dd className="mt-1">{era.layout}.</dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--accent)]">writing voice.</dt>
          <dd className="mt-1">{era.voice}.</dd>
        </div>
      </dl>
      <p className="mt-4 max-w-xl leading-relaxed text-[var(--dim)]">{era.notes}</p>
      <button
        type="button"
        onClick={apply}
        className="mt-4 border border-[var(--text)] px-5 py-3"
      >
        apply {era.label} to my look.
      </button>
      <p className="mt-2 text-sm text-[var(--dim)]">
        sets colours, font, imagery and voice rules in the guide. the sheet and pack follow. undo by
        picking a starting point in look.
      </p>
    </div>
  );
}
