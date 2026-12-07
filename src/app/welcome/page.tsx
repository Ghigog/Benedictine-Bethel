import { Welcome } from "@/components/Welcome";
import { getSecret, getSettings, provider } from "@/lib/server/settings";
import { cliStatus } from "@/lib/server/cli";
import { listCourses } from "@/lib/server/vault";

export const dynamic = "force-dynamic";

export default function WelcomePage() {
  const s = getSettings();
  const stored = getSecret("anthropic_api_key");
  const fromEnv = !stored && !!(process.env.BETHEL_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
  const connect = { provider: provider(), cli: cliStatus(), apiStatus: fromEnv || !!stored, hint: stored ? `${stored.slice(0, 10)}…${stored.slice(-4)}` : null, fromEnv };
  return <Welcome name={s.name} studyDays={s.studyDays} weeklyHours={s.weeklyHours} connect={connect} courses={listCourses().map((c) => c.name)} />;
}
