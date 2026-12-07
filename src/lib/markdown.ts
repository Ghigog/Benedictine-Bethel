import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeKatex from "rehype-katex";
import rehypeStringify from "rehype-stringify";
import { visit } from "unist-util-visit";

/* Isomorphic Obsidian-flavoured Markdown renderer: callouts, ==highlights==,
   [[wikilinks]], ![[embeds]], $math$, tables and task lists. */

type Opts = { assetUrl?: (name: string) => string | null };

const IMG = /\.(png|jpe?g|gif|webp|svg|avif)$/i;

function preprocess(md: string, opts: Opts): string {
  // protect code and math so the rewrites below don't touch them
  const stash: string[] = [];
  const keep = (s: string) => `\u0000${stash.push(s) - 1}\u0000`;
  let s = md.replace(/```[\s\S]*?```|`[^`\n]+`|\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, keep);

  s = s.replace(/!\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_m, target: string, alt?: string) => {
    const name = target.trim();
    if (IMG.test(name)) {
      const url = opts.assetUrl?.(name) ?? null;
      if (!url) return `<span class="missing-embed">${escapeHtml(name)}</span>`;
      const width = alt && /^\d+(x\d+)?$/.test(alt) ? ` width="${alt.split("x")[0]}"` : "";
      return `<img src="${url}" alt="${escapeHtml(name)}"${width} loading="lazy" />`;
    }
    return `<span class="wikilink">${escapeHtml(name.replace(/\.md$/, ""))}</span>`;
  });
  s = s.replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_m, target: string, alias?: string) => {
    return `<span class="wikilink">${escapeHtml((alias || target).trim().replace(/\.md$/, ""))}</span>`;
  });
  s = s.replace(/==([^=\n](?:[^\n]*?[^=\n])?)==/g, "<mark>$1</mark>");
  return s.replace(/\u0000(\d+)\u0000/g, (_m, i) => stash[Number(i)]);
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const CALLOUT_ICONS: Record<string, string> = {
  quote: "❝", info: "i", tip: "✦", warning: "!", question: "?", check: "✓", success: "✓",
  note: "✎", abstract: "≡", example: "◆", danger: "!", failure: "✕", bug: "✕", important: "✦",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Node = any;

function remarkCallouts() {
  return (tree: Node) => {
    visit(tree, "blockquote", (node: Node) => {
      const first = node.children?.[0];
      if (!first || first.type !== "paragraph") return;
      const t0 = first.children?.[0];
      if (!t0 || t0.type !== "text") return;
      const m = (t0.value as string).match(/^\[!(\w+)\]([-+]?)\s?([^\n]*)(\n?)([\s\S]*)$/);
      if (!m) return;
      const kind = m[1].toLowerCase();
      const fold = m[2];
      const titleText = m[3].trim();
      // title = rest of the first line; if the text node had no newline, the
      // following inline nodes up to the first newline also belong to the title
      const titleNodes: Node[] = titleText ? [{ type: "text", value: titleText }] : [];
      const rest: Node[] = [];
      if (m[4]) {
        if (m[5]) rest.push({ type: "text", value: m[5] });
        rest.push(...first.children.slice(1));
      } else {
        let inTitle = true;
        for (const c of first.children.slice(1)) {
          if (inTitle && c.type === "text" && c.value.includes("\n")) {
            const [a, ...b] = c.value.split("\n");
            if (a) titleNodes.push({ type: "text", value: a });
            const tail = b.join("\n");
            if (tail) rest.push({ type: "text", value: tail });
            inTitle = false;
          } else if (inTitle) titleNodes.push(c);
          else rest.push(c);
        }
      }
      const label = titleNodes.length ? titleNodes : [{ type: "text", value: kind[0].toUpperCase() + kind.slice(1) }];
      const bodyChildren = [...(rest.length ? [{ type: "paragraph", children: rest }] : []), ...node.children.slice(1)];
      const icon = CALLOUT_ICONS[kind] || "•";
      node.type = "callout";
      node.data = {
        hName: fold ? "details" : "div",
        hProperties: { className: ["callout", `callout-${kind}`], ...(fold === "+" ? { open: true } : {}) },
      };
      node.children = [
        {
          type: "calloutTitle",
          data: { hName: fold ? "summary" : "div", hProperties: { className: ["callout-title"] } },
          children: [
            { type: "calloutIcon", data: { hName: "span", hProperties: { className: ["callout-icon"], "aria-hidden": "true" } }, children: [{ type: "text", value: icon }] },
            { type: "calloutLabel", data: { hName: "span" }, children: label },
          ],
        },
        { type: "calloutBody", data: { hName: "div", hProperties: { className: ["callout-body"] } }, children: bodyChildren },
      ];
    });
  };
}

/** Strip scripts, event handlers and javascript: URLs (content comes from files and the AI). */
function rehypeSafe() {
  return (tree: Node) => {
    visit(tree, "element", (node: Node, index: number | undefined, parent: Node) => {
      if (["script", "style", "iframe", "object", "embed"].includes(node.tagName) && parent && index !== undefined) {
        parent.children.splice(index, 1);
        return index;
      }
      for (const k of Object.keys(node.properties || {})) {
        const v = String(node.properties[k]);
        if (/^on/i.test(k) || /^\s*javascript:/i.test(v)) delete node.properties[k];
      }
      if (node.tagName === "a") {
        node.properties.target = "_blank";
        node.properties.rel = "noopener noreferrer";
      }
      if (node.tagName === "input" && node.properties.type === "checkbox") node.properties.disabled = true;
    });
  };
}

export function renderMarkdown(md: string, opts: Opts = {}): string {
  const file = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkCallouts)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSafe)
    .use(rehypeKatex, { throwOnError: false, strict: false })
    .use(rehypeStringify)
    .processSync(preprocess(md, opts));
  return String(file);
}

/** Split a lesson body into the protocol part and its exercises. */
export function splitExercises(body: string): { main: string; exercises: { title: string; md: string }[] } {
  const re = /^#\s+Exercise\s+[IVXLC]+\b.*$/gim;
  const idx: { i: number; title: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) idx.push({ i: m.index, title: m[0].replace(/^#\s+/, "").trim() });
  if (!idx.length) return { main: body, exercises: [] };
  const main = body.slice(0, idx[0].i).replace(/\n-{3,}\s*$/, "").trimEnd();
  const exercises = idx.map((x, k) => ({
    title: x.title,
    md: body.slice(x.i, k + 1 < idx.length ? idx[k + 1].i : undefined).replace(/^#\s+Exercise[^\n]*\n/, "").replace(/\n-{3,}\s*$/, "").trim(),
  }));
  return { main, exercises };
}
