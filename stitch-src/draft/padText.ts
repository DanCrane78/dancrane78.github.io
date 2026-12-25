/* Multi-line selection in the pad.
   The pad is one textarea per line (that is what gives each line
   its syllable count, rhyme letter and marker colour), so a
   selection that crosses lines cannot be a native textarea
   selection. It is modelled here as two points in the lines
   array instead, and every cut, copy, paste and delete across
   lines goes through these helpers so line breaks and section
   markers survive exactly as written.

   A selection of whole lines copies with a trailing newline,
   the way line-copy works in editors: pasting it at the start
   of a line drops the lines in above that line instead of
   gluing the last pasted line onto it. Pasting a line block
   over a whole-line selection replaces those lines, with no
   spare blank line left behind. */

export type PadPoint = { line: number; offset: number };
export type PadSelection = { anchor: PadPoint; focus: PadPoint };

function clampPoint(lines: string[], point: PadPoint): PadPoint {
  const line = Math.min(
    Math.max(0, Math.round(point.line) || 0),
    Math.max(0, lines.length - 1),
  );
  const offset = Math.min(
    Math.max(0, Math.round(point.offset) || 0),
    (lines[line] ?? "").length,
  );
  return { line, offset };
}

export function normalizeSelection(
  lines: string[],
  selection: PadSelection,
): { start: PadPoint; end: PadPoint } {
  const anchor = clampPoint(lines, selection.anchor);
  const focus = clampPoint(lines, selection.focus);
  const anchorFirst =
    anchor.line < focus.line ||
    (anchor.line === focus.line && anchor.offset <= focus.offset);
  return anchorFirst
    ? { start: anchor, end: focus }
    : { start: focus, end: anchor };
}

export function selectionLineCount(
  lines: string[],
  selection: PadSelection,
): number {
  const { start, end } = normalizeSelection(lines, selection);
  return end.line - start.line + 1;
}

export function isFullLineSelection(
  lines: string[],
  selection: PadSelection,
): boolean {
  const { start, end } = normalizeSelection(lines, selection);
  return start.offset === 0 && end.offset === (lines[end.line] ?? "").length;
}

export function selectionText(lines: string[], selection: PadSelection): string {
  const { start, end } = normalizeSelection(lines, selection);
  if (start.line === end.line) {
    const text = (lines[start.line] ?? "").slice(start.offset, end.offset);
    return isFullLineSelection(lines, selection) ? `${text}\n` : text;
  }
  const parts = [
    (lines[start.line] ?? "").slice(start.offset),
    ...lines.slice(start.line + 1, end.line),
    (lines[end.line] ?? "").slice(0, end.offset),
  ];
  const text = parts.join("\n");
  return isFullLineSelection(lines, selection) ? `${text}\n` : text;
}

export function deleteSelection(
  lines: string[],
  selection: PadSelection,
): { lines: string[]; caret: PadPoint } {
  const { start, end } = normalizeSelection(lines, selection);
  if (isFullLineSelection(lines, selection)) {
    const next = [
      ...lines.slice(0, start.line),
      ...lines.slice(end.line + 1),
    ];
    if (next.length === 0) return { lines: [""], caret: { line: 0, offset: 0 } };
    const caretLine = Math.min(start.line, next.length - 1);
    return { lines: next, caret: { line: caretLine, offset: 0 } };
  }
  const merged =
    (lines[start.line] ?? "").slice(0, start.offset) +
    (lines[end.line] ?? "").slice(end.offset);
  const next = [
    ...lines.slice(0, start.line),
    merged,
    ...lines.slice(end.line + 1),
  ];
  return { lines: next, caret: { line: start.line, offset: start.offset } };
}

export function replaceSelection(
  lines: string[],
  selection: PadSelection,
  rawText: string,
): { lines: string[]; caret: PadPoint } {
  let text = rawText.replace(/\r\n?/g, "\n");
  const { start, end } = normalizeSelection(lines, selection);
  const fullLine = isFullLineSelection(lines, selection);
  if (text === "") return deleteSelection(lines, selection);
  // A copied line block ends with a newline. Over a whole-line
  // selection that newline is the block's own line ending, not
  // an extra blank line to leave behind.
  if (fullLine && text.endsWith("\n")) text = text.slice(0, -1);
  const pasted = text.split("\n");
  const prefix = fullLine
    ? ""
    : (lines[start.line] ?? "").slice(0, start.offset);
  const suffix = fullLine ? "" : (lines[end.line] ?? "").slice(end.offset);
  const first = pasted[0] ?? "";
  const last = pasted[pasted.length - 1] ?? "";
  const merged =
    pasted.length === 1
      ? [prefix + first + suffix]
      : [
          prefix + first,
          ...pasted.slice(1, -1),
          last + suffix,
        ];
  const next = [
    ...lines.slice(0, start.line),
    ...merged,
    ...lines.slice(end.line + 1),
  ];
  return {
    lines: next,
    caret: {
      line: start.line + merged.length - 1,
      offset: pasted.length === 1 ? prefix.length + first.length : last.length,
    },
  };
}

export function wholePadSelection(lines: string[]): PadSelection {
  const lastLine = Math.max(0, lines.length - 1);
  return {
    anchor: { line: 0, offset: 0 },
    focus: { line: lastLine, offset: (lines[lastLine] ?? "").length },
  };
}

/* Copying out of the pad: the first line is always the beat
   being written to and the tempo, so words pasted into Notes
   still say what they were written over. Importing words back
   recognises that line and lifts it out of the lyrics again. */

export function beatHeader(trackName: string, tempo: number): string {
  return `${trackName.trim() || "click"} · ${Math.round(tempo)} bpm.`;
}

export function parseBeatHeader(
  line: string,
): { beat: string; tempo: number } | null {
  const match = line.trim().match(/^(.+?) · (\d{2,3}) bpm\.$/);
  if (!match) return null;
  const tempo = Number(match[2]);
  if (tempo < 40 || tempo > 240) return null;
  return { beat: (match[1] ?? "").trim(), tempo };
}

/* Line timings travel with the words: a timing per line index,
   in seconds, null where a line has none. They arrive in a
   song pack (dep. exports them, draft. keeps them), show in
   the pad margin, save with the draft, and go back out in the
   pack and the .lrc. When lines are cut, pasted or split, the
   timings shift with the lines they belong to: unchanged
   lines at the top and bottom keep theirs, a changed stretch
   of the same length keeps its timings positionally (the
   words were rewritten in place), and brand-new lines start
   with none rather than borrowing a neighbour's. */
export function shiftLineTimings(
  oldLines: string[],
  newLines: string[],
  oldTimings: (number | null)[],
): (number | null)[] {
  if (!oldTimings.some((t) => t != null)) return [];
  let prefix = 0;
  while (
    prefix < oldLines.length &&
    prefix < newLines.length &&
    oldLines[prefix] === newLines[prefix]
  ) {
    prefix += 1;
  }
  let suffix = 0;
  while (
    suffix < oldLines.length - prefix &&
    suffix < newLines.length - prefix &&
    oldLines[oldLines.length - 1 - suffix] ===
      newLines[newLines.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  const next: (number | null)[] = new Array(newLines.length).fill(null);
  for (let i = 0; i < prefix; i++) next[i] = oldTimings[i] ?? null;
  for (let i = 0; i < suffix; i++) {
    next[newLines.length - 1 - i] =
      oldTimings[oldLines.length - 1 - i] ?? null;
  }
  const oldMiddle = oldLines.length - prefix - suffix;
  const newMiddle = newLines.length - prefix - suffix;
  if (oldMiddle === newMiddle) {
    for (let i = 0; i < newMiddle; i++) {
      next[prefix + i] = oldTimings[prefix + i] ?? null;
    }
  }
  while (next.length > 0 && next[next.length - 1] == null) next.pop();
  return next;
}

export function trimLineTimings(
  timings: (number | null)[],
  lineCount: number,
): (number | null)[] {
  const next = timings
    .slice(0, Math.max(0, lineCount))
    .map((t) =>
      t != null && Number.isFinite(t) && t >= 0
        ? Math.round(t * 100) / 100
        : null,
    );
  while (next.length > 0 && next[next.length - 1] == null) next.pop();
  return next;
}
