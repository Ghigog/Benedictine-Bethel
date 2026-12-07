"use client";
import { useState } from "react";
import { Mascot } from "./Mascot";

const LINES = ["At your service, scholar.", "Ding. The porter tips his hat.", "Still here. Still polished.", "One lesson at a time.", "The kettle's on. Metaphorically."];

export function DeskHeader({ weekday, day, month }: { weekday: string; day: number; month: string }) {
  const [line, setLine] = useState<string | null>(null);
  return (
    <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
      <div>
        <div className="lbl" style={{ fontSize: 13 }}>{weekday}</div>
        <div className="bigdate">
          <span className="d">{day}</span>
          <span className="m">{month}</span>
        </div>
        <div className="lbl" style={{ minHeight: 18, color: "var(--blue)", marginTop: 4 }} aria-live="polite">{line}</div>
      </div>
      <Mascot kind="ding" size={92} onPoke={() => setLine(LINES[Math.floor(Math.random() * LINES.length)])} />
    </div>
  );
}
