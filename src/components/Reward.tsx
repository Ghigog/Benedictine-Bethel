"use client";
import { useCallback, useRef, useState } from "react";
import { play } from "@/lib/client/sound";

type Toast = { id: number; title: string; sub: string; glyph: string };

/** A small gold toast for XP and seals. Returns [node, fire]. */
export function useReward(): [React.ReactNode, (xp: number, title: string, opts?: { bonus?: boolean; glyph?: string; sub?: string }) => void] {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fire = useCallback((xp: number, title: string, opts: { bonus?: boolean; glyph?: string; sub?: string } = {}) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), title, sub: opts.sub ?? (xp ? `+${xp} XP${opts.bonus ? " · Return bonus, doubled" : ""}` : ""), glyph: opts.glyph ?? "✦" });
    play("seal");
    timer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  const node = (
    <div className="toast-host" aria-live="polite">
      {toast && (
        <div key={toast.id} className="toast in">
          <div className="medal">{toast.glyph}</div>
          <div>
            <b>{toast.title}</b>
            {toast.sub && <div className="lbl" style={{ color: "inherit", opacity: 0.85 }}>{toast.sub}</div>}
          </div>
        </div>
      )}
    </div>
  );
  return [node, fire];
}

export function confetti(n = 40) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#2FA9DE", "#F2C94C", "#4DBE86", "#E57FA0", "#8A7BDB", "#ffffff"];
  for (let i = 0; i < n; i++) {
    const el = document.createElement("i");
    el.className = "conf";
    const w = 6 + Math.random() * 6;
    el.style.cssText = `left:${Math.random() * 100}vw;width:${w}px;height:${w * 1.6}px;background:${colors[i % colors.length]};border-radius:2px;--fx:${(Math.random() - 0.5) * 160}px;--fr:${Math.random() * 720 - 360}deg;--ft:${1.8 + Math.random() * 1.4}s;animation-delay:${Math.random() * 0.3}s`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }
}
