/**
 * Heuristic: ~250 words per page (theatre script standard varies; document here).
 * F-SPEC §7: 5–10 pages per session — MAX_PAGES_SESSION is the hard cap for "over length".
 */
export const WORDS_PER_PAGE = 250;
export const MAX_PAGES_SESSION = 10;
export const WARN_PAGES_MIN = 5;

export function estimatePages(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_PAGE));
}

export function estimateReadMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 150)); // ~150 wpm silent read
}
