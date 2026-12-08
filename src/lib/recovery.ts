/* The Recovery Period PROTOCOLUS writes into every lesson: "the necessary offline time before
   starting the next Lesson". Lessons state it in free text ("24h", "7 days", "Overnight.",
   "2 Hours (Rest your arm)"), so it is read leniently. Pure: shared by server and tests. */

export type Recovery = { hours: number; text: string };

const WORDS: [RegExp, number][] = [
  [/\bovernight\b|\b(?:one|a)\s+night\b/i, 12],
  [/\b(?:one|a)\s+(?:full\s+)?day\b/i, 24],
  [/\b(?:one|a)\s+week\b/i, 168],
];

function hoursIn(text: string): number | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:[-–]|to)?\s*(?:\d+(?:\.\d+)?)?\s*(h|hr|hrs|hours?|days?|weeks?|nights?)\b/i);
  if (m) {
    const n = parseFloat(m[1]);
    const u = m[2].toLowerCase();
    return u.startsWith("w") ? n * 168 : u.startsWith("d") ? n * 24 : u.startsWith("n") ? n * 12 : n;
  }
  for (const [re, h] of WORDS) if (re.test(text)) return h;
  return null;
}

/** Read a lesson's Recovery Period. The last statement that names a length wins (the footer summary, if there is one). */
export function parseRecovery(body: string): Recovery | null {
  const lines = body.split(/\r?\n/);
  let found: Recovery | null = null;
  for (let i = 0; i < lines.length; i++) {
    const at = lines[i].search(/recovery period/i);
    if (at < 0) continue;
    let text = lines[i].slice(at).replace(/^recovery period/i, "").replace(/^[\s:*_.)\]]+/, "").trim();
    if (!text) {
      // a heading: the statement is the next line that says anything
      for (let k = i + 1; k < Math.min(lines.length, i + 4); k++) {
        if (lines[k].trim()) {
          text = lines[k].trim();
          break;
        }
      }
    }
    text = text.replace(/[*_`>]/g, "").trim();
    const hours = hoursIn(text);
    if (hours !== null) found = { hours, text: text.slice(0, 160) };
  }
  return found;
}

/** Whole days the next lesson waits. Under half a day is no wait; "overnight" and "24h" mean tomorrow. */
export function restDays(hours: number | null | undefined): number {
  if (!hours || hours < 12) return 0;
  return Math.max(1, Math.ceil(hours / 24));
}
