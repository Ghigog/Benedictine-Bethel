import { claudeReady } from "@/lib/server/claude";
import Link from "next/link";
import { ModuleBrief } from "@/components/ModuleBrief";
import { notFound } from "next/navigation";
import { Room, CourseCover } from "@/components/Room";
import { Shelf } from "../Shelf";
import { UnlockModule } from "@/components/UnlockModule";
import { readingSummary, getCourse, courseProgress, readFile } from "@/lib/server/vault";
import { moduleIntroduction, moduleLibrary } from "@/lib/server/reading";
import { courseStanding, OPEN_COURSE_LIMIT, capstoneState, lessonStage, moduleBegun, Stage } from "@/lib/server/plan";
import { LayDown } from "@/components/LayDown";
import { currentPlan } from "@/lib/server/plan";
import { allEvents } from "@/lib/server/events";
import { parseDoc } from "@/lib/server/frontmatter";
import { renderMarkdown } from "@/lib/markdown";
import { assetUrlFor } from "@/lib/server/assets";
import { niceDate } from "@/lib/dates";
import { getJob, unlockKey } from "@/lib/server/jobs";

export const dynamic = "force-dynamic";

const STAGE: Record<Stage, { label: string; cls: string }> = {
  read: { label: "To read", cls: "" },
  exercise: { label: "Exercise", cls: "blue" },
  viva: { label: "Viva Voce", cls: "blue" },
  done: { label: "Passed", cls: "gold" },
};

export default async function CoursePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ unlock?: string }> }) {
  const { slug } = await params;
  const { unlock } = await searchParams;
  const course = getCourse(slug);
  if (!course) notFound();
  const events = allEvents();
  const p = courseProgress(course);
  const plan = currentPlan();
  const hasKey = claudeReady();
  // a module still being written counts as locked, so the next one doesn't offer to start alongside it
  const firstLocked = course.modules.find((m) => !m.lessons.length || getJob(unlockKey(course.slug, m.number))?.status === "running");
  const want = Number(unlock) || null;
  const syllabus = course.syllabusPath ? renderMarkdown(parseDoc(readFile(course.syllabusPath)).body, { assetUrl: assetUrlFor }) : null;
  const finish = plan.finish[`course:${course.slug}`];
  const cap = capstoneState(course, events);
  const reading = readingSummary(course);
  // Lectio: each module's References, with the books its lessons' Scholar's Library names
  const lectio = course.modules
    .map((m) => {
      const refs = m.references.map((r) => r.text.replace(/[*_`]/g, ""));
      const books = moduleLibrary(m).flatMap((x) => x.books.map((b) => b.book.replace(/[*_`]/g, "")));
      return { m, titles: [...new Set([...refs, ...books])] };
    })
    .filter((x) => x.titles.length);
  const standing = courseStanding();
  const laid = standing.laid.some((c) => c.slug === course.slug);
  const finished = standing.finished.some((c) => c.slug === course.slug);

  return (
    <Room
      name="The Library"
      doodles="library"
      top={<Shelf current={course.slug} />}
    >
      <div className="row enter">
        <CourseCover color={course.color} icon={course.icon} size={64} />
        <div className="grow" style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: 28 }}>{course.name}</h1>
          <div className="lbl" style={{ fontSize: 13 }}>
            {p.done} of {p.total} lessons passed{course.totalHours ? ` · ${course.totalHours} hours` : ""}
            {finish ? ` · unlocked lessons done by ${niceDate(finish)}` : p.total ? " · every unlocked lesson is done" : " · unlock Module I to begin"}
          </div>
        </div>
      </div>
      <div className="panel timeline enter">
        <div className="path big" aria-label="Module progress">
          {course.modules.map((m, i) => {
            const done = m.lessons.length > 0 && m.lessons.every((l) => l.completed);
            const now = !done && (m.lessons.length > 0 ? m.lessons.some((l) => !l.completed) : m === firstLocked) && !course.modules.slice(0, i).some((x) => x.lessons.some((l) => !l.completed));
            return (
              <span key={m.number} style={{ display: "contents" }}>
                {i > 0 && <span className={`trk ${done ? "done" : ""}`} />}
                <a href={`#module-${m.number}`} className={`stn ${done ? "done" : now ? "now" : ""}`} title={`Module ${m.numeral}: ${m.title}`}>{m.numeral}</a>
              </span>
            );
          })}
          {course.capstone && (
            <>
              <span className="trk" />
              <a href="#capstone" className={`stn cap ${cap.state === "passed" ? "done" : cap.state === "ready" ? "now" : ""}`} title="Capstone">★</a>
            </>
          )}
        </div>
      </div>
      <div className="stack modules">
        {course.modules.map((m, i) => {
          const done = m.lessons.length > 0 && m.lessons.every((l) => l.completed);
          const job = getJob(unlockKey(course.slug, m.number));
          const writing = job?.status === "running";
          // a finished job only matters while the module still has no lessons (it failed or stopped)
          const shown = writing || (job && job.status !== "done" && !m.lessons.length) ? job : null;
          const intro = m.lessons.length && !writing ? moduleIntroduction(m) : null;
          const open = want === m.number || writing || !!shown || (!want && m.lessons.some((l) => !l.completed));
          return (
            <details key={m.number} id={`module-${m.number}`} className="module enter" open={open} style={{ "--sd": `${0.04 * i}s` } as React.CSSProperties}>
              <summary>
                <span className={`mnum ${done ? "done" : ""}`}>{m.numeral}</span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <b style={{ display: "block" }}>{m.title}</b>
                  <span className="lbl">{m.subtitle || (m.lessons.length ? `${m.lessons.length} lessons` : "Not yet written")}</span>
                </span>
                {writing ? <span className="pill blue">Being written</span> : m.lessons.length ? <span className="pill">{m.lessons.filter((l) => l.completed).length}/{m.lessons.length}</span> : <span className="pill">Locked</span>}
              </summary>
              {m.lessons.length > 0 && !writing ? (
                <div>
                  {intro && (
                    <div className="pad">
                      <section className="brief-card anchor">
                        <div className="brief-head">
                          <span className="brief-badge" aria-hidden>✦</span>
                          <div>
                            <div className="kicker">Module introduction</div>
                            <div className="brief-title">{intro.title.replace(/^Module\s+[IVXLC\d]+\s*[:.\-–—]\s*/i, "") || m.title}</div>
                          </div>
                        </div>
                        {intro.md && <div className="prose brief-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(intro.md, { assetUrl: assetUrlFor }) }} />}
                      </section>
                    </div>
                  )}
                  {m.lessons.map((l) => {
                    const st = lessonStage(l, events);
                    return (
                      <Link key={l.id} href={st === "viva" ? `/viva/${l.id}` : `/lesson/${l.id}`} className="lrow">
                        <span className={`stn ${st === "done" ? "done" : ""}`} style={{ width: 22, height: 22, fontSize: 11 }}>{st === "done" ? "✓" : l.number}</span>
                        <span className="grow" style={{ minWidth: 0 }}>
                          <b style={{ fontSize: 15 }}>{l.title}</b>
                          {m.challenge && l === m.lessons[m.lessons.length - 1] && <span className="lbl" style={{ display: "block", color: "var(--gold-ink)" }}>Grand Challenge</span>}
                          <span className="lbl" style={{ display: "block" }}>
                            {l.hours} h{l.verdict ? ` · ${l.verdict}` : plan.finish[l.id] ? ` · by ${niceDate(plan.finish[l.id])}` : ""}
                          </span>
                        </span>
                        <span className={`pill ${STAGE[st].cls}`}>{STAGE[st].label}</span>
                      </Link>
                    );
                  })}
                  {m.references.length > 0 && (
                    <Link href={`/reading/${course.slug}/${m.number}`} className="lrow">
                      <span className="stn" style={{ width: 22, height: 22, fontSize: 11 }}>¶</span>
                      <span className="grow" style={{ minWidth: 0 }}>
                        <b style={{ fontSize: 15 }}>Reading</b>
                        <span className="lbl" style={{ display: "block" }}>{m.references.filter((r) => r.state === "read").length} of {m.references.length} references read</span>
                      </span>
                      <span className="pill">Lectio</span>
                    </Link>
                  )}
                  {hasKey && !moduleBegun(m.lessons, events) && (
                    <div className="pad stack" style={{ gap: 6 }}>
                      <p className="lbl" style={{ margin: 0 }}>Not happy with these lessons? Before you begin them, Claude can write them again from the original prompts. The old ones are kept in a separate folder.</p>
                      <UnlockModule slug={course.slug} module={m.number} numeral={m.numeral} hasKey redo job={shown} />
                    </div>
                  )}
                </div>
              ) : (
                <div className="pad stack">
                  {(m.anchor || m.challenge) && <ModuleBrief anchor={m.anchor} challenge={m.challenge} />}
                  {m === firstLocked || writing ? (
                    <UnlockModule slug={course.slug} module={m.number} numeral={m.numeral} hasKey={hasKey} auto={want === m.number} job={shown} />
                  ) : (
                    <p className="lbl" style={{ margin: 0 }}>Opens after Module {firstLocked?.numeral}.</p>
                  )}
                </div>
              )}
            </details>
          );
        })}
      </div>
      <div className="stack">
        {lectio.length > 0 && (
          <div className="panel pad stack enter" id="lectio" style={{ gap: 4 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="kicker">Lectio</div>
              {reading.total > 0 && <span className="pill">{reading.read} of {reading.total} read</span>}
            </div>
            <p className="lbl" style={{ margin: 0 }}>Each module's reading, always open. Read ahead, or come back to it at any time.</p>
            {lectio.map(({ m, titles }) => (
              <Link key={m.number} href={`/reading/${course.slug}/${m.number}`} className="lrow">
                <span className="stn" style={{ width: 22, height: 22, fontSize: 11 }}>{m.numeral}</span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <b style={{ fontSize: 15 }}>{m.title}</b>
                  <span className="lbl" style={{ display: "block" }}>{titles.join(" · ")}</span>
                </span>
                {m.references.length > 0 && <span className="pill">{m.references.filter((r) => r.state === "read").length}/{m.references.length}</span>}
              </Link>
            ))}
            {reading.total > 0 && <div className="lbl">{reading.through.length ? `Read through: ${reading.through.join(", ")}.` : "No book read through yet. A book is read through when every reference to it in the course is read."}</div>}
          </div>
        )}

        {course.capstone && (
          <div className="panel pad stack enter" id="capstone">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="kicker">Capstone</div>
              <span className={`pill ${cap.state === "passed" ? "gold" : ""}`}>{cap.state === "passed" ? cap.verdict || "Defended" : cap.state === "ready" ? (cap.attempts ? "Back to the bench" : "Ready to defend") : "Locked"}</span>
            </div>
            <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(course.capstone) }} />
            {cap.state === "locked" && <p className="lbl" style={{ margin: 0 }}>The Capstone Defence opens when every module is finished. The course is complete only once the Capstone is defended.</p>}
            {cap.state === "ready" && (
              <>
                <p className="lbl" style={{ margin: 0 }}>Every module is finished. Make the Capstone, then bring it to the Examiner. The course is complete once it is defended.</p>
                <Link className="btn" href={`/capstone/${course.slug}`}>Defend the Capstone</Link>
              </>
            )}
            {cap.state === "passed" && <Link className="btn alt" href={`/capstone/${course.slug}`}>Read the Examiner's notes</Link>}
          </div>
        )}

        {!finished && (
          <div className="panel pad stack enter" style={{ gap: 8 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="kicker">Standing</div>
              <span className="pill">{laid ? "Laid down" : "Open"}</span>
            </div>
            <p className="lbl" style={{ margin: 0 }}>
              {laid
                ? `This course is laid down: kept whole and out of the plan.${standing.open.length >= OPEN_COURSE_LIMIT ? ` You already have ${standing.open.length} courses open, so taking it up again will spread your hours thinner.` : ""}`
                : "This course is open and in the plan. If you need to set it aside, lay it down: it is kept whole, leaves the plan, and can be taken up again."}
            </p>
            <LayDown slug={course.slug} laid={laid} />
          </div>
        )}

        {syllabus && (
          <details className="module">
            <summary>
              <span className="mnum">§</span>
              <b className="grow">The Grand Syllabus</b>
            </summary>
            <div className="pad prose" dangerouslySetInnerHTML={{ __html: syllabus }} />
          </details>
        )}
      </div>
    </Room>
  );
}
