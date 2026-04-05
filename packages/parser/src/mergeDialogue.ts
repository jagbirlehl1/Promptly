/**
 * Consecutive same-speaker dialogue merge (parse-review enhancement spec PR-01–PR-07).
 * Separator choice: see docs/adr/001-merge-dialogue-separator.md
 */
import type { ParseConfidence, ScriptElement, ScriptModel } from "@promptly/types";

/** Joins former dialogue segments when merging a run (default preserves stanza-like breaks). */
export const MERGE_DIALOGUE_SEPARATOR = "\n\n";

const CONF_ORDER: ParseConfidence[] = ["ambiguous", "low", "medium", "high"];

function worstConfidence(parts: (ParseConfidence | undefined)[]): ParseConfidence | undefined {
  let worst: ParseConfidence | undefined;
  let worstIdx = -1;
  for (const p of parts) {
    if (p === undefined) continue;
    const idx = CONF_ORDER.indexOf(p);
    if (idx < 0) continue;
    if (worstIdx < 0 || idx < worstIdx) {
      worstIdx = idx;
      worst = p;
    }
  }
  return worst;
}

function maxElementSeq(elements: ScriptElement[]): number {
  let max = 0;
  for (const el of elements) {
    const m = /^e(\d+)$/.exec(el.id);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return max;
}

function mergeSourceLineRanges(
  run: ScriptElement[],
): { start: number; end: number } | undefined {
  const ranges = run
    .map((r) => r.sourceLineRange)
    .filter((r): r is { start: number; end: number } => r != null);
  if (ranges.length === 0) return undefined;
  return {
    start: Math.min(...ranges.map((r) => r.start)),
    end: Math.max(...ranges.map((r) => r.end)),
  };
}

function mergeRun(run: ScriptElement[], newId: string): ScriptElement {
  const first = run[0];
  if (first.type !== "dialogue") {
    throw new Error("mergeRun expects dialogue");
  }
  const trimmed = run.map((r) => r.text.trim()).filter((t) => t.length > 0);
  const text = trimmed.join(MERGE_DIALOGUE_SEPARATOR);
  const parseConfidence = worstConfidence(run.map((r) => r.parseConfidence));
  const sourceLineRange = mergeSourceLineRanges(run);
  return {
    id: newId,
    type: "dialogue",
    characterId: first.characterId,
    text,
    ...(sourceLineRange ? { sourceLineRange } : {}),
    ...(parseConfidence ? { parseConfidence } : {}),
  };
}

/**
 * Collapses maximal runs of adjacent `dialogue` elements with the same `characterId`.
 * Does not merge across `stage_direction` or different speakers. Idempotent.
 */
export function mergeConsecutiveSameSpeakerDialogue(model: ScriptModel): ScriptModel {
  let seq = maxElementSeq(model.elements);
  const out: ScriptElement[] = [];
  let i = 0;
  while (i < model.elements.length) {
    const el = model.elements[i];
    if (el.type !== "dialogue" || el.characterId == null || el.characterId === "") {
      out.push({ ...el });
      i++;
      continue;
    }
    const run: ScriptElement[] = [el];
    let j = i + 1;
    while (j < model.elements.length) {
      const next = model.elements[j];
      if (
        next.type === "dialogue" &&
        next.characterId === el.characterId
      ) {
        run.push(next);
        j++;
      } else {
        break;
      }
    }
    if (run.length === 1) {
      out.push({ ...run[0] });
    } else {
      const trimmedParts = run.map((r) => r.text.trim()).filter((t) => t.length > 0);
      if (trimmedParts.length === 0) {
        for (const r of run) out.push({ ...r });
      } else {
        seq++;
        out.push(mergeRun(run, `e${seq}`));
      }
    }
    i = j;
  }
  return { ...model, elements: out };
}
