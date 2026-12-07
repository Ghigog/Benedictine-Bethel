"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Room } from "./Room";
import { Mascot } from "./Mascot";
import { Rhythm } from "./Rhythm";
import { ClaudeSetup, ImportPanel } from "./SettingsPanels";
import { api } from "@/lib/client/api";
import { play } from "@/lib/client/sound";

const STEPS = ["Your vault", "Your rhythm", "Claude"];
const LINES = [
  "Welcome to your university. I'm Ding, the porter. First, let's bring your books in.",
  "Lovely. Now, which days suit you? I'll plan around them, and never mark anything overdue.",
  "Last thing: Claude writes your exercises and plays the Examiner. You can do this later.",
];

export function Welcome({ name, studyDays, weeklyHours, hasKey, courses, vaultRepo }: { vaultRepo: string; name: string; studyDays: number[]; weeklyHours: number; hasKey: boolean; courses: string[] }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [have, setHave] = useState(courses);

  async function finish() {
    await api("/api/settings", "POST", { onboarded: true });
    play("fanfare");
    router.push("/");
    router.refresh();
  }

  return (
    <Room
      name="The Porter's Desk"
      doodles="desk"
      top={
        <>
          <div className="row">
            <Mascot kind="ding" size={110} />
            <div className="grow">
              <div className="kicker">Step {step + 1} of 3 · {STEPS[step]}</div>
              <div className="q" key={step}>{LINES[step].replace("your university", `your university, ${name}`)}</div>
            </div>
          </div>
          <div className="steps">
            {STEPS.map((s, i) => (
              <div key={s} className={`step ${i < step ? "done" : i === step ? "now" : ""}`}>{s}</div>
            ))}
          </div>
        </>
      }
    >
      {step === 0 && (
        <div className="stack enter">
          {have.length > 0 && <div className="note warm">Already on the shelf: {have.join(", ")}.</div>}
          <ImportPanel defaultRepo={vaultRepo} onDone={(r) => setHave(r.courses)} />
          <button className="btn" onClick={() => { setStep(1); play("pop"); }}>{have.length ? "Next" : "Skip, I'll start fresh"}</button>
        </div>
      )}
      {step === 1 && (
        <div className="stack enter">
          <Rhythm studyDays={studyDays} weeklyHours={weeklyHours} />
          <button className="btn" onClick={() => { setStep(2); play("pop"); }}>Next</button>
        </div>
      )}
      {step === 2 && (
        <div className="stack enter">
          <ClaudeSetup status={hasKey} />
          <button className="btn" onClick={finish}>Open the university</button>
          <p className="lbl" style={{ textAlign: "center" }}>Reading works without Claude. You can connect it in Settings any time.</p>
        </div>
      )}
    </Room>
  );
}
