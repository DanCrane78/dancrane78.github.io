// update everywhere — one guided pass inside release, at
// the same time: exact files, bios and captions to copy, your own links
// to open, ticks as you go, a countdown to launch time.
//
// honest limits: profile images and bios mostly have no public api.
// spotify and apple are manual inside their artist tools, instagram
// profile editing is limited to the app, amazon bios are not self-serve.
// posts can publish through approved apis later; this prototype is the
// guided one-tap pack. no passwords are asked for, ever.

import { useEffect, useState } from "react";
import {
  copyText,
  displayDate,
  downloadText,
  draftWriting,
  href,
  icsEscape,
  icsFold,
  instagramUrl,
  slugify,
  type SheetData,
} from "./press";

type Platform = {
  id: string;
  label: string;
  honest: string;
  where: string;
  file: (base: string, artist: string) => string;
  fileNote: string;
  bio: "oneLine" | "short" | "long" | "caption" | "metadata";
  bioNote: string;
  bioLimit?: number;
  steps: string[];
};

const PLATFORMS: Platform[] = [
  {
    id: "instagram", label: "instagram.",
    honest: "manual in the app. profile editing has no public api; posts can publish via approved apis later.",
    where: "app: profile → edit profile.",
    file: (_b, a) => `${a}_profile_1080x1080.jpg`,
    fileNote: "profile 1080 × 1080, circle-safe. feed 1080 × 1350, story 1080 × 1920 from prep.",
    bio: "oneLine", bioNote: "bio, 150 characters. one line plus the release link.", bioLimit: 150,
    steps: ["profile picture.", "bio and link.", "post the announcement.", "story with the release link."],
  },
  {
    id: "tiktok", label: "tiktok.",
    honest: "manual in the app. profile editing is app-only; posting apis need approval.",
    where: "app: profile → edit profile.",
    file: (_b, a) => `${a}_profile_1080x1080.jpg`,
    fileNote: "profile square, circle-safe. video cover 1080 × 1920 from prep.",
    bio: "oneLine", bioNote: "bio, 80 characters. keep it to the one line.", bioLimit: 80,
    steps: ["profile photo.", "bio.", "post the clip.", "pin the release video."],
  },
  {
    id: "youtube", label: "youtube.",
    honest: "manual in youtube studio. uploads can use the api later; channel branding cannot.",
    where: "youtube studio → customisation → profile.",
    file: (_b, a) => `${a}_banner_2560x1440.jpg`,
    fileNote: "banner 2560 × 1440, safe area in the middle. profile 1080 × 1080.",
    bio: "long", bioNote: "channel description. the long bio, links beneath.",
    steps: ["banner.", "profile picture.", "description and links.", "post or schedule the video."],
  },
  {
    id: "facebook", label: "facebook.",
    honest: "manual, or via meta tools you already use. no profile api here.",
    where: "page → settings, or edit page info.",
    file: (_b, a) => `${a}_banner_2560x1440.jpg`,
    fileNote: "cover from the banner crop. profile 1080 × 1080.",
    bio: "short", bioNote: "page bio. the short bio.",
    steps: ["profile picture.", "cover photo.", "bio and link.", "post the announcement."],
  },
  {
    id: "x", label: "x.",
    honest: "manual. profile editing via api is restricted; posting apis exist for later.",
    where: "profile → edit profile.",
    file: (_b, a) => `${a}_banner_2560x1440.jpg`,
    fileNote: "header from the banner crop. profile 1080 × 1080.",
    bio: "oneLine", bioNote: "bio, 160 characters. one line plus link.", bioLimit: 160,
    steps: ["profile picture.", "header.", "bio and link.", "post the announcement."],
  },
  {
    id: "spotify", label: "spotify.",
    honest: "manual in spotify for artists. no api edits your profile; claim it there first.",
    where: "spotify for artists → profile.",
    file: (_b, a) => `${a}_profile_1080x1080.jpg`,
    fileNote: "artist image square, big and clear. canvas is vertical video, in the tool.",
    bio: "long", bioNote: "artist bio in spotify for artists. the long bio.",
    steps: ["artist image.", "bio.", "artist pick: the release.", "check the release is live and correct."],
  },
  {
    id: "apple", label: "apple music.",
    honest: "manual in apple music for artists. image is reviewed; claim needs music live five business days.",
    where: "apple music for artists → artist page.",
    file: (_b, a) => `${a}_profile_1080x1080.jpg`,
    fileNote: "artist image square, no text or logos. bigger is better.",
    bio: "long", bioNote: "keep the long bio ready; apple takes image and details in the tool.",
    steps: ["artist image.", "check the release page.", "share the apple link in the pack."],
  },
  {
    id: "amazon", label: "amazon music.",
    honest: "manual in amazon music for artists. bios there are not self-serve; images are.",
    where: "amazon music for artists → profile and tools.",
    file: (_b, a) => `${a}_banner_2560x1440.jpg`,
    fileNote: "background image wide, face upper middle. profile square too.",
    bio: "short", bioNote: "no self-serve bio; keep the short bio for pitches and support.",
    steps: ["profile image.", "background image.", "check the release page."],
  },
  {
    id: "bandcamp", label: "bandcamp.",
    honest: "manual on your page. bandcamp has no profile api; you own the page, so it is quick.",
    where: "your page → edit profile.",
    file: (b) => `${b}_cover_3000x3000.jpg`,
    fileNote: "cover 3000 × 3000. artist image square. header from the banner.",
    bio: "short", bioNote: "bio, concise; long text gets cut. the short bio.",
    steps: ["artist image and header.", "bio and links.", "release page live, price set.", "message followers."],
  },
  {
    id: "soundcloud", label: "soundcloud.",
    honest: "manual on the web. profile editing is in the browser; uploads can use the api later.",
    where: "profile → edit.",
    file: (_b, a) => `${a}_banner_2560x1440.jpg`,
    fileNote: "header wide from the banner crop. profile 1080 × 1080. track art square.",
    bio: "short", bioNote: "bio. the short bio, links beneath.",
    steps: ["profile picture and header.", "bio and links.", "track up with artwork.", "pin the release."],
  },
  {
    id: "distributor", label: "distributor.",
    honest: "manual in your distributor dashboard. this is where spotify, apple and amazon get the release.",
    where: "your distributor → the release.",
    file: (b) => `${b}_cover_3000x3000.jpg`,
    fileNote: "cover 3000 × 3000, no borders, no logos, no web addresses.",
    bio: "metadata", bioNote: "release details as text: titles, genre, isrc, upc, credits.",
    steps: ["audio and cover uploaded.", "release details checked.", "release date set.", "pitch submitted where offered."],
  },
];

function bios(data: SheetData): Record<Platform["bio"], string> {
  const draft = draftWriting(data, "radio");
  const link = data.release.link.trim() ? href(data.release.link) : "";
  const oneLine = [data.oneLine.trim() || draft.oneLine, link].filter(Boolean).join("\n");
  const metadata = [
    ["artist", data.artist.trim()],
    ["release", data.release.title.trim()],
    ["kind", data.release.kind.trim()],
    ["date", data.release.date ? displayDate(data.release.date) : ""],
    ["genre", data.prep.genre.trim()],
    ["label", data.prep.label.trim()],
    ["isrc", data.prep.isrc.trim()],
    ["upc", data.prep.upc.trim()],
    ["language", data.prep.language.trim()],
    ["explicit", data.prep.explicit.trim()],
    ["copyright", data.prep.copyright.trim()],
    ["publishing", data.prep.publishing.trim()],
    ["credits", data.credits.trim()],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  return {
    oneLine,
    short: data.bioShort.trim() || draft.bio,
    // no long bio written: the short one stands in, said plainly in the ui
    // note below rather than pretending it is the long version.
    long: data.bioLong.trim() || data.bioShort.trim() || draft.bio,
    caption: [draft.caption, link].filter(Boolean).join("\n"),
    metadata,
  };
}

function prefillLink(data: SheetData, id: string): string {
  switch (id) {
    case "instagram":
      return data.socials.instagram.trim() ? instagramUrl(data.socials.instagram) : "";
    case "youtube":
      return data.socials.youtube.trim() ? href(data.socials.youtube) : "";
    case "spotify":
      return data.socials.spotify.trim() ? href(data.socials.spotify) : "";
    case "bandcamp":
      return data.socials.bandcamp.trim() ? href(data.socials.bandcamp) : "";
    default:
      return "";
  }
}

export function LaunchRoom({
  data,
  update,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  say: (msg: string) => void;
}) {
  const launch = data.launch;
  const setLaunch = (patch: Partial<SheetData["launch"]>) =>
    update({ launch: { ...launch, ...patch } });
  const [now, setNow] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>("instagram");

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const artist = slugify(data.artist) || "artist";
  const releaseSlug = slugify(data.release.title);
  const base = releaseSlug ? `${artist}_${releaseSlug}` : artist;
  const copy = bios(data);
  const totalSteps = PLATFORMS.reduce((n, p) => n + p.steps.length, 0);
  const knownSteps = new Set(PLATFORMS.flatMap((p) => p.steps.map((_, i) => `${p.id}:${i}`)));
  const doneCount = launch.done.filter((d) => knownSteps.has(d)).length;

  const launchParsed = launch.at ? new Date(launch.at) : null;
  const launchDate = launchParsed && !Number.isNaN(launchParsed.getTime()) ? launchParsed : null;
  const diff = launchDate ? launchDate.getTime() - now : null;
  const countdown =
    diff === null
      ? "set a launch time and the countdown starts."
      : diff <= 0
        ? "launch time. go."
        : (() => {
            const s = Math.floor(diff / 1000);
            const d = Math.floor(s / 86400);
            const h = Math.floor((s % 86400) / 3600);
            const m = Math.floor((s % 3600) / 60);
            const sec = s % 60;
            return `${d > 0 ? `${d}d ` : ""}${h}h ${m}m ${sec}s to launch.`;
          })();

  const reminder = [
    `reminder: ${data.artist.trim() || "artist"}${data.release.title.trim() ? ` — “${data.release.title.trim()}”` : ""} launch${launchDate ? ` at ${launchDate.toLocaleString()}` : ""}.`,
    "update everywhere in one pass: instagram, tiktok, youtube, facebook, x, spotify, apple, amazon, bandcamp, soundcloud, distributor.",
    "files, bios and captions are in press, in release under update everywhere. tick each platform as it lands.",
  ].join("\n");

  const packText = PLATFORMS.map((p) =>
    [
      `${p.label} ${p.where}`,
      `file: ${p.file(base, artist)} (${p.fileNote})`,
      `bio: ${copy[p.bio]}`,
      `caption: ${copy.caption}`,
    ].join("\n"),
  ).join("\n\n");

  const sharePack = async () => {
    const text = `${copy.caption}\n\n${reminder}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${data.artist.trim() || "artist"} launch.`, text });
        say("share sheet opened.");
        return;
      } catch (e) {
        // closing the share sheet is a choice, not a failure: do not copy.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    say((await copyText(text)) ? "share text copied. paste it anywhere." : "copy didn’t work here.");
  };

  const downloadReminder = () => {
    if (!launchDate) {
      say("set a launch time first.");
      return;
    }
    const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//press//launch//EN",
      "BEGIN:VEVENT",
      `UID:${base}-launch@press`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(launchDate)}`,
      `DTEND:${stamp(new Date(launchDate.getTime() + 3600_000))}`,
      `SUMMARY:${icsEscape(`${data.artist.trim() || "artist"} launch${data.release.title.trim() ? ` — ${data.release.title.trim()}` : ""}.`)}`,
      `DESCRIPTION:${icsEscape(reminder)}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT60M",
      "ACTION:DISPLAY",
      "DESCRIPTION:launch in one hour. open press, release, update everywhere.",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .join("\r\n")
      .split("\r\n")
      .map(icsFold)
      .join("\r\n");
    downloadText(ics, `${base}_launch-reminder.ics`, "text/calendar");
    say("calendar reminder sent to downloads (check it arrived). open it to add it.");
  };

  const copyBtn = (label: string, text: string) => (
    <button
      key={label}
      type="button"
      disabled={!text.trim()}
      aria-label={`copy ${label}`}
      onClick={async () => say((await copyText(text)) ? `${label} copied.` : "copy didn’t work here.")}
      className="border border-[var(--text)] px-3 py-2 text-sm disabled:opacity-40"
    >
      copy {label}
    </button>
  );

  return (
    <div>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--dim)]">
        honest bit: profile pictures and bios mostly have no public api, so press cannot push them
        for you. spotify and apple are manual inside their artist tools, instagram profile editing
        lives in the app, amazon bios are not self-serve. posts can publish through approved apis
        later. here you get the exact file, bio and caption for each place, your link to open, and
        a tick when it lands. no passwords, ever.
      </p>

      {/* countdown + reminder */}
      <section className="mt-8 border-t border-[var(--border)] pt-5">
        <h3 className="text-xl font-light">launch time.</h3>
        <p className="mt-1 text-3xl font-light" role="status">
          {countdown}
        </p>
        <div className="mt-3 grid gap-x-6 sm:grid-cols-2">
          <div>
            <label htmlFor="launch-at" className="text-sm text-[var(--accent)]">
              date and time.
            </label>
            <input
              id="launch-at"
              aria-label="launch date and time"
              type="datetime-local"
              value={launch.at}
              onChange={(e) => setLaunch({ at: e.target.value })}
              className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <p className="text-sm text-[var(--accent)]">progress.</p>
            <p className="mt-1 py-3 text-base" role="status">
              {doneCount} of {totalSteps} steps ticked.
              {doneCount === totalSteps ? " everywhere updated. done." : ""}
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={sharePack} className="border border-[var(--text)] px-5 py-3">
            share the launch.
          </button>
          {copyBtn("reminder text.", reminder)}
          <button type="button" onClick={downloadReminder} className="border border-[var(--text)] px-5 py-3">
            calendar reminder.
          </button>
          {copyBtn("all platforms.", packText)}
          {doneCount > 0 && (
            <button
              type="button"
              onClick={() => setLaunch({ done: [] })}
              className="px-3 py-3 text-[var(--dim)] underline"
            >
              untick all.
            </button>
          )}
        </div>
        <p className="mt-3 max-w-xl whitespace-pre-line text-sm leading-relaxed text-[var(--dim)]">
          {reminder}
        </p>
      </section>

      {/* platforms */}
      <section className="mt-10 border-t border-[var(--border)] pt-5">
        <h3 className="text-xl font-light">platforms.</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">
          open one, copy, paste, tick. your links are yours — paste each profile or settings link
          once and it is kept here.
        </p>
        <div className="mt-4">
          {PLATFORMS.map((p) => {
            const open = openId === p.id;
            const pDone = p.steps.filter((_, i) => launch.done.includes(`${p.id}:${i}`)).length;
            const link = launch.links[p.id] ?? prefillLink(data, p.id);
            return (
              <div key={p.id} className="border-t border-[var(--border)]">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : p.id)}
                  className="flex w-full items-baseline justify-between py-4 text-left"
                >
                  <span className="text-xl">
                    {p.label}{" "}
                    <span className="text-sm text-[var(--dim)]">
                      {pDone}/{p.steps.length}
                      {pDone === p.steps.length ? " done." : ""}
                    </span>
                  </span>
                  <span className="text-sm text-[var(--dim)]">{open ? "close." : "open."}</span>
                </button>
                {open && (
                  <div className="pb-6">
                    <p className="max-w-xl text-sm leading-relaxed text-[var(--dim)]">{p.honest}</p>
                    <p className="mt-1 text-sm">
                      where: <span className="text-[var(--dim)]">{p.where}</span>
                    </p>

                    <div className="mt-4">
                      <label htmlFor={`launch-link-${p.id}`} className="text-sm text-[var(--accent)]">
                        your {p.label} link. (profile or settings)
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          id={`launch-link-${p.id}`}
                          value={link}
                          placeholder="paste your link once"
                          onChange={(e) =>
                            setLaunch({ links: { ...launch.links, [p.id]: e.target.value } })
                          }
                          className="min-w-0 flex-1 border border-[var(--border)] bg-transparent px-3 py-3 text-base placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        {link.trim() ? (
                          <a
                            href={href(link)}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-none border border-[var(--text)] px-5 py-3"
                          >
                            open.
                          </a>
                        ) : (
                          <span className="flex-none border border-[var(--border)] px-5 py-3 text-[var(--dim)]">
                            open.
                          </span>
                        )}
                      </div>
                    </div>

                    {p.id === "apple" && (
                      <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
                        not claimed yet?{" "}
                        <a
                          href="https://artists.apple.com/support/1101-claim-your-account"
                          target="_blank"
                          rel="noreferrer"
                          className="underline"
                        >
                          apple’s claim-your-account help.
                        </a>{" "}
                        that is their help page, not your artist link.
                      </p>
                    )}
                    <p className="mt-4 text-sm text-[var(--accent)]">exact file.</p>
                    <p className="mt-1 break-all">
                      {p.file(base, artist)}{" "}
                      <span className="text-sm text-[var(--dim)]">{p.fileNote} make it in pack.</span>
                    </p>

                    <p className="mt-4 text-sm text-[var(--accent)]">bio. {p.bioNote}</p>
                    <p className="mt-1 whitespace-pre-line leading-relaxed">{copy[p.bio] || "blank. fill the sheet first."}</p>
                    {copy[p.bio] && (
                      <p
                        className={`mt-1 text-sm ${p.bioLimit && copy[p.bio].length > p.bioLimit ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
                        role={p.bioLimit && copy[p.bio].length > p.bioLimit ? "alert" : undefined}
                      >
                        {copy[p.bio].length} characters
                        {p.bioLimit
                          ? copy[p.bio].length > p.bioLimit
                            ? ` — over the ${p.bioLimit} limit. shorten the one line on sheet, or trim when you paste.`
                            : ` of ${p.bioLimit}.`
                          : "."}
                        {p.bio === "long" && !data.bioLong.trim()
                          ? " no long bio written yet, so this is your short one standing in."
                          : ""}
                        {p.bio === "short" && !data.bioShort.trim()
                          ? " no short bio written yet, so this is a draft from your sheet facts. edit it on sheet."
                          : ""}
                      </p>
                    )}

                    <p className="mt-4 text-sm text-[var(--accent)]">caption.</p>
                    <p className="mt-1 whitespace-pre-line leading-relaxed">{copy.caption}</p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {copyBtn("file name.", p.file(base, artist))}
                      {copyBtn("bio.", copy[p.bio])}
                      {copyBtn("caption.", copy.caption)}
                      {data.release.link.trim() && copyBtn("release link.", href(data.release.link))}
                    </div>

                    <ul className="mt-4">
                      {p.steps.map((step, i) => {
                        const id = `${p.id}:${i}`;
                        const done = launch.done.includes(id);
                        return (
                          <li key={id} className="border-b border-[var(--border)]">
                            <label className="flex cursor-pointer items-start gap-3 py-3">
                              <input
                                type="checkbox"
                                checked={done}
                                onChange={() =>
                                  setLaunch({
                                    done: done
                                      ? launch.done.filter((d) => d !== id)
                                      : [...launch.done, id],
                                  })
                                }
                                className="mt-1 h-5 w-5 flex-none accent-[var(--accent)]"
                              />
                              <span className={done ? "text-[var(--dim)] line-through" : ""}>{step}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
