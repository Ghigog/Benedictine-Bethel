import { Room } from "@/components/Room";
import { Mascot } from "@/components/Mascot";
import { Drafting } from "@/components/Drafting";
import { DEPTHS } from "@/lib/server/generate";
import { listSources, UNSORTED } from "@/lib/server/sources";
import { apiKey, getSettings } from "@/lib/server/settings";

export const dynamic = "force-dynamic";

export default function NewCourse() {
  const sources = listSources(UNSORTED).map((s) => ({ name: s.name, rel: s.rel, kind: s.kind }));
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
