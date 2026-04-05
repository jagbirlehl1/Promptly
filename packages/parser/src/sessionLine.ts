import type { ScriptElement, ScriptModel, SessionScope } from "@promptly/types";
import { clampSessionScope, filterElementsByScope } from "./scope.js";

export interface RehearsalLine {
  /** 0-based index within the scoped rehearsal list */
  lineIndex: number;
  /** Index in `ScriptModel.elements` */
  modelElementIndex: number;
  element: ScriptElement;
}

/**
 * Deterministic line order: scoped slice of `elements` in array order (dialogue + stage direction).
 */
export function buildRehearsalLines(model: ScriptModel, scope: SessionScope): RehearsalLine[] {
  const scoped = filterElementsByScope(model, scope);
  const { start } = clampSessionScope(model, scope);
  const lines: RehearsalLine[] = [];
  for (let i = 0; i < scoped.length; i++) {
    lines.push({
      lineIndex: i,
      modelElementIndex: start + i,
      element: scoped[i],
    });
  }
  return lines;
}

export function createRehearsalLineIterator(model: ScriptModel, scope: SessionScope) {
  const lines = buildRehearsalLines(model, scope);
  let idx = 0;

  return {
    get lineCount() {
      return lines.length;
    },
    get currentIndex() {
      return idx;
    },
    /** Current line, or null if past end */
    current(): RehearsalLine | null {
      return lines[idx] ?? null;
    },
    /** Advance to next line; returns new current or null if already at end */
    next(): RehearsalLine | null {
      if (idx >= lines.length - 1) {
        idx = lines.length;
        return null;
      }
      idx++;
      return lines[idx] ?? null;
    },
    isUserTurn(userCharacterId: string): boolean {
      const line = lines[idx];
      if (!line) return false;
      return line.element.type === "dialogue" && line.element.characterId === userCharacterId;
    },
    reset() {
      idx = 0;
    },
  };
}
