/* draft. in dep.: put the pad's words on a dep. song. Nothing changes
   until the writer has seen what will change and said yes. The song's
   words as they were are kept on this device, and one tap puts them
   back. Only the words change: never the track, its sections, tempo,
   sets or anything playing on stage (an open dep. waits for a song
   that is playing to stop before it shows the new words). */

import { useEffect, useState } from "react";
import {
  changedSince,
  depSong,
  depSongs,
  lastBackup,
  planWords,
  putBack,
  putWords,
  type Backup,
  type DepSong,
  type WordsPlan,
} from "./dep";

export function DepWords(props: {
  body: string;
  songId: string | null;
  smallButton: string;
  onSong: (id: string) => void;
}) {
  const { body, songId, smallButton, onSong } = props;
  const [songs, setSongs] = useState<DepSong[] | null>(null);
  const [pick, setPick] = useState<string>(songId ?? "");
  const [plan, setPlan] = useState<WordsPlan | null>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [confirmBack, setConfirmBack] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void depSongs().then((all) => {
      if (!live) return;
      setSongs(all);
      setPick((p) => (p && all.some((s) => s.id === p) ? p : songId && all.some((s) => s.id === songId) ? songId : ""));
    });
    return () => {
      live = false;
    };
  }, [songId]);

  useEffect(() => {
    setPlan(null);
    setConfirmBack(false);
    if (!pick) return setBackup(null);
    let live = true;
    void lastBackup(pick).then((b) => live && setBackup(b));
    return () => {
      live = false;
    };
  }, [pick]);

  // the words changed since the check: check again before anything goes on
  useEffect(() => setPlan(null), [body]);

  const name = songs?.find((s) => s.id === pick)?.name ?? "the song";

  async function check() {
    setMsg("");
    if (!body.trim()) return setMsg("nothing in the pad to put on yet.");
    const sg = await depSong(pick);
    if (!sg) return setMsg("that song isn't in dep. on this device any more.");
    setPlan(planWords(body, sg.lines ?? []));
  }

  async function put() {
    setBusy(true);
    try {
      const { plan: done } = await putWords(pick, body);
      onSong(pick);
      setPlan(null);
      setBackup(await lastBackup(pick));
      setMsg(
        `done. ${name} has these words now${done.fresh ? `. ${done.fresh} ${done.fresh === 1 ? "line goes" : "lines go"} on untimed: tap ${done.fresh === 1 ? "it" : "them"} in dep.` : ""}. its old words are kept here: put them back below.`,
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "couldn't put the words on. nothing changed.");
    } finally {
      setBusy(false);
    }
  }

  async function back() {
    if (!backup) return;
    if (!confirmBack && (await changedSince(backup))) {
      setConfirmBack(true);
      return setMsg(`${name}'s words have changed in dep. since. tap again to put the old ones back anyway.`);
    }
    setBusy(true);
    try {
      await putBack(backup);
      setConfirmBack(false);
      setBackup(await lastBackup(pick));
      setMsg(`${name} has its old words back, timing and all.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "couldn't put them back. nothing changed.");
    } finally {
      setBusy(false);
    }
  }

  const list = (xs: string[]) => (
    <ul className="mt-1 max-h-40 overflow-y-auto border-l-2 border-[var(--border)] pl-2 text-sm">
      {xs.slice(0, 40).map((x, i) => (
        <li key={i}>{x}</li>
      ))}
      {xs.length > 40 && <li className="text-[var(--dim)]">and {xs.length - 40} more.</li>}
    </ul>
  );

  return (
    <div className="mt-4" data-dep-words>
      <h2 className="mb-2 text-base">put the words on a dep. song.</h2>
      {songs == null ? (
        <p className="text-sm text-[var(--dim)]">looking for your songs.</p>
      ) : songs.length === 0 ? (
        <p className="text-sm text-[var(--dim)]">no songs in dep. on this device yet. copy the words, or add the song in dep. first.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="which dep. song"
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              className="min-h-11 min-w-0 flex-1 border border-[var(--border)] bg-[var(--bg)] px-2 text-base text-[var(--text)]"
            >
              <option value="">pick a song.</option>
              {songs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.demo ? " (demo)" : ""}
                </option>
              ))}
            </select>
            <button type="button" className={smallButton} disabled={!pick || busy} onClick={() => void check()}>
              check what changes.
            </button>
          </div>
          {plan && (
            <div className="mt-2 flex flex-col gap-2 border border-[var(--brick)] px-3 py-2" aria-live="polite">
              {plan.same ? (
                <p className="text-base">{name} already has these words. nothing to change.</p>
              ) : (
                <>
                  <p className="text-base">on {name}:</p>
                  <p className="text-sm">
                    {plan.kept} {plan.kept === 1 ? "line stays" : "lines stay"} as {plan.kept === 1 ? "it is" : "they are"}, with
                    {plan.kept === 1 ? " its" : " their"} timing.
                  </p>
                  {plan.added.length > 0 && (
                    <div className="text-sm">
                      {plan.added.length} new or changed {plan.added.length === 1 ? "line goes" : "lines go"} on untimed, for
                      tapping in dep.:
                      {list(plan.added)}
                    </div>
                  )}
                  {plan.gone.length > 0 && (
                    <div className="text-sm">
                      {plan.gone.length} {plan.gone.length === 1 ? "line comes" : "lines come"} off:
                      {list(plan.gone)}
                    </div>
                  )}
                  <p className="text-sm text-[var(--dim)]">
                    only the words change. the track, its sections and tempo stay. section markers stay here in the
                    pad. its words now are kept on this device, to put back.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      className="bg-[var(--brick)] px-3 py-2 text-sm text-[#e8e2d8]"
                      onClick={() => void put()}
                    >
                      put these words on {name}.
                    </button>
                    <button type="button" className={smallButton} onClick={() => setPlan(null)}>
                      cancel.
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
          {backup && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <button type="button" disabled={busy} className={smallButton} onClick={() => void back()}>
                {confirmBack ? "put them back anyway." : "put the old words back."}
              </button>
              <span className="text-[var(--dim)]">
                {name}'s words from before{" "}
                {new Date(backup.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.
              </span>
            </div>
          )}
        </>
      )}
      {msg && (
        <p aria-live="polite" className="mt-1 text-sm text-[var(--brick-text)]">
          {msg}
        </p>
      )}
    </div>
  );
}
