"use client";
import { useEffect } from "react";
import type { Stamp } from "@/lib/game";
import { play } from "@/lib/client/sound";

export function Stamps({ stamps }: { stamps: Stamp[] }) {
  useEffect(() => {
    stamps.forEach((s, i) => {
      if (s.state === "ink" || s.state === "gold" || s.state === "todayDone") setTimeout(() => play("stamp"), 650 + i * 160);
    });
  }, [stamps]);
  return (
    <div className="stamps">
      {stamps.map((s, i) => {
        const cls = s.state === "gold" ? "dot gold" : s.state === "ink" ? "dot ink" : s.state === "todayDone" ? "dot ink today" : s.state === "today" ? "dot today" : s.state === "rest" ? "dot rest" : "dot";
        return (
          <div className="st" key={s.date} title={s.date}>
            {s.letter}
            <div className={cls} style={{ "--sd": `${0.65 + i * 0.16}s` } as React.CSSProperties}>
              {s.state === "gold" ? "★" : s.state === "ink" || s.state === "todayDone" ? "✓" : s.state === "rest" ? "rest" : ""}
            </div>
          </div>
        );
      })}
    </div>
  );
}

type RankView = { rank: string; next: { name: string; have: number; need: number; label: string; pct: number } | null };

/** Rank, and how far the next rung is, counted in examined work. A lapsed rank is shown dimmed, never removed. */
export function RankLine({ rank, lapsed = false, compact = false }: { rank: RankView; lapsed?: boolean; compact?: boolean }) {
  return (
    <div className={`row rankline ${lapsed ? "lapsed" : ""}`} style={{ gap: 10 }}>
      <span style={{ fontSize: 13, fontWeight: 800, color: "var(--blue)" }}>{rank.rank}{lapsed ? " · lapsed" : ""}</span>
      <div className="bar grow" style={compact ? { height: 8 } : undefined}>
        <div className="fill" style={{ width: `${rank.next ? rank.next.pct : 100}%` }} />
      </div>
      <span className="lbl">{rank.next ? `${rank.next.have} of ${rank.next.need} ${rank.next.label}` : "Top of the ladder"}</span>
    </div>
  );
}
