import type { FastifyInstance } from "fastify";
import { prisma } from "./db.js";
import { apiError } from "./errors.js";
import { sendLoginCodeEmail } from "./mailer.js";
import {
  generateSessionToken,
  generateSixDigitCode,
  hashLoginCode,
  hashSessionToken,
  verifyLoginCode,
} from "./authCrypto.js";

const CODE_TTL_MS = 10 * 60 * 1000;
const SESSION_MS = 48 * 60 * 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;

function normalizeEmail(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (s.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return null;
  return s;
}

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post<{
    Body: { email?: string };
  }>(
    "/v1/auth/email-code/request",
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: "1 minute",
        },
      },
    },
    async (request, reply) => {
      const email = normalizeEmail(String(request.body?.email ?? ""));
      if (!email) {
        return reply.status(400).send(apiError("BAD_REQUEST", "Enter a valid email address."));
      }

      await prisma.loginCode.updateMany({
        where: { email, consumedAt: null },
        data: { consumedAt: new Date() },
      });

      const plain = generateSixDigitCode();
      const codeHash = await hashLoginCode(plain);
      const expiresAt = new Date(Date.now() + CODE_TTL_MS);

      await prisma.loginCode.create({
        data: {
          email,
          codeHash,
          expiresAt,
        },
      });

      try {
        await sendLoginCodeEmail(request.log, email, plain, Math.floor(CODE_TTL_MS / 60_000));
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Could not send email";
        return reply.status(503).send(apiError("EMAIL_UNAVAILABLE", msg, "Try again in a few minutes."));
      }

      return reply.status(202).send({ sent: true });
    },
  );

  app.post<{
    Body: { email?: string; code?: string };
  }>(
    "/v1/auth/email-code/verify",
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: "1 minute",
        },
      },
    },
    async (request, reply) => {
      const email = normalizeEmail(String(request.body?.email ?? ""));
      const rawCode = String(request.body?.code ?? "").replace(/\s/g, "");
      if (!email) {
        return reply.status(400).send(apiError("BAD_REQUEST", "Enter a valid email address."));
      }
      if (!/^\d{6}$/.test(rawCode)) {
        return reply.status(400).send(apiError("BAD_REQUEST", "Enter the 6-digit code from your email."));
      }

      const challenge = await prisma.loginCode.findFirst({
        where: { email, consumedAt: null },
        orderBy: { createdAt: "desc" },
      });

      if (!challenge) {
        return reply.status(400).send(apiError("BAD_REQUEST", "Code not found. Request a new code."));
      }

      if (challenge.expiresAt.getTime() < Date.now()) {
        await prisma.loginCode.update({
          where: { id: challenge.id },
          data: { consumedAt: new Date() },
        });
        return reply
          .status(400)
          .send(apiError("BAD_REQUEST", "That code expired. Request a new one.", "Tap “Send code again”."));
      }

      if (challenge.attemptCount >= MAX_CODE_ATTEMPTS) {
        return reply
          .status(429)
          .send(
            apiError(
              "TOO_MANY_ATTEMPTS",
              "Too many tries with this code. Request a new code.",
              "Wait a minute, then request a new code.",
            ),
          );
      }

      const ok = await verifyLoginCode(rawCode, challenge.codeHash);
      if (!ok) {
        await prisma.loginCode.update({
          where: { id: challenge.id },
          data: { attemptCount: { increment: 1 } },
        });
        return reply
          .status(400)
          .send(apiError("BAD_REQUEST", "That code doesn’t match. Try again.", "Check the email and re-enter the code."));
      }

      await prisma.loginCode.update({
        where: { id: challenge.id },
        data: { consumedAt: new Date() },
      });

      let user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        user = await prisma.user.create({
          data: {
            email,
            emailVerifiedAt: new Date(),
          },
        });
      } else if (!user.emailVerifiedAt) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { emailVerifiedAt: new Date() },
        });
      }

      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = new Date(Date.now() + SESSION_MS);

      await prisma.authSession.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      return reply.send({
        token: rawToken,
        expiresAt: expiresAt.toISOString(),
        userId: user.id,
        email: user.email,
      });
    },
  );

  app.post("/v1/auth/logout", async (request, reply) => {
    const authHeader = request.headers.authorization;
    const token =
      authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    if (!token) {
      return reply.status(204).send();
    }

    const devTok = process.env.PROMPTLY_DEV_TOKEN ?? "dev-token";
    if (token === devTok) {
      return reply.status(204).send();
    }

    const tokenHash = hashSessionToken(token);
    await prisma.authSession.deleteMany({ where: { tokenHash } });
    return reply.status(204).send();
  });

  app.get("/v1/auth/session", async (request, reply) => {
    const userId = request.userId;
    if (!userId) {
      return reply.status(401).send(apiError("UNAUTHORIZED", "Not signed in."));
    }
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, id: true },
    });
    if (!user) {
      return reply.status(401).send(apiError("UNAUTHORIZED", "Not signed in."));
    }
    return reply.send({
      userId: user.id,
      email: user.email,
    });
  });
}
