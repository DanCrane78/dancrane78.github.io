import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api } from "./api";
import {
  AUDIENCES,
  BIO_LENGTHS,
  CRAZY_STYLES,
  ERA_STYLES,
  TONES,
  VOICES,
  WRITING_STYLES,
  VERSIONS,
  blankData,
  clampSheetData,
  buildPitch,
  buildSheetHtml,
  copyText,
  displayLink,
  downloadText,
  exportOutcomeMessage,
  shareOrDownloadBlob,
  draftWriting,
  fontStack,
  googleFontUrl,
  href,
  releaseMeta,
  ruled,
  sheetCrazy,
  sheetIsBlank,
  slugify,
  visibleBlocks,
  footerLines,
  words,
  type Sheet,
  type SheetData,
  type Version,
} from "./press";
import { Prep, packDoneCount, packTotal } from "./prep";
import { LogoGenerator, LogoMark } from "./logo";
import { effectiveLogo, logoGoogleFontUrl, logoSvg } from "./logo-core";
import { GuideBuilder } from "./guide";
import { WritingControls } from "./style";
import { ReleaseRoom } from "./release";

type Tab = "sheet" | "pack" | "release";

export function App() {
  const queryClient = useQueryClient();
  const sheetsQuery = useQuery({ queryKey: ["sheets"], queryFn: () => api.listSheets({}) });
  const [activeId, setActiveId] = useState<number | null>(null);
  const [appError, setAppError] = useState("");

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["sheets"] });
  const create = useMutation({
    mutationFn: () => api.saveSheet({ id: null, name: "untitled sheet.", data: blankData() }),
    onSuccess: ({ sheet }) => {
      setActiveId(sheet.id);
      invalidate();
    },
    onError: () => setAppError("couldn’t start a new sheet. check your connection and try again."),
  });
  const duplicate = useMutation({
    mutationFn: (id: number) => api.duplicateSheet({ id }),
    onSuccess: ({ sheet }) => {
      setActiveId(sheet.id);
      invalidate();
    },
    onError: () => setAppError("couldn’t duplicate that sheet. check your connection and try again."),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteSheet({ id }),
    onSuccess: () => {
      setActiveId(null);
      invalidate();
    },
    onError: () => setAppError("couldn’t delete that sheet. check your connection and try again."),
  });

  const sheets = sheetsQuery.data?.sheets ?? [];
  const active = sheets.find((s) => s.id === activeId) ?? sheets[0] ?? null;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
        {appError && (
          <p role="alert" className="no-print pt-4 text-base">
            {appError}{" "}
            <button type="button" onClick={() => setAppError("")} className="underline">
              dismiss.
            </button>
          </p>
        )}
        {sheetsQuery.isPending ? (
          <p className="py-16 text-lg">opening press.</p>
        ) : sheetsQuery.error ? (
          <div className="py-16">
            <p className="text-lg">couldn’t open your sheets.</p>
            <button
              type="button"
              onClick={() => sheetsQuery.refetch()}
              className="mt-4 border border-[var(--text)] px-5 py-3 text-base"
            >
              try again.
            </button>
          </div>
        ) : !active ? (
          <div className="py-16">
            <p className="max-w-md text-2xl font-light leading-snug">
              one page that says who you are, what’s out, and where to hear it.
            </p>
            <p className="mt-3 max-w-md text-base text-[var(--dim)]">
              radio, venue and blog versions. nothing invented, blanks left out.
            </p>
            <button
              type="button"
              disabled={create.isPending}
              onClick={() => create.mutate()}
              className="mt-8 bg-[var(--accent)] px-8 py-4 text-lg text-[var(--on-accent)] disabled:opacity-50"
            >
              start a sheet.
            </button>

          </div>
        ) : (
          <Workspace
            key={active.id}
            sheet={active}
            sheets={sheets}
            onSelect={setActiveId}
            onNew={() => create.mutate()}
            onDuplicate={() => duplicate.mutate(active.id)}
            onDelete={() => remove.mutate(active.id)}
            busy={create.isPending || duplicate.isPending || remove.isPending}
          />
        )}
        <MergePackFooter />
      </main>
    </div>
  );
}

// ---- merge pack: exact prototype source for Claude Code ----
// One quiet collapsed footer at the very bottom, nowhere else.
// The pack carries this prototype's exact current source in one
// file, so Claude merges press. into stitch song. instead of
// rebuilding it. See mergePack.ts for how the source stays
// current. It builds when the footer is opened, not on page
// load: the source is big, and nobody who never opens this
// should pay for it. Built once and kept, so every route out
// (share, copy, show, download) hands over the same pack, and
// the share sheet opens straight off the tap.
function MergePackFooter() {
  const [text, setText] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const cache = useRef("");
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  const getPack = async (): Promise<string> => {
    if (cache.current) return cache.current;
    setBusy(true);
    try {
      const { buildMergePack } = await import("./mergePack");
      const built = await buildMergePack();
      cache.current = built;
      setText(built);
      return built;
    } finally {
      setBusy(false);
    }
  };

  const failed = () => setMessage("the merge pack didn’t build here. try again.");

  // first choice on iphone: the share sheet, with the pack as a
  // real file, so "save to files" puts it in files where it can
  // be found again. a download inside this app may go nowhere.
  const sharePack = async () => {
    let pack: string;
    try {
      pack = cache.current || (await getPack());
    } catch {
      failed();
      return;
    }
    const nav = navigator as Navigator & {
      canShare?: (data: { files: File[] }) => boolean;
      share?: (data: { files: File[]; title: string }) => Promise<void>;
    };
    if (typeof nav.share !== "function") {
      setShown(true);
      setMessage("share isn’t available here. copy the pack, or select it below.");
      return;
    }
    // .md first. some share sheets only take plain text, so the
    // same pack is offered as plain text, then as a .txt file.
    // the words inside are identical either way.
    const candidates = [
      new File([pack], "press-merge-pack.md", { type: "text/markdown" }),
      new File([pack], "press-merge-pack.md", { type: "text/plain" }),
      new File([pack], "press-merge-pack.txt", { type: "text/plain" }),
    ];
    const file =
      typeof nav.canShare === "function"
        ? candidates.find((candidate) => nav.canShare?.({ files: [candidate] }))
        : candidates[0];
    if (!file) {
      setShown(true);
      setMessage("share won’t take the file here. copy the pack, or select it below.");
      return;
    }
    try {
      await nav.share({ files: [file], title: "press. merge pack." });
      setMessage("shared. if you saved it to files, it is in files now.");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setMessage("share cancelled. nothing sent.");
      } else {
        setShown(true);
        setMessage("share didn’t work here. copy the pack, or select it below.");
      }
    }
  };

  const copyPack = async () => {
    try {
      const pack = await getPack();
      await navigator.clipboard.writeText(pack);
      setMessage("merge pack copied. paste it into claude, or into a note to keep it.");
    } catch {
      if (cache.current) {
        setShown(true);
        setMessage("copy didn’t work here. the pack is below. tap select all. then copy.");
      } else {
        failed();
      }
    }
  };

  const toggleShown = async () => {
    if (shown) {
      setShown(false);
      return;
    }
    try {
      await getPack();
      setShown(true);
    } catch {
      failed();
    }
  };

  const selectPack = () => {
    const area = areaRef.current;
    if (!area) return;
    area.focus();
    area.select();
    setMessage("all selected. long-press the text and copy.");
  };

  const downloadPack = async () => {
    try {
      const pack = await getPack();
      downloadText(pack, "press-merge-pack.md", "text/markdown");
      setMessage("merge pack download started. check it arrived — if it is not in files, use share instead.");
    } catch {
      failed();
    }
  };

  const buttonClass =
    "border border-[var(--border)] px-3 py-2 text-sm lowercase text-[var(--dim)] disabled:opacity-40";

  return (
    <footer className="no-print mt-16 border-t border-[var(--border)] pt-4">
      <details
        onToggle={(e) => {
          if (e.currentTarget.open) void getPack().catch(() => {});
        }}
      >
        <summary className="cursor-pointer text-sm lowercase text-[var(--dim)]">merge pack.</summary>
        <p className="pt-2 text-sm lowercase leading-snug text-[var(--dim)]">
          the full current code, one file, for merging into stitch song. share first on iphone, then
          save to files.
        </p>
        <div className="flex flex-wrap gap-2 pt-3">
          <button
            type="button"
            className={buttonClass}
            disabled={busy}
            aria-label="share the merge pack. one file with the full current code of this prototype and notes for merging it into stitch song. on iphone, save it to files from the share sheet."
            onClick={() => void sharePack()}
          >
            share merge pack.
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={busy}
            aria-label="copy the merge pack to the clipboard, ready to paste into claude or a note"
            onClick={() => void copyPack()}
          >
            copy merge pack.
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={busy}
            aria-expanded={shown}
            aria-label={
              shown
                ? "hide the merge pack text"
                : "show the merge pack in full, as text you can select and copy"
            }
            onClick={() => void toggleShown()}
          >
            {shown ? "hide merge pack." : "show merge pack."}
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={busy}
            aria-label="download the merge pack. one file with the full current code of this prototype and notes for merging it into stitch song."
            onClick={() => void downloadPack()}
          >
            download merge pack.
          </button>
        </div>
        {busy && (
          <p role="status" className="pt-2 text-sm lowercase text-[var(--dim)]">
            building the pack.
          </p>
        )}
        {message && (
          <p role="status" aria-live="polite" className="pt-2 text-sm lowercase text-[var(--dim)]">
            {message}
          </p>
        )}
        {shown && text && (
          <div className="pt-4">
            <label htmlFor="merge-pack-text" className="block text-base lowercase">
              the merge pack, in full.
            </label>
            <textarea
              id="merge-pack-text"
              ref={areaRef}
              readOnly
              value={text}
              rows={12}
              spellCheck={false}
              aria-label="the merge pack in full. select all of it and copy it."
              className="mt-2 w-full border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs leading-relaxed text-[var(--text)]"
            />
            <div className="flex flex-wrap items-center gap-3 pt-3">
              <button
                type="button"
                className={buttonClass}
                aria-label="select all of the merge pack text"
                onClick={selectPack}
              >
                select all.
              </button>
              <p className="text-sm lowercase leading-snug text-[var(--dim)]">
                select all, long-press, copy.
              </p>
            </div>
          </div>
        )}
      </details>
    </footer>
  );
}

function Workspace({
  sheet,
  sheets,
  onSelect,
  onNew,
  onDuplicate,
  onDelete,
  busy,
}: {
  sheet: Sheet;
  sheets: Sheet[];
  onSelect: (id: number) => void;
  onNew: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const [data, setData] = useState<SheetData>(sheet.data);
  const [name, setName] = useState(sheet.name);
  const [photoUrl, setPhotoUrl] = useState<string | null>(sheet.photoUrl);
  const [tab, setTab] = useState<Tab>("sheet");
  // tabs mount on first visit, then stay mounted (hidden) so drafts,
  // undo history, crop positions and generated images survive a switch.
  const [visited, setVisited] = useState<Record<Tab, boolean>>({
    sheet: true,
    pack: false,
    release: false,
  });
  const goTab = (next: Tab) => {
    setVisited((v) => ({ ...v, [next]: true }));
    setTab(next);
  };
  const [photoBusy, setPhotoBusy] = useState(false);
  const [version, setVersion] = useState<Version>("radio");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [notice, setNotice] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [packLanding, setPackLanding] = useState(false);
  const firstRender = useRef(true);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const guide = data.guide;
  const update = (patch: Partial<SheetData>) =>
    setData((d) => clampSheetData({ ...d, ...patch }));

  // load the guide's google font, if it uses one.
  useEffect(() => {
    if (guide.fontSource !== "google") return;
    const id = "press-guide-font";
    let link = document.getElementById(id) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    link.href = googleFontUrl(guide.font);
  }, [guide.font, guide.fontSource]);

  // load the logo font too, when the logo sits on the sheet.
  useEffect(() => {
    if (!data.logo.useOnSheet || data.logo.fontSource !== "google") return;
    const id = `logo-font-${data.logo.font.replace(/\s+/g, "-")}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = logoGoogleFontUrl(data.logo.font);
    document.head.appendChild(link);
  }, [data.logo.useOnSheet, data.logo.font, data.logo.fontSource]);

  // autosave, debounced and serialised: one save in flight at a time,
  // edits made during a save queue behind it, and every save carries
  // the version it was based on so a stale tab can never overwrite
  // newer work. unsaved words also sit in a device draft, so a reload
  // or a dead connection does not lose them.
  const latest = useRef({ data, name });
  latest.current = { data, name };
  const dirty = useRef(false);
  const inFlight = useRef(false);
  const saveQueued = useRef(false);
  const baseUpdatedAt = useRef(sheet.updatedAt);
  const [conflict, setConflict] = useState<Sheet | null>(null);
  const conflictRef = useRef<Sheet | null>(null);
  conflictRef.current = conflict;
  const [salvageConfirmed, setSalvageConfirmed] = useState(false);
  const salvageConfirmedRef = useRef(false);
  salvageConfirmedRef.current = salvageConfirmed;
  const salvageBlocked = sheet.salvageWarning && !salvageConfirmed;
  const draftKey = `press.draft.${sheet.id}`;
  const [draftFound, setDraftFound] = useState<{
    data: SheetData;
    name: string;
    at: number;
  } | null>(null);

  // a draft newer than the saved sheet means the last session ended
  // before its words landed. offer it back, preview first.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw) as { data: SheetData; name: string; at: number };
      const differs =
        JSON.stringify(draft.data) !== JSON.stringify(sheet.data) || draft.name !== sheet.name;
      if (differs && draft.at > Date.parse(sheet.updatedAt)) setDraftFound(draft);
      else localStorage.removeItem(draftKey);
    } catch {
      // an unreadable draft is left alone rather than guessed at.
    }
    // once, on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const writeDraft = () => {
    try {
      const text = JSON.stringify({ ...latest.current, at: Date.now() });
      if (text.length < 1_500_000) localStorage.setItem(draftKey, text);
    } catch {
      // quota: the server autosave is still the main path.
    }
  };
  const clearDraft = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // nothing to clear.
    }
  };

  const saveNow = () => {
    if (!dirty.current) return;
    if (conflictRef.current || (sheet.salvageWarning && !salvageConfirmedRef.current)) {
      // blocked until the artist chooses. words stay on screen + draft.
      setSaveState("error");
      return;
    }
    if (inFlight.current) {
      saveQueued.current = true;
      return;
    }
    inFlight.current = true;
    dirty.current = false;
    let succeeded = false;
    const sent = latest.current;
    setSaveState("saving");
    api
      .saveSheet({
        id: sheet.id,
        name: sent.name.trim() || "untitled sheet.",
        data: sent.data,
        baseUpdatedAt: baseUpdatedAt.current,
        confirmSalvageOverwrite: salvageConfirmedRef.current,
      })
      .then((res) => {
        if (res.conflict) {
          dirty.current = true;
          setConflict(res.sheet);
          setSaveState("error");
          return;
        }
        if (res.salvageBlocked) {
          dirty.current = true;
          setSaveState("error");
          return;
        }
        succeeded = true;
        baseUpdatedAt.current = res.sheet.updatedAt;
        if (!dirty.current) {
          clearDraft();
          setSaveState("saved");
        }
      })
      .catch(() => {
        dirty.current = true;
        setSaveState("error");
      })
      .finally(() => {
        inFlight.current = false;
        // only chain after a successful save, when newer edits arrived
        // during it. after a failure the words stay dirty + drafted and
        // retry on the next edit, flush or tap — never in a tight loop.
        if (succeeded && (saveQueued.current || dirty.current)) {
          saveQueued.current = false;
          if (!conflictRef.current) saveNowRef.current();
        } else {
          saveQueued.current = false;
        }
      });
  };
  const saveNowRef = useRef(saveNow);
  saveNowRef.current = saveNow;

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    dirty.current = true;
    writeDraft();
    setSaveState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveNowRef.current(), 700);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, name, sheet.id]);

  useEffect(() => {
    const flush = () => {
      if (dirty.current) writeDraft();
      saveNowRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("pagehide", flush);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet.id]);

  // make my pack lands on the missing list, then the download.
  useEffect(() => {
    if (tab !== "pack" || !packLanding) return;
    setPackLanding(false);
    document.getElementById("pack-download")?.scrollIntoView({ block: "start" });
  }, [tab, packLanding]);

  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (msg: string) => {
    setNotice(msg);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3500);
  };

  const pickVersion = (v: Version) => setVersion(v);

  const copyPitch = async () => {
    const ok = await copyText(buildPitch(data, version));
    say(ok ? "pitch copied. paste it into your email." : "copy didn’t work here. open pitch emails in release and copy it there.");
  };

  const downloadSheetFile = async () => {
    let photoDataUrl: string | null = null;
    if (photoUrl) {
      try {
        const blob = await (await fetch(photoUrl)).blob();
        photoDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      } catch {
        photoDataUrl = null;
      }
    }
    const base = slugify(data.artist) || "artist";
    const cz = sheetCrazy(data);
    const logoMarkup = data.logo.useOnSheet
      ? logoSvg(
          effectiveLogo(data),
          { bg: null, fg: cz ? cz.ink : guide.ink, accent: cz ? cz.accent : guide.accent },
          "sheet",
        )
      : null;
    const outcome = await shareOrDownloadBlob(
      new Blob([buildSheetHtml(data, version, photoDataUrl, logoMarkup)], {
        type: "text/html;charset=utf-8",
      }),
      `${base}-press-sheet-${version}.html`,
      "press sheet.",
    );
    say(
      photoUrl && !photoDataUrl && outcome !== "cancelled" && outcome !== "failed"
        ? `${exportOutcomeMessage(outcome, "sheet file")} the photo couldn’t be embedded.`
        : exportOutcomeMessage(outcome, "sheet file"),
    );
  };

  const handlePhotoFile = async (file: File) => {
    if (photoBusy) return;
    setPhotoBusy(true);
    try {
      const dataUrl = await resizeImage(file, 1400);
      const base64 = dataUrl.split(",")[1] ?? "";
      const { photoUrl: url } = await api.uploadPhoto({ id: sheet.id, dataBase64: base64, mimeType: "image/jpeg" });
      setPhotoUrl(url);
      say("photo added.");
    } catch {
      say("that photo couldn’t be added. try a jpg or png — some heic photos need converting first.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const useAsPhoto = async (blob: Blob) => {
    const resized = await resizeImage(blob, 1400);
    const base64 = resized.split(",")[1] ?? "";
    const { photoUrl: url } = await api.uploadPhoto({
      id: sheet.id,
      dataBase64: base64,
      mimeType: "image/jpeg",
    });
    setPhotoUrl(url);
    say("photo added to the sheet.");
  };

  const vars = {
    "--bg": guide.paper,
    "--surface": guide.paper,
    "--text": guide.ink,
    "--dim": `${guide.ink}9e`,
    "--border": `${guide.ink}47`,
    "--accent": guide.accent,
    "--on-accent": guide.paper,
    fontFamily: fontStack(guide),
    background: guide.paper,
    color: guide.ink,
  } as React.CSSProperties;

  const sheetPicker = (
      <div className="no-print mt-6 border-t border-[var(--border)] pt-3">
        <p className="text-sm text-[var(--dim)]">your sheets.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
        <select
          id="sheet-picker"
          aria-label="choose a sheet"
          value={sheet.id}
          onChange={(e) => {
            saveNowRef.current();
            onSelect(Number(e.target.value));
          }}
          className="min-w-[7.5rem] flex-1 border border-[var(--border)] bg-transparent px-3 py-2 text-base"
        >
          {sheets.map((s) => (
            <option key={s.id} value={s.id}>
              {s.id === sheet.id ? name : s.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            saveNowRef.current();
            onNew();
          }}
          className="border border-[var(--text)] px-4 py-2 disabled:opacity-50"
        >
          new.
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            saveNowRef.current();
            onDuplicate();
          }}
          className="border border-[var(--text)] px-4 py-2 disabled:opacity-50"
        >
          duplicate.
        </button>
        {confirmDelete ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                dirty.current = false;
                onDelete();
              }}
              className="bg-[var(--text)] px-4 py-2 text-[var(--bg)] disabled:opacity-50"
            >
              delete for good.
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="px-3 py-2 underline">
              keep it.
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="px-3 py-2 text-[var(--dim)] underline">
            delete.
          </button>
        )}
        </div>
      </div>
  );

  return (
    <div style={vars} className="-mx-4 px-4 sm:-mx-6 sm:px-6">
      {/* three destinations. brick is kept for the one main action. */}
      <nav aria-label="press sections" className="no-print flex border-b border-[var(--border)] pt-4">
        {(
          [
            ["sheet", "sheet."],
            ["pack", "pack."],
            ["release", "release."],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => goTab(id)}
            className={`flex-1 py-2 text-lg sm:text-xl ${
              tab === id ? "border-b-4 border-[var(--accent)] font-medium" : "text-[var(--dim)]"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {(notice || saveState !== "idle") && (
        <p role="status" className="no-print py-1 text-sm text-[var(--dim)]">
          {notice ||
            (saveState === "saving"
              ? "saving."
              : saveState === "saved"
                ? "saved."
                : "couldn’t save. your words are still here.")}
          {!notice && saveState === "error" && (
            <button type="button" onClick={() => saveNowRef.current()} className="ml-2 underline">
              try saving again.
            </button>
          )}
        </p>
      )}

      {salvageBlocked && (
        <div role="alert" className="no-print mt-3 border border-[var(--accent)] p-3">
          <p className="text-base">
            this sheet was saved in an older shape. what you see is a recovered version —
            {data.artist.trim() ? ` ${data.artist.trim()}` : " no name"}
            {data.oneLine.trim() ? `, ${data.oneLine.trim()}` : ""}. the stored original is
            untouched and nothing will save over it until you choose.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="border border-[var(--text)] px-4 py-2"
              onClick={async () => {
                try {
                  const backup = await api.getSheetBackup({ id: sheet.id });
                  const outcome = await shareOrDownloadBlob(
                    new Blob([backup.raw], { type: "application/json" }),
                    `press-sheet-${sheet.id}-backup.json`,
                    "press sheet backup.",
                  );
                  say(exportOutcomeMessage(outcome, "backup"));
                } catch {
                  say("the backup couldn’t be made. check your connection and try again.");
                }
              }}
            >
              save a backup of the original.
            </button>
            <button
              type="button"
              className="bg-[var(--accent)] px-4 py-2 text-[var(--on-accent)]"
              onClick={() => {
                setSalvageConfirmed(true);
                salvageConfirmedRef.current = true;
                dirty.current = true;
                saveNowRef.current();
              }}
            >
              use this recovered version.
            </button>
          </div>
        </div>
      )}

      {conflict && (
        <div role="alert" className="no-print mt-3 border border-[var(--accent)] p-3">
          <p className="text-base">
            this sheet changed somewhere else
            {conflict.data.artist.trim() ? ` (${conflict.data.artist.trim()}` : ""}
            {conflict.data.oneLine.trim() ? `, ${conflict.data.oneLine.trim()}` : ""}
            {conflict.data.artist.trim() ? ")" : ""}. your words here have not overwritten it.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="bg-[var(--accent)] px-4 py-2 text-[var(--on-accent)]"
              onClick={() => {
                baseUpdatedAt.current = conflict.updatedAt;
                setConflict(null);
                conflictRef.current = null;
                dirty.current = true;
                saveNowRef.current();
              }}
            >
              keep mine, overwrite theirs.
            </button>
            <button
              type="button"
              className="border border-[var(--text)] px-4 py-2"
              onClick={() => {
                setData(clampSheetData(conflict.data));
                setName(conflict.name);
                setPhotoUrl(conflict.photoUrl);
                baseUpdatedAt.current = conflict.updatedAt;
                setConflict(null);
                conflictRef.current = null;
                dirty.current = false;
                clearDraft();
                setSaveState("saved");
              }}
            >
              use theirs, drop mine.
            </button>
          </div>
        </div>
      )}

      {draftFound && (
        <div role="alert" className="no-print mt-3 border border-[var(--accent)] p-3">
          <p className="text-base">
            unsaved words from this device, {new Date(draftFound.at).toLocaleString("en-GB")} —
            {draftFound.data.artist.trim() ? ` ${draftFound.data.artist.trim()}` : " no name"}
            {draftFound.data.oneLine.trim() ? `, ${draftFound.data.oneLine.trim()}` : ""}. they
            never reached the saved sheet.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="bg-[var(--accent)] px-4 py-2 text-[var(--on-accent)]"
              onClick={() => {
                setData(clampSheetData(draftFound.data));
                setName(draftFound.name);
                setDraftFound(null);
              }}
            >
              restore those words.
            </button>
            <button
              type="button"
              className="border border-[var(--text)] px-4 py-2"
              onClick={() => {
                clearDraft();
                setDraftFound(null);
              }}
            >
              discard them.
            </button>
          </div>
        </div>
      )}

      <div hidden={tab !== "sheet"}>
        <>
          <QuickStart
            data={data}
            update={update}
            photoUrl={photoUrl}
            photoBusy={photoBusy}
            onPhotoFile={handlePhotoFile}
            onRemovePhoto={async () => {
              try {
                await api.removePhoto({ id: sheet.id });
                setPhotoUrl(null);
                say("photo removed.");
              } catch {
                say("the photo couldn’t be removed. check your connection and try again.");
              }
            }}
            onMakePack={() => {
              goTab("pack");
              setPackLanding(true);
            }}
          >
            <AboutSection data={data} update={update} version={version} say={say} />
          </QuickStart>

          {/* preview, straight under quick start */}
          <div className="no-print mt-8">
            <h2 className="text-2xl font-light">preview.</h2>
            <div className="mt-3 flex border border-[var(--text)]" role="group" aria-label="sheet version">
              {VERSIONS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={version === v.id}
                  onClick={() => pickVersion(v.id)}
                  className={`flex-1 py-3 text-lg ${version === v.id ? "bg-[var(--text)] text-[var(--bg)]" : ""}`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-[var(--dim)]">
              {VERSIONS.find((v) => v.id === version)?.hint} same facts, different order. blanks left out.
            </p>
          </div>

          <div className="mt-4">
            <SheetPreview data={data} version={version} photoUrl={photoUrl} />
            <div className="no-print mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={downloadSheetFile}
                className="flex-1 border border-[var(--text)] px-5 py-3 text-lg"
              >
                download sheet file.
              </button>
              <button
                type="button"
                onClick={copyPitch}
                className="flex-1 border border-[var(--text)] px-5 py-3 text-lg"
              >
                copy pitch email.
              </button>
            </div>
            <p className="no-print mt-2 text-sm text-[var(--dim)]">
              the sheet file prints to one a4 page. pitch emails you can edit are in release.
            </p>
          </div>

          <div className="no-print mt-8">
            <button
              type="button"
              aria-expanded={showMore}
              onClick={() => setShowMore(!showMore)}
              className="w-full border border-[var(--text)] py-4 text-lg"
            >
              {showMore ? "less." : "more details. songs, quotes, contact."}
            </button>
            {showMore && (
              <Editor
                data={data}
                update={update}
                name={name}
                setName={(v) => setName(v.slice(0, 120))}
                photoUrl={photoUrl}
                setPhotoUrl={setPhotoUrl}
                sheetId={sheet.id}
                version={version}
                say={say}
              />
            )}
          </div>

          {/* the sheet picker lives here, and only here */}
          {sheetPicker}
        </>
      </div>

      {visited.pack && (
        <div hidden={tab !== "pack"}>
          <Prep data={data} update={update} photoUrl={photoUrl} onUseAsPhoto={useAsPhoto} say={say}>
            <LookSection data={data} update={update} sheetId={sheet.id} photoUrl={photoUrl} say={say} />
          </Prep>
        </div>
      )}
      {visited.release && (
        <div hidden={tab !== "release"}>
          <ReleaseRoom data={data} update={update} photoUrl={photoUrl} say={say} />
        </div>
      )}
    </div>
  );
}

// ---- about: step 4, inside the first section with name/photo/one line -----
// write it yourself, or generate it from the facts already on the sheet.
// drafts are scaffolding: gaps stay as [brackets], nothing is invented,
// and nothing lands on the sheet until "use this about." is tapped.

/** textarea that grows with its text, so about is never a letterbox. */
function AutoTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const value = typeof props.value === "string" ? props.value : "";
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return <textarea {...props} ref={ref} />;
}

function AboutSection({
  data,
  update,
  version,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  version: Version;
  say: (msg: string) => void;
}) {
  const [mode, setMode] = useState<"mine" | "start">(() =>
    data.bioShort.trim() || data.bioLong.trim() ? "mine" : "start",
  );
  const [draft, setDraft] = useState("");
  const [variant, setVariant] = useState(0);
  const long = data.writing.bioLength === "long";
  const mine = long ? data.bioLong : data.bioShort;
  const aim = BIO_LENGTHS.find((b) => b.id === data.writing.bioLength)?.aim ?? "";

  const generate = (from: SheetData, v: number) => {
    setVariant(v);
    setDraft(draftWriting(from, version, v).bio);
  };

  const surprise = () => {
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;
    const writing = {
      ...data.writing,
      style: pick(WRITING_STYLES).id,
      tone: pick(TONES).id,
      audience: pick(AUDIENCES).id,
      voice: pick(VOICES).id,
      era: Math.random() < 0.5 ? ("" as const) : pick(ERA_STYLES).id,
      crazy: Math.random() < 0.5 ? ("" as const) : pick(CRAZY_STYLES).id,
      readablePress: true,
    };
    const next = { ...data, writing };
    update({ writing });
    setMode("start");
    generate(next, Math.floor(Math.random() * 4));
    say("surprise draft made. the dropdowns show what it picked. edit it, or tap another version.");
  };

  const useDraft = () => {
    if (!draft.trim()) return;
    update(long ? { bioLong: draft } : { bioShort: draft });
    setMode("mine");
    say(`about set from the draft. it is yours to edit in use mine.`);
  };

  return (
    <section aria-label="about" className="no-print">
      <div className="flex items-baseline gap-2">
        <h2 className="whitespace-nowrap text-sm font-normal text-[var(--accent)]">4. about.</h2>
        <span className="truncate text-sm text-[var(--dim)]">write it, or generate from your facts.</span>
      </div>

      <div className="mt-1 flex border border-[var(--text)]" role="group" aria-label="about: use mine, start from this, or surprise me">
        <button
          type="button"
          aria-pressed={mode === "mine"}
          onClick={() => setMode("mine")}
          className={`flex-1 whitespace-nowrap px-1 py-1 text-sm sm:text-base ${mode === "mine" ? "bg-[var(--text)] text-[var(--bg)]" : ""}`}
        >
          use mine.
        </button>
        <button
          type="button"
          aria-pressed={mode === "start"}
          onClick={() => setMode("start")}
          className={`flex-1 whitespace-nowrap px-1 py-1 text-sm sm:text-base ${mode === "start" ? "bg-[var(--text)] text-[var(--bg)]" : ""}`}
        >
          start from this.
        </button>
        <button type="button" onClick={surprise} className="flex-1 whitespace-nowrap px-1 py-1 text-sm sm:text-base">
          surprise me.
        </button>
      </div>

      {mode === "mine" ? (
        <div className="mt-2">
          <label htmlFor="about-mine" className="flex items-baseline justify-between text-sm text-[var(--accent)]">
            <span className="truncate">{long ? "your about. (long bio)" : "your about. (on the sheet)"}</span>
            <span className="text-[var(--dim)]">
              {words(mine)} words · {aim}
            </span>
          </label>
          <AutoTextarea
            id="about-mine"
            value={mine}
            rows={2}
            placeholder="who you are, where you’re from, what you’ve done. only true things."
            onChange={(e) => update(long ? { bioLong: e.target.value } : { bioShort: e.target.value })}
            className="mt-1 w-full resize-none overflow-hidden border border-[var(--border)] bg-transparent px-3 py-2 text-base leading-snug placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
          />
          <p className="mt-0.5 hidden text-sm text-[var(--dim)] sm:block">
            {long
              ? "the blog version uses this. radio and venue use your short about."
              : "on the sheet. saves as you type."}
          </p>
        </div>
      ) : (
        <div>
          <WritingControls data={data} update={update} compact aboutOnly idPrefix="about-" />
          <button
            type="button"
            onClick={() => generate(data, variant)}
            className="mt-3 w-full border border-[var(--text)] py-3 text-lg"
          >
            generate from my facts.
          </button>
          {draft ? (
            <div className="mt-4">
              <label htmlFor="about-draft" className="flex items-baseline justify-between text-sm text-[var(--accent)]">
                <span>draft about. edit it here first.</span>
                <span className="text-[var(--dim)]">{words(draft)} words</span>
              </label>
              <AutoTextarea
                id="about-draft"
                value={draft}
                rows={3}
                onChange={(e) => setDraft(e.target.value)}
                className="mt-1 w-full resize-none overflow-hidden border border-[var(--border)] bg-transparent px-3 py-2 text-base leading-snug focus:border-[var(--accent)] focus:outline-none"
              />
              <p className="mt-1 text-sm text-[var(--dim)]">
                [brackets] are facts only you can add. changed a dropdown? generate again. nothing is on
                the sheet yet.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={useDraft}
                  className="flex-1 border border-[var(--text)] px-4 py-3"
                >
                  use this about.
                </button>
                <button
                  type="button"
                  onClick={() => generate(data, variant + 1)}
                  className="flex-1 border border-[var(--text)] px-4 py-3"
                >
                  another version.
                </button>
                <button
                  type="button"
                  onClick={async () =>
                    say((await copyText(draft)) ? "draft about copied." : "copy didn’t work here. select the text and copy it.")
                  }
                  className="border border-[var(--text)] px-4 py-3"
                >
                  copy.
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-[var(--dim)]">
              one tap makes an editable draft from the facts above. another version reshuffles the way
              in, same facts.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// ---- look: logo, inspiration pictures and the style guide, once ----------
// one section in pack. inspiration pictures are local only: resized copies
// in this browser's storage, never uploaded to the sheet.

type InspirationPic = { id: string; dataUrl: string; colours: string[] };

const hexOf = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

async function extractColours(dataUrl: string): Promise<string[]> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = dataUrl;
  });
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, 64, 64);
  const px = ctx.getImageData(0, 0, 64, 64).data;
  const buckets = new Map<string, { r: number; g: number; b: number; n: number }>();
  for (let i = 0; i < px.length; i += 16) {
    const r = px[i] ?? 0, g = px[i + 1] ?? 0, b = px[i + 2] ?? 0;
    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const cur = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
    cur.r += r; cur.g += g; cur.b += b; cur.n += 1;
    buckets.set(key, cur);
  }
  const sorted = [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .map((c) => ({ r: c.r / c.n, g: c.g / c.n, b: c.b / c.n }));
  const picked: typeof sorted = [];
  for (const c of sorted) {
    if (picked.length >= 6) break;
    if (picked.every((q) => Math.hypot(q.r - c.r, q.g - c.g, q.b - c.b) > 48)) picked.push(c);
  }
  return picked.map((c) => hexOf(c.r, c.g, c.b));
}

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
};
const saturation = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return Math.max(r, g, b) - Math.min(r, g, b);
};

function LookSection({
  data,
  update,
  sheetId,
  photoUrl,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  sheetId: number;
  photoUrl: string | null;
  say: (msg: string) => void;
}) {
  const [refNote, setRefNote] = useState("");
  const [refPrompt, setRefPrompt] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const storageKey = `press.inspiration.${sheetId}`;
  const [pics, setPics] = useState<InspirationPic[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? (JSON.parse(raw) as InspirationPic[]) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => x && x.dataUrl) : [];
    } catch {
      return [];
    }
  });
  const settings = effectiveLogo(data);

  useEffect(() => {
    if (settings.fontSource !== "google") return;
    const id = `logo-font-${settings.font.replace(/\s+/g, "-")}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = logoGoogleFontUrl(settings.font);
    document.head.appendChild(link);
  }, [settings.font, settings.fontSource]);

  const savePics = (next: InspirationPic[]) => {
    setPics(next);
    try {
      if (next.length) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
    } catch {
      say("pictures are on the board, but this browser couldn’t keep them for next time. remove a few.");
    }
  };

  const addPics = async (files: FileList) => {
    const room = Math.max(0, 12 - pics.length);
    const chosen = Array.from(files).filter((f) => f.type.startsWith("image/")).slice(0, room);
    if (!chosen.length) {
      say(room ? "those weren’t pictures press can read." : "board is full at twelve. remove one first.");
      return;
    }
    const added: InspirationPic[] = [];
    for (const file of chosen) {
      try {
        const dataUrl = await resizeImage(file, 600);
        added.push({
          id: `insp-${Date.now()}-${added.length}`,
          dataUrl,
          colours: await extractColours(dataUrl).catch(() => []),
        });
      } catch {
        /* skip unreadable picture */
      }
    }
    if (added.length) {
      savePics([...pics, ...added]);
      say(`${added.length} inspiration ${added.length === 1 ? "picture" : "pictures"} added. local only, on this device.`);
    } else say("those pictures couldn’t be read here.");
  };

  const palette = [...new Set(pics.flatMap((x) => x.colours))].slice(0, 10);

  const useColours = () => {
    if (palette.length < 2) return;
    const byLight = [...palette].sort((a, b) => luminance(b) - luminance(a));
    const paper = byLight[0] as string;
    const ink = byLight[byLight.length - 1] as string;
    const accent =
      [...palette].filter((c) => c !== paper && c !== ink).sort((a, b) => saturation(b) - saturation(a))[0] ??
      ink;
    update({ logo: { ...data.logo, paper, ink, accent } });
    say(`logo colours set from your pictures: paper ${paper}, ink ${ink}, accent ${accent}. tweak them in the logo above.`);
  };

  const makeRefPrompt = () => {
    const bits = [
      `original logo and artwork direction for ${settings.name}${data.prep.genre.trim() ? `, ${data.prep.genre.trim()} artist` : ""}`,
      data.oneLine.trim() ? data.oneLine.trim().replace(/\.$/, "") : "",
      palette.length ? `palette from my reference pictures: ${palette.join(", ")}` : "",
      refNote.trim() ? `what i like about the references: ${refNote.trim()}` : "",
      data.writing.era ? `musical era flavour: ${data.writing.era.replace(/-/g, " ")}` : "",
      data.writing.crazy ? `energy: ${data.writing.crazy.replace(/-/g, " ")}` : "",
      "match the palette and mood of the attached reference pictures, but make something original: do not copy any logo, text, face or artwork in them",
      "plain geometric shapes, lots of empty space, works in one colour and at tiny sizes, no gradients, no mockup, no watermark",
    ].filter(Boolean);
    setRefPrompt(`${bits.join(". ")}.`);
  };

  return (
    <section aria-label="look" className="no-print mt-10 border-t border-[var(--border)] pt-5">
      <h2 className="text-2xl font-light">look.</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        logo, colours and type. decide once, the sheet and the pack follow.
      </p>
      <div className="pb-2">
          <h3 className="mt-6 text-xl font-light">logo.</h3>
          <LogoGenerator key={sheetId} data={data} update={update} photoUrl={photoUrl} say={say} />

          <h3 className="mt-8 text-xl font-light">inspiration pictures.</h3>
          <p className="mt-1 text-sm text-[var(--dim)]">
            posters, covers, photos you like the look of. local only — kept in this browser on this
            device, never uploaded to your sheet. up to twelve.
          </p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-3 w-full border border-dashed border-[var(--border)] px-4 py-5 text-lg"
          >
            add inspiration pictures.
            <span className="block text-sm text-[var(--dim)]">pick several at once. colours are pulled out on the device.</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            aria-label="add inspiration pictures"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void addPics(e.target.files);
              e.target.value = "";
            }}
          />

          {pics.length > 0 && (
            <>
              <div className="mt-4 grid grid-cols-3 gap-2" aria-label="inspiration moodboard">
                {pics.map((pic, i) => (
                  <figure key={pic.id} className="relative m-0 border border-[var(--border)]">
                    <img src={pic.dataUrl} alt={`inspiration picture ${i + 1}`} className="block aspect-square w-full object-cover" />
                    <button
                      type="button"
                      aria-label={`remove inspiration picture ${i + 1}`}
                      onClick={() => {
                        savePics(pics.filter((x) => x.id !== pic.id));
                        say(`inspiration picture ${i + 1} removed.`);
                      }}
                      className="absolute right-0 top-0 bg-[var(--text)] px-3 py-1 text-sm text-[var(--bg)]"
                    >
                      remove.
                    </button>
                  </figure>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  savePics([]);
                  setRefPrompt("");
                  say("moodboard cleared.");
                }}
                className="mt-2 text-sm text-[var(--dim)] underline"
              >
                clear the board.
              </button>

              {palette.length > 0 && (
                <div className="mt-5">
                  <p className="text-sm text-[var(--accent)]">colours from your pictures. tap one to copy its hex.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {palette.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`copy colour ${hex}`}
                        onClick={async () => say((await copyText(hex)) ? `${hex} copied.` : "copy didn’t work here.")}
                        className="border border-[var(--border)] p-1 text-left"
                      >
                        <span className="block h-10 w-14" style={{ background: hex }} aria-hidden />
                        <span className="mt-1 block text-xs">{hex}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={palette.length < 2}
                    onClick={useColours}
                    className="mt-3 w-full border border-[var(--text)] py-3 disabled:opacity-50"
                  >
                    use these colours in my logo.
                  </button>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    lightest becomes paper, darkest ink, boldest accent. the preview above redraws.
                  </p>
                </div>
              )}

              <div className="mt-6">
                <label htmlFor="insp-note" className="text-sm text-[var(--accent)]">
                  what do you like about these? (optional)
                </label>
                <input
                  id="insp-note"
                  value={refNote}
                  onChange={(e) => setRefNote(e.target.value)}
                  placeholder="the rough print, the empty space, the red"
                  className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button type="button" onClick={makeRefPrompt} className="mt-3 w-full border border-[var(--text)] py-3">
                  use as reference prompt.
                </button>
                {refPrompt && (
                  <div className="mt-3">
                    <label htmlFor="insp-prompt" className="text-sm text-[var(--accent)]">
                      reference prompt. edit it, copy it, attach your pictures in the image tool.
                    </label>
                    <textarea
                      id="insp-prompt"
                      value={refPrompt}
                      rows={5}
                      onChange={(e) => setRefPrompt(e.target.value)}
                      className="mt-1 w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base leading-relaxed focus:border-[var(--accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={async () =>
                        say((await copyText(refPrompt)) ? "reference prompt copied." : "copy didn’t work here. select the text and copy it.")
                      }
                      className="mt-2 border border-[var(--text)] px-5 py-3"
                    >
                      copy reference prompt.
                    </button>
                    <p className="mt-2 text-sm text-[var(--dim)]">
                      the prompt asks for palette and mood, not a copy of anyone’s artwork. your pictures
                      stay here until you attach them yourself.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}

          <h3 className="mt-10 text-xl font-light">colours, type and rules.</h3>
          <GuideBuilder data={data} update={update} say={say} />
      </div>
    </section>
  );
}

// ---- sheet preview ---------------------------------------------------------

function SheetPreview({ data, version, photoUrl }: { data: SheetData; version: Version; photoUrl: string | null }) {
  const cz = sheetCrazy(data);
  const g = cz
    ? { ...data.guide, paper: cz.paper, ink: cz.ink, accent: cz.accent, lowercase: !cz.uppercase }
    : data.guide;
  const blocks = visibleBlocks(data, version);
  const footer = footerLines(data, version);
  const r = data.release;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const check = () => setOver(el.scrollHeight > (el.clientWidth * 297) / 210 + 4);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data, version, photoUrl]);

  return (
    <div>
      <div className="sheet-wrap">
        <div
          ref={wrapRef}
          className="sheet-print border border-[var(--border)]"
          style={{
            background: g.paper,
            color: g.ink,
            fontFamily: cz ? cz.font : fontStack(g),
            textTransform: cz?.uppercase ? "uppercase" : g.lowercase ? "lowercase" : "none",
            padding: `${g.margin}%`,
            minHeight: "calc(100cqw * 297 / 210)",
          }}
        >
          <header className="flex items-start" style={{ gap: "5cqw" }}>
            <div className="min-w-0 flex-1">
              {data.logo.useOnSheet ? (
                <div style={{ width: data.logo.layout === "wordmark" ? "62cqw" : "34cqw", maxWidth: "100%" }}>
                  <LogoMark
                    settings={effectiveLogo(data)}
                    colourway={{ bg: null, fg: g.ink, accent: g.accent }}
                  />
                </div>
              ) : (
                <div style={{ fontSize: "9.5cqw", fontWeight: 300, lineHeight: 1.02 }}>
                  {data.artist.trim()}
                  {data.artist.trim() && g.fullStops ? "." : ""}
                </div>
              )}
              {data.oneLine.trim() &&
                !(
                  data.logo.useOnSheet &&
                  data.logo.showTagline &&
                  (data.logo.tagline.trim() || data.oneLine.trim()) === data.oneLine.trim()
                ) && (
                  <div style={{ fontSize: "3.9cqw", lineHeight: 1.35, marginTop: "2.5cqw" }}>{data.oneLine.trim()}</div>
                )}
              {data.location.trim() && (
                <div style={{ fontSize: "3cqw", color: g.accent, marginTop: "1.2cqw" }}>
                  {data.location.trim()}
                  {g.fullStops ? "." : ""}
                </div>
              )}
            </div>
            {photoUrl && (
              <figure className="m-0 flex-none" style={{ width: "30cqw" }}>
                <img
                  src={photoUrl}
                  alt={data.artist.trim() || "press photo"}
                  className="block w-full object-cover"
                  style={{
                    aspectRatio: "4 / 5",
                    filter: data.photoBw ? "grayscale(1) contrast(1.05)" : undefined,
                  }}
                />
                {data.photoCredit.trim() && (
                  <figcaption style={{ fontSize: "2.2cqw", color: `${g.ink}9e`, marginTop: "1cqw" }}>
                    photo: {data.photoCredit.trim()}
                    {g.fullStops ? "." : ""}
                  </figcaption>
                )}
              </figure>
            )}
          </header>

          <div style={{ borderTop: `0.55cqw solid ${g.accent}`, marginTop: "4.5cqw" }} />

          {sheetIsBlank(data) && !photoUrl && (
            <p style={{ fontSize: "3.6cqw", color: `${g.ink}9e`, marginTop: "6cqw", lineHeight: 1.5 }}>
              your sheet is blank. start with your name in the editor — every section you fill appears here, and
              anything left blank stays off the page.
            </p>
          )}

          {blocks.map((block, i) => {
            const first = i === 0;
            const body = first ? "3.45cqw" : "3.05cqw";
            return (
              <section key={block.id} className="flex" style={{ gap: "4.5cqw", marginTop: "3.6cqw" }}>
                <div
                  className="flex-none"
                  style={{ width: "15cqw", color: g.accent, fontSize: "2.5cqw", letterSpacing: "0.14em", paddingTop: "0.6cqw" }}
                >
                  {ruled(block.label, g)}
                </div>
                <div className="min-w-0 flex-1">
                  {block.id === "release" && (
                    <>
                      <div style={{ fontSize: first ? "7cqw" : "5.2cqw", lineHeight: 1.1 }}>
                        {r.title.trim()}
                        {g.fullStops ? "." : ""}
                      </div>
                      {releaseMeta(data) && (
                        <div style={{ color: g.accent, fontSize: "3cqw", marginTop: "1.2cqw" }}>
                          {releaseMeta(data)}
                          {g.fullStops ? "." : ""}
                        </div>
                      )}
                      {r.note.trim() && (
                        <p style={{ fontSize: body, lineHeight: 1.45, marginTop: "1.8cqw" }}>{r.note.trim()}</p>
                      )}
                      {r.link.trim() && (
                        <div style={{ fontSize: "2.9cqw", marginTop: "1.2cqw" }}>
                          <a href={href(r.link)} target="_blank" rel="noreferrer" style={{ color: g.ink }}>
                            {displayLink(r.link)}
                          </a>
                        </div>
                      )}
                    </>
                  )}
                  {block.id === "songs" &&
                    data.songs
                      .filter((s) => s.title.trim())
                      .map((s, j) => (
                        <div key={j} style={{ fontSize: body, lineHeight: 1.55 }}>
                          <span style={{ fontWeight: 500 }}>{s.title.trim()}</span>
                          {s.note.trim() ? ` — ${s.note.trim()}` : ""}
                          {s.link.trim() && (
                            <>
                              {" · "}
                              <a href={href(s.link)} target="_blank" rel="noreferrer" style={{ color: g.accent }}>
                                {displayLink(s.link)}
                              </a>
                            </>
                          )}
                        </div>
                      ))}
                  {block.id === "bio" &&
                    block.text.split(/\n{2,}/).map((p, j) => (
                      <p key={j} style={{ fontSize: body, lineHeight: 1.5, marginBottom: "1.6cqw" }}>
                        {p.trim()}
                      </p>
                    ))}
                  {block.id === "live" &&
                    block.lines.map((line, j) => (
                      <div key={j} style={{ fontSize: body, lineHeight: 1.55 }}>
                        {line}
                      </div>
                    ))}
                  {block.id === "quotes" &&
                    block.items.map((q, j) => (
                      <div key={j} style={{ marginBottom: "2.2cqw" }}>
                        <div style={{ fontSize: first ? "4.3cqw" : "3.6cqw", lineHeight: 1.35 }}>“{q.quote}”</div>
                        <div style={{ fontSize: "2.7cqw", color: g.accent, marginTop: "0.7cqw" }}>
                          —{" "}
                          {q.link ? (
                            <a href={href(q.link)} target="_blank" rel="noreferrer" style={{ color: g.accent }}>
                              {q.source}
                            </a>
                          ) : (
                            q.source
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            );
          })}

          {(footer.length > 0 || data.credits.trim()) && (
            <footer
              style={{ marginTop: "4.5cqw", borderTop: `0.3cqw solid ${g.ink}66`, paddingTop: "2.5cqw" }}
            >
              {footer.map((f) => (
                <div key={f.label} style={{ fontSize: "2.95cqw", lineHeight: 1.65 }}>
                  <span style={{ color: g.accent }}>{ruled(f.label, g)}</span>{" "}
                  <a href={f.href} target="_blank" rel="noreferrer" style={{ color: g.ink }}>
                    {f.text}
                  </a>
                </div>
              ))}
              {data.credits.trim() && (
                <div style={{ fontSize: "2.4cqw", color: `${g.ink}9e`, marginTop: "1.8cqw" }}>{data.credits.trim()}</div>
              )}
            </footer>
          )}
        </div>
      </div>
      <p className="no-print mt-2 text-sm text-[var(--dim)]">
        {over
          ? "over one page. trim the bio or drop a quote before you send it."
          : "fits one a4 page. sheet file downloads it ready to print or save as pdf."}
      </p>
    </div>
  );
}

// ---- editor ----------------------------------------------------------------

function Section({
  title,
  hint,
  children,
  defaultOpen = false,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-t border-[var(--border)]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-baseline justify-between py-4 text-left"
      >
        <span className="text-xl">{title}</span>
        <span className="text-sm text-[var(--dim)]">{open ? "close." : hint ?? "open."}</span>
      </button>
      {open && <div className="pb-6">{children}</div>}
    </section>
  );
}

const inputCls =
  "w-full border border-[var(--border)] bg-transparent px-3 py-3 text-base placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none";

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  counter,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  counter?: string;
}) {
  const uid = useId().replace(/[^a-z0-9]+/gi, "");
  const id = `f-${uid}`;
  return (
    <div className="mt-4">
      <label htmlFor={id} className="flex items-baseline justify-between text-sm text-[var(--accent)]">
        <span>{label}</span>
        {counter && <span className="text-[var(--dim)]">{counter}</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} mt-1`}
      />
    </div>
  );
}

function Area({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  counter,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  counter?: string;
}) {
  const uid = useId().replace(/[^a-z0-9]+/gi, "");
  const id = `a-${uid}`;
  return (
    <div className="mt-4">
      <label htmlFor={id} className="flex items-baseline justify-between text-sm text-[var(--accent)]">
        <span>{label}</span>
        {counter && <span className="text-[var(--dim)]">{counter}</span>}
      </label>
      <textarea
        id={id}
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls} mt-1 leading-relaxed`}
      />
    </div>
  );
}

export async function resizeImage(blob: Blob, maxEdge: number): Promise<string> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Editor({
  data,
  update,
  name,
  setName,
  photoUrl,
  setPhotoUrl,
  sheetId,
  version,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  name: string;
  setName: (v: string) => void;
  photoUrl: string | null;
  setPhotoUrl: (v: string | null) => void;
  sheetId: number;
  version: Version;
  say: (msg: string) => void;
}) {
  const setSong = (i: number, patch: Partial<SheetData["songs"][number]>) =>
    update({ songs: data.songs.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const setQuote = (i: number, patch: Partial<SheetData["quotes"][number]>) =>
    update({ quotes: data.quotes.map((q, j) => (j === i ? { ...q, ...patch } : q)) });

  return (
    <div className="no-print">
      <Section title="you." hint="based in, photo credit." defaultOpen>
        <p className="mt-2 text-sm text-[var(--dim)]">
          name, photo and one line are at the top of sheet. about is step 4 there. each thing is
          typed once.
        </p>
        <Field label="sheet name. (just for your list)" value={name} onChange={setName} placeholder="dan crane." />
        <Field
          label="based in."
          value={data.location}
          onChange={(v) => update({ location: v })}
          placeholder="town, country"
        />
        {photoUrl && (
          <div className="mt-5 flex items-start gap-4">
            <img
              src={photoUrl}
              alt="press photo"
              className="h-28 w-24 object-cover"
              style={{ filter: data.photoBw ? "grayscale(1) contrast(1.05)" : undefined }}
            />
            <div className="flex flex-col gap-2">
              <button
                type="button"
                aria-pressed={data.photoBw}
                onClick={() => update({ photoBw: !data.photoBw })}
                className="border border-[var(--text)] px-4 py-2 text-left"
              >
                {data.photoBw ? "black and white. tap for colour." : "colour. tap for black and white."}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.removePhoto({ id: sheetId });
                    setPhotoUrl(null);
                    say("photo removed.");
                  } catch {
                    say("the photo couldn’t be removed. check your connection and try again.");
                  }
                }}
                className="px-1 py-2 text-left text-[var(--dim)] underline"
              >
                remove photo.
              </button>
            </div>
          </div>
        )}
        <Field
          label="photo credit."
          value={data.photoCredit}
          onChange={(v) => update({ photoCredit: v })}
          placeholder="who took it"
        />
      </Section>

      {data.writing.bioLength !== "long" && (
        <Section title="long bio." hint="for blogs. blank uses your about.">
          <Area
            label="long bio."
            value={data.bioLong}
            onChange={(v) => update({ bioLong: v })}
            placeholder="the longer story. blank falls back to your about."
            rows={7}
            counter={`${words(data.bioLong)} words · aim 100–150`}
          />
        </Section>
      )}

      <Section title="start here." hint="three songs.">
        {data.songs.map((song, i) => (
          <div key={i} className="mt-2 border-t border-[var(--border)] pt-2 first:border-t-0">
            <Field
              label={`song ${i + 1}.`}
              value={song.title}
              onChange={(v) => setSong(i, { title: v })}
              placeholder="song title"
            />
            <Field
              label={`song ${i + 1} link.`}
              value={song.link}
              onChange={(v) => setSong(i, { link: v })}
              placeholder="where to hear it"
              type="url"
            />
            <Field
              label={`song ${i + 1} note.`}
              value={song.note}
              onChange={(v) => setSong(i, { note: v })}
              placeholder="one short note, if it helps"
            />
          </div>
        ))}
      </Section>

      <Section title="the release." hint="kind and a few words. title and date are in release.">
        <p className="mt-2 text-sm text-[var(--dim)]">
          {data.release.title.trim()
            ? `“${data.release.title.trim()}”${data.release.date ? `, ${data.release.date}` : ""}. change the title, date and listen link in release.`
            : "set the title, date and listen link in release. they show here and on the sheet."}
        </p>
        <Field
          label="kind."
          value={data.release.kind}
          onChange={(v) => update({ release: { ...data.release, kind: v } })}
          placeholder="single / ep / album"
        />
        <Area
          label="about the release."
          value={data.release.note}
          onChange={(v) => update({ release: { ...data.release, note: v } })}
          placeholder="two sentences on what it is."
          rows={3}
          counter={`${words(data.release.note)} words`}
        />
      </Section>

      <Section title="live." hint="proof, in plain lines.">
        <p className="mt-2 text-sm text-[var(--dim)]">
          venues, supports, festivals, years. only what you can stand behind — no numbers you can’t prove.
        </p>
        {data.live.map((line, i) => (
          <Field
            key={i}
            label={`live line ${i + 1}.`}
            value={line}
            onChange={(v) => update({ live: data.live.map((l, j) => (j === i ? v : l)) })}
            placeholder={i === 0 ? "played…" : ""}
          />
        ))}
      </Section>

      <Section title="words." hint="quotes, with sources.">
        <p className="mt-2 text-sm text-[var(--dim)]">a quote only appears on the sheet when it has a source.</p>
        {data.quotes.map((q, i) => (
          <div key={i} className="mt-2 border-t border-[var(--border)] pt-2 first:border-t-0">
            <Area
              label={`quote ${i + 1}.`}
              value={q.quote}
              onChange={(v) => setQuote(i, { quote: v })}
              placeholder="exact words, no tidying"
              rows={2}
            />
            <Field
              label={`quote ${i + 1} source.`}
              value={q.source}
              onChange={(v) => setQuote(i, { source: v })}
              placeholder="who said it, where"
              counter={q.quote.trim() && !q.source.trim() ? "needs a source to appear." : undefined}
            />
            <Field
              label={`quote ${i + 1} link.`}
              value={q.link}
              onChange={(v) => setQuote(i, { link: v })}
              placeholder="link to the piece"
              type="url"
            />
          </div>
        ))}
      </Section>

      <Section title="contact." hint="email, socials, credits.">
        <Field
          label="contact email."
          value={data.contact.email}
          onChange={(v) => update({ contact: { ...data.contact, email: v } })}
          placeholder="you@example.com"
          type="email"
        />
        <Field
          label="booking email."
          value={data.contact.booking}
          onChange={(v) => update({ contact: { ...data.contact, booking: v } })}
          placeholder="if different"
          type="email"
        />
        <Field
          label="phone."
          value={data.contact.phone}
          onChange={(v) => update({ contact: { ...data.contact, phone: v } })}
          placeholder="only if you want it on the sheet"
          type="tel"
        />
        <Field
          label="instagram."
          value={data.socials.instagram}
          onChange={(v) => update({ socials: { ...data.socials, instagram: v } })}
          placeholder="handle, no @ needed"
        />
        <Field
          label="youtube."
          value={data.socials.youtube}
          onChange={(v) => update({ socials: { ...data.socials, youtube: v } })}
          placeholder="channel link"
          type="url"
        />
        <Field
          label="spotify."
          value={data.socials.spotify}
          onChange={(v) => update({ socials: { ...data.socials, spotify: v } })}
          placeholder="artist link"
          type="url"
        />
        <Field
          label="bandcamp."
          value={data.socials.bandcamp}
          onChange={(v) => update({ socials: { ...data.socials, bandcamp: v } })}
          placeholder="page link"
          type="url"
        />
        <Field
          label="website."
          value={data.socials.website}
          onChange={(v) => update({ socials: { ...data.socials, website: v } })}
          placeholder="your site"
          type="url"
        />
        <Area
          label="credits."
          value={data.credits}
          onChange={(v) => update({ credits: v })}
          placeholder="produced by… mixed by… artwork by…"
          rows={2}
        />
      </Section>

      <Section title="pitch opening and caption." hint="full pitch emails are in release.">
        <Area
          label={`opening line for ${version}. (blank writes one for you)`}
          value={data.pitchIntro[version]}
          onChange={(v) => update({ pitchIntro: { ...data.pitchIntro, [version]: v } })}
          placeholder="hello, i’m sending this because…"
          rows={2}
        />
        <DraftPanel data={data} update={update} version={version} say={say} />
      </Section>
    </div>
  );
}

// ---- writing draft: scaffolding from the dropdowns -------------------------
// facts come from the sheet only. gaps stay as [brackets]. nothing is
// written into the sheet until a use button is tapped, and it stays
// editable afterwards.

function DraftPanel({
  data,
  update,
  version,
  say,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  version: Version;
  say: (msg: string) => void;
}) {
  const draft = draftWriting(data, version);
  const rows: { label: string; text: string; action?: { label: string; run: () => void } }[] = [
    {
      label: `pitch opening draft. (${version})`,
      text: draft.opening,
      action: {
        label: "use as pitch opening.",
        run: () => {
          update({ pitchIntro: { ...data.pitchIntro, [version]: draft.opening } });
          say("pitch opening set. the pitch emails in release use it.");
        },
      },
    },
    { label: "social caption draft.", text: draft.caption },
  ];

  return (
    <div className="mt-6 border-t border-[var(--border)] pt-4">
      <p className="text-base">
        draft from your facts.{" "}
        <span className="text-[var(--dim)]">
          the writing choices in about, step 4, applied. [brackets] are facts only you can add —
          nothing is invented, and nothing lands until you tap use.
        </span>
      </p>
      {rows.map((row) => (
        <div key={row.label} className="mt-4">
          <p className="text-sm text-[var(--accent)]">{row.label}</p>
          <p className="mt-1 leading-relaxed">{row.text}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {row.action && (
              <button
                type="button"
                onClick={row.action.run}
                className="border border-[var(--text)] px-4 py-2"
              >
                {row.action.label}
              </button>
            )}
            <button
              type="button"
              aria-label={`copy ${row.label}`}
              onClick={async () =>
                say((await copyText(row.text)) ? `${row.label} copied.` : "copy didn’t work here.")
              }
              className="border border-[var(--text)] px-4 py-2"
            >
              copy.
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---- quick start: name, photo, one line, about — one first section --------

function QuickStart({
  data,
  update,
  photoUrl,
  photoBusy,
  onPhotoFile,
  onRemovePhoto,
  onMakePack,
  children,
}: {
  data: SheetData;
  update: (patch: Partial<SheetData>) => void;
  photoUrl: string | null;
  photoBusy: boolean;
  onPhotoFile: (file: File) => Promise<void>;
  onRemovePhoto: () => Promise<void>;
  onMakePack: () => void;
  /** step 4, about — inside this section, not below it. */
  children: ReactNode;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const steps = [
    { label: "name.", done: Boolean(data.artist.trim()) },
    { label: "photo.", done: Boolean(photoUrl) },
    { label: "one line.", done: Boolean(data.oneLine.trim()) },
    { label: "about.", done: Boolean(data.bioShort.trim() || data.bioLong.trim()) },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <section aria-label="quick start" className="mt-2">
      <p className="text-xl font-light leading-tight sm:text-2xl">four taps. then your pack.</p>
      <p className="mt-0.5 truncate text-sm text-[var(--dim)]" role="status">
        {doneCount === 4
          ? `name, photo, one line and about done. checklist: ${packDoneCount(data)} of ${packTotal(data)} ticked.`
          : `${steps.map((s) => `${s.label.replace(".", "")} ${s.done ? "done" : "to go"}`).join(" · ")}.`}
      </p>

      <div className="mt-2 flex flex-col gap-1.5">
        <div>
          <label htmlFor="quick-name" className="text-sm text-[var(--accent)]">
            1. your name.
          </label>
          <input
            id="quick-name"
            value={data.artist}
            onChange={(e) => update({ artist: e.target.value })}
            placeholder="artist name"
            className="mt-0.5 w-full border border-[var(--border)] bg-transparent px-3 py-1 text-lg font-light placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div>
          <span className="text-sm text-[var(--accent)]">2. a photo.</span>
          <button
            type="button"
            disabled={photoBusy}
            onClick={() => fileRef.current?.click()}
            className="mt-0.5 flex w-full items-center gap-3 border border-[var(--border)] px-3 py-1 text-left disabled:opacity-50"
          >
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="your press photo"
                className="h-8 w-7 flex-none object-cover"
                style={{ filter: data.photoBw ? "grayscale(1) contrast(1.05)" : undefined }}
              />
            ) : (
              <span className="flex h-8 w-7 flex-none items-center justify-center border border-dashed border-[var(--border)] text-xl text-[var(--dim)]">
                +
              </span>
            )}
            <span className="text-lg">
              {photoBusy ? "adding your photo." : photoUrl ? "photo in. tap to change it." : "add a photo."}
              <span className="hidden text-sm text-[var(--dim)] sm:block">shown black and white.</span>
            </span>
          </button>
          {photoUrl && !photoBusy && (
            <button
              type="button"
              onClick={() => void onRemovePhoto()}
              className="mt-0.5 px-1 py-1 text-sm text-[var(--dim)] underline"
            >
              remove photo.
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            aria-label="choose a press photo"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onPhotoFile(file);
              e.target.value = "";
            }}
          />
        </div>

        <div>
          <label htmlFor="quick-oneline" className="text-sm text-[var(--accent)]">
            3. one line.
          </label>
          <input
            id="quick-oneline"
            value={data.oneLine}
            onChange={(e) => update({ oneLine: e.target.value })}
            placeholder="what you sound like, in one line."
            className="mt-0.5 w-full border border-[var(--border)] bg-transparent px-3 py-1 text-base placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {children}

        <button
          type="button"
          onClick={onMakePack}
          className="bg-[var(--accent)] py-3 text-xl text-[var(--on-accent)] sm:text-2xl"
        >
          make my pack.
        </button>
        <p className="hidden text-center text-sm text-[var(--dim)] sm:block">
          see what is missing, then download the lot as one zip.
        </p>
      </div>
    </section>
  );
}
