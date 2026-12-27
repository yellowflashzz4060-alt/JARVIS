// Browser audio capture (in-memory only), WAV playback, and Gemini Live PCM helpers

export interface RecordedClip {
  base64: string;
  mimeType: string;
  durationMs: number;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

export function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64Pcm16ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(len / 2);
  const samples = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return samples;
}

export class PcmStreamPlayer {
  private ctx: AudioContext | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private onLevel?: (level: number) => void;

  constructor(onLevel?: (level: number) => void) {
    this.onLevel = onLevel;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === "closed") {
      this.ctx = new AudioContext({ sampleRate: 24000 });
      this.nextStartTime = this.ctx.currentTime;
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playChunk(base64Pcm: string): void {
    const ctx = this.ensureContext();
    const samples = base64Pcm16ToFloat32(base64Pcm);
    if (samples.length === 0) return;

    // Simple peak RMS estimate for reactor pulse
    if (this.onLevel) {
      let sum = 0;
      for (let i = 0; i < samples.length; i += 8) {
        sum += samples[i] * samples[i];
      }
      const rms = Math.sqrt(sum / Math.max(1, samples.length / 8));
      this.onLevel(Math.min(1, rms * 3.2));
    }

    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.copyToChannel(samples, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + buffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && this.onLevel) {
        this.onLevel(0);
      }
    };
  }

  interrupt(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // Already stopped
      }
    }
    this.activeSources.clear();
    if (this.ctx) {
      this.nextStartTime = this.ctx.currentTime;
    }
    if (this.onLevel) this.onLevel(0);
  }

  close(): void {
    this.interrupt();
    if (this.ctx && this.ctx.state !== "closed") {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}

export class AudioClipRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private startedAt = 0;
  private autoStopTimer: number | null = null;

  async start(options: {
    deviceId?: string;
    maxDurationMs?: number;
    onLevel?: (level: number) => void;
    onAutoStop?: () => void;
  }): Promise<void> {
    this.chunks = [];
    const constraints: MediaStreamConstraints = {
      audio: options.deviceId
        ? { deviceId: { exact: options.deviceId } }
        : true,
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.stream = stream;

    const preferredTypes = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus",
    ];
    const supported = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = supported
      ? new MediaRecorder(stream, { mimeType: supported })
      : new MediaRecorder(stream);

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    this.mediaRecorder = recorder;
    this.startedAt = Date.now();
    recorder.start(100);

    // Live audio level meter
    if (options.onLevel) {
      try {
        this.audioCtx = new AudioContext();
        const source = this.audioCtx.createMediaStreamSource(stream);
        const analyser = this.audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        this.analyser = analyser;
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (!this.analyser) return;
          this.analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / Math.max(1, data.length);
          options.onLevel?.(Math.min(1, avg / 95));
          this.rafId = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        // Level metering is optional
      }
    }

    const cap = options.maxDurationMs ?? 20000;
    this.autoStopTimer = window.setTimeout(() => {
      options.onAutoStop?.();
    }, cap);
  }

  async stop(): Promise<RecordedClip | null> {
    if (this.autoStopTimer !== null) {
      clearTimeout(this.autoStopTimer);
      this.autoStopTimer = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.analyser = null;
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }

    const recorder = this.mediaRecorder;
    const stream = this.stream;
    this.mediaRecorder = null;
    this.stream = null;

    if (!recorder) {
      stream?.getTracks().forEach((t) => t.stop());
      return null;
    }

    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        const mime = recorder.mimeType || "audio/webm";
        resolve(new Blob(this.chunks, { type: mime }));
      };
      if (recorder.state !== "inactive") {
        recorder.stop();
      } else {
        resolve(new Blob(this.chunks, { type: recorder.mimeType || "audio/webm" }));
      }
    });

    stream?.getTracks().forEach((t) => t.stop());
    this.chunks = [];

    if (blob.size < 256) return null;
    const base64 = await blobToBase64(blob);
    return {
      base64,
      mimeType: blob.type || "audio/webm",
      durationMs: Date.now() - this.startedAt,
    };
  }

  cancel(): void {
    if (this.autoStopTimer !== null) {
      clearTimeout(this.autoStopTimer);
      this.autoStopTimer = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore
      }
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.audioCtx?.close().catch(() => {});
    this.audioCtx = null;
    this.analyser = null;
    this.mediaRecorder = null;
    this.stream = null;
    this.chunks = [];
  }
}

export class Base64AudioPlayer {
  private audio: HTMLAudioElement | null = null;
  private onEnded?: () => void;

  play(base64: string, mimeType = "audio/wav", onEnded?: () => void): Promise<void> {
    this.stop();
    this.onEnded = onEnded;
    const url = `data:${mimeType};base64,${base64}`;
    const audio = new Audio(url);
    this.audio = audio;

    audio.onended = () => {
      if (this.audio === audio) {
        this.audio = null;
        this.onEnded?.();
      }
    };
    audio.onerror = () => {
      if (this.audio === audio) {
        this.audio = null;
        this.onEnded?.();
      }
    };
    return audio.play();
  }

  stop(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
      this.audio = null;
    }
  }
}
