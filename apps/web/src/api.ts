import type { CorrectionEdit } from "@promptly/parser";
import type {
  ApiErrorBody,
  CharacterVoiceMap,
  CreateSessionResponse,
  ScriptModel,
  SessionDto,
  SessionFeedbackResponse,
  SessionScope,
} from "@promptly/types";
import { clearSessionToken, getSessionToken, markSignedOut } from "./authStorage";

function getAccessToken(): string {
  const s = getSessionToken();
  if (s) return s;
  return import.meta.env.VITE_DEV_TOKEN ?? "dev-token";
}

function onUnauthorized(res: Response): void {
  if (res.status !== 401) return;
  if (getSessionToken()) {
    clearSessionToken();
    markSignedOut();
    const path = typeof window !== "undefined" ? window.location.pathname : "";
    if (path && !path.startsWith("/login")) {
      window.location.assign("/login?expired=1");
    }
  }
}

async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, init);
  onUnauthorized(res);
  return res;
}

function headers(): HeadersInit {
  return {
    Authorization: `Bearer ${getAccessToken()}`,
    "Content-Type": "application/json",
  };
}

export async function postAuthEmailCodeRequest(email: string): Promise<void> {
  const res = await apiFetch("/v1/auth/email-code/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) {
    throw Object.assign(new Error(data.message ?? res.statusText), { body: data });
  }
}

export async function postAuthEmailCodeVerify(
  email: string,
  code: string,
): Promise<{ token: string; expiresAt: string; userId: string; email: string | null }> {
  const res = await apiFetch("/v1/auth/email-code/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, code }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    message?: string;
    token?: string;
    expiresAt?: string;
    userId?: string;
    email?: string | null;
  };
  if (!res.ok) {
    throw Object.assign(new Error(data.message ?? res.statusText), { body: data });
  }
  if (!data.token || !data.expiresAt || !data.userId) {
    throw new Error("Invalid sign-in response");
  }
  return {
    token: data.token,
    expiresAt: data.expiresAt,
    userId: data.userId,
    email: data.email ?? null,
  };
}

export async function postLogout(): Promise<void> {
  try {
    const res = await apiFetch("/v1/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${getAccessToken()}` },
    });
    if (res.status !== 204 && res.status !== 401) {
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      throw Object.assign(new Error(data.message ?? res.statusText), { body: data });
    }
  } finally {
    clearSessionToken();
    markSignedOut();
  }
}

export { clearSignedOutFlag, setSessionToken } from "./authStorage";

export async function postScriptJson(body: {
  text: string;
  title?: string;
  selectedLineRange?: { start: number; end: number };
}): Promise<{
  scriptId: string;
  script: ScriptModel;
  languageHint: string;
  pageEstimate: number;
}> {
  const res = await apiFetch("/v1/scripts", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message ?? res.statusText), { body: data });
  return data;
}

export async function postScriptFile(
  file: File,
  title?: string,
  range?: { start: number; end: number },
): Promise<{
  scriptId: string;
  script: ScriptModel;
  languageHint: string;
  pageEstimate: number;
}> {
  const fd = new FormData();
  fd.append("file", file);
  if (title) fd.append("title", title);
  if (range) fd.append("selectedLineRange", JSON.stringify(range));

  const res = await apiFetch("/v1/scripts", {
    method: "POST",
    headers: { Authorization: `Bearer ${getAccessToken()}` },
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message ?? res.statusText), { body: data });
  return data;
}

export async function getScript(id: string): Promise<{
  id: string;
  title: string | null;
  version: number;
  script: ScriptModel;
  characterVoices: CharacterVoiceMap;
  needsVoiceCast: boolean;
}> {
  const res = await apiFetch(`/v1/scripts/${id}`, { headers: { Authorization: `Bearer ${getAccessToken()}` } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message ?? res.statusText);
  return data;
}

export async function patchScript(
  id: string,
  body: {
    title?: string;
    characterVoices?: CharacterVoiceMap;
    edits?: CorrectionEdit[];
  },
): Promise<{
  id: string;
  version: number;
  script: ScriptModel;
  characterVoices: CharacterVoiceMap;
  needsVoiceCast: boolean;
}> {
  const res = await apiFetch(`/v1/scripts/${id}`, {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error((data as { message?: string }).message ?? res.statusText), {
      body: data,
    });
  }
  return data;
}

export async function listScripts(): Promise<{
  items: Array<{
    id: string;
    title: string | null;
    updatedAt: string;
    version: number;
    needsVoiceCast: boolean;
  }>;
}> {
  const res = await apiFetch("/v1/scripts", { headers: { Authorization: `Bearer ${getAccessToken()}` } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message ?? res.statusText);
  return data;
}

export async function deleteScript(id: string): Promise<void> {
  const res = await apiFetch(`/v1/scripts/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${getAccessToken()}` },
  });
  if (res.status === 204) return;
  const data = (await res.json().catch(() => ({}))) as { message?: string; code?: string };
  throw Object.assign(new Error(data.message ?? res.statusText), { body: data });
}

export function isApiError(e: unknown): e is Error & { body: ApiErrorBody & { details?: unknown } } {
  return e instanceof Error && "body" in e && typeof (e as { body?: unknown }).body === "object";
}

function sessionApiUpgradeHint(status: number, message: string): string | null {
  if (
    status === 404 &&
    (message.includes("Route POST:") || message.includes("Route GET:")) &&
    message.includes("/v1/sessions")
  ) {
    return "The app is talking to a server on port 3333 that does not have POST /v1/sessions. That usually means an older Promptly API is still bound to the port while a newer dev server failed to start (EADDRINUSE in the API logs). From the repo root run: npm run free-port:api — then npm run dev (or npm run dev:api). If needed: npm run build — then start dev again.";
  }
  return null;
}

export async function postSession(body: {
  scriptId: string;
  userCharacterId: string;
  scope?: SessionScope;
  modality?: "audio_video" | "audio_only";
}): Promise<CreateSessionResponse> {
  const res = await apiFetch("/v1/sessions", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) {
    const raw = data.message ?? res.statusText;
    const hint = sessionApiUpgradeHint(res.status, raw);
    throw Object.assign(new Error(hint ?? raw), { body: data });
  }
  return data as CreateSessionResponse;
}

export async function getSession(id: string): Promise<{ session: SessionDto }> {
  const res = await apiFetch(`/v1/sessions/${id}`, { headers: { Authorization: `Bearer ${getAccessToken()}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ?? res.statusText);
  return data;
}

export async function patchSession(
  id: string,
  body: { status: "completed" | "abandoned" },
): Promise<{ session: SessionDto }> {
  const res = await apiFetch(`/v1/sessions/${id}`, {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ?? res.statusText);
  return data;
}

export async function getSessionFeedback(sessionId: string): Promise<SessionFeedbackResponse> {
  const res = await apiFetch(`/v1/sessions/${sessionId}/feedback`, {
    headers: { Authorization: `Bearer ${getAccessToken()}` },
  });
  const data = (await res.json().catch(() => ({}))) as SessionFeedbackResponse & { message?: string };
  if (!res.ok) {
    throw Object.assign(new Error(data.message ?? res.statusText), { body: data });
  }
  return data;
}

/** Account delete (DSAR). Caller should clear local state and redirect. */
export async function deleteCurrentUser(): Promise<void> {
  const res = await apiFetch("/v1/users/me", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${getAccessToken()}` },
  });
  if (res.status === 204) return;
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  throw Object.assign(new Error(data.message ?? res.statusText), { body: data });
}

export async function postSessionTurn(sessionId: string, lineIndex: number, blob?: Blob): Promise<{ ok: boolean }> {
  const fd = new FormData();
  fd.append("lineIndex", String(lineIndex));
  if (blob) fd.append("file", blob, "turn.webm");

  const res = await apiFetch(`/v1/sessions/${sessionId}/turns`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getAccessToken()}` },
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ?? res.statusText);
  return data;
}
