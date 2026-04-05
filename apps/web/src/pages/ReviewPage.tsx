import { useEffect, useState } from "react";
import { Link, useParams, useLocation, useNavigate } from "react-router-dom";
import type { CharacterVoiceMap, ScriptElement, ScriptModel } from "@promptly/types";
import {
  MAX_PLAY_TITLE_LENGTH,
  MAX_SCRIPT_ELEMENT_TEXT_LENGTH,
  VOICE_CASTING_CATEGORIES,
  VOICE_CASTING_LABELS,
  type VoiceCastingCategory,
} from "@promptly/types";
import { deleteScript, getScript, patchScript } from "../api";
import { DeleteScriptDialog } from "../components/DeleteScriptDialog";

export function ReviewPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { warnLang?: boolean } };
  const [model, setModel] = useState<ScriptModel | null>(null);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [editLine, setEditLine] = useState<string | null>(null);
  const [newSpeaker, setNewSpeaker] = useState("");
  const [editTextForId, setEditTextForId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [patchErr, setPatchErr] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const [voiceDraft, setVoiceDraft] = useState<CharacterVoiceMap>({});
  const [savedVoicesJson, setSavedVoicesJson] = useState<string>("{}");

  useEffect(() => {
    if (!id) return;
    void (async () => {
      try {
        const r = await getScript(id);
        setModel(r.script);
        setTitle(r.title ?? r.script.title);
        const vm = buildVoiceDraft(r.script, r.characterVoices);
        setVoiceDraft(vm);
        setSavedVoicesJson(JSON.stringify(sortKeys(vm)));
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  function buildVoiceDraft(m: ScriptModel, server: CharacterVoiceMap | undefined): CharacterVoiceMap {
    const out: CharacterVoiceMap = {};
    for (const c of m.characters) {
      out[c.id] = server?.[c.id] ?? "unspecified";
    }
    return out;
  }

  function sortKeys(m: CharacterVoiceMap): CharacterVoiceMap {
    const keys = Object.keys(m).sort();
    const out: CharacterVoiceMap = {};
    for (const k of keys) out[k] = m[k]!;
    return out;
  }

  const voiceDirty =
    model != null && JSON.stringify(sortKeys(voiceDraft)) !== savedVoicesJson;

  useEffect(() => {
    if (!editTextForId || !model) return;
    const el = model.elements.find((e) => e.id === editTextForId);
    if (!el || draftText === el.text) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [editTextForId, draftText, model]);

  useEffect(() => {
    if (!voiceDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [voiceDirty]);

  async function saveTitle() {
    if (!id || !model) return;
    setPatchErr(null);
    try {
      const r = await patchScript(id, { title });
      setModel(r.script);
      const vm = buildVoiceDraft(r.script, r.characterVoices);
      setVoiceDraft(vm);
      setSavedVoicesJson(JSON.stringify(sortKeys(vm)));
    } catch (e) {
      setPatchErr(e instanceof Error ? e.message : "Could not save title");
    }
  }

  async function saveVoices() {
    if (!id || !model) return;
    setPatchErr(null);
    try {
      const characterVoices: CharacterVoiceMap = {};
      for (const c of model.characters) {
        characterVoices[c.id] = voiceDraft[c.id] ?? "unspecified";
      }
      const r = await patchScript(id, { characterVoices });
      setModel(r.script);
      const vm = buildVoiceDraft(r.script, r.characterVoices);
      setVoiceDraft(vm);
      setSavedVoicesJson(JSON.stringify(sortKeys(vm)));
    } catch (e) {
      setPatchErr(e instanceof Error ? e.message : "Could not save voices");
    }
  }

  async function applySpeakerChange(el: ScriptElement) {
    if (!id || !model || el.type !== "dialogue") return;
    setPatchErr(null);
    const slug = newSpeaker
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 48);
    if (!slug) return;
    try {
      const r = await patchScript(id, {
        edits: [
          {
            kind: "change_speaker" as const,
            elementId: el.id,
            characterId: slug,
            displayName: newSpeaker.trim(),
          },
        ],
      });
      setModel(r.script);
      const vm = buildVoiceDraft(r.script, r.characterVoices);
      setVoiceDraft(vm);
      setSavedVoicesJson(JSON.stringify(sortKeys(vm)));
      setEditLine(null);
      setNewSpeaker("");
    } catch (e) {
      setPatchErr(e instanceof Error ? e.message : "Could not update speaker");
    }
  }

  async function confirmDeleteScript() {
    if (!id) return;
    setDeleteBusy(true);
    setDeleteErr(null);
    try {
      await deleteScript(id);
      nav("/scripts");
    } catch (e) {
      setDeleteErr(e instanceof Error ? e.message : "Could not delete");
    } finally {
      setDeleteBusy(false);
    }
  }

  async function saveTextEdit() {
    if (!id || !editTextForId) return;
    if (draftText.length > MAX_SCRIPT_ELEMENT_TEXT_LENGTH) {
      setPatchErr(`Line text must be at most ${MAX_SCRIPT_ELEMENT_TEXT_LENGTH} characters.`);
      return;
    }
    setPatchErr(null);
    try {
      const r = await patchScript(id, {
        edits: [{ kind: "edit_text", elementId: editTextForId, text: draftText }],
      });
      setModel(r.script);
      const vm = buildVoiceDraft(r.script, r.characterVoices);
      setVoiceDraft(vm);
      setSavedVoicesJson(JSON.stringify(sortKeys(vm)));
      setEditTextForId(null);
    } catch (e) {
      setPatchErr(e instanceof Error ? e.message : "Could not save text");
    }
  }

  if (loading) {
    return (
      <div className="loading-panel" aria-busy="true" aria-live="polite">
        <div className="loading-panel-title" />
        <div className="loading-panel-lines">
          <div className="loading-panel-line" />
          <div className="loading-panel-line short" />
          <div className="loading-panel-line" />
        </div>
        <p className="loading-inline">
          <span className="spinner" aria-hidden />
          Loading script…
        </p>
      </div>
    );
  }
  if (err || !model) return <p role="alert">{err ?? "Not found"}</p>;

  const charNames = new Map(model.characters.map((c) => [c.id, c.displayName]));

  return (
    <div className="review-page-sections">
      <h1>Review script</h1>
      {loc.state?.warnLang && (
        <div className="alert warn">
          This text may not be English. Speech-to-text and feedback quality may suffer if you continue.
        </div>
      )}

      <div className="card">
        <label htmlFor="rev-title">Play title</label>
        <p className="muted" style={{ marginTop: 4, fontSize: "0.9rem" }}>
          The name of the show or scene (optional). This appears in your script library.
        </p>
        <div className="stack" style={{ marginTop: 8 }}>
          <input
            id="rev-title"
            className="input"
            aria-describedby="rev-title-hint"
            style={{ flex: 1, minWidth: 200, padding: "0.5rem" }}
            maxLength={MAX_PLAY_TITLE_LENGTH}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <span id="rev-title-hint" className="muted" style={{ fontSize: "0.85rem" }}>
            {title.length}/{MAX_PLAY_TITLE_LENGTH} characters
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={title.length > MAX_PLAY_TITLE_LENGTH}
            onClick={() => void saveTitle()}
          >
            Save title
          </button>
        </div>
      </div>

      <div className="card" id="voices">
        <h2>Voices for each role</h2>
        <p className="muted" style={{ fontSize: "0.9rem" }}>
          This helps choose the reading voice for lines you aren&apos;t playing. It isn&apos;t about labeling people—pick
          what fits how you&apos;re staging the role.
        </p>
        <ul style={{ listStyle: "none", padding: 0, marginTop: "0.75rem" }}>
          {model.characters.map((c) => (
            <li key={c.id} style={{ marginBottom: "0.75rem" }}>
              <label htmlFor={`voice-${c.id}`} style={{ display: "block", fontWeight: 600 }}>
                {c.displayName}
              </label>
              <select
                id={`voice-${c.id}`}
                className="input"
                style={{ marginTop: 4, maxWidth: 280, padding: "0.5rem" }}
                value={voiceDraft[c.id] ?? "unspecified"}
                onChange={(e) =>
                  setVoiceDraft((d) => ({
                    ...d,
                    [c.id]: e.target.value as VoiceCastingCategory,
                  }))
                }
              >
                {VOICE_CASTING_CATEGORIES.map((k) => (
                  <option key={k} value={k}>
                    {VOICE_CASTING_LABELS[k]}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-secondary" onClick={() => void saveVoices()} disabled={!voiceDirty}>
          Save voices
        </button>
      </div>

      <div className="card">
        <h2>Characters</h2>
        <ul>
          {model.characters.map((c) => (
            <li key={c.id}>
              {c.displayName}{" "}
              <span className="muted">
                (
                {model.elements.filter((e) => e.type === "dialogue" && e.characterId === c.id).length} lines)
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h2>Lines</h2>
        {patchErr && (
          <p role="alert" className="alert warn" style={{ marginBottom: "0.75rem" }}>
            {patchErr}
          </p>
        )}
        <div className="table-wrap">
          <table className="review">
            <thead>
              <tr>
                <th scope="col">Speaker</th>
                <th scope="col">Text</th>
                <th scope="col">Parse</th>
              </tr>
            </thead>
            <tbody>
              {model.elements.map((el) => (
                <tr key={el.id}>
                  <td>
                    {el.type === "dialogue" ? (
                      <>
                        {charNames.get(el.characterId!) ?? el.characterId}
                        {editLine === el.id ? (
                          <div className="stack" style={{ marginTop: 8 }}>
                            <input
                              aria-label="New speaker name"
                              value={newSpeaker}
                              onChange={(e) => setNewSpeaker(e.target.value)}
                              placeholder="Name"
                            />
                            <button type="button" className="btn" onClick={() => void applySpeakerChange(el)}>
                              Apply
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={() => setEditLine(null)}>
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ marginLeft: 8, fontSize: "0.8rem" }}
                            onClick={() => {
                              setEditLine(el.id);
                              setEditTextForId(null);
                              setNewSpeaker(charNames.get(el.characterId!) ?? "");
                            }}
                          >
                            Change
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="muted">(stage)</span>
                    )}
                  </td>
                  <td>
                    {el.type === "dialogue" && editTextForId === el.id ? (
                      <div className="stack" style={{ marginTop: 4, alignItems: "stretch" }}>
                        <label className="muted" htmlFor={`edit-text-${el.id}`} style={{ fontSize: "0.85rem" }}>
                          Edit line text
                        </label>
                        <textarea
                          id={`edit-text-${el.id}`}
                          className="input"
                          rows={4}
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          style={{ width: "100%", minWidth: 240, padding: "0.5rem", resize: "vertical" }}
                        />
                        <div className="stack" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                          <button type="button" className="btn" onClick={() => void saveTextEdit()}>
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => {
                              setEditTextForId(null);
                              setPatchErr(null);
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div style={{ whiteSpace: "pre-wrap" }}>{el.text}</div>
                        {el.type === "dialogue" && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ marginTop: 8, fontSize: "0.8rem" }}
                            onClick={() => {
                              setEditTextForId(el.id);
                              setDraftText(el.text);
                              setEditLine(null);
                              setPatchErr(null);
                            }}
                          >
                            Edit text
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                  <td>
                    {el.parseConfidence && el.parseConfidence !== "high" && (
                      <span className="badge">{el.parseConfidence}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="stack">
        <Link to="/scripts" className="btn btn-secondary">
          Save to library (list)
        </Link>
        <Link to={`/scripts/${id}/practice`} className="btn">
          Practice
        </Link>
        <Link to={`/scripts/${id}/next`} className="btn btn-secondary">
          Continue
        </Link>
        <button type="button" className="btn btn-secondary" onClick={() => nav("/scripts/new")}>
          Add another script
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ color: "#b91c1c" }}
          onClick={() => {
            setDeleteErr(null);
            setDeleteOpen(true);
          }}
        >
          Delete script
        </button>
      </div>

      <DeleteScriptDialog
        open={deleteOpen}
        title={title || model.title}
        busy={deleteBusy}
        error={deleteErr}
        onCancel={() => {
          if (!deleteBusy) setDeleteOpen(false);
        }}
        onConfirm={() => void confirmDeleteScript()}
      />
    </div>
  );
}
