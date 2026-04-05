import type { ScriptElement, ScriptModel, SessionScope } from "@promptly/types";
import { estimatePages, MAX_PAGES_SESSION } from "./estimate.js";

/** Inclusive element indices for the entire script. */
export function defaultScopeForModel(model: ScriptModel): SessionScope {
  const n = model.elements.length;
  if (n === 0) return { elementStartIndex: 0, elementEndIndex: 0 };
  return { elementStartIndex: 0, elementEndIndex: n - 1 };
}

/** Inclusive indices after clamping to `model.elements` bounds. */
export function clampSessionScope(model: ScriptModel, scope: SessionScope): { start: number; end: number } {
  const { elements } = model;
  if (elements.length === 0) return { start: 0, end: 0 };
  const start = Math.max(0, Math.min(scope.elementStartIndex, elements.length - 1));
  const end = Math.max(start, Math.min(scope.elementEndIndex, elements.length - 1));
  return { start, end };
}

/**
 * Returns `elements.slice(start, end+1)` after clamping to model bounds.
 */
export function filterElementsByScope(model: ScriptModel, scope: SessionScope): ScriptElement[] {
  const { elements } = model;
  const { start, end } = clampSessionScope(model, scope);
  if (elements.length === 0) return [];
  return elements.slice(start, end + 1);
}

/** Count dialogue lines per character id within the given scoped elements. */
export function countDialogueLinesByCharacter(scopedElements: ScriptElement[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const el of scopedElements) {
    if (el.type !== "dialogue" || !el.characterId) continue;
    m.set(el.characterId, (m.get(el.characterId) ?? 0) + 1);
  }
  return m;
}

export function estimatePagesFromElements(scoped: ScriptElement[]): number {
  const text = scoped.map((e) => e.text).join("\n");
  return estimatePages(text);
}

export function isScopeOverMaxPages(scoped: ScriptElement[]): boolean {
  return estimatePagesFromElements(scoped) > MAX_PAGES_SESSION;
}
