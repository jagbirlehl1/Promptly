/**
 * JSON-serializable contract aligned with capability spec §7 (ScriptModel).
 */
export type SourceType = "upload_pdf" | "upload_docx" | "upload_txt" | "paste";

export type LanguageHint = "en" | "unknown" | "likely_non_en";

export type ParseConfidence = "high" | "medium" | "low" | "ambiguous";

export interface Character {
  id: string;
  displayName: string;
  sortOrder: number;
}

export interface ScriptElement {
  id: string;
  type: "dialogue" | "stage_direction";
  /** Present for dialogue; stage directions omit or use null */
  characterId?: string | null;
  text: string;
  /** 1-based inclusive line range in extracted source, if known */
  sourceLineRange?: { start: number; end: number };
  parseConfidence?: ParseConfidence;
}

export interface UserEditAudit {
  at: string;
  kind: "change_speaker" | "rename_character" | "edit_text";
  elementId?: string;
  /** Short note or length; avoid storing full line text if policy requires. */
  detail?: string;
}

/** Max length for a single element's `text` (review edit validation). */
export const MAX_SCRIPT_ELEMENT_TEXT_LENGTH = 32768;

/** PATCH /v1/scripts/:id — `edits` item for line text changes (parse-review enhancement spec). */
export interface EditTextEdit {
  kind: "edit_text";
  elementId: string;
  text: string;
}

/** Bump when `parsed_json` shape changes; sessions reject unknown higher versions (PR-003). */
export const CURRENT_SCRIPT_SCHEMA_VERSION = 1;

export interface ScriptModel {
  title: string;
  sourceType: SourceType;
  languageHint: LanguageHint;
  characters: Character[];
  elements: ScriptElement[];
  userEdits?: UserEditAudit[];
  /** Omitted in legacy rows; treated as 1. */
  schemaVersion?: number;
}

/** Rehearsal session persisted server-side (BASE-SPEC §9.1). */
export type SessionStatus = "draft" | "active" | "completed" | "abandoned";

export type SessionModality = "audio_video" | "audio_only";

/**
 * Scope maps to inclusive indices in `ScriptModel.elements` (0-based).
 * Full script: `{ elementStartIndex: 0, elementEndIndex: elements.length - 1 }`.
 */
export interface SessionScope {
  elementStartIndex: number;
  elementEndIndex: number;
}

export interface SessionDto {
  id: string;
  scriptId: string;
  userCharacterId: string;
  status: SessionStatus;
  modality: SessionModality;
  scope: SessionScope;
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
}

export interface CreateSessionResponse {
  sessionId: string;
  session: SessionDto;
}

/** API response for POST /v1/scripts */
export interface CreateScriptResponse {
  scriptId: string;
  script: ScriptModel;
  languageHint: LanguageHint;
  pageEstimate: number;
  estimatedReadMinutes?: number;
}

/** API error shape (capability §11) */
export interface ApiErrorBody {
  code: string;
  message: string;
  recoveryHint?: string;
  details?: Record<string, unknown>;
}

/** GET /v1/sessions/:id/feedback — poll for analysis report (stub until worker). */
export type SessionFeedbackStatus = "pending" | "not_available" | "ready";

export interface SessionFeedbackResponse {
  status: SessionFeedbackStatus;
  /** Human-readable status for clients (FR-073). */
  message?: string;
  /** Structured feedback when `status` is `ready`; null while pending or unavailable. */
  report: Record<string, unknown> | null;
}

export * from "./voiceCasting.js";
