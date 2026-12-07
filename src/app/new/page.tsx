import { Room } from "@/components/Room";
import { Mascot } from "@/components/Mascot";
import { Drafting } from "@/components/Drafting";
import { DEPTHS } from "@/lib/server/generate";
import { listSources } from "@/lib/server/sources";
import { listCourses } from "@/lib/server/vault";
import { apiKey, getSettings } from "@/lib/server/settings";

export const dynamic = "force-dynamic";

export default function NewCourse() {
  // sources not yet given to a course
  const taken = new Set(listCourses().map((c) => c.name));
  const sources = listSources()
    .filter((s) => !taken.has(s.course))
    .map((s) => ({ name: s.name, rel: s.rel, kind: s.kind, drawer: s.course }))
    .sort((a, b) => a.drawer.localeCompare(b.drawer) || a.name.localeCompare(b.name));
  return (
    <Room
      name="The Drafting Table"
      doodles="draft"
      blueprint
      top={
        <div className="row">
          <Mascot kind="compass" size={110} />
          <div className="grow">
            <div className="title-l">Draft a course</div>
            <div className="lbl">Name a subject, add any books or notes, and Compass draws up a Grand Syllabus: modules, anchors, challenges and a capstone.</div>
          </div>
        </div>
      }
    >
      <Drafting depths={DEPTHS} sources={sources} weeklyHours={getSettings().weeklyHours} hasKey={!!apiKey()} />
    </Room>
  );
}
