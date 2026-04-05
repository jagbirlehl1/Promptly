import type { ApiErrorBody } from "@promptly/types";

export function apiError(
  code: string,
  message: string,
  recoveryHint?: string,
  details?: Record<string, unknown>,
): ApiErrorBody {
  return { code, message, recoveryHint, details };
}
