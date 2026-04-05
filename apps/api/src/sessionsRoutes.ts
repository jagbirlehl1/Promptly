import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHash } from "node:crypto";
import {
  clampSessionScope,
  defaultScopeForModel,
  estimatePagesFromElements,
  filterElementsByScope,
  isScopeOverMaxPages,
} from "@promptly/parser";
import type {
  ScriptModel,
  SessionDto,
  SessionModality,
  SessionScope,
  SessionStatus,
} from "@promptly/types";
import { CURRENT_SCRIPT_SCHEMA_VERSION } from "@promptly/types";
import { prisma } from "./db.js";
import { apiError } from "./errors.js";
import { metricsRegistry } from "./scriptsRoutes.js";
import { Counter } from "prom-client";

const sessionsStarted = new Counter({
  name: "sessions_started_total",
  help: "Rehearsal sessions started",
  labelNames: ["modality"],
  registers: [metricsRegistry],
});

const sessionsAbandoned = new Counter({
  name: "sessions_abandoned_total",
  help: "Rehearsal sessions abandoned",
  labelNames: ["modality"],
  registers: [metricsRegistry],
});

const sessionsCompleted = new Counter({
  name: "sessions_completed_total",
  help: "Rehearsal sessions completed",
  labelNames: ["modality"],
  registers: [metricsRegistry],
});

const feedbackJobsEnqueued = new Counter({
  name: "feedback_jobs_enqueued_total",
  help: "Feedback analysis jobs enqueued after session completion (stub until worker ships)",
  registers: [metricsRegistry],
});

function hashRef(s: string): string {
  return createHash("sha256").update(s).digest("hex").slice(0, 16);
}

function rowToDto(row: {
  id: string;
  scriptId: string;
  userCharacterId: string;
  status: string;
  modality: string;
  scopeJson: string;
  startedAt: Date;
  endedAt: Date | null;
  createdAt: Date;
}): SessionDto {
  const scope = JSON.parse(row.scopeJson) as SessionScope;
  return {
    id: row.id,
    scriptId: row.scriptId,
    userCharacterId: row.userCharacterId,
    status: row.status as SessionStatus,
    modality: row.modality as SessionModality,
    scope,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function registerSessionRoutes(app: FastifyInstance) {
  app.post<{
    Body: {
      scriptId?: string;
      userCharacterId?: string;
      scope?: SessionScope;
      modality?: SessionModality;
    };
  }>(
    "/v1/sessions",
    {
      config: {
        rateLimit: {
          max: 30,
          timeWindow: "1 minute",
          keyGenerator: (request: FastifyRequest) => {
            const uid = (request as FastifyRequest & { userId?: string | null }).userId;
            return uid ?? request.ip;
          },
        },
      },
    },
    async (request, reply) => {
      const userId = request.userId;
      if (!userId) {
        return reply.status(401).send(apiError("UNAUTHORIZED", "Missing or invalid bearer token"));
      }

      const body = request.body ?? {};
      const scriptId = body.scriptId;
      const userCharacterId = body.userCharacterId;
      if (!scriptId || !userCharacterId) {
        return reply.status(400).send(apiError("BAD_REQUEST", "Expected scriptId and userCharacterId"));
      }

      const modality: SessionModality = body.modality === "audio_only" ? "audio_only" : "audio_video";

      const row = await prisma.script.findFirst({
        where: { id: scriptId, ownerId: userId },
      });
      if (!row) {
        return reply.status(404).send(apiError("NOT_FOUND", "Script not found"));
      }

      const model = JSON.parse(row.parsedJson) as ScriptModel;
      const sv = model.schemaVersion ?? 1;
      if (sv > CURRENT_SCRIPT_SCHEMA_VERSION) {
        return reply.status(422).send(
          apiError(
            "SCHEMA_INCOMPATIBLE",
            "This script was saved with a newer format. Update Promptly or re-import the script.",
            "Export your script as text and create a new script, or update the app.",
            { schemaVersion: sv, supportedMax: CURRENT_SCRIPT_SCHEMA_VERSION },
          ),
        );
      }

      const validChar = model.characters.some((c) => c.id === userCharacterId);
      if (!validChar) {
        return reply.status(400).send(
          apiError("BAD_REQUEST", "userCharacterId does not match a character in this script."),
        );
      }

      let scope: SessionScope = body.scope ?? defaultScopeForModel(model);
      const scoped = filterElementsByScope(model, scope);
      if (scoped.length === 0) {
        return reply.status(400).send(apiError("BAD_REQUEST", "Selected scope is empty."));
      }
      if (isScopeOverMaxPages(scoped)) {
        const pages = estimatePagesFromElements(scoped);
        return reply.status(400).send({
          ...apiError(
            "LENGTH_EXCEEDED",
            `Selected scope is about ${pages} pages. Maximum per session is 10 pages.`,
            "Narrow the line range or choose a shorter excerpt.",
          ),
          details: { pageEstimate: pages, maxPages: 10 },
        });
      }

      const { start, end } = clampSessionScope(model, scope);
      scope = { elementStartIndex: start, elementEndIndex: end };

      const sessionRow = await prisma.session.create({
        data: {
          ownerId: userId,
          scriptId,
          userCharacterId,
          status: "active",
          modality,
          scopeJson: JSON.stringify(scope),
        },
      });

      sessionsStarted.inc({ modality });

      request.log.info({
        event: "session_started",
        sessionId: sessionRow.id,
        scriptIdHash: hashRef(scriptId),
        userIdHash: hashRef(userId),
      });

      return reply.send({
        sessionId: sessionRow.id,
        session: rowToDto(sessionRow),
      });
    },
  );

  /** Stub: poll for multimodal feedback report (B-055); worker not implemented yet. */
  app.get<{ Params: { id: string } }>("/v1/sessions/:id/feedback", async (request, reply) => {
    const userId = request.userId;
    if (!userId) return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));

    const s = await prisma.session.findFirst({
      where: { id: request.params.id, ownerId: userId },
    });
    if (!s) return reply.status(404).send(apiError("NOT_FOUND", "Session not found"));

    if (s.status !== "completed") {
      return reply.send({
        status: "not_available" as const,
        message: "Feedback is available after the session is marked completed.",
        report: null,
      });
    }

    return reply.send({
      status: "pending" as const,
      message: "Feedback analysis is not yet implemented; check again later.",
      report: null,
    });
  });

  app.get<{ Params: { id: string } }>("/v1/sessions/:id", async (request, reply) => {
    const userId = request.userId;
    if (!userId) return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));

    const s = await prisma.session.findFirst({
      where: { id: request.params.id, ownerId: userId },
    });
    if (!s) return reply.status(404).send(apiError("NOT_FOUND", "Session not found"));
    return reply.send({ session: rowToDto(s) });
  });

  app.patch<{
    Params: { id: string };
    Body: { status?: SessionStatus };
  }>("/v1/sessions/:id", async (request, reply) => {
    const userId = request.userId;
    if (!userId) return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));

    const s = await prisma.session.findFirst({
      where: { id: request.params.id, ownerId: userId },
    });
    if (!s) return reply.status(404).send(apiError("NOT_FOUND", "Session not found"));

    const next = request.body?.status;
    if (next !== "completed" && next !== "abandoned") {
      return reply.status(400).send(apiError("BAD_REQUEST", "status must be completed or abandoned"));
    }

    const updated = await prisma.session.update({
      where: { id: s.id },
      data: {
        status: next,
        endedAt: new Date(),
      },
    });

    if (next === "abandoned") {
      sessionsAbandoned.inc({ modality: s.modality });
    } else {
      sessionsCompleted.inc({ modality: s.modality });
      feedbackJobsEnqueued.inc();
      request.log.info({
        event: "feedback_job_enqueued",
        sessionId: updated.id,
        scriptIdHash: hashRef(s.scriptId),
      });
    }

    request.log.info({
      event: "session_ended",
      sessionId: updated.id,
      status: next,
      scriptIdHash: hashRef(s.scriptId),
    });

    return reply.send({ session: rowToDto(updated) });
  });

  /** Stub: records turn metadata; optional multipart `file` ignored except size check (PS-045). */
  app.post<{ Params: { id: string } }>("/v1/sessions/:id/turns", async (request, reply) => {
    const userId = request.userId;
    if (!userId) return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));

    const s = await prisma.session.findFirst({
      where: { id: request.params.id, ownerId: userId },
    });
    if (!s) return reply.status(404).send(apiError("NOT_FOUND", "Session not found"));

    const contentType = request.headers["content-type"] ?? "";
    let lineIndex = 0;

    if (contentType.includes("multipart/form-data")) {
      const parts = request.parts();
      for await (const part of parts) {
        if (part.type === "field" && part.fieldname === "lineIndex") {
          lineIndex = Number.parseInt(String(part.value), 10) || 0;
        }
        if (part.type === "file" && part.fieldname === "file") {
          await part.toBuffer();
        }
      }
    } else {
      const body = (request.body ?? {}) as { lineIndex?: number };
      lineIndex = body.lineIndex ?? 0;
    }

    const turn = await prisma.turn.create({
      data: {
        sessionId: s.id,
        lineIndex,
        mediaKey: `stub-${s.id}-${lineIndex}`,
      },
    });

    request.log.info({
      event: "turn_recorded",
      sessionId: s.id,
      turnId: turn.id,
      lineIndex,
    });

    return reply.send({ ok: true, turnId: turn.id });
  });

  app.post<{ Params: { id: string } }>("/v1/sessions/:id/media/upload-url", async (request, reply) => {
    const userId = request.userId;
    if (!userId) return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));

    const s = await prisma.session.findFirst({
      where: { id: request.params.id, ownerId: userId },
    });
    if (!s) return reply.status(404).send(apiError("NOT_FOUND", "Session not found"));

    return reply.send({
      uploadUrl: null as string | null,
      message: "Upload URL not configured; use POST /v1/sessions/:id/turns with multipart.",
    });
  });
}
