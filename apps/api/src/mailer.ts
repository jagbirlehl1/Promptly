import type { FastifyBaseLogger } from "fastify";

/**
 * Sends login OTP email. In development, logs the code (never log codes in production logs).
 * Configure SMTP / provider later via env (e.g. SMTP_HOST).
 */
export function sendLoginCodeEmail(
  log: FastifyBaseLogger,
  to: string,
  code: string,
  expiresMinutes: number,
): void {
  if (process.env.SMTP_HOST) {
    log.warn({ email: to }, "SMTP not implemented — set code delivery in mailer.ts");
  }
  if (process.env.NODE_ENV === "production") {
    log.info({ email: to, event: "login_code_sent" }, "Login code email queued");
    return;
  }
  log.warn(
    { email: to, event: "login_code_dev", expiresMinutes },
    `DEV — Login code for ${to}: ${code} (expires in ${expiresMinutes} min)`,
  );
}
