import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import { resolveUserId } from "./auth.js";
import { registerAuthRoutes } from "./authRoutes.js";
import { registerScriptRoutes, metricsRegistry } from "./scriptsRoutes.js";
import { registerSessionRoutes } from "./sessionsRoutes.js";
import { registerUserRoutes } from "./usersRoutes.js";
import { registerTtsRoutes } from "./ttsRoutes.js";

const app = Fastify({
  logger: true,
  bodyLimit: 12 * 1024 * 1024,
});

await app.register(cors, {
  origin: true,
  credentials: true,
});

await app.register(multipart, {
  limits: { fileSize: 10 * 1024 * 1024 },
});

await app.register(rateLimit, {
  max: 60,
  timeWindow: "1 minute",
});

app.addHook("preHandler", async (request) => {
  request.userId = await resolveUserId(request);
});

app.get("/health", async (_req, reply) => {
  reply.header("Cache-Control", "no-store, no-cache, must-revalidate");
  return reply.send({ ok: true, sessions: true });
});

app.get("/metrics", async (_req, reply) => {
  reply.header("Content-Type", metricsRegistry.contentType);
  return reply.send(await metricsRegistry.metrics());
});

await registerAuthRoutes(app);
await registerScriptRoutes(app);
await registerSessionRoutes(app);
await registerUserRoutes(app);
await registerTtsRoutes(app);
app.log.info(
  "Routes: auth (email OTP), scripts, sessions, TTS proxy, DELETE /v1/users/me",
);

const port = Number(process.env.PORT ?? 3333);
const host = process.env.HOST ?? "0.0.0.0";

try {
  await app.listen({ port, host });
  console.log(`API listening on http://${host}:${port}`);
} catch (err) {
  const code = err && typeof err === "object" && "code" in err ? String((err as NodeJS.ErrnoException).code) : "";
  if (code === "EADDRINUSE") {
    app.log.error(
      `Port ${port} is already in use (EADDRINUSE). An old API process is probably still running. From the repo root run: npm run free-port:api — then npm run dev or npm run dev:api.`,
    );
  }
  app.log.error(err);
  process.exit(1);
}
