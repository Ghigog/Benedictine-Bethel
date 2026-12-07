import { Room } from "@/components/Room";
import { Mascot } from "@/components/Mascot";
import { ArchiveDesk } from "@/components/ArchiveDesk";
import { ensureBookMeta, listSources, UNSORTED } from "@/lib/server/sources";
import { listCourses } from "@/lib/server/vault";

export const dynamic = "force-dynamic";

export default async function Archive() {
  await ensureBookMeta();
  const sources = listSources().map(({ full: _f, ...s }) => s);
  const courses = listCourses().map((c) => ({ name: c.name, color: c.color }));
  const drawers = [...new Set([...courses.map((c) => c.name), ...sources.map((s) => s.course), UNSORTED])];
  return (
    <Room
      name="The Archive"
      doodles="archive"
      top={
        <>
          <div className="row">
            <Mascot kind="drawers" size={110} />
            <div className="grow">
              <div className="title-l">Books</div>
              <div className="lbl">{sources.length} book{sources.length === 1 ? "" : "s"} in {drawers.length} drawer{drawers.length === 1 ? "" : "s"}. Claude reads a course's drawer when it writes for that course.</div>
            </div>
          </div>
          <div className="drawers" aria-hidden="true">
            {drawers.slice(0, 4).map((d) => (
              <div key={d} className="drw">
                <span className="lbl" style={{ fontSize: 11 }}>{d}</span>
                <u />
              </div>
            ))}
          </div>
        </>
      }
    >
      <ArchiveDesk sources={sources} drawers={drawers} colors={Object.fromEntries(courses.map((c) => [c.name, c.color]))} />
    </Room>
  );
}
