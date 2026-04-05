export type RehearsalDevEvent =
  | { name: "rehearsal_tts_played"; lineIndex: number }
  | { name: "rehearsal_tts_failed"; lineIndex: number; sessionIdHash: string }
  | { name: "rehearsal_permission_recovery_shown"; reason: "mic_denied" | "camera_denied" | "both_denied" };

export function devRehearsalEvent(event: RehearsalDevEvent): void {
  if (!import.meta.env.DEV) return;
  console.debug("[promptly:rehearsal]", event.name, event);
}

/** Privacy-safe practice flow diagnostics (no script text). */
export function devPracticePermissionRecovery(reason: "mic_denied" | "camera_denied" | "both_denied"): void {
  if (!import.meta.env.DEV) return;
  console.debug("[promptly:practice]", "rehearsal_permission_recovery_shown", { reason });
}

export async function hashSessionIdForLogs(sessionId: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sessionId));
  return Array.from(new Uint8Array(buf))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
