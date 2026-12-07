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

export function XpBar({ level, pct, xp, compact = false }: { level: number; pct: number; xp: number; compact?: boolean }) {
  return (
    <div className="row" style={{ gap: 10 }}>
      <span style={{ fontSize: 13, fontWeight: 800, color: "var(--blue)" }}>Lv {level}</span>
      <div className="bar grow" style={compact ? { height: 8 } : undefined}>
        <div className="fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="lbl">{xp.toLocaleString("en-GB")} XP</span>
    </div>
  );
}
