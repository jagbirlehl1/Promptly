import type { FastifyInstance } from "fastify";
import { prisma } from "./db.js";
import {
  applyCorrections,
  estimatePages,
  estimateReadMinutes,
  isParseEmpty,
  MAX_PAGES_SESSION,
  mergeConsecutiveSameSpeakerDialogue,
  parseScriptText,
} from "@promptly/parser";
import type { CharacterVoiceMap, ScriptModel, SourceType } from "@promptly/types";
import {
  CURRENT_SCRIPT_SCHEMA_VERSION,
  MAX_PLAY_TITLE_LENGTH,
  mergeCharacterVoices,
  parseCharacterVoicesInput,
  pruneCharacterVoices,
  sanitizePlayTitle,
} from "@promptly/types";
import { createHash } from "node:crypto";
import { extractDocx, extractPdf, extractTxt, MAX_BYTES } from "./extract.js";
import { apiError } from "./errors.js";
import { Counter, Registry } from "prom-client";

export const metricsRegistry = new Registry();

const parseSuccess = new Counter({
  name: "script_parse_succeeded_total",
  help: "Successful script parses",
  registers: [metricsRegistry],
});
const parseFail = new Counter({
  name: "script_parse_failed_total",
  help: "Failed script parses",
  registers: [metricsRegistry],
});
const lengthTrim = new Counter({
  name: "script_length_trimmed_total",
  help: "Scripts trimmed due to length",
  registers: [metricsRegistry],
});
const dialogueMergeCollapsed = new Counter({
  name: "script_dialogue_merge_collapsed_total",
  help: "Count of dialogue elements removed by same-speaker merge (collapsed into prior line)",
  registers: [metricsRegistry],
});
const scriptDeleted = new Counter({
  name: "script_deleted_total",
  help: "Scripts deleted by owner (cascade removes linked sessions)",
  registers: [metricsRegistry],
});

function hashScript(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

/** Privacy-safe id for logs (not reversible to raw script). */
function hashId(id: string): string {
  return hashScript(id);
}

function characterIdsForScript(model: ScriptModel): Set<string> {
  const ids = new Set<string>();
  for (const c of model.characters) ids.add(c.id);
  for (const el of model.elements) {
    if (el.type === "dialogue" && el.characterId) ids.add(el.characterId);
  }
  return ids;
}

function parseStoredCharacterVoices(
  json: string | null | undefined,
  ids: Set<string>,
): CharacterVoiceMap {
  if (!json) return {};
  try {
    const parsed = parseCharacterVoicesInput(JSON.parse(json) as unknown);
    if (!parsed.ok) return {};
    return pruneCharacterVoices(parsed.value, ids);
  } catch {
    return {};
  }
}

function normalizePlayTitle(raw: string): { ok: true; value: string } | { ok: false; message: string } {
  const t = sanitizePlayTitle(raw);
  if (t.length > MAX_PLAY_TITLE_LENGTH) {
    return {
      ok: false,
      message: `Play title must be at most ${MAX_PLAY_TITLE_LENGTH} characters.`,
    };
  }
  return { ok: true, value: t };
}

function applyLineRange(text: string, range: { start: number; end: number }): string {
  const lines = text.split("\n");
  const s = Math.max(0, range.start - 1);
  const e = Math.min(lines.length, range.end);
  return lines.slice(s, e).join("\n");
}

function sourceTypeFromMime(mime: string, filename: string): SourceType {
  const lower = filename.toLowerCase();
  if (mime.includes("pdf") || lower.endsWith(".pdf")) return "upload_pdf";
  if (
    mime.includes("wordprocessingml") ||
    mime.includes("msword") ||
    lower.endsWith(".docx")
  )
    return "upload_docx";
  return "upload_txt";
}

export async function registerScriptRoutes(app: FastifyInstance) {
  app.post("/v1/scripts", async (request, reply) => {
    const userId = request.userId;
    if (!userId) {
      return reply.status(401).send(apiError("UNAUTHORIZED", "Missing or invalid bearer token"));
    }

    const contentType = request.headers["content-type"] ?? "";
    let rawText: string;
    let title = "Untitled script";
    let sourceType: SourceType = "paste";
    let selectedLineRange: { start: number; end: number } | undefined;

    if (contentType.includes("multipart/form-data")) {
      let fileBuffer: Buffer | null = null;
      let filename = "upload";
      let mime = "application/octet-stream";

      const parts = request.parts();
      for await (const part of parts) {
        if (part.type === "file") {
          fileBuffer = await part.toBuffer();
          filename = part.filename;
          mime = part.mimetype;
        } else if (part.type === "field") {
          if (part.fieldname === "title") title = String(part.value);
          if (part.fieldname === "selectedLineRange") {
            try {
              selectedLineRange = JSON.parse(String(part.value)) as { start: number; end: number };
            } catch {
              /* ignore */
            }
          }
        }
      }

      if (!fileBuffer?.length) {
        return reply.status(400).send(apiError("BAD_REQUEST", "Expected `file` in multipart body"));
      }
      if (fileBuffer.length > MAX_BYTES) {
        return reply.status(413).send(
          apiError(
            "FILE_TOO_LARGE",
            `File exceeds ${MAX_BYTES / (1024 * 1024)} MB limit`,
            "Paste a shorter excerpt or split your script.",
          ),
        );
      }

      sourceType = sourceTypeFromMime(mime, filename);

      try {
        if (sourceType === "upload_pdf") {
          const r = await extractPdf(fileBuffer);
          if ("error" in r && r.error === "PDF_NO_TEXT") {
            parseFail.inc();
            return reply.status(422).send(
              apiError(
                "PDF_NO_TEXT",
                "We couldn't read text from this PDF.",
                "Try exporting as text from Word, paste the text directly, or use a PDF with a text layer.",
              ),
            );
          }
          rawText = (r as { text: string }).text;
        } else if (sourceType === "upload_docx") {
          rawText = await extractDocx(fileBuffer);
        } else {
          rawText = extractTxt(fileBuffer);
        }
      } catch {
        parseFail.inc();
        return reply.status(400).send(
          apiError("UNSUPPORTED_FORMAT", "Could not read this file type", "Use PDF, DOCX, or TXT."),
        );
      }

      if (title === "Untitled script" && filename) {
        title = filename.replace(/\.[^.]+$/, "") || title;
      }
    } else {
      const body = (request.body ?? {}) as {
        text?: string;
        title?: string;
        selectedLineRange?: { start: number; end: number };
      };
      rawText = typeof body.text === "string" ? body.text : "";
      title = body.title ?? title;
      selectedLineRange = body.selectedLineRange;
      sourceType = "paste";
      if (!rawText.trim()) {
        return reply.status(400).send(apiError("BAD_REQUEST", "Provide `text` in JSON body"));
      }
    }

    let text = rawText;
    if (selectedLineRange) {
      text = applyLineRange(rawText, selectedLineRange);
      lengthTrim.inc();
    }

    const pages = estimatePages(text);
    if (pages > MAX_PAGES_SESSION) {
      const lines = rawText.split("\n").length;
      return reply.status(400).send({
        ...apiError(
          "LENGTH_EXCEEDED",
          `Script is about ${pages} pages. Maximum per session is ${MAX_PAGES_SESSION} pages.`,
          "Select a shorter range of lines or trim the script.",
        ),
        details: {
          pageEstimate: pages,
          maxPages: MAX_PAGES_SESSION,
          lineCount: lines,
        },
      });
    }

    const titleNorm = normalizePlayTitle(title);
    if (!titleNorm.ok) {
      return reply.status(400).send(apiError("BAD_REQUEST", titleNorm.message));
    }
    title = titleNorm.value;

    const parsed = parseScriptText(text, {
      title,
      sourceType,
    });
    const elementsBeforeMerge = parsed.elements.length;
    const merged = mergeConsecutiveSameSpeakerDialogue(parsed);
    const elementsAfterMerge = merged.elements.length;
    const mergeCollapsedCount = elementsBeforeMerge - elementsAfterMerge;
    if (mergeCollapsedCount > 0) {
      dialogueMergeCollapsed.inc(mergeCollapsedCount);
    }

    const model = {
      ...merged,
      schemaVersion: CURRENT_SCRIPT_SCHEMA_VERSION,
    };

    if (isParseEmpty(model)) {
      parseFail.inc();
      return reply.status(422).send(
        apiError(
          "PARSE_EMPTY",
          "No dialogue detected. Check character names (e.g. NAME: line) and try again.",
          "See Help for supported formats.",
        ),
      );
    }

    parseSuccess.inc();

    const scriptRecord = await prisma.script.create({
      data: {
        ownerId: userId,
        title,
        sourceType,
        sourceHash: hashScript(text),
        parsedJson: JSON.stringify(model),
        version: 1,
      },
    });

    request.log.info({
      event: "parse_merge_applied",
      scriptId: scriptRecord.id,
      userIdHash: hashScript(userId),
      elementsBefore: elementsBeforeMerge,
      elementsAfter: elementsAfterMerge,
      mergeCount: mergeCollapsedCount,
    });

    request.log.info({
      event: "script_parse_succeeded",
      scriptId: scriptRecord.id,
      userIdHash: hashScript(userId),
    });

    return reply.send({
      scriptId: scriptRecord.id,
      script: model,
      languageHint: model.languageHint,
      pageEstimate: pages,
      estimatedReadMinutes: estimateReadMinutes(text),
    });
  });

  app.get("/v1/scripts", async (request, reply) => {
    const userId = request.userId;
    if (!userId) return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));

    const list = await prisma.script.findMany({
      where: { ownerId: userId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, updatedAt: true, version: true, characterVoicesJson: true },
    });
    return reply.send({
      items: list.map(({ characterVoicesJson, ...rest }) => ({
        ...rest,
        needsVoiceCast: characterVoicesJson == null,
      })),
    });
  });

  app.get<{ Params: { id: string } }>("/v1/scripts/:id", async (request, reply) => {
    const userId = request.userId;
    if (!userId) return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));

    const row = await prisma.script.findFirst({
      where: { id: request.params.id, ownerId: userId },
    });
    if (!row) return reply.status(404).send(apiError("NOT_FOUND", "Script not found"));

    const script = JSON.parse(row.parsedJson) as ScriptModel;
    const ids = characterIdsForScript(script);
    const characterVoices = parseStoredCharacterVoices(row.characterVoicesJson, ids);
    return reply.send({
      id: row.id,
      title: row.title,
      version: row.version,
      updatedAt: row.updatedAt,
      script,
      characterVoices,
      needsVoiceCast: row.characterVoicesJson == null,
    });
  });

  app.patch<{
    Params: { id: string };
    Body: {
      title?: string;
      /** Partial map; merged with existing. Only known character ids are kept. */
      characterVoices?: Record<string, string>;
      edits?: Array<{
        kind: "change_speaker" | "rename_character" | "edit_text";
        elementId?: string;
        characterId?: string;
        displayName?: string;
        fromCharacterId?: string;
        toDisplayName?: string;
        text?: string;
      }>;
    };
  }>("/v1/scripts/:id", async (request, reply) => {
    const userId = request.userId;
    if (!userId) return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));

    const row = await prisma.script.findFirst({
      where: { id: request.params.id, ownerId: userId },
    });
    if (!row) return reply.status(404).send(apiError("NOT_FOUND", "Script not found"));

    let model = JSON.parse(row.parsedJson) as ScriptModel;
    if (model.schemaVersion == null) {
      model = { ...model, schemaVersion: CURRENT_SCRIPT_SCHEMA_VERSION };
    }
    const body = request.body ?? {};

    if (body.title !== undefined) {
      const tn = normalizePlayTitle(body.title);
      if (!tn.ok) {
        return reply.status(400).send(apiError("BAD_REQUEST", tn.message));
      }
      model = { ...model, title: tn.value };
    }

    if (body.edits?.length) {
      const mapped = body.edits
        .map((e) => {
          if (e.kind === "change_speaker" && e.elementId && e.characterId) {
            return {
              kind: "change_speaker" as const,
              elementId: e.elementId,
              characterId: e.characterId,
              displayName: e.displayName,
            };
          }
          if (e.kind === "rename_character" && e.fromCharacterId && e.toDisplayName) {
            return {
              kind: "rename_character" as const,
              fromCharacterId: e.fromCharacterId,
              toDisplayName: e.toDisplayName,
            };
          }
          if (e.kind === "edit_text" && e.elementId && typeof e.text === "string") {
            return {
              kind: "edit_text" as const,
              elementId: e.elementId,
              text: e.text,
            };
          }
          return null;
        })
        .filter(Boolean) as Parameters<typeof applyCorrections>[1];

      if (mapped.length !== body.edits.length) {
        return reply
          .status(400)
          .send(apiError("BAD_REQUEST", "Invalid or incomplete edits in request body"));
      }

      try {
        model = applyCorrections(model, mapped);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.startsWith("ELEMENT_NOT_FOUND")) {
          return reply.status(400).send(apiError("BAD_REQUEST", "Unknown element id"));
        }
        if (msg.startsWith("TEXT_TOO_LONG")) {
          return reply
            .status(400)
            .send(apiError("BAD_REQUEST", "Line text exceeds maximum length"));
        }
        throw err;
      }

      const textEdits = mapped.filter((e) => e.kind === "edit_text");
      if (textEdits.length) {
        request.log.info({
          event: "review_text_edit_saved",
          scriptId: row.id,
          userIdHash: hashScript(userId),
          editCount: textEdits.length,
          elementIdHashes: textEdits.map((e) => hashId(e.elementId)),
        });
      }
    }

    const ids = characterIdsForScript(model);
    const prevVoices = parseStoredCharacterVoices(row.characterVoicesJson, ids);
    let voicePatch: CharacterVoiceMap = {};
    if (body.characterVoices !== undefined) {
      const parsed = parseCharacterVoicesInput(body.characterVoices);
      if (!parsed.ok) {
        return reply.status(400).send(apiError("BAD_REQUEST", parsed.error));
      }
      voicePatch = parsed.value;
    }
    const mergedVoices = mergeCharacterVoices(prevVoices, voicePatch, ids);

    const voiceUpdate =
      body.characterVoices !== undefined || row.characterVoicesJson !== null
        ? { characterVoicesJson: JSON.stringify(mergedVoices) }
        : {};

    const updated = await prisma.script.update({
      where: { id: row.id },
      data: {
        parsedJson: JSON.stringify(model),
        version: row.version + 1,
        ...(body.title !== undefined ? { title: model.title } : {}),
        ...voiceUpdate,
      },
    });

    return reply.send({
      id: updated.id,
      version: updated.version,
      script: model,
      characterVoices: mergedVoices,
      needsVoiceCast: updated.characterVoicesJson == null,
    });
  });

  /** Hard delete; Prisma cascades Session → Turn (IP-000 option A). */
  app.delete<{ Params: { id: string } }>("/v1/scripts/:id", async (request, reply) => {
    const userId = request.userId;
    if (!userId) return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));

    const row = await prisma.script.findFirst({
      where: { id: request.params.id, ownerId: userId },
    });
    if (!row) return reply.status(404).send(apiError("NOT_FOUND", "Script not found"));

    await prisma.script.delete({ where: { id: row.id } });
    scriptDeleted.inc();

    request.log.info({
      event: "script_deleted",
      scriptId: row.id,
      userIdHash: hashScript(userId),
    });

    return reply.status(204).send();
  });
}
