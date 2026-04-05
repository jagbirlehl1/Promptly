import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { CharacterVoiceMap, ScriptModel } from "@promptly/types";
import type { RehearsalLine } from "@promptly/parser";
import { buildRehearsalLines } from "@promptly/parser";
import { getScript, getSession, patchSession, postSessionTurn } from "../api";
import { devRehearsalEvent, hashSessionIdForLogs } from "../lib/rehearsalAnalyticsDev";
import {
  type PartnerVoiceContext,
  playPartnerLineWithApiFallback,
  primeRehearsalAudio,
  stopPartnerPlayback,
} from "../lib/rehearsalTts";
import { startSilenceAfterSpeech } from "../lib/silenceAfterSpeech";

function shouldSpeakLine(
  line: RehearsalLine | null,
  userCharacterId: string | null,
  readStageDirections: boolean,
): boolean {
  if (!line || !userCharacterId) return false;
  const el = line.element;
  if (el.type === "dialogue" && el.characterId === userCharacterId) return false;
  if (el.type === "stage_direction") return readStageDirections;
  return true;
}

function partnerVoiceCtxFromLine(line: RehearsalLine, voices: CharacterVoiceMap): PartnerVoiceContext {
  const el = line.element;
  if (el.type === "stage_direction") {
    return { category: "unspecified", characterId: "__stage__" };
  }
  const cid = el.characterId ?? "";
  return { category: voices[cid] ?? "unspecified", characterId: cid };
}

export function RehearsalPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const nav = useNavigate();
  const [model, setModel] = useState<ScriptModel | null>(null);
  const [userCharacterId, setUserCharacterId] = useState<string | null>(null);
  const [scriptId, setScriptId] = useState<string | null>(null);
  const [modality, setModality] = useState<"audio_video" | "audio_only">("audio_only");
  const [scope, setScope] = useState<{ elementStartIndex: number; elementEndIndex: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [lineIndex, setLineIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [readStageDirections, setReadStageDirections] = useState(false);
  const [ttsError, setTtsError] = useState(false);
  const [ttsBusy, setTtsBusy] = useState(false);
  const [micBlocked, setMicBlocked] = useState(false);
  const [playTitle, setPlayTitle] = useState("");
  const [characterVoices, setCharacterVoices] = useState<CharacterVoiceMap>({});
  const characterVoicesRef = useRef<CharacterVoiceMap>({});
  characterVoicesRef.current = characterVoices;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const acquiringStreamRef = useRef(false);
  const lineIndexRef = useRef(0);
  const pausedRef = useRef(false);
  const advancingRef = useRef(false);
  const finishingRef = useRef(false);
  const linesLenRef = useRef(0);

  lineIndexRef.current = lineIndex;
  pausedRef.current = paused;

  useEffect(() => {
    if (!sessionId) return;
    void (async () => {
      try {
        const { session } = await getSession(sessionId);
        setUserCharacterId(session.userCharacterId);
        setModality(session.modality);
        setScope(session.scope);
        setScriptId(session.scriptId);
        const v = sessionStorage.getItem(`promptly:readStageDirections:${session.id}`);
        setReadStageDirections(v === "1");
        const s = await getScript(session.scriptId);
        setModel(s.script);
        setPlayTitle(s.title?.trim() || s.script.title || "");
        const voicesMap = s.characterVoices ?? {};
        setCharacterVoices(voicesMap);
        characterVoicesRef.current = voicesMap;
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Failed to load session");
      } finally {
        setLoading(false);
      }
    })();
  }, [sessionId]);

  useEffect(() => {
    if (loading || err || !sessionId) return;
    primeRehearsalAudio();
  }, [loading, err, sessionId]);

  const lines = useMemo(() => {
    if (!model || !scope) return [];
    return buildRehearsalLines(model, scope);
  }, [model, scope]);

  linesLenRef.current = lines.length;

  const linesRef = useRef(lines);
  linesRef.current = lines;

  const current = lines[lineIndex] ?? null;
  const lineElId = current?.element?.id ?? "";
  const charNames = useMemo(() => new Map(model?.characters.map((c) => [c.id, c.displayName]) ?? []), [model]);

  const isUserLine = useCallback(() => {
    if (!current || !userCharacterId) return false;
    return current.element.type === "dialogue" && current.element.characterId === userCharacterId;
  }, [current, userCharacterId]);

  const isAiDialogue = useCallback(() => {
    if (!current || !userCharacterId) return false;
    return current.element.type === "dialogue" && current.element.characterId !== userCharacterId;
  }, [current, userCharacterId]);

  const attachStreamEndedHandlers = useCallback((stream: MediaStream) => {
    stream.getTracks().forEach((t) => {
      t.onended = () => {
        if (mediaStreamRef.current === stream) mediaStreamRef.current = null;
        setMicBlocked(true);
      };
    });
  }, []);

  const ensureMediaStream = useCallback(async (): Promise<MediaStream | null> => {
    const existing = mediaStreamRef.current;
    if (existing?.getTracks().some((t) => t.readyState === "live")) {
      return existing;
    }
    if (acquiringStreamRef.current) return null;
    acquiringStreamRef.current = true;
    try {
      const wantVideo = modality === "audio_video";
      if (wantVideo) {
        try {
          const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
          mediaStreamRef.current = s;
          attachStreamEndedHandlers(s);
          return s;
        } catch {
          /* audio-only fallback */
        }
      }
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      mediaStreamRef.current = s;
      attachStreamEndedHandlers(s);
      return s;
    } catch {
      return null;
    } finally {
      acquiringStreamRef.current = false;
    }
  }, [modality, attachStreamEndedHandlers]);

  const stopMediaStream = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
  }, []);

  const stopRecorderAndUpload = useCallback(async (): Promise<void> => {
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (!rec || rec.state === "inactive") {
      return;
    }
    setUploading(true);
    await new Promise<void>((resolve) => {
      rec.onstop = () => resolve();
      rec.stop();
    });
    const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
    chunksRef.current = [];
    if (sessionId) {
      try {
        await postSessionTurn(sessionId, lineIndexRef.current, blob);
      } catch {
        await postSessionTurn(sessionId, lineIndexRef.current).catch(() => {});
      }
    }
    setUploading(false);
  }, [sessionId]);

  const finishSessionInternal = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    try {
      if (!sessionId || !scriptId) return;
      stopPartnerPlayback();
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") {
        await stopRecorderAndUpload();
      }
      recorderRef.current = null;
      stopMediaStream();
      await patchSession(sessionId, { status: "completed" }).catch(() => {});
      nav(`/scripts/${scriptId}/next`);
    } finally {
      finishingRef.current = false;
    }
  }, [sessionId, scriptId, nav, stopRecorderAndUpload, stopMediaStream]);

  const advanceAfterPartnerOrStage = useCallback(async () => {
    if (pausedRef.current || advancingRef.current) return;
    advancingRef.current = true;
    try {
      const li = lineIndexRef.current;
      const len = linesLenRef.current;
      if (li >= len - 1) {
        await finishSessionInternal();
        return;
      }
      setLineIndex((i) => i + 1);
    } finally {
      advancingRef.current = false;
    }
  }, [finishSessionInternal]);

  const advanceAfterUserSilence = useCallback(async () => {
    if (pausedRef.current || advancingRef.current) return;
    advancingRef.current = true;
    try {
      await stopRecorderAndUpload();
      const li = lineIndexRef.current;
      const len = linesLenRef.current;
      if (li >= len - 1) {
        await finishSessionInternal();
        return;
      }
      setLineIndex((i) => i + 1);
    } finally {
      advancingRef.current = false;
    }
  }, [stopRecorderAndUpload, finishSessionInternal]);

  /** Callback identities change when scriptId/session deps update; refs avoid TTS effect re-running and canceling speech. */
  const advanceAfterPartnerOrStageRef = useRef(advanceAfterPartnerOrStage);
  advanceAfterPartnerOrStageRef.current = advanceAfterPartnerOrStage;
  const advanceAfterUserSilenceRef = useRef(advanceAfterUserSilence);
  advanceAfterUserSilenceRef.current = advanceAfterUserSilence;

  /**
   * Partner / stage lines: auto-read partner lines (API MP3 or Web Speech), then advance once.
   * Silent stage directions (read-aloud off) auto-advance without speech.
   */
  useEffect(() => {
    const line = linesRef.current[lineIndex] ?? null;
    if (!line || paused || !sessionId || !userCharacterId) return;

    const isUser = line.element.type === "dialogue" && line.element.characterId === userCharacterId;
    if (isUser) return;

    const willSpeak = shouldSpeakLine(line, userCharacterId, readStageDirections);
    if (!willSpeak) {
      const id = lineIndex;
      const t = window.setTimeout(() => {
        if (pausedRef.current || lineIndexRef.current !== id) return;
        void advanceAfterPartnerOrStageRef.current();
      }, 50);
      return () => clearTimeout(t);
    }

    let cancelled = false;
    setTtsError(false);
    setTtsBusy(true);
    const myLine = lineIndex;
    const text = line.element.text;
    const rate = line.element.type === "stage_direction" ? 0.95 : 1;
    const voiceCtx = partnerVoiceCtxFromLine(line, characterVoicesRef.current);

    void playPartnerLineWithApiFallback(text, rate, {
      onEnd: () => {
        if (cancelled || pausedRef.current) return;
        if (lineIndexRef.current !== myLine) return;
        devRehearsalEvent({ name: "rehearsal_tts_played", lineIndex: myLine });
        void advanceAfterPartnerOrStageRef.current();
      },
      onError: () => {
        if (cancelled) return;
        setTtsError(true);
        void (async () => {
          const h = sessionId ? await hashSessionIdForLogs(sessionId) : "";
          devRehearsalEvent({
            name: "rehearsal_tts_failed",
            lineIndex: myLine,
            sessionIdHash: h,
          });
        })();
      },
    }, voiceCtx)
      .catch(() => {
        if (!cancelled) setTtsError(true);
      })
      .finally(() => {
        if (!cancelled) setTtsBusy(false);
      });

    return () => {
      cancelled = true;
      stopPartnerPlayback();
    };
  }, [lineIndex, lineElId, paused, userCharacterId, readStageDirections, sessionId]);

  useEffect(() => {
    if (paused) stopPartnerPlayback();
  }, [paused]);

  /** User line: record + advance after end-of-speech silence. */
  useEffect(() => {
    if (!current || paused || !userCharacterId) return;
    const isUser = current.element.type === "dialogue" && current.element.characterId === userCharacterId;
    if (!isUser) return;

    let cancelled = false;
    let stopSilence: (() => void) | undefined;

    void (async () => {
      const stream = await ensureMediaStream();
      if (cancelled || !stream) {
        if (!stream) setMicBlocked(true);
        return;
      }
      chunksRef.current = [];
      try {
        const rec = new MediaRecorder(stream);
        recorderRef.current = rec;
        rec.ondataavailable = (ev) => {
          if (ev.data.size) chunksRef.current.push(ev.data);
        };
        rec.start();
      } catch {
        setMicBlocked(true);
        return;
      }

      let silenceFired = false;
      stopSilence = startSilenceAfterSpeech(stream, () => {
        if (silenceFired || pausedRef.current) return;
        silenceFired = true;
        void advanceAfterUserSilenceRef.current();
      });
    })();

    return () => {
      cancelled = true;
      stopSilence?.();
    };
  }, [lineIndex, paused, current, userCharacterId, ensureMediaStream]);

  const speakAgain = useCallback(() => {
    if (!current || paused) return;
    if (!shouldSpeakLine(current, userCharacterId, readStageDirections)) return;
    setTtsError(false);
    setTtsBusy(true);
    const rate = current.element.type === "stage_direction" ? 0.95 : 1;
    const voiceCtx = partnerVoiceCtxFromLine(current, characterVoices);
    void playPartnerLineWithApiFallback(current.element.text, rate, {
      onError: () => setTtsError(true),
    }, voiceCtx).finally(() => setTtsBusy(false));
  }, [current, paused, userCharacterId, readStageDirections, characterVoices]);

  const goNextManual = useCallback(async () => {
    if (pausedRef.current) return;
    advancingRef.current = true;
    try {
      stopPartnerPlayback();
      const cur = linesRef.current[lineIndexRef.current];
      const uid = userCharacterId;
      const isUser =
        cur &&
        uid &&
        cur.element.type === "dialogue" &&
        cur.element.characterId === uid;
      if (isUser) await stopRecorderAndUpload();
      const li = lineIndexRef.current;
      const len = linesLenRef.current;
      if (li >= len - 1) {
        await finishSessionInternal();
        return;
      }
      setLineIndex((i) => i + 1);
    } finally {
      advancingRef.current = false;
    }
  }, [userCharacterId, stopRecorderAndUpload, finishSessionInternal]);

  const goNextManualRef = useRef(goNextManual);
  goNextManualRef.current = goNextManual;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowRight") return;
      const el = e.target as HTMLElement | null;
      if (el?.isContentEditable || el?.closest("input, textarea, select, [contenteditable=true]")) return;
      e.preventDefault();
      if (pausedRef.current) return;
      void goNextManualRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function exitSession() {
    if (!sessionId) return;
    stopPartnerPlayback();
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    recorderRef.current = null;
    stopMediaStream();
    await patchSession(sessionId, { status: "abandoned" }).catch(() => {});
    nav("/scripts");
  }

  function setReadStageDirectionsPersist(v: boolean) {
    setReadStageDirections(v);
    if (sessionId) sessionStorage.setItem(`promptly:readStageDirections:${sessionId}`, v ? "1" : "0");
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
          Loading rehearsal…
        </p>
      </div>
    );
  }
  if (err || !model || !sessionId || !scope || !userCharacterId) {
    return (
      <div>
        <p role="alert">{err ?? "Session not found"}</p>
        <Link to="/scripts">Back to library</Link>
      </div>
    );
  }

  const atEnd = lineIndex >= lines.length - 1;
  const speakerLabel =
    current?.element.type === "dialogue"
      ? charNames.get(current.element.characterId!) ?? current.element.characterId
      : "Stage direction";

  const showAgain =
    current &&
    !paused &&
    shouldSpeakLine(current, userCharacterId, readStageDirections) &&
    (isAiDialogue() || (current.element.type === "stage_direction" && readStageDirections));

  return (
    <div className="rehearsal">
      <header className="rehearsal-bar">
        <span className="muted" title={playTitle || undefined}>
          Rehearsal
          {playTitle ? (
            <>
              {" "}
              · <span style={{ fontWeight: 600, color: "var(--color-text, inherit)" }}>{playTitle}</span>
            </>
          ) : null}
        </span>
        <div className="rehearsal-bar-actions">
          <label className="muted" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.85rem" }}>
            <input
              type="checkbox"
              checked={readStageDirections}
              onChange={(e) => setReadStageDirectionsPersist(e.target.checked)}
            />
            Read stage directions aloud
          </label>
          <button type="button" className="btn btn-secondary" onClick={() => setPaused((p) => !p)}>
            {paused ? "Resume" : "Pause"}
          </button>
          {showAgain && (
            <button type="button" className="btn btn-secondary" onClick={() => speakAgain()}>
              Again
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={() => void exitSession()}>
            Exit
          </button>
        </div>
      </header>

      <main className="rehearsal-main">
        <p className="rehearsal-meta muted">
          Line {lineIndex + 1} of {lines.length}
          {uploading && " · Saving…"}
          {modality === "audio_only" && (
            <span> · Audio-only session (video off)—feedback may focus on voice.</span>
          )}
        </p>
        {ttsBusy ? (
          <p className="rehearsal-reading" aria-live="polite">
            <span className="spinner" aria-hidden />
            Reading…
          </p>
        ) : null}
        <p className="muted" style={{ fontSize: "0.9rem" }}>
          Partner lines play automatically, then the script advances. On your lines, about 1.5 seconds of silence moves
          you forward. Use Skip line or the right arrow (→) to jump ahead.
        </p>
        {micBlocked && (
          <div className="alert warn" role="alert">
            Microphone access stopped. Check browser permissions for this site and tap Retry.
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setMicBlocked(false);
                  void ensureMediaStream();
                }}
              >
                Retry microphone
              </button>
            </div>
          </div>
        )}
        {ttsError && (
          <div className="alert warn" role="alert">
            Could not play audio for this line. Read the text below or try again.
            <button type="button" className="btn btn-secondary" style={{ marginLeft: 8 }} onClick={() => speakAgain()}>
              Retry audio
            </button>
          </div>
        )}
        <p className="rehearsal-speaker">{speakerLabel}</p>
        {isUserLine() ? (
          <div className="rehearsal-line-user-wrap">
            <span className="rehearsal-line-user-badge">Your line</span>
            <p className="rehearsal-line rehearsal-line-user">{current?.element.text}</p>
          </div>
        ) : (
          <p className="rehearsal-line">{current?.element.text}</p>
        )}

        <div className="rehearsal-actions">
          {!atEnd && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={paused || uploading}
              onClick={() => void goNextManual()}
            >
              Skip line
            </button>
          )}
          {atEnd && (
            <button type="button" className="btn" onClick={() => void finishSessionInternal()}>
              Finish
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
