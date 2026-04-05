import type { LanguageHint } from "@promptly/types";

const EN_HINT = new Set([
  "the", "and", "you", "that", "was", "for", "are", "with", "his", "they", "this", "have", "from", "not", "what", "your", "all", "but", "her", "one", "will", "can", "who", "get", "she", "how", "when", "there", "well", "then", "here", "yes", "no",
]);
const FR_HINT = new Set([
  "le", "la", "les", "un", "une", "des", "et", "est", "vous", "nous", "pas", "que", "qui", "dans", "pour", "avec", "sur", "ce", "cette", "être", "très", "bonjour", "merci",
]);

/** S-040 / S-041: lightweight heuristic, no network */
export function languageHint(text: string): LanguageHint {
  const sample = text.slice(0, 4000).toLowerCase();
  if (/[\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF]/.test(sample)) {
    return "likely_non_en";
  }
  const tokens = sample.split(/[^a-zA-Zàâäéèêëïîôùûç]+/).filter(Boolean);
  if (tokens.length < 8) return "unknown";

  let en = 0;
  let fr = 0;
  for (const t of tokens) {
    if (EN_HINT.has(t)) en++;
    if (FR_HINT.has(t)) fr++;
  }
  if (fr >= 4 && fr > en * 1.2) return "likely_non_en";
  if (en >= 3 || tokens.length > 20) return "en";
  return "unknown";
}
