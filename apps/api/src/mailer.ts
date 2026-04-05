import type { FastifyBaseLogger } from "fastify";
import { Resend } from "resend";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Sends login OTP via Resend when `RESEND_API_KEY` is set.
 * Otherwise (local dev): logs the code to the server log only.
 */
export async function sendLoginCodeEmail(
  log: FastifyBaseLogger,
  to: string,
  code: string,
  expiresMinutes: number,
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim() ?? "Promptly <onboarding@resend.dev>";

  if (apiKey) {
    const resend = new Resend(apiKey);
    const safeTo = escapeHtml(to);
    const safeCode = escapeHtml(code);
    const html = `
<p>Your Promptly sign-in code is:</p>
<p style="font-size:1.5rem;font-weight:700;letter-spacing:0.2em">${safeCode}</p>
<p>This code expires in <strong>${expiresMinutes}</strong> minutes.</p>
<p>If you didn’t try to sign in, you can ignore this email.</p>
<hr />
<p style="color:#666;font-size:0.85rem">Sent to ${safeTo}</p>
`.trim();

    const text = [
      `Your Promptly sign-in code is: ${code}`,
      "",
      `This code expires in ${expiresMinutes} minutes.`,
      "",
      "If you didn't try to sign in, ignore this email.",
    ].join("\n");

    const { error } = await resend.emails.send({
      from,
      to: [to],
      subject: "Your Promptly sign-in code",
      html,
      text,
    });

    if (error) {
      log.error({ err: error, email: to }, "Resend email failed");
      throw new Error("Could not send email. Try again later.");
    }

    log.info({ email: to, event: "login_code_sent" }, "Login code sent via Resend");
    return;
  }

  if (process.env.NODE_ENV === "production") {
    log.error({ email: to }, "RESEND_API_KEY missing — cannot send login email");
    throw new Error("Email is not configured on the server.");
  }

  log.warn(
    { email: to, event: "login_code_dev", expiresMinutes },
    `DEV — Login code for ${to}: ${code} (expires in ${expiresMinutes} min)`,
  );
}
