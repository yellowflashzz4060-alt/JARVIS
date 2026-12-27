import { useEffect, useRef, useState } from "react";
import {
  AudioWaveform,
  Languages,
  Mic,
  MicOff,
  Play,
  Radio,
  Square,
  Upload,
  Volume2,
} from "lucide-react";
import {
  AudioClipRecorder,
  Base64AudioPlayer,
  PcmStreamPlayer,
  blobToBase64,
  float32ToPcm16Base64,
} from "../lib/audio";
import type {
  JarvisSettings,
  TtsModelId,
  VoiceOption,
} from "../types";

interface VoiceStudioViewProps {
  settings: JarvisSettings;
  voices: VoiceOption[];
  apiConfigured: boolean | null;
  onUpdateSettings: (patch: Partial<JarvisSettings>) => void;
  onAudit: (
    category: "voice" | "system",
    action: string,
    status: "allowed" | "error",
    detail: string
  ) => void;
}

type StudioMode = "tts" | "v2s" | "stt" | "live";
type LiveMode = "voice" | "translate" | "transcribe";

const TARGET_LANGUAGES = [
  { code: "ta", label: "Tamil (தமிழ்)" },
  { code: "hi", label: "Hindi (हिन्दी)" },
  { code: "en", label: "English" },
  { code: "te", label: "Telugu" },
  { code: "ml", label: "Malayalam" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "ja", label: "Japanese" },
];

export function VoiceStudioView({
  settings,
  voices,
  apiConfigured,
  onUpdateSettings,
  onAudit,
}: VoiceStudioViewProps) {
  const [mode, setMode] = useState<StudioMode>("v2s");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // TTS state
  const [ttsModel, setTtsModel] = useState<TtsModelId>(settings.ttsModel);
  const [ttsVoice, setTtsVoice] = useState(settings.voiceName);
  const [ttsStyle, setTtsStyle] = useState(settings.speechStyle);
  const [ttsText, setTtsText] = useState(
    `Good day, ${settings.addressName}. All Google voice and speech-to-speech systems are online.`
  );
  const [dualEnabled, setDualEnabled] = useState(false);
  const [speakerAVoice, setSpeakerAVoice] = useState("Puck");
  const [speakerBVoice, setSpeakerBVoice] = useState("Kore");
  const [dualScript, setDualScript] = useState(
    "Alex: Welcome back! <breath> Let's test dual-speaker voice design.\nSam: Sounds crisp, |yeah| switching cleanly between Google voices."
  );
  const [ttsAudio, setTtsAudio] = useState<{ base64: string; mimeType: string } | null>(null);

  // STT state
  const [sttLang, setSttLang] = useState(settings.sttLanguage);
  const [sttTranscript, setSttTranscript] = useState("");
  const [isRecordingStt, setIsRecordingStt] = useState(false);

  // Chained Voice-to-Speech state
  const [isRecordingV2s, setIsRecordingV2s] = useState(false);
  const [v2sResult, setV2sResult] = useState<{
    transcript: string;
    reply: string;
    audio: string;
    mimeType: string;
    timings: { sttMs: number; llmMs: number; ttsMs: number; totalMs: number };
    models: { stt: string; chat: string; tts: string; voice: string };
  } | null>(null);

  // Gemini Live WebSocket state
  const [liveMode, setLiveMode] = useState<LiveMode>("voice");
  const [liveTargetLang, setLiveTargetLang] = useState("ta");
  const [liveMirrorVoice, setLiveMirrorVoice] = useState(true);
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveStatus, setLiveStatus] = useState("Disconnected");
  const [liveInputTranscript, setLiveInputTranscript] = useState("");
  const [liveOutputTranscript, setLiveOutputTranscript] = useState("");
  const [liveInterim, setLiveInterim] = useState("");

  const recorderRef = useRef<AudioClipRecorder | null>(null);
  const playerRef = useRef<Base64AudioPlayer | null>(null);
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveInputCtxRef = useRef<AudioContext | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmPlayerRef = useRef<PcmStreamPlayer | null>(null);

  useEffect(() => {
    playerRef.current = new Base64AudioPlayer();
    pcmPlayerRef.current = new PcmStreamPlayer();
    return () => {
      recorderRef.current?.cancel();
      playerRef.current?.stop();
      stopLiveSession();
      pcmPlayerRef.current?.close();
    };
  }, []);

  function stopLiveSession() {
    if (liveProcessorRef.current) {
      liveProcessorRef.current.disconnect();
      liveProcessorRef.current.onaudioprocess = null;
      liveProcessorRef.current = null;
    }
    if (liveStreamRef.current) {
      liveStreamRef.current.getTracks().forEach((t) => t.stop());
      liveStreamRef.current = null;
    }
    if (liveInputCtxRef.current) {
      liveInputCtxRef.current.close().catch(() => {});
      liveInputCtxRef.current = null;
    }
    if (liveWsRef.current) {
      liveWsRef.current.close();
      liveWsRef.current = null;
    }
    pcmPlayerRef.current?.interrupt();
    setLiveConnected(false);
    setLiveStatus("Disconnected");
  }

  async function startLiveSession() {
    setError("");
    setLiveInputTranscript("");
    setLiveOutputTranscript("");
    setLiveInterim("");
    setLiveStatus("Connecting...");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: settings.micDeviceId
          ? { deviceId: { exact: settings.micDeviceId } }
          : true,
      });
      liveStreamRef.current = stream;

      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const params = new URLSearchParams({
        mode: liveMode,
        voice: settings.liveVoiceName || ttsVoice || "Zephyr",
        targetLang: liveTargetLang,
        responseLang: settings.responseLanguage,
        addressName: settings.addressName,
        mirrorVoice: String(liveMirrorVoice),
      });
      const ws = new WebSocket(`${proto}//${window.location.host}/api/live?${params.toString()}`);
      liveWsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            data?: string;
            text?: string;
            model?: string;
            message?: string;
          };
          if (msg.type === "ready") {
            setLiveConnected(true);
            setLiveStatus(`Live (${msg.model})`);
            onAudit("voice", "live-session", "allowed", `Connected to ${msg.model}`);
          } else if (msg.type === "audio" && msg.data) {
            pcmPlayerRef.current?.playChunk(msg.data);
          } else if (msg.type === "interrupted") {
            pcmPlayerRef.current?.interrupt();
          } else if (msg.type === "interimTranscript" && msg.text) {
            setLiveInterim(msg.text);
          } else if (msg.type === "inputTranscript" && msg.text) {
            setLiveInterim("");
            setLiveInputTranscript((prev) => (prev ? `${prev} ${msg.text}` : msg.text || ""));
          } else if (msg.type === "outputTranscript" && msg.text) {
            setLiveOutputTranscript((prev) => (prev ? `${prev} ${msg.text}` : msg.text || ""));
          } else if (msg.type === "error") {
            setError(msg.message || "Live session error.");
            onAudit("voice", "live-session", "error", msg.message || "Live API error");
          } else if (msg.type === "closed") {
            stopLiveSession();
          }
        } catch {
          // Ignore malformed event
        }
      };

      ws.onerror = () => {
        setError("WebSocket connection to Gemini Live failed.");
        stopLiveSession();
      };

      ws.onclose = () => {
        setLiveConnected(false);
        setLiveStatus("Disconnected");
      };

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      liveInputCtxRef.current = inputCtx;
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      liveProcessorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const pcmBase64 = float32ToPcm16Base64(e.inputBuffer.getChannelData(0));
        ws.send(JSON.stringify({ audio: pcmBase64 }));
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start live microphone session.");
      stopLiveSession();
    }
  }

  async function handleGenerateTts() {
    setError("");
    setBusy(true);
    try {
      let body: Record<string, unknown>;
      if (dualEnabled) {
        const turns = dualScript
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const idx = line.indexOf(":");
            if (idx > 0) {
              return {
                speaker: line.slice(0, idx).trim(),
                text: line.slice(idx + 1).trim(),
              };
            }
            return { speaker: "Alex", text: line };
          });
        body = {
          model: "gemini-3.8-flash-tts",
          dualSpeaker: {
            enabled: true,
            speakerA: "Alex",
            voiceA: speakerAVoice,
            styleA: "Warm, articulate host",
            speakerB: "Sam",
            voiceB: speakerBVoice,
            styleB: "Bright, curious co-host",
            turns,
          },
        };
      } else {
        body = {
          model: ttsModel,
          voice: ttsVoice,
          style: ttsStyle,
          language: settings.responseLanguage,
          speed: settings.speechSpeed,
          text: ttsText,
        };
      }

      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        audio?: string;
        mimeType?: string;
        error?: string;
        model?: string;
      };
      if (!res.ok || !data.audio) {
        throw new Error(data.error || "Speech generation failed.");
      }

      const mime = data.mimeType || "audio/wav";
      setTtsAudio({ base64: data.audio, mimeType: mime });
      onAudit("voice", "tts", "allowed", `Synthesized speech with ${data.model || ttsModel}`);
      await playerRef.current?.play(data.audio, mime);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Speech synthesis failed.";
      setError(msg);
      onAudit("voice", "tts", "error", msg);
    } finally {
      setBusy(false);
    }
  }

  async function runTranscription(base64: string, mimeType: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType,
          sttLanguage: sttLang,
        }),
      });
      const data = (await res.json()) as { transcript?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Transcription failed.");
      setSttTranscript(data.transcript || "(No speech detected)");
      onAudit("voice", "stt", "allowed", "Transcribed audio with gemini-3.5-transcribe");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Transcription failed.";
      setError(msg);
      onAudit("voice", "stt", "error", msg);
    } finally {
      setBusy(false);
    }
  }

  async function toggleSttRecord() {
    if (isRecordingStt) {
      setIsRecordingStt(false);
      const clip = await recorderRef.current?.stop();
      if (clip) {
        await runTranscription(clip.base64, clip.mimeType);
      }
      return;
    }
    setError("");
    try {
      const rec = new AudioClipRecorder();
      recorderRef.current = rec;
      setIsRecordingStt(true);
      await rec.start({
        deviceId: settings.micDeviceId || undefined,
        maxDurationMs: 25000,
        onAutoStop: () => {
          setIsRecordingStt(false);
          rec.stop().then((clip) => {
            if (clip) runTranscription(clip.base64, clip.mimeType);
          });
        },
      });
    } catch (err) {
      setIsRecordingStt(false);
      setError(err instanceof Error ? err.message : "Microphone access denied.");
    }
  }

  async function runVoiceToSpeech(base64: string, mimeType: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/voice-to-speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType,
          sttLanguage: sttLang,
          chatModel: settings.chatModel,
          ttsModel,
          voice: ttsVoice,
          style: ttsStyle,
          responseLanguage: settings.responseLanguage,
          addressName: settings.addressName,
          speed: settings.speechSpeed,
        }),
      });
      const data = (await res.json()) as {
        transcript: string;
        reply: string;
        audio: string;
        mimeType: string;
        timings: { sttMs: number; llmMs: number; ttsMs: number; totalMs: number };
        models: { stt: string; chat: string; tts: string; voice: string };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Voice-to-Speech pipeline failed.");
      setV2sResult(data);
      onAudit(
        "voice",
        "voice-to-speech",
        "allowed",
        `Pipeline completed in ${data.timings.totalMs}ms`
      );
      await playerRef.current?.play(data.audio, data.mimeType || "audio/wav");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Voice-to-Speech failed.";
      setError(msg);
      onAudit("voice", "voice-to-speech", "error", msg);
    } finally {
      setBusy(false);
    }
  }

  async function toggleV2sRecord() {
    if (isRecordingV2s) {
      setIsRecordingV2s(false);
      const clip = await recorderRef.current?.stop();
      if (clip) {
        await runVoiceToSpeech(clip.base64, clip.mimeType);
      }
      return;
    }
    setError("");
    try {
      const rec = new AudioClipRecorder();
      recorderRef.current = rec;
      setIsRecordingV2s(true);
      await rec.start({
        deviceId: settings.micDeviceId || undefined,
        maxDurationMs: 20000,
        onAutoStop: () => {
          setIsRecordingV2s(false);
          rec.stop().then((clip) => {
            if (clip) runVoiceToSpeech(clip.base64, clip.mimeType);
          });
        },
      });
    } catch (err) {
      setIsRecordingV2s(false);
      setError(err instanceof Error ? err.message : "Microphone access denied.");
    }
  }

  async function handleAudioUpload(
    file: File | undefined,
    target: "stt" | "v2s"
  ) {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setError("Audio file must be under 12 MB.");
      return;
    }
    const base64 = await blobToBase64(file);
    const mimeType = file.type || "audio/wav";
    if (target === "stt") {
      await runTranscription(base64, mimeType);
    } else {
      await runVoiceToSpeech(base64, mimeType);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-5">
      <div className="panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1
              className="font-display text-xl font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              Google Voice & Speech-to-Speech Studio
            </h1>
            <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
              Run Gemini 3.5 Transcribe, Gemini 3.8 TTS voices, chained Voice-to-Speech, and real-time Gemini 4 Live audio.
            </p>
          </div>
          {apiConfigured === false && (
            <span className="rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-300">
              Add GEMINI_API_KEY in server secrets
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { id: "v2s" as StudioMode, label: "Voice-to-Speech", icon: AudioWaveform },
            { id: "live" as StudioMode, label: "Gemini Live Real-Time", icon: Radio },
            { id: "tts" as StudioMode, label: "Text-to-Speech", icon: Volume2 },
            { id: "stt" as StudioMode, label: "Speech-to-Text", icon: Mic },
          ].map(({ id, label, icon: Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setError("");
                  setMode(id);
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition"
                style={{
                  backgroundColor: active ? "var(--accent-soft)" : "var(--bg-input)",
                  borderColor: active ? "var(--accent-border)" : "var(--border-subtle)",
                  color: active ? "var(--accent)" : "var(--text-secondary)",
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Chained Voice-to-Speech */}
      {mode === "v2s" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="panel space-y-4 rounded-2xl p-5">
            <div>
              <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                Chained Speech-to-Speech Pipeline
              </h2>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                Audio → Gemini 3.5 Transcribe → {settings.chatModel} → {ttsModel} ({ttsVoice})
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                  Input speech language
                </span>
                <select
                  value={sttLang}
                  onChange={(e) => setSttLang(e.target.value as typeof sttLang)}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="auto">Auto detect</option>
                  <option value="en">English</option>
                  <option value="ta">Tamil</option>
                  <option value="hi">Hindi</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                  Output Google voice
                </span>
                <select
                  value={ttsVoice}
                  onChange={(e) => {
                    setTtsVoice(e.target.value);
                    onUpdateSettings({ voiceName: e.target.value });
                  }}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.display_name || v.id} {v.gender ? `(${v.gender})` : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={toggleV2sRecord}
                disabled={busy}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-slate-950 transition hover:brightness-110 disabled:opacity-50"
                style={{
                  backgroundColor: isRecordingV2s ? "#34d399" : "var(--accent)",
                }}
              >
                {isRecordingV2s ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {isRecordingV2s
                  ? "Stop & Generate Spoken Reply"
                  : busy
                    ? "Processing pipeline..."
                    : "Record Voice-to-Speech"}
              </button>

              <label
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition hover:opacity-90"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload audio
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    handleAudioUpload(e.target.files?.[0], "v2s");
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </section>

          <section className="panel space-y-3 rounded-2xl p-5">
            <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              Pipeline Output
            </h2>
            {!v2sResult ? (
              <p className="py-8 text-sm" style={{ color: "var(--text-muted)" }}>
                Record a short spoken question or upload an audio clip to see the transcript, Gemini reply, synthesized Google audio, and per-stage latency.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="panel-muted rounded-xl p-3">
                  <p className="text-[11px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
                    Heard ({v2sResult.models.stt})
                  </p>
                  <p className="mt-1 text-sm" style={{ color: "var(--text-primary)" }}>
                    {v2sResult.transcript}
                  </p>
                </div>

                <div className="panel-muted rounded-xl p-3">
                  <p className="text-[11px] font-semibold uppercase" style={{ color: "var(--accent)" }}>
                    Spoken reply ({v2sResult.models.tts} · {v2sResult.models.voice})
                  </p>
                  <p className="mt-1 text-sm" style={{ color: "var(--text-primary)" }}>
                    {v2sResult.reply}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        playerRef.current?.play(v2sResult.audio, v2sResult.mimeType || "audio/wav")
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-950"
                      style={{ backgroundColor: "var(--accent)" }}
                    >
                      <Play className="h-3 w-3" />
                      Replay audio
                    </button>
                    <button
                      type="button"
                      onClick={() => playerRef.current?.stop()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
                      style={{
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      <Square className="h-3 w-3" />
                      Stop
                    </button>
                  </div>
                </div>

                <div className="font-mono-num flex flex-wrap gap-3 text-[11px]" style={{ color: "var(--text-muted)" }}>
                  <span>STT {v2sResult.timings.sttMs}ms</span>
                  <span>Chat {v2sResult.timings.llmMs}ms</span>
                  <span>TTS {v2sResult.timings.ttsMs}ms</span>
                  <span style={{ color: "var(--accent)" }}>Total {v2sResult.timings.totalMs}ms</span>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Gemini Live Real-Time Voice / Translation / Transcription */}
      {mode === "live" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="panel space-y-4 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                Real-Time Live API Session
              </h2>
              <span
                className="font-mono-num text-xs font-semibold"
                style={{ color: liveConnected ? "#34d399" : "var(--text-muted)" }}
              >
                {liveStatus}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "voice" as LiveMode, label: "Voice-to-Voice", icon: Radio },
                { id: "translate" as LiveMode, label: "Translate", icon: Languages },
                { id: "transcribe" as LiveMode, label: "Live STT", icon: Mic },
              ].map(({ id, label, icon: Icon }) => {
                const active = liveMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={liveConnected}
                    onClick={() => setLiveMode(id)}
                    className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition disabled:opacity-60"
                    style={{
                      backgroundColor: active ? "var(--accent-soft)" : "var(--bg-input)",
                      borderColor: active ? "var(--accent-border)" : "var(--border-subtle)",
                      color: active ? "var(--accent)" : "var(--text-secondary)",
                    }}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                );
              })}
            </div>

            {liveMode === "translate" && (
              <div className="space-y-3">
                <label className="block text-xs">
                  <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                    Translate spoken audio into
                  </span>
                  <select
                    value={liveTargetLang}
                    disabled={liveConnected}
                    onChange={(e) => setLiveTargetLang(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {TARGET_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
                  <input
                    type="checkbox"
                    checked={liveMirrorVoice}
                    disabled={liveConnected}
                    onChange={(e) => setLiveMirrorVoice(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  Mirror the speaker's natural voice (uses Gemini 4 Live Translate)
                </label>
              </div>
            )}

            {liveMode === "voice" && (
              <label className="block text-xs">
                <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                  Live preset voice (Gemini 4 Live)
                </span>
                <select
                  value={settings.liveVoiceName}
                  disabled={liveConnected}
                  onChange={(e) => onUpdateSettings({ liveVoiceName: e.target.value })}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.display_name || v.id} {v.gender ? `(${v.gender})` : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="pt-1">
              {!liveConnected ? (
                <button
                  type="button"
                  onClick={startLiveSession}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-slate-950 transition hover:brightness-110"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  <Radio className="h-4 w-4" />
                  Start Live Session
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopLiveSession}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-rose-200 transition hover:bg-rose-500/25"
                >
                  <Square className="h-4 w-4 fill-current" />
                  End Live Session
                </button>
              )}
            </div>
          </section>

          <section className="panel space-y-3 rounded-2xl p-5">
            <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              Live Transcript
            </h2>
            <div className="panel-muted min-h-[96px] rounded-xl p-3">
              <p className="text-[11px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
                Your speech
              </p>
              <p className="mt-1 text-sm whitespace-pre-wrap" style={{ color: "var(--text-primary)" }}>
                {liveInputTranscript || liveInterim || "Waiting for microphone audio..."}
              </p>
              {liveInterim && liveInputTranscript && (
                <p className="mt-1 text-xs italic" style={{ color: "var(--text-muted)" }}>
                  {liveInterim}
                </p>
              )}
            </div>
            {liveMode !== "transcribe" && (
              <div className="panel-muted min-h-[96px] rounded-xl p-3">
                <p className="text-[11px] font-semibold uppercase" style={{ color: "var(--accent)" }}>
                  {liveMode === "translate" ? "Translated speech" : "Assistant voice"}
                </p>
                <p className="mt-1 text-sm whitespace-pre-wrap" style={{ color: "var(--text-primary)" }}>
                  {liveOutputTranscript || "Live spoken output will appear here."}
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Text-to-Speech (Single & Dual Speaker Voice Design) */}
      {mode === "tts" && (
        <section className="panel space-y-4 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                Google Text-to-Speech & Voice Design
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                Use Flash-Lite TTS for low-latency voice replies or Flash TTS for vocal tags and dual-speaker dialogue.
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              <input
                type="checkbox"
                checked={dualEnabled}
                onChange={(e) => {
                  setDualEnabled(e.target.checked);
                  if (e.target.checked) setTtsModel("gemini-3.8-flash-tts");
                }}
                className="accent-cyan-400"
              />
              Dual-speaker dialogue
            </label>
          </div>

          {!dualEnabled ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <label className="block text-xs">
                <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                  TTS Model
                </span>
                <select
                  value={ttsModel}
                  onChange={(e) => {
                    const next = e.target.value as TtsModelId;
                    setTtsModel(next);
                    onUpdateSettings({ ttsModel: next });
                  }}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="gemini-3.8-flash-lite-tts">Gemini 3.8 Flash-Lite TTS</option>
                  <option value="gemini-3.8-flash-tts">Gemini 3.8 Flash TTS</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                  Google Voice
                </span>
                <select
                  value={ttsVoice}
                  onChange={(e) => {
                    setTtsVoice(e.target.value);
                    onUpdateSettings({ voiceName: e.target.value });
                  }}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.display_name || v.id} {v.gender ? `(${v.gender})` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                  Delivery style
                </span>
                <input
                  type="text"
                  value={ttsStyle}
                  onChange={(e) => {
                    setTtsStyle(e.target.value);
                    onUpdateSettings({ speechStyle: e.target.value });
                  }}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                  Speaker A (Alex) voice
                </span>
                <select
                  value={speakerAVoice}
                  onChange={(e) => setSpeakerAVoice(e.target.value)}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.display_name || v.id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs">
                <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                  Speaker B (Sam) voice
                </span>
                <select
                  value={speakerBVoice}
                  onChange={(e) => setSpeakerBVoice(e.target.value)}
                  className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.display_name || v.id}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <textarea
            rows={4}
            value={dualEnabled ? dualScript : ttsText}
            onChange={(e) =>
              dualEnabled ? setDualScript(e.target.value) : setTtsText(e.target.value)
            }
            className="w-full rounded-xl border p-3.5 text-sm leading-relaxed outline-none"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleGenerateTts}
              disabled={busy}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-slate-950 transition hover:brightness-110 disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Volume2 className="h-4 w-4" />
              {busy ? "Generating audio..." : "Synthesize & Play"}
            </button>
            {ttsAudio && (
              <>
                <button
                  type="button"
                  onClick={() => playerRef.current?.play(ttsAudio.base64, ttsAudio.mimeType)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium whitespace-nowrap"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <Play className="h-3.5 w-3.5" />
                  Replay
                </button>
                <a
                  href={`data:${ttsAudio.mimeType};base64,${ttsAudio.base64}`}
                  download="jarvis-voice.wav"
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium whitespace-nowrap"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Download WAV
                </a>
              </>
            )}
          </div>
        </section>
      )}

      {/* Speech-to-Text */}
      {mode === "stt" && (
        <section className="panel space-y-4 rounded-2xl p-5">
          <div>
            <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              Speech-to-Text (Gemini 3.5 Transcribe)
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
              Record directly from your microphone or upload audio in English, Tamil, or Hindi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={sttLang}
              onChange={(e) => setSttLang(e.target.value as typeof sttLang)}
              className="rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="auto">Auto detect</option>
              <option value="en">English</option>
              <option value="ta">Tamil</option>
              <option value="hi">Hindi</option>
            </select>

            <button
              type="button"
              onClick={toggleSttRecord}
              disabled={busy}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap text-slate-950 transition hover:brightness-110 disabled:opacity-50"
              style={{
                backgroundColor: isRecordingStt ? "#34d399" : "var(--accent)",
              }}
            >
              {isRecordingStt ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {isRecordingStt ? "Stop & Transcribe" : busy ? "Transcribing..." : "Record Audio"}
            </button>

            <label
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium whitespace-nowrap"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload clip
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  handleAudioUpload(e.target.files?.[0], "stt");
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          <div className="panel-muted min-h-[140px] rounded-xl p-4">
            <p className="text-[11px] font-semibold uppercase" style={{ color: "var(--text-muted)" }}>
              Transcript
            </p>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap" style={{ color: "var(--text-primary)" }}>
              {sttTranscript || "Recorded or uploaded transcripts will appear here."}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
