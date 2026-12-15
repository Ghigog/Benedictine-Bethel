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

**The Lab happens on Bethel's board.** Each lesson has a whiteboard inside the app (the "Lab board"), laid out in
sections that you choose in Pass 3. So in Pass 2 write the Lab Protocol for that board, not for paper and not for
Obsidian: where the original prompt or the example would have the student tape down tracing paper, rule a table in a
notebook, or photograph and embed the result in an Obsidian note, tell them which section of the board to use instead.
Open the Lab Protocol with an **Apparatus** line that separates what Bethel supplies on the board (for example: a live
map you can zoom, one pencil colour per layer, a compass that draws a true 5 km circle, a ruler that reads kilometres,
stopwatches, blank tables, slots for answers and photographs, a page for longer writing) from what the student must
bring themselves (ingredients, a book, a phone for photographs, software Bethel does not have). Never ask the student
to supply something the board supplies, and never ask them to save, export or embed their work anywhere: the board
saves itself and the Examiner reads it at the Viva Voce. Work that cannot happen on the board (cooking, a walk, a
build in other software) still happens off it; the board is then the lab notebook and the place for the evidence
(photographs or screenshots; the Examiner cannot watch video).

**Pass 3, the board plan for one lesson.** Return JSON only, matching the schema: the `sections` of that lesson's Lab
board, in the order the Lab Protocol uses them, usually 3 to 10. Name each section as the Lab Protocol names it, and
put in `instructions` what the student does there, taken from the protocol step (two or three sentences, plain text).
Every field must be present; leave the ones a kind does not use empty (`""`, `[]`, `0`, `false`). The kinds:

- `instruction`: directions only. Use sparingly, for something that belongs to no other section.
- `checklist`: `items` are the things the student must bring. Say in `instructions` what Bethel supplies.
- `excerpt`: a place to paste a passage and mark it up. `items` names each source, one paste area each.
- `slots`: a few short answers. `items` labels each slot ("Fact 1", "Fact 2", "Fact 3").
- `prediction`: one answer the student writes and locks before doing the work, where the Lab has a result to predict.
- `statement`: a short piece written on the board. `words` is the limit.
- `writing`: a longer piece (about 150 words or more), typed on a page. `words` is the limit.
- `table`: `columns` are the headers and `rows` the row names; the cells start empty. A table the lesson shows filled
  in, which the student must rebuild from memory, is this kind. To have cells filled automatically, set `feed` to the
  title of a `trials` section (stopwatch times arrive in the column whose header mentions time) or of a `map` section
  (pin coordinates arrive in the column whose header mentions coordinates); rows then follow the trials or pins in order.
- `trials`: one card per trial or sample. `items` names them; `photos` lists the photographs wanted of each (such as
  "before", "after"); `timer` true gives each a stopwatch; `waitMinutes` is a wait the app counts down, or 0.
- `photos`: photographs or screenshots as evidence. `items` labels each one.
- `drawing`: an empty area to sketch in, with the prompt in `instructions`.
- `figure`: pieces the student picks up, moves and turns. `figure` "world" gives the continents as cut-outs on a plain
  world map; otherwise `items` are labelled pieces of your own.
- `cards`: cards to arrange into an order or a chain and join with arrows. `items` are cards you write; `blank` is how
  many empty ones to add.
- `map`: a live map of the real world to draw on. Use it only when the Lab needs real geography. `lat` and `lon` are
  where it opens and `widthKm` how much ground it shows side to side (wide enough for every place the student may
  choose); `layers` are the tracing layers, each with a `name` and a pencil `colour` (black, blue, brown, green, red,
  purple, orange or grey); `circlesKm` are the compass radii the protocol asks for; `pins` is how many places the
  student must mark, or 0. The map shows today's rivers, coasts and towns: say so where the past differed.

Choose only what the Lab uses. A Lab with nothing to record on the board still gets a `photos` or `statement` section
for its evidence, so the Examiner has something to read.
