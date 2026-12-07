import { Room } from "@/components/Room";
import { Crest } from "@/components/Shell";
import { Rhythm } from "@/components/Rhythm";
import { Appearance, ClaudeConnect, ImportPanel, ModelPick, NameField, SignOut } from "@/components/SettingsPanels";
import { getSecret, getSettings, MODELS, provider } from "@/lib/server/settings";
import { cliStatus } from "@/lib/server/cli";
import { authEnabled } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const s = getSettings();
  const stored = getSecret("anthropic_api_key");
  const fromEnv = !stored && !!(process.env.BETHEL_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
  const hint = stored ? `${stored.slice(0, 10)}…${stored.slice(-4)}` : null;
  return (
    <Room
      name="Settings"
      doodles="settings"
      top={
        <div className="row">
          <Crest size={64} />
          <div className="grow">
            <div className="title-l">Your university</div>
            <div className="lbl">Everything lives on your own server. Your vault stays plain Markdown.</div>
          </div>
        </div>
      }
    >
      <Section id="claude" title="Claude">
        <ClaudeConnect provider={provider()} cli={cliStatus()} apiStatus={fromEnv || !!stored} hint={hint} fromEnv={fromEnv} />
        <div className="dayhead">Model</div>
        <ModelPick models={MODELS} value={s.model} />
      </Section>
      <Section id="rhythm" title="Study rhythm">
        <Rhythm studyDays={s.studyDays} weeklyHours={s.weeklyHours} />
      </Section>
      <Section id="you" title="You">
        <NameField value={s.name} />
        <Appearance />
      </Section>
      <Section id="import" title="Bring in your books">
        <ImportPanel defaultRepo={process.env.SOURCES_REPO || process.env.VAULT_REPO || ""} />
      </Section>
      <Section id="export" title="Export">
        <p className="lbl" style={{ margin: 0 }}>Download every course, lesson, Viva Voce and source as Markdown, ready for Obsidian.</p>
        <a className="btn alt" href="/api/export" download>Export vault (.zip)</a>
      </Section>
      {authEnabled() && <SignOut />}
    </Room>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="panel pad stack" style={{ scrollMarginTop: 16 }}>
      <b style={{ fontSize: 17 }}>{title}</b>
      {children}
    </section>
  );
}
