import Link from "next/link";
import { redirect } from "next/navigation";
import { Room } from "@/components/Room";
import { Shelf, shelfCourses } from "./Shelf";

export const dynamic = "force-dynamic";

/** The Library is one screen: the shelf beside the open course.
    With books on the shelf, open the first one. */
export default function Library() {
  const { courses } = shelfCourses();
  if (courses.length) redirect(`/library/${courses[0].slug}`);
  return (
    <Room name="The Library" doodles="library" top={<Shelf />}>
      <div className="panel pad enter">
        <div className="title-l">The shelves are empty.</div>
        <p className="lbl">Name a subject at the Drafting Table and Compass draws up your first course.</p>
        <Link className="btn" href="/new" style={{ marginTop: 10 }}>Draft a course</Link>
      </div>
    </Room>
  );
}
