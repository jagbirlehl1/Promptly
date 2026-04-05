import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { deleteScript, listScripts } from "../api";
import { DeleteScriptDialog } from "../components/DeleteScriptDialog";

export function LibraryPage() {
  const [items, setItems] = useState<
    Array<{ id: string; title: string | null; updatedAt: string; needsVoiceCast: boolean }>
  >([]);
  const [err, setErr] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const r = await listScripts();
    setItems(r.items);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        await refresh();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Failed to load");
      }
    })();
  }, [refresh]);

  async function confirmDelete() {
    if (!deleteId) return;
    setDeleteBusy(true);
    setDeleteErr(null);
    try {
      await deleteScript(deleteId);
      setDeleteId(null);
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not delete";
      setDeleteErr(msg);
    } finally {
      setDeleteBusy(false);
    }
  }

  if (err) return <p role="alert">{err}</p>;

  const deleteTarget = deleteId ? items.find((x) => x.id === deleteId) : null;

  return (
    <div>
      <h1>My scripts</h1>
      <p className="muted">Open a script to review or edit speaker labels.</p>
      <ul className="card" style={{ listStyle: "none", padding: "1rem" }}>
        {items.length === 0 && <li className="muted">No saved scripts yet.</li>}
        {items.map((s) => (
          <li key={s.id} style={{ marginBottom: "0.75rem" }}>
            <Link
              to={`/scripts/${s.id}/review`}
              title={s.title ?? "Untitled"}
              style={{
                display: "inline-block",
                maxWidth: "min(60vw, 22rem)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                verticalAlign: "bottom",
              }}
            >
              {s.title ?? "Untitled"}
            </Link>
            {s.needsVoiceCast && (
              <Link
                to={`/scripts/${s.id}/review#voices`}
                className="badge"
                style={{ marginLeft: 8 }}
                title="Set reading voices for each role"
              >
                Set voices
              </Link>
            )}
            <span className="muted" style={{ marginLeft: 8 }}>
              {new Date(s.updatedAt).toLocaleString()}
            </span>
            <Link to={`/scripts/${s.id}/practice`} className="btn" style={{ marginLeft: 12 }}>
              Practice
            </Link>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ marginLeft: 8, color: "#b91c1c" }}
              onClick={() => {
                setDeleteErr(null);
                setDeleteId(s.id);
              }}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      <Link to="/scripts/new" className="btn">
        Add script
      </Link>

      <DeleteScriptDialog
        open={deleteId != null}
        title={deleteTarget?.title ?? null}
        busy={deleteBusy}
        error={deleteErr}
        onCancel={() => {
          if (!deleteBusy) setDeleteId(null);
        }}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
