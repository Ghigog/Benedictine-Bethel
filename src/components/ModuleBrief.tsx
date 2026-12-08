import { renderMarkdown } from "@/lib/markdown";
import { listify, splitChallenge } from "@/lib/brief";

const html = (md: string) => ({ __html: renderMarkdown(listify(md)) });

export function ModuleBrief({ anchor, challenge, hours }: { anchor: string; challenge: string; hours?: number | null }) {
  const c = challenge ? splitChallenge(challenge) : null;
  return (
    <div className="brief">
      {anchor && (
        <section className="brief-card anchor enter">
          <div className="brief-head">
            <span className="brief-badge" aria-hidden>⚓</span>
            <div>
              <div className="kicker">Anchor</div>
              <div className="brief-title">What you'll master</div>
            </div>
          </div>
          <div className="prose brief-body" dangerouslySetInnerHTML={html(anchor)} />
        </section>
      )}
      {c && (
        <section className="brief-card challenge enter" style={{ "--sd": ".08s" } as React.CSSProperties}>
          <div className="brief-head">
            <span className="brief-badge" aria-hidden>⚑</span>
            <div>
              <div className="kicker">Challenge{hours ? ` · about ${hours} h` : ""}</div>
              <div className="brief-title">{c.title || "Your challenge"}</div>
            </div>
          </div>
          {c.body && <div className="prose brief-body" dangerouslySetInnerHTML={html(c.body)} />}
          {c.pass && (
            <div className="brief-pass">
              <span className="brief-seal" aria-hidden>✓</span>
              <div className="prose" dangerouslySetInnerHTML={html(c.pass)} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
