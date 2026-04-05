import type { EditTextEdit, ScriptModel } from "@promptly/types";
import { MAX_SCRIPT_ELEMENT_TEXT_LENGTH } from "@promptly/types";

export interface ChangeSpeakerEdit {
  kind: "change_speaker";
  elementId: string;
  /** Target character id (must exist or will create from displayName) */
  characterId: string;
  displayName?: string;
}

export interface RenameCharacterEdit {
  kind: "rename_character";
  fromCharacterId: string;
  toDisplayName: string;
}

export type CorrectionEdit = ChangeSpeakerEdit | RenameCharacterEdit | EditTextEdit;

/** S-031 / S-032 — pure, returns new model. Throws if `edit_text` is invalid (unknown id or length). */
export function applyCorrections(
  model: ScriptModel,
  edits: CorrectionEdit[],
): ScriptModel {
  let characters = [...model.characters];
  let elements = model.elements.map((el) => ({ ...el }));
  const userEdits = [...(model.userEdits ?? [])];
  const now = new Date().toISOString();

  for (const edit of edits) {
    if (edit.kind === "rename_character") {
      const ch = characters.find((c) => c.id === edit.fromCharacterId);
      if (!ch) continue;
      const newId = edit.toDisplayName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48);
      characters = characters.map((c) =>
        c.id === edit.fromCharacterId
          ? { ...c, id: newId || c.id, displayName: edit.toDisplayName.trim() }
          : c,
      );
      elements = elements.map((el) =>
        el.characterId === edit.fromCharacterId
          ? { ...el, characterId: newId || el.characterId }
          : el,
      );
      userEdits.push({
        at: now,
        kind: "rename_character",
        detail: `${edit.fromCharacterId} -> ${edit.toDisplayName}`,
      });
    } else if (edit.kind === "change_speaker") {
      let cid = edit.characterId;
      if (edit.displayName) {
        const existing = characters.find((c) => c.id === cid);
        if (!existing) {
          const sortOrder = characters.length;
          characters.push({
            id: cid,
            displayName: edit.displayName,
            sortOrder,
          });
        }
      }
      elements = elements.map((el) =>
        el.id === edit.elementId ? { ...el, characterId: cid } : el,
      );
      userEdits.push({
        at: now,
        kind: "change_speaker",
        elementId: edit.elementId,
        detail: cid,
      });
    } else if (edit.kind === "edit_text") {
      if (edit.text.length > MAX_SCRIPT_ELEMENT_TEXT_LENGTH) {
        throw new Error(
          `TEXT_TOO_LONG: max ${MAX_SCRIPT_ELEMENT_TEXT_LENGTH} characters per line`,
        );
      }
      const idx = elements.findIndex((el) => el.id === edit.elementId);
      if (idx < 0) {
        throw new Error(`ELEMENT_NOT_FOUND: ${edit.elementId}`);
      }
      elements = elements.map((el) =>
        el.id === edit.elementId ? { ...el, text: edit.text } : el,
      );
      userEdits.push({
        at: now,
        kind: "edit_text",
        elementId: edit.elementId,
        detail: `len=${edit.text.length}`,
      });
    }
  }

  return { ...model, characters, elements, userEdits };
}
