import type {
  Character,
  ParseConfidence,
  ScriptElement,
  ScriptModel,
  SourceType,
} from "@promptly/types";
import { languageHint } from "./language.js";
import { normalizeExtractedText } from "./normalize.js";

let elementSeq = 0;
function nextElementId(): string {
  return `e${++elementSeq}`;
}

function slugName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

export interface ParseOptions {
  title: string;
  sourceType: SourceType;
  /** When true, lines that look like dialogue but have no speaker are marked ambiguous */
  strict?: boolean;
}

/**
 * Deterministic parse: plain text -> ScriptModel (S-020–S-024).
 */
export function parseScriptText(rawText: string, options: ParseOptions): ScriptModel {
  elementSeq = 0;
  const text = normalizeExtractedText(rawText);
  const lines = text.split("\n");
  const nameOrder: string[] = [];
  const seen = new Set<string>();

  function registerName(name: string): string {
    const display = name.trim();
    const key = display.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      nameOrder.push(display);
    }
    return slugName(display);
  }

  const elements: ScriptElement[] = [];
  let currentSpeakerDisplay: string | null = null;
  let currentSpeakerId: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const lineNum = i + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Stage direction heuristics (S-022)
    if (
      /^\(.*\)$/.test(trimmed) ||
      /^\[.*\]$/.test(trimmed) ||
      /^(Enter|Exit|Exeunt|Aside)\b/i.test(trimmed)
    ) {
      elements.push({
        id: nextElementId(),
        type: "stage_direction",
        text: trimmed,
        sourceLineRange: { start: lineNum, end: lineNum },
        parseConfidence: "high",
      });
      continue;
    }

    // "NAME: dialogue" (rest may be empty -> new speaker only)
    const colon = trimmed.match(/^([A-Z][A-Za-z0-9\s\-'.]{0,48}):\s*(.*)$/);
    if (colon) {
      const namePart = colon[1].trim();
      const rest = colon[2].trim();
      currentSpeakerDisplay = namePart;
      currentSpeakerId = registerName(namePart);
      if (rest.length > 0) {
        elements.push({
          id: nextElementId(),
          type: "dialogue",
          characterId: currentSpeakerId,
          text: rest,
          sourceLineRange: { start: lineNum, end: lineNum },
          parseConfidence: "high",
        });
      }
      continue;
    }

    // ALL CAPS character name line (no lowercase), 2–40 chars
    if (
      /^[A-Z0-9][A-Z0-9\s\-'.]{1,40}$/.test(trimmed) &&
      trimmed === trimmed.toUpperCase() &&
      !/\d{3,}/.test(trimmed)
    ) {
      currentSpeakerDisplay = trimmed;
      currentSpeakerId = registerName(trimmed);
      continue;
    }

    // Continuation: dialogue under current speaker
    if (currentSpeakerId && currentSpeakerDisplay) {
      elements.push({
        id: nextElementId(),
        type: "dialogue",
        characterId: currentSpeakerId,
        text: trimmed,
        sourceLineRange: { start: lineNum, end: lineNum },
        parseConfidence: "medium",
      });
      continue;
    }

    // Orphan line — ambiguous (S-023)
    const conf: ParseConfidence = "ambiguous";
    elements.push({
      id: nextElementId(),
      type: "dialogue",
      characterId: registerName("Unknown"),
      text: trimmed,
      sourceLineRange: { start: lineNum, end: lineNum },
      parseConfidence: conf,
    });
    if (!nameOrder.includes("Unknown")) {
      /* registered via registerName in first orphan */
    }
  }

  const characters: Character[] = nameOrder.map((displayName, i) => ({
    id: slugName(displayName),
    displayName,
    sortOrder: i,
  }));

  const lang = languageHint(text);

  return {
    title: options.title,
    sourceType: options.sourceType,
    languageHint: lang,
    characters,
    elements,
  };
}

export function isParseEmpty(model: ScriptModel): boolean {
  return model.elements.filter((e) => e.type === "dialogue").length === 0;
}
