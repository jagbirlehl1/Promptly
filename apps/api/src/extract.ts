import { createRequire } from "node:module";
import mammoth from "mammoth";
import { normalizeExtractedText } from "@promptly/parser";

const require = createRequire(import.meta.url);
// pdf-parse is CJS
const pdfParse = require("pdf-parse") as (buf: Buffer) => Promise<{ text: string }>;

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB (S-004)

export { MAX_BYTES };

export async function extractPdf(buffer: Buffer): Promise<{ text: string } | { error: "PDF_NO_TEXT" }> {
  const data = await pdfParse(buffer);
  const text = normalizeExtractedText(data.text ?? "");
  if (text.length < 20) {
    return { error: "PDF_NO_TEXT" };
  }
  return { text };
}

export async function extractDocx(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer });
  return normalizeExtractedText(result.value);
}

export function extractTxt(buffer: Buffer): string {
  return normalizeExtractedText(buffer.toString("utf-8"));
}
