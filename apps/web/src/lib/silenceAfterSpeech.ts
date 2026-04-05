/**
 * Detect end of user speech via mic RMS — after speech, sustained silence triggers callback.
 * Uses same MediaStream as MediaRecorder (do not stop tracks here).
 */

export type SilenceAfterSpeechOptions = {
  /** RMS above this counts as speech (0–1 scale, tuned for time-domain data). */
  speechThreshold: number;
  /** Silence duration after speech to fire (ms). */
  silenceMs: number;
  /** Must hear speech at least this long before silence can end the line (ms). */
  minSpeechMs: number;
};

const DEFAULTS: SilenceAfterSpeechOptions = {
  speechThreshold: 0.06,
  silenceMs: 1600,
  minSpeechMs: 400,
};

export function startSilenceAfterSpeech(
  stream: MediaStream,
  onSilence: () => void,
  options: Partial<SilenceAfterSpeechOptions> = {},
): () => void {
  const o = { ...DEFAULTS, ...options };
  let cancelled = false;
  let raf = 0;
  const ctx = new AudioContext();

  const run = () => {
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);

    let hasSpeech = false;
    let speechStartAt: number | null = null;
    let silenceStart: number | null = null;

    const tick = () => {
      if (cancelled) return;
      const data = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      const now = performance.now();

      if (rms > o.speechThreshold) {
        if (!hasSpeech) speechStartAt = now;
        hasSpeech = true;
        silenceStart = null;
      } else if (hasSpeech && speechStartAt != null && now - speechStartAt >= o.minSpeechMs) {
        if (silenceStart == null) silenceStart = now;
        else if (now - silenceStart >= o.silenceMs) {
          onSilence();
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    void ctx.resume().then(() => {
      if (!cancelled) raf = requestAnimationFrame(tick);
    });
  };

  run();

  return () => {
    cancelled = true;
    cancelAnimationFrame(raf);
    void ctx.close();
  };
}
