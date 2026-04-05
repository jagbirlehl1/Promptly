import type { FastifyInstance } from "fastify";
import { apiError } from "./errors.js";

/** Google public TTS endpoint (unofficial; dev/MVP — replace with a licensed TTS in production). */
const MAX_CHARS = 280;

function googleTtsUrl(text: string): string {
  const q = encodeURIComponent(text);
  return `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${q}`;
}

function looksLikeMp3(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true;
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;
  return false;
}

export async function registerTtsRoutes(app: FastifyInstance) {
  app.get<{ Querystring: { text?: string } }>(
    "/v1/tts",
    {
      config: {
        rateLimit: {
          max: 40,
          timeWindow: "1 minute",
          keyGenerator: (request) => {
            const uid = (request as { userId?: string | null }).userId;
            return uid ?? request.ip;
          },
        },
      },
    },
    async (request, reply) => {
      const userId = request.userId;
      if (!userId) {
        return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized"));
      }

      let text = String(request.query.text ?? "")
        .trim()
        .replace(/\s+/g, " ");
      if (!text) {
        return reply.status(400).send(apiError("BAD_REQUEST", "Missing text"));
      }
      if (text.length > MAX_CHARS) {
        text = text.slice(0, MAX_CHARS);
      }

      const url = googleTtsUrl(text);
      let upstream: Response;
      try {
        upstream = await fetch(url, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            Referer: "https://translate.google.com/",
          },
        });
      } catch (e) {
        request.log.warn({ event: "tts_fetch_failed", err: String(e) });
        return reply.status(502).send(apiError("TTS_UNAVAILABLE", "Speech service unreachable"));
      }

      if (!upstream.ok) {
        request.log.warn({ event: "tts_upstream_http", status: upstream.status });
        return reply.status(502).send(apiError("TTS_UNAVAILABLE", "Speech generation failed"));
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      const ct = upstream.headers.get("content-type") ?? "";
      const okAudio =
        buf.length > 64 && (ct.includes("audio") || looksLikeMp3(buf));
      if (!okAudio) {
        request.log.warn({ event: "tts_bad_payload", len: buf.length, ct });
        return reply.status(502).send(apiError("TTS_UNAVAILABLE", "Invalid audio from speech service"));
      }

      reply.header("Content-Type", "audio/mpeg");
      reply.header("Cache-Control", "private, max-age=300");
      return reply.send(buf);
    },
  );
}
