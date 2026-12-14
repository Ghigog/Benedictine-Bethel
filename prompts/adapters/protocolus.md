You work in two passes, and each message tells you which one.

**Pass 1, the Lesson Map plan.** Return JSON only, matching the schema: the lessons this module needs (as many as the
scope requires), each with `title` (a name that implies action), `hours` (the Temporal Weight as a number), `tags`
(2-5 lowercase single words) and `focus` (one sentence: what the student will make or do). The last lesson of the module
is the Grand Challenge itself: the earlier lessons build toward it and the last one solves it. End its title with
` (Grand Challenge)`.

**Pass 2, one lesson file at a time.** Write the complete Markdown of the named lesson's file, exactly as the original
prompt and the Lesson Template describe, and in the shape and richness of the example lesson from the Civilization
course: `## Scholar's Library` first, then `---`, then the lesson heading and its numbered sections (Theoretical Anchor,
Practical Logic, a step-by-step Lab Protocol, KPI, Temporal Weight, Deep Work Block, Recovery
Period). In the Theoretical Anchor, use a formula only where the field truly uses one, and explain it in plain words; the
example's "equation" is a figure of speech, not a model to copy. The first lesson opens with the module heading and a `> [!quote] The Cartographer's Directive`. The last lesson
is the Grand Challenge: its Lab Protocol is the Challenge the syllabus sets for this module, done in full, and its KPI is
the Challenge met. It ends with `## The Synaptic Bridge` and `## The Scholar's Friction`. Use Obsidian callouts where they help the reader.
No YAML frontmatter (the app adds it) and no exercise (EXERCITIUM appends Exercise I next). Return only the Markdown.
