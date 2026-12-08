/** Inline "1. … 2. … 3. …" in one paragraph becomes a real numbered list. */
export function listify(md: string): string {
  if (!/(^|\s)1\.\s/.test(md) || !/\s2\.\s/.test(md)) return md;
  return md
    .replace(/(^|[^\n])\s+1\.\s+(?=\S)/, "$1\n\n1. ")
    .replace(/\s+(\d{1,2})\.\s+(?=[A-Z*"“(])/g, (m, n: string) => (n === "1" ? m : `\n${n}. `));
}

/** Pull "**Title.**" off the front, and "You pass when …" off the end. */
export function splitChallenge(md: string): { title: string | null; body: string; pass: string | null } {
  let body = md.trim();
  let title: string | null = null;
  const t = body.match(/^\*\*([^*]+?)\.?\*\*\.?\s*/);
  if (t) {
    title = t[1].trim();
    body = body.slice(t[0].length);
  }
  let pass: string | null = null;
  const p = body.match(/\s*((?:You pass|You've passed|Pass when|Success is)[\s\S]*)$/i);
  if (p) {
    pass = p[1].trim();
    body = body.slice(0, p.index).trim();
  }
  return { title, body, pass };
}
