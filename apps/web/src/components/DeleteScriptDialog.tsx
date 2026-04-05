import { useEffect, useRef } from "react";

type Props = {
  title: string | null;
  open: boolean;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Confirmation for irreversible script delete (cascade removes practice sessions for this script). */
export function DeleteScriptDialog({ title, open, busy, error, onCancel, onConfirm }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-script-title"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: 16,
      }}
    >
      <div className="card" style={{ maxWidth: 420, width: "100%" }}>
        <h2 id="delete-script-title" style={{ marginTop: 0 }}>
          Delete script?
        </h2>
        <p>
          <strong>{title ?? "Untitled"}</strong> will be removed permanently. Practice sessions saved for this script
          will also be removed.
        </p>
        {error && (
          <p role="alert" className="alert warn">
            {error}
          </p>
        )}
        <div className="stack" style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
          <button ref={cancelRef} type="button" className="btn btn-secondary" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn" disabled={busy} style={{ background: "#b91c1c", color: "#fff" }} onClick={onConfirm}>
            {busy ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
