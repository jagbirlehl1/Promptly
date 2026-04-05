/**
 * Voice casting for read-aloud (VC-SPEC §4). Machine keys stored in API / DB.
 */

export const MAX_PLAY_TITLE_LENGTH = 160;

export const VOICE_CASTING_CATEGORIES = [
  "man",
  "woman",
  "boy",
  "girl",
  "young_man",
  "young_woman",
  "old_man",
  "old_woman",
  "unspecified",
] as const;

export type VoiceCastingCategory = (typeof VOICE_CASTING_CATEGORIES)[number];

/** English UI labels (VC-SPEC §4 + explicit default). */
export const VOICE_CASTING_LABELS: Record<VoiceCastingCategory, string> = {
  man: "Man",
  woman: "Woman",
  boy: "Boy",
  girl: "Girl",
  young_man: "Young man",
  young_woman: "Young woman",
  old_man: "Old man",
  old_woman: "Old woman",
  unspecified: "Default / not set",
};

/** `characterId` → category for partner-line TTS. Omitted keys use `unspecified` behavior at playback. */
export type CharacterVoiceMap = Partial<Record<string, VoiceCastingCategory>>;

const categorySet = new Set<string>(VOICE_CASTING_CATEGORIES);

export function isVoiceCastingCategory(value: string): value is VoiceCastingCategory {
  return categorySet.has(value);
}

/**
 * Validate client/API input: flat object with string keys and enum values only.
 */
export function parseCharacterVoicesInput(
  raw: unknown,
): { ok: true; value: CharacterVoiceMap } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: {} };
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "characterVoices must be an object" };
  }
  const out: CharacterVoiceMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k !== "string" || k.length > 128) {
      return { ok: false, error: "Invalid character id key" };
    }
    if (typeof v !== "string" || !isVoiceCastingCategory(v)) {
      return { ok: false, error: `Invalid voice category for ${k}` };
    }
    out[k] = v;
  }
  return { ok: true, value: out };
}

/** Keep only ids present in `allowedIds` (drops orphans after re-parse). */
export function pruneCharacterVoices(
  map: CharacterVoiceMap | null | undefined,
  allowedIds: Set<string>,
): CharacterVoiceMap {
  if (!map) return {};
  const out: CharacterVoiceMap = {};
  for (const id of allowedIds) {
    const v = map[id];
    if (v !== undefined) out[id] = v;
  }
  return out;
}

/** Merge patch into previous map; only keys in `allowedIds` are kept. */
export function mergeCharacterVoices(
  prev: CharacterVoiceMap | null | undefined,
  patch: CharacterVoiceMap,
  allowedIds: Set<string>,
): CharacterVoiceMap {
  const base = pruneCharacterVoices(prev, allowedIds);
  const out: CharacterVoiceMap = { ...base };
  for (const [id, cat] of Object.entries(patch)) {
    if (!allowedIds.has(id)) continue;
    out[id] = cat;
  }
  return out;
}

/** Sanitize play title: no control chars except space; trim length server-side. */
export function sanitizePlayTitle(raw: string): string {
  let s = "";
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    if (c === 9 || c === 10 || c === 13) {
      s += " ";
      continue;
    }
    if (c < 32) continue;
    s += raw[i]!;
  }
  return s.trim();
}

/** Subtle playback rate by casting band (PV-24); keep near 1.0 to avoid caricature. */
export function rateForVoiceCategory(category: VoiceCastingCategory | undefined): number {
  switch (category) {
    case "boy":
    case "girl":
      return 1.06;
    case "old_man":
    case "old_woman":
      return 0.94;
    default:
      return 1;
  }
}

/** Minimal voice shape for selection (browser SpeechSynthesisVoice or tests). */
export type VoiceLike = { name: string; lang: string };

function simpleHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function isEnglishVoice(v: VoiceLike): boolean {
  return v.lang.toLowerCase().startsWith("en");
}

function classifyVoiceGender(name: string): "female" | "male" | "unknown" {
  const n = name.toLowerCase();
  if (n.includes("female")) return "female";
  if (n.includes("male") && !n.includes("female")) return "male";
  const femaleHints = [
    "zira",
    "samantha",
    "karen",
    "victoria",
    "moira",
    "fiona",
    "susan",
    "heather",
    "hazel",
    "martha",
    "linda",
    "tessa",
    "veena",
    "serena",
    "aria",
    "emma",
    "flo",
    "ivy",
    "joanna",
    "kate",
  ];
  const maleHints = [
    "david",
    "daniel",
    "mark",
    "fred",
    "ralph",
    "tom",
    "richard",
    "arthur",
    "aaron",
    "bruce",
    "alex",
    "gordon",
    "nick",
    "james",
    "john",
  ];
  if (femaleHints.some((h) => n.includes(h))) return "female";
  if (maleHints.some((h) => n.includes(h))) return "male";
  return "unknown";
}

function wantsFemalePool(category: VoiceCastingCategory | undefined): boolean | null {
  if (category === undefined || category === "unspecified") return null;
  if (
    category === "woman" ||
    category === "girl" ||
    category === "young_woman" ||
    category === "old_woman"
  )
    return true;
  if (
    category === "man" ||
    category === "boy" ||
    category === "young_man" ||
    category === "old_man"
  )
    return false;
  return null;
}

/**
 * Deterministic voice pick for Web Speech: same character + category → same index when voice list stable.
 */
export function pickVoiceForCategory(
  category: VoiceCastingCategory | undefined,
  characterId: string,
  voices: VoiceLike[],
): VoiceLike | undefined {
  if (!voices.length) return undefined;
  const en = voices.filter(isEnglishVoice);
  const pool = en.length ? en : voices;
  const sorted = [...pool].sort((a, b) => a.name.localeCompare(b.name));

  const want = wantsFemalePool(category);
  let candidates: VoiceLike[];
  if (want === null) {
    candidates = sorted;
  } else {
    const gendered = sorted.filter((v) =>
      want ? classifyVoiceGender(v.name) === "female" : classifyVoiceGender(v.name) === "male",
    );
    const unknown = sorted.filter((v) => classifyVoiceGender(v.name) === "unknown");
    candidates = gendered.length ? gendered : unknown.length ? unknown : sorted;
  }

  const cat = category ?? "unspecified";
  const idx = simpleHash(`${characterId}:${cat}`) % candidates.length;
  return candidates[idx];
}
