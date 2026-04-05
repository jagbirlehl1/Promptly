import type { FastifyRequest } from "fastify";
import { prisma } from "./db.js";
import { hashSessionToken } from "./authCrypto.js";

/**
 * Dev auth: Bearer matches PROMPTLY_DEV_TOKEN (default `dev-token`) → `dev-user-1`.
 * Production sessions: Bearer opaque token → AuthSession (48h).
 */
export function getBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader?.startsWith("Bearer ")) return null;
  return authHeader.slice(7).trim();
}

export async function resolveUserId(request: FastifyRequest): Promise<string | null> {
  const token = getBearerToken(request.headers.authorization);
  if (!token) return null;

  const expected = process.env.PROMPTLY_DEV_TOKEN ?? "dev-token";
  if (token === expected) {
    return "dev-user-1";
  }

  const tokenHash = hashSessionToken(token);
  const session = await prisma.authSession.findFirst({
    where: {
      tokenHash,
      expiresAt: { gt: new Date() },
    },
    select: { userId: true },
  });
  return session?.userId ?? null;
}
