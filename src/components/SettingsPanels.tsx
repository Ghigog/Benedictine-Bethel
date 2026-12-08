"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { play, setSound, soundOn } from "@/lib/client/sound";

export function ClaudeSetup({ status, hint, fromEnv, onDone }: { status: boolean; hint?: string | null; fromEnv?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(status ? hint || "connected" : null);

  async function test() {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ hint: string }>("/api/settings/key", "POST", { key });
      setOk(r.hint);
      setKey("");
      play("correct");
      onDone?.();
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      play("notyet");
    } finally {
      setBusy(false);
    }
  }

  if (ok)
    return (
      <div className="stack">
        <div className="note" style={{ borderColor: "#9ed9b5", background: "var(--green-soft)" }}>
          <b style={{ color: "var(--green)" }}>Claude is connected.</b> {fromEnv ? "The key comes from the server's environment." : `Key ${ok}.`}
        </div>
        {!fromEnv && (
          <button
            className="btn small alt grey"
            style={{ alignSelf: "flex-start" }}
            onClick={async () => {
              await api("/api/settings/key", "DELETE");
              setOk(null);
              router.refresh();
            }}
          >
            Remove key
          </button>
        )}
      </div>
    );

  return (
    <div className="stack">
      <ol className="stack" style={{ margin: 0, paddingLeft: 20, gap: 6 }}>
        <li>
          Open the <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" style={{ color: "var(--blue)", fontWeight: 700 }}>Claude Console</a> and sign in. It's separate from your claude.ai account, and API use is billed there.
        </li>
        <li>Choose <b>Create Key</b>, name it "Benedictine Bethel", and copy it.</li>
        <li>Paste it here. I test it with a tiny request, then store it on your own server. It's never shown again.</li>
      </ol>
      <div className="row">
        <input className="input grow secret" type="text" name="claude-api-key" autoComplete="off" autoCorrect="off" spellCheck={false} data-1p-ignore="true" data-lpignore="true" data-bwignore="true" data-form-type="other" value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" aria-label="Claude API key" />
        <button className="btn" style={{ width: "auto", padding: "0 18px" }} disabled={busy || key.trim().length < 20} onClick={test}>{busy ? "Testing…" : "Connect"}</button>
      </div>
      {err && <div className="note err">{err}</div>}
    </div>
  );
}

export function ModelPick({ models, value }: { models: { id: string; label: string; note: string }[]; value: string }) {
  const [v, setV] = useState(value);
  return (
    <div className="stack" style={{ gap: 6 }}>
      {models.map((m) => (
        <button
          key={m.id}
          className={`sess ${v === m.id ? "today" : ""}`}
          style={{ textAlign: "left", cursor: "pointer", font: "inherit" }}
          onClick={async () => {
            setV(m.id);
            play("tap");
            await api("/api/settings", "POST", { model: m.id });
          }}
        >
          <i style={{ background: v === m.id ? "var(--blue)" : "var(--line)" }} />
          <div className="grow">
            <b>{m.label}</b>
            <div className="lbl">{m.note}</div>
          </div>
        </button>
      ))}
    </div>
  );
}

export function Appearance() {
  const [theme, setTheme] = useState("light");
  const [sound, setS] = useState(false);
  useEffect(() => {
    setTheme(localStorage.getItem("gu.theme") || "light");
    setS(soundOn());
  }, []);
  function pickTheme(t: string) {
    setTheme(t);
    localStorage.setItem("gu.theme", t);
    const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    play("tap");
  }
  return (
    <div className="stack">
      <div className="field">
        <span className="lbl">Theme</span>
        <div className="seg">
          {[["light", "Light"], ["dark", "Dark"], ["system", "Match system"]].map(([k, l]) => (
            <button key={k} className={theme === k ? "on" : ""} onClick={() => pickTheme(k)}>{l}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <span className="lbl">Sound</span>
        <div className="seg">
          {[[false, "Off"], [true, "On"]].map(([k, l]) => (
            <button
              key={String(k)}
              className={sound === k ? "on" : ""}
              onClick={() => {
                setSound(k as boolean);
                setS(k as boolean);
                if (k) play("pop");
                window.dispatchEvent(new Event("gu-sound"));
              }}
            >
              {l as string}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function NameField({ value }: { value: string }) {
  const [v, setV] = useState(value);
  return (
    <label className="field">
      <span className="lbl">What should the porter call you?</span>
      <input className="input" name="display-name" autoComplete="off" autoCorrect="off" spellCheck={false} data-1p-ignore="true" data-lpignore="true" data-bwignore="true" data-form-type="other" value={v} maxLength={40} onChange={(e) => setV(e.target.value)} onBlur={() => v.trim() && api("/api/settings", "POST", { name: v })} />
    </label>
  );
}

export type ImportResult = { kind?: "books" | "vault"; books: number; titles: string[]; courses?: string[]; skipped?: string[]; lessons?: number; credited?: number };

export function ImportPanel({ defaultRepo, onDone, showNext = true, kind = "books" }: { defaultRepo?: string; onDone?: (r: ImportResult) => void; showNext?: boolean; kind?: "books" | "vault" }) {
  const router = useRouter();
  const [repo, setRepo] = useState(defaultRepo || "");
  const [branch, setBranch] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<ImportResult | null>(null);

  async function run(body: object | FormData) {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<ImportResult>("/api/import", "POST", body);
      setRes(r);
      play("fanfare");
      onDone?.(r);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="field">
        <span className="lbl">From GitHub (owner/repository)</span>
        <input className="input" name="github-repo" autoComplete="off" autoCorrect="off" spellCheck={false} data-1p-ignore="true" data-lpignore="true" data-bwignore="true" data-form-type="other" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="owner/repository" />
        <span className="lbl">{kind === "vault" ? "Your Obsidian study vault. I bring in every course in 03_Courses with its lessons, exercises, Viva Voce notes and progress, plus the pictures in 05_Assets." : "A repo with your books. I bring in every PDF and EPUB and leave everything else."}</span>
        <div className="row2">
          <input className="input" name="github-branch" autoComplete="off" autoCorrect="off" spellCheck={false} data-1p-ignore="true" data-lpignore="true" data-bwignore="true" data-form-type="other" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="Branch (default)" aria-label="Branch, leave empty for the default branch" />
          <input className="input secret" type="text" name="github-token" autoComplete="off" autoCorrect="off" spellCheck={false} data-1p-ignore="true" data-lpignore="true" data-bwignore="true" data-form-type="other" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Token, if private" aria-label="GitHub token (only for private repositories)" />
        </div>
        <button className="btn" disabled={busy || !repo.trim()} onClick={() => run({ repo, branch, token: token || undefined, kind })}>{busy ? "Importing…" : "Import from GitHub"}</button>
      </div>
      <label className="drop" style={{ cursor: "pointer" }}>
        <input
          type="file"
          accept=".zip,application/zip"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const d = new FormData();
            d.set("zip", f);
            d.set("kind", kind);
            run(d);
          }}
        />
        {kind === "vault" ? "Or upload a .zip of your vault" : "Or upload a .zip of your books"}
      </label>
      {res && <ImportNote r={res} showNext={showNext} />}
      {err && <div className="note err">{err}</div>}
      <p className="lbl" style={{ margin: 0 }}>{kind === "vault" ? "Courses already in the app are left untouched." : "Importing again updates files with the same name."}</p>
    </div>
  );
}

export function SignOut() {
  return (
    <button
      className="btn alt grey"
      onClick={async () => {
        await api("/api/logout");
        location.href = "/login";
      }}
    >
      Sign out
    </button>
  );
}

function ImportNote({ r, showNext }: { r: ImportResult; showNext: boolean }) {
  if (r.kind === "vault") {
    const got = r.courses || [];
    return (
      <div className="note warm stack" style={{ gap: 8 }}>
        {got.length ? (
          <span>
            <b>Welcome home: {got.join(", ")}.</b> {r.lessons} lesson{r.lessons === 1 ? "" : "s"} on the shelf
            {r.credited ? `, and ${r.credited} you'd already finished are credited to your record` : ""}.
          </span>
        ) : (
          <span>Nothing new to bring in.</span>
        )}
        {r.skipped?.length ? <span className="lbl">Already here, left as they are: {r.skipped.join(", ")}.</span> : null}
        {got.length > 0 && <a className="btn small" href="/library" style={{ alignSelf: "flex-start" }}>Open the Library</a>}
      </div>
    );
  }
  if (!r.books) return <div className="note">No books there: I look for PDF and EPUB files.</div>;
  const shown = r.titles.slice(0, 3).join(", ");
  return (
    <div className="note warm stack" style={{ gap: 8 }}>
      <span>
        <b>{r.books} book{r.books === 1 ? "" : "s"} on your shelf</b>: {shown}
        {r.books > 3 ? ` and ${r.books - 3} more` : ""}.
      </span>
      {showNext && <a className="btn small" href="/new" style={{ alignSelf: "flex-start" }}>Go to the Drafting Table</a>}
    </div>
  );
}

type CliState = { installed: boolean; loggedIn: boolean; account?: string; version?: string; message?: string };

/** Choose how the app talks to Claude: the signed-in Claude Code CLI (your plan) or an API key. */
export function ClaudeConnect({ provider, cli, apiStatus, hint, fromEnv }: { provider: "cli" | "api"; cli: CliState; apiStatus: boolean; hint?: string | null; fromEnv?: boolean }) {
  const router = useRouter();
  const [p, setP] = useState(provider);
  const [s, setS] = useState(cli);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => setS(cli), [cli]);

  async function pick(next: "cli" | "api") {
    setP(next);
    play("tap");
    await api("/api/settings", "POST", { provider: next });
    router.refresh();
  }

  // Open Claude Code's sign-in in the browser, then watch for it to finish.
  async function signIn() {
    setWaiting(true);
    play("tap");
    await api("/api/settings/claude", "POST").catch(() => {});
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const r = await api<{ cli: CliState }>("/api/settings/claude", "GET").catch(() => null);
      if (r?.cli.loggedIn) {
        setS(r.cli);
        play("correct");
        router.refresh();
        break;
      }
    }
    setWaiting(false);
  }

  return (
    <div className="stack">
      <div className="seg">
        <button className={p === "api" ? "on" : ""} onClick={() => pick("api")}>API key</button>
        <button className={p === "cli" ? "on" : ""} onClick={() => pick("cli")}>Claude Code on this computer</button>
      </div>
      {p === "api" ? (
        <ClaudeSetup status={apiStatus} hint={hint} fromEnv={fromEnv} onDone={() => router.refresh()} />
      ) : s.loggedIn ? (
        <div className="note" style={{ borderColor: "#9ed9b5", background: "var(--green-soft)" }}>
          <b style={{ color: "var(--green)" }}>Claude Code is connected.</b> Courses, exercises and the Examiner run on your Claude plan{s.account ? ` (${s.account})` : ""}. No API key needed.
        </div>
      ) : s.installed ? (
        <div className="stack">
          <button className="btn" disabled={waiting} onClick={signIn}>{waiting ? "Finish signing in in your browser…" : "Sign in to Claude Code"}</button>
          <p className="lbl" style={{ margin: 0 }}>Opens Claude's sign-in page. Use the account you use with Claude Code, and this page picks it up by itself.</p>
        </div>
      ) : (
        <div className="stack">
          <div className="note">
            Claude Code isn't installed on the computer running this app. In a terminal, run <code>npm install -g @anthropic-ai/claude-code</code>, then come back.
            {s.message ? <div className="lbl" style={{ marginTop: 6 }}>{s.message}</div> : null}
          </div>
          <button
            className="btn small alt"
            style={{ alignSelf: "flex-start" }}
            onClick={async () => {
              const r = await api<{ cli: CliState }>("/api/settings/claude", "GET");
              setS(r.cli);
              play(r.cli.loggedIn ? "correct" : "notyet");
              if (r.cli.loggedIn) router.refresh();
            }}
          >
            Check again
          </button>
        </div>
      )}
    </div>
  );
}

/** Drop-in Claude setup for any screen that needs Claude: loads its own status, and refreshes the page once ready. */
export function ClaudeGate({ why }: { why: string }) {
  const [props, setProps] = useState<React.ComponentProps<typeof ClaudeConnect> | null>(null);
  useEffect(() => {
    api<React.ComponentProps<typeof ClaudeConnect>>("/api/settings/claude", "GET").then(setProps).catch(() => {});
  }, []);
  return (
    <div className="stack">
      <p className="lbl" style={{ margin: 0 }}>{why}</p>
      {props ? <ClaudeConnect {...props} /> : <span className="typing"><i /><i /><i /></span>}
    </div>
  );
}
