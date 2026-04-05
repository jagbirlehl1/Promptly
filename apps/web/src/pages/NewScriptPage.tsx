import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MAX_PLAY_TITLE_LENGTH } from "@promptly/types";
import { postScriptFile, postScriptJson, isApiError } from "../api";

const MAX_FILE_MB = 10;
const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

export function NewScriptPage() {
  const nav = useNavigate();
  const [tab, setTab] = useState<"upload" | "paste">("upload");
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<"idle" | "extracting" | "parsing">("idle");
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<{ start: number; end: number } | null>(null);
  const [lineCount, setLineCount] = useState<number | null>(null);

  async function runParse(body: {
    text: string;
    title?: string;
    selectedLineRange?: { start: number; end: number };
  }) {
    setLoading(true);
    setPhase("parsing");
    setError(null);
    try {
      const res = await postScriptJson(body);
      nav(`/scripts/${res.scriptId}/review`, {
        state: { warnLang: res.script.languageHint === "likely_non_en" },
      });
    } catch (e: unknown) {
      if (isApiError(e) && (e.body as { code?: string }).code === "LENGTH_EXCEEDED") {
        const d = (e.body as { details?: { lineCount?: number } }).details;
        setLineCount(d?.lineCount ?? 100);
        setRange({ start: 1, end: Math.min(d?.lineCount ?? 50, 50) });
        setError(
          "This script is longer than 10 pages. Choose a contiguous line range (1-based) or shorten the text.",
        );
      } else {
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
    } finally {
      setLoading(false);
      setPhase("idle");
    }
  }

  async function submitPaste() {
    await runParse({
      text,
      title: title || undefined,
      selectedLineRange: range ?? undefined,
    });
  }

  async function onFile(f: File) {
    if (f.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`File is larger than ${MAX_FILE_MB} MB.`);
      return;
    }
    setLoading(true);
    setPhase("extracting");
    setError(null);
    await new Promise((r) => setTimeout(r, 50));
    setPhase("parsing");
    try {
      const res = await postScriptFile(f, title || undefined, range ?? undefined);
      nav(`/scripts/${res.scriptId}/review`, {
        state: { warnLang: res.script.languageHint === "likely_non_en" },
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setLoading(false);
      setPhase("idle");
    }
  }

  const loadLabel =
    phase === "extracting" ? "Extracting…" : phase === "parsing" ? "Parsing…" : loading ? "Working…" : "Parse script";

  return (
    <div>
      <h1>Add script</h1>
      <p className="muted">
        English scripts work best. Your script is used to run rehearsal in Promptly; see privacy policy when linked
        here.
      </p>

      <div className={`card card-loading-wrap${loading ? " card-loading-wrap--busy" : ""}`} aria-busy={loading}>
        {loading && (
          <div className="card-loading-overlay" role="status" aria-live="polite">
            <p className="loading-inline">
              <span className="spinner" aria-hidden />
              {phase === "extracting" ? "Extracting text…" : phase === "parsing" ? "Parsing script…" : "Working…"}
            </p>
          </div>
        )}
        <div className="stack">
          <button
            type="button"
            className={tab === "upload" ? "btn" : "btn btn-secondary"}
            onClick={() => setTab("upload")}
            disabled={loading}
          >
            Upload file
          </button>
          <button
            type="button"
            className={tab === "paste" ? "btn" : "btn btn-secondary"}
            onClick={() => setTab("paste")}
            disabled={loading}
          >
            Paste text
          </button>
        </div>

        <label className="muted" htmlFor="title" style={{ display: "block", marginTop: "var(--field-gap-y)" }}>
          Play title (optional)
        </label>
        <input
          id="title"
          className="input"
          style={{ width: "100%", padding: "0.5rem", marginTop: 4 }}
          maxLength={MAX_PLAY_TITLE_LENGTH}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="My scene"
        />
        <span className="muted" style={{ fontSize: "0.85rem" }}>
          {title.length}/{MAX_PLAY_TITLE_LENGTH} characters
        </span>

        {tab === "upload" ? (
          <div className="form-field-stack form-field-stack--tight">
            <p className="muted form-hint-lead">
              PDF, DOCX, or TXT — max {MAX_FILE_MB} MB.
            </p>
            <div className="file-input-cluster">
              <input
                type="file"
                accept={ACCEPT}
                className="input"
                aria-label="Choose script file"
                disabled={loading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onFile(f);
                }}
              />
              {!loading && <p className="muted">Choose a file to parse your script.</p>}
            </div>
          </div>
        ) : (
          <div className="form-field-stack">
            <textarea
              className="input"
              aria-label="Script text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`ALICE: Hello.\n\nBOB: Hi there.`}
            />
            <div className="stack">
              <button type="button" className="btn" disabled={loading || !text.trim()} onClick={() => void submitPaste()}>
                {loadLabel}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="alert warn" role="alert">
            {error}
          </div>
        )}

        {lineCount !== null && range && (
          <div className="card" style={{ marginTop: "1rem" }}>
            <h2>Line range</h2>
            <p className="muted">Total lines in text: ~{lineCount}. Use 1-based line numbers.</p>
            <div className="stack">
              <label>
                Start{" "}
                <input
                  type="number"
                  min={1}
                  value={range.start}
                  onChange={(e) => setRange({ ...range, start: Number(e.target.value) })}
                />
              </label>
              <label>
                End{" "}
                <input
                  type="number"
                  min={1}
                  value={range.end}
                  onChange={(e) => setRange({ ...range, end: Number(e.target.value) })}
                />
              </label>
              <button type="button" className="btn" disabled={loading} onClick={() => void submitPaste()}>
                Parse selected lines
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
