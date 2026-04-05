/**
 * Partner line audio:
 * 1) `/v1/tts` MP3 first — starts reliably after navigation (autoplay-friendly vs Web Speech).
 * 2) Web Speech fallback with `voiceCtx` (character voices) when MP3 fails or is blocked.
 *
 * Server MP3 is single-voice; distinct character voices apply in the Web Speech fallback path.
 */

import type { VoiceCastingCategory } from "@promptly/types";
import { pickVoiceForCategory, rateForVoiceCategory } from "@promptly/types";
import { getBearerTokenForApi } from "../authStorage";

let activeAudio: HTMLAudioElement | null = null;
let activeBlobUrl: string | null = null;

/** Call when rehearsal shell is ready (after session load). Helps Web Speech if MP3 fails. */
export function primeRehearsalAudio(): void {
  if (typeof window === "undefined") return;
  try {
    const s = window.speechSynthesis;
    if (s) {
      s.resume();
      void s.getVoices();
      void s.getVoices();
    }
  } catch {
    /* ignore */
  }
}

/** Stop MP3 and/or speech synthesis (e.g. line change, skip, pause). */
export function stopPartnerPlayback(): void {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.removeAttribute("src");
    try {
      activeAudio.load();
    } catch {
      /* ignore */
    }
    activeAudio = null;
  }
  if (activeBlobUrl) {
    URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = null;
  }
}

export function isBenignSpeechSynthesisError(code: string | undefined): boolean {
  return code === "canceled" || code === "interrupted";
}

export type RehearsalUtteranceHandlers = {
  /** Natural completion (advance partner line). */
  onEnd?: () => void;
  onError?: () => void;
  /**
   * Utterance was canceled (stopPartnerPlayback, line change, "Again" replay).
   * Must not advance rehearsal — only unblock async callers.
   */
  onCanceled?: () => void;
};

function attachUtteranceHandlers(
  u: SpeechSynthesisUtterance,
  handlers: RehearsalUtteranceHandlers,
): void {
  let finished = false;
  u.onend = () => {
    if (finished) return;
    finished = true;
    handlers.onEnd?.();
  };
  u.onerror = (ev) => {
    const err = ev as SpeechSynthesisErrorEvent;
    if (isBenignSpeechSynthesisError(err.error)) {
      if (finished) return;
      finished = true;
      if (handlers.onCanceled) handlers.onCanceled();
      else handlers.onEnd?.();
      return;
    }
    if (finished) return;
    finished = true;
    handlers.onError?.();
  };
}

export type PartnerVoiceContext = {
  category: VoiceCastingCategory | undefined;
  characterId: string;
};

function pickEnglishVoice(ctx: PartnerVoiceContext | undefined): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return undefined;
  if (!ctx) {
    return voices.find((v) => v.lang.toLowerCase().startsWith("en")) ?? voices[0];
  }
  return pickVoiceForCategory(ctx.category, ctx.characterId, voices) as SpeechSynthesisVoice | undefined;
}

/** Some engines populate `getVoices()` asynchronously (Chrome/Safari). */
function waitForSpeechVoices(maxMs = 2500): Promise<void> {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    return Promise.resolve();
  }
  const s = window.speechSynthesis;
  if (s.getVoices().length > 0) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => resolve();
    const t = window.setTimeout(done, maxMs);
    s.addEventListener(
      "voiceschanged",
      () => {
        window.clearTimeout(t);
        done();
      },
      { once: true },
    );
  });
}

/** Web Speech fallback. */
export function speakRehearsalUtteranceSync(
  text: string,
  rate: number,
  handlers: RehearsalUtteranceHandlers,
  voiceCtx?: PartnerVoiceContext,
): void {
  const trimmed = text.trim();
  if (!trimmed) {
    queueMicrotask(() => handlers.onEnd?.());
    return;
  }
  if (typeof window === "undefined" || !window.speechSynthesis) {
    handlers.onError?.();
    return;
  }

  const s = window.speechSynthesis;
  void s.getVoices();
  void s.getVoices();
  try {
    if (s.paused) s.resume();
  } catch {
    /* ignore */
  }
  s.cancel();

  const u = new SpeechSynthesisUtterance(trimmed);
  const cat = voiceCtx?.category;
  u.rate = rate * rateForVoiceCategory(cat);
  u.lang = "en-US";
  const en = pickEnglishVoice(voiceCtx);
  if (en) u.voice = en;
  attachUtteranceHandlers(u, handlers);
  try {
    s.speak(u);
  } catch {
    handlers.onError?.();
  }
}

type SpeechOutcome = "completed" | "canceled";

function runWebSpeechUtterance(
  trimmed: string,
  rate: number,
  handlers: RehearsalUtteranceHandlers,
  voiceCtx: PartnerVoiceContext | undefined,
): Promise<SpeechOutcome> {
  return new Promise<SpeechOutcome>((resolve, reject) => {
    const maxMs = 60_000;
    const timeout = window.setTimeout(() => reject(new Error("speech_synthesis_timeout")), maxMs);
    const done = () => {
      window.clearTimeout(timeout);
    };
    speakRehearsalUtteranceSync(trimmed, rate, {
      onEnd: () => {
        done();
        handlers.onEnd?.();
        resolve("completed");
      },
      onCanceled: () => {
        done();
        resolve("canceled");
      },
      onError: () => {
        done();
        handlers.onError?.();
        reject(new Error("speech synthesis failed"));
      },
    }, voiceCtx);
  });
}

/**
 * Fetch MP3, play with HTMLAudioElement, else Web Speech.
 * Stops any prior partner playback before starting.
 */
export function playPartnerLineWithApiFallback(
  text: string,
  rate: number,
  handlers: RehearsalUtteranceHandlers,
  voiceCtx?: PartnerVoiceContext,
): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) {
    handlers.onEnd?.();
    return Promise.resolve();
  }

  stopPartnerPlayback();

  return (async () => {
    const canSpeech =
      typeof window !== "undefined" && !!window.speechSynthesis;

    async function playMp3(): Promise<boolean> {
      try {
        const res = await fetch(`/v1/tts?text=${encodeURIComponent(trimmed)}`, {
          headers: { Authorization: `Bearer ${getBearerTokenForApi()}` },
        });
        if (!res.ok) return false;
        const blob = await res.blob();
        if (blob.size < 32) return false;
        const blobUrl = URL.createObjectURL(blob);
        activeBlobUrl = blobUrl;
        const audio = new Audio(blobUrl);
        try {
          audio.setAttribute("playsinline", "");
        } catch {
          /* ignore */
        }
        audio.volume = 1;
        activeAudio = audio;
        await new Promise<void>((resolve, reject) => {
          audio.onended = () => {
            stopPartnerPlayback();
            resolve();
          };
          audio.onerror = () => {
            stopPartnerPlayback();
            reject(new Error("audio playback error"));
          };
          void audio.play().catch(reject);
        });
        handlers.onEnd?.();
        return true;
      } catch {
        stopPartnerPlayback();
        return false;
      }
    }

    async function tryWebSpeech(): Promise<SpeechOutcome | null> {
      if (!canSpeech) return null;
      await waitForSpeechVoices();
      return runWebSpeechUtterance(trimmed, rate, handlers, voiceCtx);
    }

    // MP3 first: autoplay works far more reliably than Web Speech for automatic partner lines.
    if (await playMp3()) return;

    if (!canSpeech) {
      handlers.onError?.();
      return;
    }

    try {
      const outcome = await tryWebSpeech();
      if (outcome === "completed") return;
      return;
    } catch {
      stopPartnerPlayback();
      handlers.onError?.();
    }
  })();
}
