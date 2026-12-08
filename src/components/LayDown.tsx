"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { play } from "@/lib/client/sound";

/** Lay a course down, or take it up again. A course laid down is kept whole and leaves the plan. */
export function LayDown({ slug, laid, small = false, crowded = false }: { slug: string; laid: boolean; small?: boolean; crowded?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      await api(`/api/courses/${slug}/standing`, "POST", { laid: !laid });
      play("tap");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <button className={`btn alt grey ${small ? "small" : ""}`} disabled={busy} onClick={go} title={laid && crowded ? "You already have two courses open." : undefined}>
      {laid ? "Take it up again" : "Lay it down"}
    </button>
  );
}
