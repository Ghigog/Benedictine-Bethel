import { Welcome } from "@/components/Welcome";
import { apiKey, getSettings } from "@/lib/server/settings";
import { listCourses } from "@/lib/server/vault";

export const dynamic = "force-dynamic";

export default function WelcomePage() {
  const s = getSettings();
  return <Welcome name={s.name} studyDays={s.studyDays} weeklyHours={s.weeklyHours} hasKey={!!apiKey()} courses={listCourses().map((c) => c.name)} vaultRepo={process.env.SOURCES_REPO || process.env.VAULT_REPO || ""} />;
}
