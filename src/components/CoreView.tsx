import { useEffect, useRef } from "react";
import {
  AudioWaveform,
  Mic,
  MicOff,
  Play,
  Radio,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  AiProvider,
  AssistantState,
  ChatMessage,
  JarvisSettings,
} from "../types";
import { ReactorCore } from "./ReactorCore";

interface CoreViewProps {
  assistantState: AssistantState;
  statusDetail: string;
  audioLevel: number;
  settings: JarvisSettings;
  apiConfigured: boolean | null;
  messages: ChatMessage[];
  inputValue: string;
  auditCount: number;
  isRecording: boolean;
  isVoiceToSpeechBusy: boolean;
  isSpeakingAudio: boolean;
  isLiveActive: boolean;
  liveInterimText: string;
  onInputChange: (val: string) => void;
  onSend: () => void;
  onToggleMic: () => void;
  onVoiceToSpeech: () => void;
  onToggleLive: () => void;
  onToggleSpeak: () => void;
  onStopAudio: () => void;
  onPlayMessageAudio: (msg: ChatMessage) => void;
  onClearChat: () => void;
  onOpenVoiceStudio: () => void;
  onSwitchProvider: (provider: AiProvider) => void;
}

const STATE_LABEL: Record<AssistantState, string> = {
  ready: "Ready",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  error: "Attention",
};

const STATE_HEADLINE: Record<AssistantState, (greeting: string) => string> = {
  ready: (g) => g || "Voice link ready.",
  listening: () => "Listening to your command...",
  thinking: () => "Processing your request...",
  speaking: () => "Speaking response...",
  error: () => "Action needed.",
};

const STATE_SUBTITLE: Record<AssistantState, string> = {
  ready:
    "Press Mic to transcribe speech, Speech-to-Speech for a spoken reply, or type any command below.",
  listening:
    "Speak clearly in English, Tamil, or Hindi. Tap Mic again when finished (20-second limit).",
  thinking:
    "Routing your request through Google Gemini with approval-gated memory and IST clock context.",
  speaking:
    "Playing synthesized Google voice audio. Start typing or press Stop to interrupt playback.",
  error:
    "Check the latest conversation notice below for details and retry.",
};

const STATE_COLOR: Record<AssistantState, string> = {
  ready: "var(--accent)",
  listening: "#34d399",
  thinking: "#f59e0b",
  speaking: "#818cf8",
  error: "#f87171",
};

const MODEL_LABELS: Record<string, string> = {
  "gemini-helium": "Gemini Helium",
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
};

const LANG_SHORT: Record<string, string> = {
  en: "Indian EN",
  ta: "Tamil",
  thanglish: "Thanglish",
};

const QUICK_COMMANDS = [
  { label: "Time (IST)", cmd: "/time" },
  { label: "Daily briefing", cmd: "/briefing" },
  { label: "Recall memory", cmd: "/recall-memory" },
  { label: "Commands", cmd: "/help" },
];

export function CoreView({
  assistantState,
  statusDetail,
  audioLevel,
  settings,
  apiConfigured,
  messages,
  inputValue,
  auditCount,
  isRecording,
  isVoiceToSpeechBusy,
  isSpeakingAudio,
  isLiveActive,
  liveInterimText,
  onInputChange,
  onSend,
  onToggleMic,
  onVoiceToSpeech,
  onToggleLive,
  onToggleSpeak,
  onStopAudio,
  onPlayMessageAudio,
  onClearChat,
  onOpenVoiceStudio,
  onSwitchProvider,
}: CoreViewProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, assistantState]);

  const modelDisplay =
    settings.aiProvider === "local"
      ? `Local · ${settings.localModel || "Unset"}`
      : settings.aiProvider === "auto"
        ? `Auto (${MODEL_LABELS[settings.chatModel] || settings.chatModel})`
        : MODEL_LABELS[settings.chatModel] || settings.chatModel;
  const voiceDisplay = `${settings.voiceName} · ${LANG_SHORT[settings.responseLanguage] || "EN"}`;
  const stateLabel = STATE_LABEL[assistantState];
  const stateColor = STATE_COLOR[assistantState];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-5">
      {/* Top Row: Hero + System Summary (clean grid, zero reactor overlap) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
        {/* Hero Card */}
        <section className="panel flex flex-col justify-between overflow-hidden rounded-2xl">
          <div className="grid grid-cols-1 items-center gap-5 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className="text-xs font-semibold tracking-wider uppercase"
                  style={{ color: stateColor }}
                >
                  Assistant · {stateLabel}
                </span>
                {apiConfigured === false && (
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                    Server key missing
                  </span>
                )}
              </div>

              <h1
                className="font-display mt-2 text-2xl font-bold tracking-tight sm:text-3xl"
                style={{ color: "var(--text-primary)" }}
              >
                {STATE_HEADLINE[assistantState](settings.greeting)}
              </h1>

              <p
                className="mt-2 max-w-xl text-sm leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {statusDetail || STATE_SUBTITLE[assistantState]}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleLive}
                  disabled={isRecording || isVoiceToSpeechBusy}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{
                    backgroundColor: isLiveActive ? "#f43f5e" : "var(--accent)",
                    color: isLiveActive ? "#ffffff" : "#020617",
                  }}
                >
                  {isLiveActive ? (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Radio className="h-3.5 w-3.5" />
                  )}
                  {isLiveActive ? "End Live Voice" : "Start Live Voice"}
                </button>
                <button
                  type="button"
                  onClick={onVoiceToSpeech}
                  disabled={isLiveActive || isVoiceToSpeechBusy || assistantState === "thinking"}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium whitespace-nowrap transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    backgroundColor: isRecording ? "rgba(52, 211, 153, 0.16)" : "var(--bg-input)",
                    borderColor: isRecording ? "rgba(52, 211, 153, 0.45)" : "var(--border-subtle)",
                    color: isRecording ? "#34d399" : "var(--text-secondary)",
                  }}
                >
                  <AudioWaveform className="h-3.5 w-3.5" />
                  {isRecording ? "Stop & Reply" : "Push-to-Talk"}
                </button>
                <button
                  type="button"
                  onClick={onOpenVoiceStudio}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium whitespace-nowrap transition hover:opacity-90"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Voice Studio
                </button>
              </div>
              {isLiveActive && liveInterimText && (
                <p
                  className="mt-3 rounded-lg border px-3 py-1.5 text-xs italic"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--accent-border)",
                    color: "var(--text-primary)",
                  }}
                >
                  {liveInterimText}
                </p>
              )}
            </div>

            {/* Dedicated non-overlapping slot for the animated orbital Reactor */}
            <div className="flex items-center justify-center md:pr-2">
              <ReactorCore
                state={assistantState}
                size="lg"
                audioLevel={audioLevel}
              />
            </div>
          </div>

          <div
            className="grid grid-cols-3 border-t text-xs"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-surface-muted)",
            }}
          >
            <div className="px-4 py-3 sm:px-5">
              <span style={{ color: "var(--text-muted)" }}>Protocol</span>
              <p
                className="font-mono-num mt-0.5 font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Local First
              </p>
            </div>
            <div
              className="border-x px-4 py-3 sm:px-5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <span style={{ color: "var(--text-muted)" }}>Approvals</span>
              <p
                className="font-mono-num mt-0.5 font-semibold"
                style={{ color: "#34d399" }}
              >
                Enforced
              </p>
            </div>
            <div className="px-4 py-3 sm:px-5">
              <span style={{ color: "var(--text-muted)" }}>Session</span>
              <p
                className="font-mono-num mt-0.5 font-semibold"
                style={{ color: stateColor }}
              >
                {stateLabel}
              </p>
            </div>
          </div>
        </section>

        {/* Right Telemetry Summary — generous widths, zero truncation */}
        <section className="panel flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <h2
              className="font-display text-sm font-semibold tracking-wide uppercase"
              style={{ color: "var(--text-secondary)" }}
            >
              System Overview
            </h2>
            <span
              className="text-xs font-medium"
              style={{ color: stateColor }}
            >
              {settings.aiProvider === "local"
                ? "Local AI Mode"
                : apiConfigured
                  ? "Gemini Connected"
                  : apiConfigured === false
                    ? "Key Missing"
                    : "Checking"}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {([
              { id: "gemini", label: "Gemini API" },
              { id: "local", label: "Local AI" },
              { id: "auto", label: "Auto Hybrid" },
            ] as Array<{ id: AiProvider; label: string }>).map((p) => {
              const active = settings.aiProvider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSwitchProvider(p.id)}
                  className="cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--bg-input)",
                    borderColor: active ? "var(--accent-border)" : "var(--border-subtle)",
                    color: active ? "var(--accent)" : "var(--text-muted)",
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div
            className="mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-xl border sm:grid-cols-2"
            style={{
              backgroundColor: "var(--border-subtle)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div
              className="flex flex-col justify-center gap-1 p-3.5"
              style={{ backgroundColor: "var(--bg-surface-muted)" }}
            >
              <span
                className="text-[11px] font-medium tracking-wider uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Chat Model
              </span>
              <span
                className="text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                {modelDisplay}
              </span>
            </div>

            <div
              className="flex flex-col justify-center gap-1 p-3.5"
              style={{ backgroundColor: "var(--bg-surface-muted)" }}
            >
              <span
                className="text-[11px] font-medium tracking-wider uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Voice & Accent
              </span>
              <span
                className="text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                {voiceDisplay}
              </span>
            </div>

            <div
              className="flex flex-col justify-center gap-1 p-3.5"
              style={{ backgroundColor: "var(--bg-surface-muted)" }}
            >
              <span
                className="text-[11px] font-medium tracking-wider uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                Audit Events
              </span>
              <span
                className="font-mono-num text-sm font-semibold"
                style={{ color: "var(--accent)" }}
              >
                {auditCount}
              </span>
            </div>

            <div
              className="flex flex-col justify-center gap-1 p-3.5"
              style={{ backgroundColor: "var(--bg-surface-muted)" }}
            >
              <span
                className="text-[11px] font-medium tracking-wider uppercase"
                style={{ color: "var(--text-muted)" }}
              >
                TTS Engine
              </span>
              <span
                className="text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                {settings.ttsModel === "gemini-3.8-flash-tts"
                  ? "Flash TTS"
                  : "Flash-Lite TTS"}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {QUICK_COMMANDS.map((item) => (
              <button
                key={item.cmd}
                type="button"
                onClick={() => onInputChange(item.cmd)}
                className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition hover:opacity-90"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Conversation Transcript */}
      <section className="panel flex min-h-[280px] flex-1 flex-col overflow-hidden rounded-2xl">
        <div
          className="flex items-center justify-between gap-2 border-b px-5 py-3"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <h2
            className="font-display text-xs font-semibold tracking-wider uppercase"
            style={{ color: "var(--text-secondary)" }}
          >
            Conversation
          </h2>
          <div className="flex items-center gap-2">
            {isSpeakingAudio && (
              <button
                type="button"
                onClick={onStopAudio}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-rose-300 transition hover:bg-rose-500/25"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop audio
              </button>
            )}
            <button
              type="button"
              onClick={onClearChat}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition hover:opacity-90"
              style={{ color: "var(--text-muted)" }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5"
        >
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? "justify-end" : "justify-start"}`}
              >
                {!isUser && (
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                    style={{
                      backgroundColor: msg.error
                        ? "rgba(248,113,113,0.16)"
                        : "var(--accent-soft)",
                      color: msg.error ? "#f87171" : "var(--accent)",
                    }}
                  >
                    J
                  </div>
                )}

                <div
                  className="max-w-[85%] rounded-2xl border px-4 py-2.5 sm:max-w-[76%]"
                  style={{
                    backgroundColor: isUser
                      ? "var(--accent-soft)"
                      : msg.error
                        ? "rgba(248, 113, 113, 0.08)"
                        : "var(--bg-surface-muted)",
                    borderColor: isUser
                      ? "var(--accent-border)"
                      : msg.error
                        ? "rgba(248, 113, 113, 0.3)"
                        : "var(--border-subtle)",
                  }}
                >
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <span
                      className="text-[11px] font-semibold tracking-wide uppercase"
                      style={{
                        color: msg.error
                          ? "#f87171"
                          : isUser
                            ? "var(--accent)"
                            : "var(--text-muted)",
                      }}
                    >
                      {msg.senderLabel}
                    </span>
                    <span
                      className="font-mono-num text-[10px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {msg.timestamp}
                    </span>
                  </div>
                  <p
                    className="text-sm leading-relaxed whitespace-pre-wrap"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {msg.text}
                  </p>
                  {msg.role === "assistant" && !msg.error && (
                    <div className="mt-2 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onPlayMessageAudio(msg)}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium whitespace-nowrap transition hover:opacity-80"
                        style={{ color: "var(--accent)" }}
                      >
                        <Play className="h-3 w-3" />
                        {msg.audioBase64 ? "Replay voice" : "Speak reply"}
                      </button>
                      {msg.model && (
                        <span
                          className="font-mono-num text-[10px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {msg.model}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Command Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSend();
          }}
          className="flex flex-wrap items-center gap-2 border-t p-3 sm:flex-nowrap sm:px-4"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-muted)",
          }}
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder="Enter a command or ask JARVIS anything..."
            className="min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleMic}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold whitespace-nowrap transition"
              style={{
                backgroundColor: isRecording
                  ? "rgba(52, 211, 153, 0.2)"
                  : "var(--bg-input)",
                borderColor: isRecording
                  ? "rgba(52, 211, 153, 0.55)"
                  : "var(--border-subtle)",
                color: isRecording ? "#34d399" : "var(--text-primary)",
              }}
              title={isRecording ? "Stop recording & transcribe" : "Record voice to text"}
            >
              {isRecording ? (
                <MicOff className="h-3.5 w-3.5" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
              {isRecording ? "Stop" : "Mic"}
            </button>

            <button
              type="button"
              onClick={onToggleSpeak}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold whitespace-nowrap transition"
              style={{
                backgroundColor: settings.speakEnabled
                  ? "var(--accent-soft)"
                  : "var(--bg-input)",
                borderColor: settings.speakEnabled
                  ? "var(--accent-border)"
                  : "var(--border-subtle)",
                color: settings.speakEnabled
                  ? "var(--accent)"
                  : "var(--text-muted)",
              }}
              title="Toggle automatic Google voice replies"
            >
              {settings.speakEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              {settings.speakEnabled ? "Speak On" : "Muted"}
            </button>

            <button
              type="submit"
              disabled={!inputValue.trim() || assistantState === "thinking"}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
