import { currentPlan } from "@/lib/server/plan";
import { allLessons, updateLessonField } from "@/lib/server/vault";
import { guard } from "@/lib/server/http";

/* Write the plan's finish dates into each open lesson's "deadline" field,
   so the vault (and any export) carries the calendar like HORARIUM did. */
export async function POST() {
  return guard(() => {
    const plan = currentPlan();
    let n = 0;
    for (const l of allLessons(plan.courses)) {
      if (l.completed) continue;
      const due = plan.finish[l.id];
      if (due && due !== l.deadline) {
        updateLessonField(l, "deadline", due);
        n++;
      }
    }
    return { updated: n };
  });
}
