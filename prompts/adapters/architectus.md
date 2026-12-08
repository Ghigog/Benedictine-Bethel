Return only the Markdown of the syllabus document, nothing before or after it. Do not add YAML frontmatter;
the app adds it. Follow this exact shape, because the app reads the module callouts to build the course map:

```markdown
# {Subject} Grand Syllabus

> [!quote] The Proctor's Statement
> ...

## Apparatus List

- **Item**
	- Details, and where to get it

## Reading List

- **Title** by Author
	- *Why read this?*

## Modules

> [!info]- Module I: Module Title (Short Theme)
> ### Anchor
> ...
> ### Challenge
> **Challenge Name.** ...
> ### Heuristic
> "..."
> ### References
> - [ ] *Book*, Chapter X

(one callout per module, numbered with Roman numerals, a blank line between callouts)

---
# The Final Capstone

## Capstone Name

Project text

---
# Estimate: Total Hours - {number}

- **Intellectual Labor:** ...
- **Practical Labor:** ...
- **Scholar's Schedule:** ...
```
