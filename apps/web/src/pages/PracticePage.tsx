import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { ScriptModel } from "@promptly/types";
import {
  MAX_PAGES_SESSION,
  countDialogueLinesByCharacter,
  estimatePagesFromElements,
  estimateReadMinutes,
  filterElementsByScope,
} from "@promptly/parser";
import { getScript, postSession } from "../api";
import { getPermissionSnapshot } from "../lib/permissionSnapshot";
import { devPracticePermissionRecovery } from "../lib/rehearsalAnalyticsDev";

const REQUIRE_CONSENT = import.meta.env.VITE_REQUIRE_PARENT_CONSENT === "true";

export function PracticePage() {
  const { id: scriptId } = useParams<{ id: string }>();
  const nav = useNavigate();
  const [model, setModel] = useState<ScriptModel | null>(null);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [elementStartIndex, setElementStartIndex] = useState(0);
  const [elementEndIndex, setElementEndIndex] = useState(0);
  const [userCharacterId, setUserCharacterId] = useState<string | null>(null);
  const [privacyOk, setPrivacyOk] = useState(false);
  const [consentBlock, setConsentBlock] = useState(false);
  const [readStageDirections, setReadStageDirections] = useState(true);
  const [permHint, setPermHint] = useState<string | null>(null);
  const [needsVoiceCast, setNeedsVoiceCast] = useState(false);

  useEffect(() => {
    if (!scriptId) {
      setLoading(false);
      setErr("Missing script id in the URL. Open Practice from My scripts or from a script review.");
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const r = await getScript(scriptId);
        if (cancelled) return;
        setModel(r.script);
        setTitle(r.title ?? r.script.title);
        setNeedsVoiceCast(r.needsVoiceCast);
        const n = r.script.elements.length;
        const end = Math.max(0, n - 1);
        setElementStartIndex(0);
        setElementEndIndex(end);
      } catch (e) {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : "Failed to load script");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [scriptId]);

  useEffect(() => {
    if (loading || !model) return;
    void getPermissionSnapshot().then((s) => {
      if (s.microphone === "granted" && (s.camera === "granted" || s.camera === "unknown")) {
        setPermHint("Your browser already allowed access—you can start when ready.");
      } else if (s.microphone === "denied" || s.camera === "denied") {
        setPermHint("Access was blocked before. You may need to change site permissions in browser settings.");
      } else {
        setPermHint(null);
      }
    });
  }, [loading, model]);

  const scope = useMemo(
    () => ({ elementStartIndex, elementEndIndex }),
    [elementStartIndex, elementEndIndex],
  );

  const scopedElements = useMemo(() => {
    if (!model) return [];
    return filterElementsByScope(model, scope);
  }, [model, scope]);

  const fullScopePages = useMemo(() => {
    if (!model) return 1;
    return estimatePagesFromElements(model.elements);
  }, [model]);

  const needsTrim = model ? fullScopePages > MAX_PAGES_SESSION : false;

  const scopePages = useMemo(() => estimatePagesFromElements(scopedElements), [scopedElements]);

  const dialogueCounts = useMemo(() => countDialogueLinesByCharacter(scopedElements), [scopedElements]);

  const readMinutes = useMemo(() => {
    const text = scopedElements.map((e) => e.text).join("\n");
    return estimateReadMinutes(text);
  }, [scopedElements]);

  const scopeValid = !needsTrim || scopePages <= MAX_PAGES_SESSION;

  async function startSession(modality: "audio_video" | "audio_only") {
    if (!scriptId || !model || !userCharacterId) return;
    try {
      const r = await postSession({ scriptId, userCharacterId, modality, scope });
      try {
        sessionStorage.setItem("promptly:lastSessionId", r.sessionId);
        sessionStorage.setItem(
          `promptly:readStageDirections:${r.sessionId}`,
          readStageDirections ? "1" : "0",
        );
      } catch {
        /* ignore */
      }
      nav(`/rehearsal/${r.sessionId}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not start session";
      setErr(msg);
    }
  }

  async function onStartRehearsal() {
    if (!privacyOk || !userCharacterId || !scopeValid) return;
    setErr(null);
    if (REQUIRE_CONSENT) {
      setConsentBlock(true);
      return;
    }
    setConsentBlock(false);
    let modality: "audio_video" | "audio_only" = "audio_video";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        stream.getTracks().forEach((t) => t.stop());
        modality = "audio_only";
        devPracticePermissionRecovery("camera_denied");
      } catch {
        devPracticePermissionRecovery("mic_denied");
        setErr(
          "Microphone access is required to rehearse with capture. Check browser settings and try again.",
        );
        return;
      }
    }
    await startSession(modality);
  }

  if (loading) {
    return (
      <div className="loading-panel" aria-busy="true" aria-live="polite">
        <div className="loading-panel-title" />
        <div className="loading-panel-lines">
          <div className="loading-panel-line" />
          <div className="loading-panel-line short" />
        </div>
        <p className="loading-inline">
          <span className="spinner" aria-hidden />
          Loading script…
        </p>
      </div>
    );
  }
  if (err && !model) return <p role="alert">{err}</p>;
  if (!model || !scriptId) return <p role="alert">Not found</p>;

  const startDisabled = !userCharacterId || !privacyOk || !scopeValid;

  return (
    <div>
      <h1>Practice</h1>
      {err && (
        <div className="alert warn" role="alert">
          {err}
        </div>
      )}

      {needsVoiceCast && (
        <div className="alert warn" role="status" style={{ marginBottom: "1rem" }}>
          Optional: set{" "}
          <Link to={`/scripts/${scriptId}/review#voices`}>reading voices for each role</Link> on the review page so
          partner lines sound distinct in rehearsal.
        </div>
      )}

      <div className="card">
        <p className="muted">
          <strong>Script:</strong> {title || model.title}
        </p>

        <h2 style={{ marginTop: "1.25rem" }}>Scope</h2>
        {needsTrim ? (
          <>
            <p>
              This script is about <strong>{fullScopePages}</strong> pages. Choose an element range (max{" "}
              {MAX_PAGES_SESSION} pages per session).
            </p>
            <p className="muted">
              Elements are numbered from 0 (first line block) to {model.elements.length - 1}.
            </p>
            <div className="stack">
              <label>
                Start element index
                <input
                  className="input input-inline"
                  type="number"
                  min={0}
                  max={model.elements.length - 1}
                  value={elementStartIndex}
                  onChange={(e) => setElementStartIndex(Number(e.target.value))}
                />
              </label>
              <label>
                End element index (inclusive)
                <input
                  className="input input-inline"
                  type="number"
                  min={0}
                  max={model.elements.length - 1}
                  value={elementEndIndex}
                  onChange={(e) => setElementEndIndex(Number(e.target.value))}
                />
              </label>
            </div>
            <p className="muted">Selected scope: ~{scopePages} pages</p>
            {scopePages > MAX_PAGES_SESSION && (
              <p className="alert warn" role="alert">
                Narrow the range until the estimate is at most {MAX_PAGES_SESSION} pages.
              </p>
            )}
          </>
        ) : (
          <p className="muted">Using the full script (~{scopePages} pages).</p>
        )}
        <p className="muted" style={{ marginTop: "0.5rem" }}>
          Elements {elementStartIndex}–{elementEndIndex} · ~{scopePages} pages · about {readMinutes} min read
        </p>

        <h2 className="practice-section">Your role</h2>
        <fieldset>
          <legend className="muted">Choose one character you will play</legend>
          <div className="practice-role-list">
            {model.characters.map((c) => (
              <label key={c.id} className="practice-role-option">
                <input
                  type="radio"
                  name="role"
                  checked={userCharacterId === c.id}
                  onChange={() => setUserCharacterId(c.id)}
                />
                <span>
                  {c.displayName}{" "}
                  <span className="muted">({dialogueCounts.get(c.id) ?? 0} lines in scope)</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="practice-checkbox" style={{ display: "block", marginTop: "var(--section-gap-y)" }}>
          <input
            type="checkbox"
            checked={readStageDirections}
            onChange={(e) => setReadStageDirections(e.target.checked)}
          />
          Read stage directions aloud during rehearsal
        </label>

        <h2 className="practice-section">Privacy</h2>
        <p>
          Practice recordings are used only to prepare feedback and are not kept after analysis. See our privacy policy
          for details (link placeholder).
        </p>
        <label className="practice-checkbox">
          <input type="checkbox" checked={privacyOk} onChange={(e) => setPrivacyOk(e.target.checked)} />I understand
        </label>

        <h2 className="practice-section">Microphone and camera</h2>
        <p className="muted" style={{ fontSize: "0.95rem" }}>
          Your browser may ask for microphone and camera access when you start. You can change this in site settings
          anytime.
        </p>
        {permHint && <p className="muted">{permHint}</p>}
        {consentBlock && (
          <p className="alert warn" role="alert">
            Parent or guardian consent is required for your account before capture. Contact support or update consent in
            account settings.
          </p>
        )}

        <div className="stack" style={{ marginTop: "1.25rem" }}>
          <button type="button" className="btn" disabled={startDisabled} onClick={() => void onStartRehearsal()}>
            Start rehearsal
          </button>
          <Link to={`/scripts/${scriptId}/review`} className="btn btn-secondary">
            Back to review
          </Link>
        </div>
      </div>

      <p className="muted">
        <Link to="/scripts">Library</Link>
      </p>
    </div>
  );
}
