This is a compact, practical cheat‑sheet for everyday Obsidian use. Markdown first, magic second.

---

## **1. Basic Markdown**

**Bold** → **bold**

_Italic_ → *italic*

Strikethrough → ~~text~~

Inline code → `code`

Headings:

```
# H1
## H2
### H3
```

---

## **2. Links (the heart of Obsidian)**

Internal note link:

```
[[My Note]]
```

Alias:

```
[[My Note|Visible Name]]
```

Link to a heading:

```
[[My Note#Section Title]]
```

Create notes by linking to them. The graph grows itself.

---

## **3. Callouts (Styled Blockquotes)**

Basic callout:

```
> [!note] Title
> Content goes here
```

Common types:

note, info, tip, warning, danger, question, example, quote

Collapsible:

```
> [!warning]- Hidden by default
> Surprise.
```

Force open:

```
> [!info]+ Always visible
> Context matters.
```

Nested callouts are allowed.

---

## **4. Highlights**

Highlight text:

```
==important==
```

Works inside paragraphs, callouts, and lists.

---

## **5. Lists & Tasks**

Bullet list:

```
- Item
- Item
```

Task list:

```
- [ ] Not done
- [x] Done
```

Tasks can be searched, filtered, and automated with plugins.

---

## **6. Embeds (Transclusion)**

Embed an entire note:

```
![[Another Note]]
```

Embed a section:

```
![[Another Note#Section]]
```

Embed a block:

```
![[Another Note^block-id]]
```

This lets notes reference each other _without duplication_.

---

## **7. Block References**


Create a block ID:

```
This sentence matters. ^ref01
```

Reference it elsewhere:

```
![[This Note^ref01]]
```

Precision quoting without copy‑paste.

---

## **8. Code Blocks**


Triple backticks + language:

````
```js
console.log("truth");
```
````

Useful for code, pseudo‑code, logs, rituals.

---

## **9. Diagrams & Math**

Mermaid diagram:

````
```mermaid
graph TD
A --> B
````

```
Math (LaTeX):
```

$$

E = mc^2

$$

```
---

## 10. Useful Extras

- Tags: `#idea`, `#draft`, `#dangerous`
- Search supports tags, text, and filters
- Backlinks show where a note is referenced
- Graph View visualizes your thinking

---

## 11. Where the Official Docs Live

Inside Obsidian:
- Settings → Help → Open Help Vault

Online:
- Obsidian Help → Formatting Syntax
- Obsidian Help → Callouts
- Obsidian Help → Advanced Markdown

---

```