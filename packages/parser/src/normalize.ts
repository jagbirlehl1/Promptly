/** S-010: normalize line endings and trim outer whitespace */
export function normalizeExtractedText(input: string): string {
  const unified = input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  return unified.trim();
}
