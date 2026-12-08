/* Pure text edits behind the answer editor's toolbar and keys. Each takes the text and the
   selection and returns the new text and selection, so they can be tested without a browser. */

export type Edit = { text: string; start: number; end: number };

/** Wrap the selection in a marker, or unwrap it if it is already wrapped. */
export function wrap(text: string, start: number, end: number, mark: string, empty = "text"): Edit {
  const before = text.slice(0, start);
  const sel = text.slice(start, end);
  const after = text.slice(end);
  const m = mark.length;
  if (before.endsWith(mark) && after.startsWith(mark)) {
    return { text: before.slice(0, -m) + sel + after.slice(m), start: start - m, end: end - m };
  }
  if (sel.length > 2 * m && sel.startsWith(mark) && sel.endsWith(mark)) {
    const inner = sel.slice(m, -m);
    return { text: before + inner + after, start, end: start + inner.length };
  }
  const body = sel || empty;
  return { text: before + mark + body + mark + after, start: start + m, end: start + m + body.length };
}

function lineRange(text: string, start: number, end: number): [number, number] {
  const a = text.lastIndexOf("\n", start - 1) + 1;
  let b = text.indexOf("\n", end > start && text[end - 1] === "\n" ? end - 1 : end);
  if (b < 0) b = text.length;
  return [a, b];
}

const PREFIXES = /^(#{1,6} |> |- |\d+\. )/;

/** Give every selected line a prefix ("## ", "> ", "- ", "1. "), or take it off if all have it.
    A line that carries a different prefix of the same family has it replaced. */
export function prefixLines(text: string, start: number, end: number, prefix: string): Edit {
  const [a, b] = lineRange(text, start, end);
  const lines = text.slice(a, b).split("\n");
  const numbered = prefix === "1. ";
  const has = (l: string) => (numbered ? /^\d+\. /.test(l) : l.startsWith(prefix));
  const all = lines.filter((l) => l.trim()).every(has) && lines.some((l) => l.trim());
  let n = 0;
  const out = lines.map((l) => {
    if (!l.trim() && lines.length > 1) return l;
    if (all) return l.replace(PREFIXES, "");
    n++;
    return (numbered ? `${n}. ` : prefix) + l.replace(PREFIXES, "");
  });
  const block = out.join("\n");
  const next = text.slice(0, a) + block + text.slice(b);
  if (start === end && lines.length === 1) {
    const shift = block.length - (b - a);
    const caret = Math.max(a, start + shift);
    return { text: next, start: caret, end: caret };
  }
  return { text: next, start: a, end: a + block.length };
}

/** Enter inside a list or quote carries the marker to the next line; Enter on an empty item ends the list. */
export function continueBlock(text: string, start: number, end: number): Edit | null {
  if (start !== end) return null;
  const a = text.lastIndexOf("\n", start - 1) + 1;
  const line = text.slice(a, start);
  const m = line.match(/^(\s*)(- \[[ xX]\] |[-*+] |(\d+)\. |> )/);
  if (!m) return null;
  const [whole, indent, marker, num] = m;
  if (line.trim() === marker.trim() || line === whole) {
    // an empty item: end the list instead of adding another
    const next = text.slice(0, a) + text.slice(start);
    return { text: next, start: a, end: a };
  }
  const nextMarker = num ? `${Number(num) + 1}. ` : marker.startsWith("- [") ? "- [ ] " : marker;
  const ins = `\n${indent}${nextMarker}`;
  return { text: text.slice(0, start) + ins + text.slice(end), start: start + ins.length, end: start + ins.length };
}

export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Keep a student's own headings below the note's top-level sections ("# Final Verdict" and the
    rest), so an answer with "# My plan" in it can't split the note when it is read back. */
export function nestHeadings(md: string, min = 3): string {
  let fence = false;
  return md
    .split(/\r?\n/)
    .map((l) => {
      if (/^\s*(```|~~~)/.test(l)) fence = !fence;
      if (fence) return l;
      const h = l.match(/^(#{1,6})(\s+\S.*)$/);
      if (!h || h[1].length >= min) return l;
      return "#".repeat(min) + h[2];
    })
    .join("\n");
}
