import type { FastifyInstance } from "fastify";
import { Counter } from "prom-client";
import { createHash } from "node:crypto";
import { prisma } from "./db.js";
import { apiError } from "./errors.js";
import { metricsRegistry } from "./scriptsRoutes.js";

const userAccountsDeleted = new Counter({
  name: "user_accounts_deleted_total",
  help: "User-initiated account deletes (DSAR)",
  registers: [metricsRegistry],
});

function hashRef(s: string): string {
  return createHash("sha256").update(s).digest("hex").slice(0, 16);
}

/** DSAR-style account delete: cascades scripts, sessions, turns (Prisma schema). */
export async function registerUserRoutes(app: FastifyInstance) {
  app.delete("/v1/users/me", async (request, reply) => {
    const userId = request.userId;
    if (!userId) {
      return reply.status(401).send(apiError("UNAUTHORIZED", "Unauthorized", "Sign in with a valid bearer token."));
    }

    await prisma.user.delete({ where: { id: userId } });
    userAccountsDeleted.inc();

    request.log.info({
      event: "user_deleted",
      userIdHash: hashRef(userId),
    });

    return reply.status(204).send();
  });
}
