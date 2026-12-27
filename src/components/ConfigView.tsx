import { useEffect, useState } from "react";
import { Cpu, Lock, RefreshCw } from "lucide-react";
import { LOCAL_PRESETS, fetchLocalModels } from "../lib/localAi";
import { hashPin } from "../lib/storage";
import type {
  AccentColor,
  AiProvider,
  AppTheme,
  ChatModelId,
  ClockFormat,
  JarvisSettings,
  LocalConnectionMode,
  LocalPreset,
  ResponseLanguage,
  SttLanguage,
  TtsModelId,
  VoiceOption,
} from "../types";

interface ConfigViewProps {
  settings: JarvisSettings;
  voices: VoiceOption[];
  onUpdateSettings: (patch: Partial<JarvisSettings>) => void;
  onLockNow: () => void;
}

const ACCENTS: Array<{ id: AccentColor; label: string; swatch: string }> = [
  { id: "cyan", label: "Cyan", swatch: "#38d9f5" },
  { id: "emerald", label: "Emerald", swatch: "#34d399" },
  { id: "amber", label: "Amber", swatch: "#f59e0b" },
  { id: "indigo", label: "Indigo", swatch: "#818cf8" },
];

export function ConfigView({
  settings,
  voices,
  onUpdateSettings,
  onLockNow,
}: ConfigViewProps) {
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [newPin, setNewPin] = useState("");
  const [pinNotice, setPinNotice] = useState("");
  const [localModels, setLocalModels] = useState<string[]>([]);
  const [localStatus, setLocalStatus] = useState("");
  const [localError, setLocalError] = useState("");
  const [testingLocal, setTestingLocal] = useState(false);

  async function handleTestLocal() {
    setTestingLocal(true);
    setLocalError("");
    setLocalStatus("");
    try {
      const found = await fetchLocalModels(
        settings.localBaseUrl,
        settings.localConnectionMode
      );
      setLocalModels(found);
      if (found.length > 0) {
        setLocalStatus(`Connected · Found ${found.length} local model(s).`);
        if (!found.includes(settings.localModel)) {
          onUpdateSettings({ localModel: found[0] });
        }
      } else {
        setLocalStatus("Connected, but no models were returned. Enter a model name manually.");
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Could not connect to local AI server."
      );
    } finally {
      setTestingLocal(false);
    }
  }

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((list) => setMics(list.filter((d) => d.kind === "audioinput")))
      .catch(() => {});
  }, []);

  async function handleSavePin() {
    if (newPin.trim().length < 4) {
      setPinNotice("Enter at least 4 characters for the session lock PIN.");
      return;
    }
    const digest = await hashPin(newPin.trim());
    onUpdateSettings({ pinEnabled: true, pinHash: digest });
    setNewPin("");
    setPinNotice("Local session lock enabled.");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Identity & Appearance */}
        <section className="panel space-y-4 rounded-2xl p-5">
          <h1 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            Appearance & Identity
          </h1>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Ready greeting
              </span>
              <input
                type="text"
                value={settings.greeting}
                onChange={(e) => onUpdateSettings({ greeting: e.target.value })}
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Address name
              </span>
              <input
                type="text"
                value={settings.addressName}
                onChange={(e) => onUpdateSettings({ addressName: e.target.value })}
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Theme
              </span>
              <select
                value={settings.theme}
                onChange={(e) => onUpdateSettings({ theme: e.target.value as AppTheme })}
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="jarvis">JARVIS Blue-Glass</option>
                <option value="dark">Dark Slate</option>
                <option value="light">Light Clean</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                IST Clock format
              </span>
              <select
                value={settings.clockFormat}
                onChange={(e) => onUpdateSettings({ clockFormat: e.target.value as ClockFormat })}
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="12h">12-hour (AM/PM)</option>
                <option value="24h">24-hour</option>
              </select>
            </label>
          </div>

          <div>
            <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              Accent color
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {ACCENTS.map((a) => {
                const active = settings.accent === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onUpdateSettings({ accent: a.id })}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium"
                    style={{
                      backgroundColor: active ? "var(--accent-soft)" : "var(--bg-input)",
                      borderColor: active ? "var(--accent-border)" : "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: a.swatch }}
                    />
                    {a.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Display brightness
              </span>
              <span className="font-mono-num" style={{ color: "var(--text-primary)" }}>
                {settings.brightness}%
              </span>
            </div>
            <input
              type="range"
              min={75}
              max={115}
              value={settings.brightness}
              onChange={(e) => onUpdateSettings({ brightness: Number(e.target.value) })}
              className="mt-2 w-full accent-cyan-400"
            />
          </label>
        </section>

        {/* Google Models, Language & Voice */}
        <section className="panel space-y-4 rounded-2xl p-5">
          <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            Google Models & Voice
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Chat model
              </span>
              <select
                value={settings.chatModel}
                onChange={(e) => onUpdateSettings({ chatModel: e.target.value as ChatModelId })}
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="gemini-helium">Gemini Helium (Default)</option>
                <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                TTS voice engine
              </span>
              <select
                value={settings.ttsModel}
                onChange={(e) => onUpdateSettings({ ttsModel: e.target.value as TtsModelId })}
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
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Default Google voice
              </span>
              <select
                value={settings.voiceName}
                onChange={(e) => onUpdateSettings({ voiceName: e.target.value })}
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
                Live API voice
              </span>
              <select
                value={settings.liveVoiceName}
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
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Response language
              </span>
              <select
                value={settings.responseLanguage}
                onChange={(e) =>
                  onUpdateSettings({ responseLanguage: e.target.value as ResponseLanguage })
                }
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="en">English (Indian)</option>
                <option value="ta">Tamil</option>
                <option value="thanglish">Thanglish</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Speech recognition language
              </span>
              <select
                value={settings.sttLanguage}
                onChange={(e) => onUpdateSettings({ sttLanguage: e.target.value as SttLanguage })}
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
          </div>

          <label className="block text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Speech pace
              </span>
              <span className="font-mono-num" style={{ color: "var(--text-primary)" }}>
                {settings.speechSpeed.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={settings.speechSpeed}
              onChange={(e) => onUpdateSettings({ speechSpeed: Number(e.target.value) })}
              className="mt-2 w-full accent-cyan-400"
            />
          </label>

          <label className="block text-xs">
            <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
              Microphone device
            </span>
            <select
              value={settings.micDeviceId}
              onChange={(e) => onUpdateSettings({ micDeviceId: e.target.value })}
              className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="">System default microphone</option>
              {mics.map((m, idx) => (
                <option key={m.deviceId || idx} value={m.deviceId}>
                  {m.label || `Microphone ${idx + 1}`}
                </option>
              ))}
            </select>
          </label>
        </section>
      </div>

      {/* AI Provider & Local AI Models */}
      <section className="panel space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display flex items-center gap-2 text-base font-bold" style={{ color: "var(--text-primary)" }}>
              <Cpu className="h-4 w-4" style={{ color: "var(--accent)" }} />
              AI Engine: Gemini API & Local Models
            </h2>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              Run cloud replies with Google Gemini, connect your own local AI server (Ollama, LM Studio, OpenJarvis, llama.cpp), or use Auto Hybrid fallback.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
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
                  onClick={() => onUpdateSettings({ aiProvider: p.id })}
                  className="cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--bg-input)",
                    borderColor: active ? "var(--accent-border)" : "var(--border-subtle)",
                    color: active ? "var(--accent)" : "var(--text-secondary)",
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(Object.keys(LOCAL_PRESETS) as LocalPreset[]).map((presetKey) => {
            const preset = LOCAL_PRESETS[presetKey];
            const active = settings.localPreset === presetKey;
            return (
              <button
                key={presetKey}
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    localPreset: presetKey,
                    localBaseUrl: preset.baseUrl,
                    ...(preset.defaultModel ? { localModel: preset.defaultModel } : {}),
                  })
                }
                className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap"
                style={{
                  backgroundColor: active ? "var(--accent-soft)" : "var(--bg-input)",
                  borderColor: active ? "var(--accent-border)" : "var(--border-subtle)",
                  color: active ? "var(--accent)" : "var(--text-secondary)",
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
          <label className="block text-xs">
            <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
              Local OpenAI-compatible Endpoint URL
            </span>
            <input
              type="url"
              value={settings.localBaseUrl}
              onChange={(e) =>
                onUpdateSettings({ localBaseUrl: e.target.value, localPreset: "custom" })
              }
              placeholder="http://localhost:11434/v1"
              className="font-mono-num mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </label>

          <label className="block text-xs">
            <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
              Local Model Name
            </span>
            {localModels.length > 0 ? (
              <select
                value={settings.localModel}
                onChange={(e) => onUpdateSettings({ localModel: e.target.value })}
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                {localModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={settings.localModel}
                onChange={(e) => onUpdateSettings({ localModel: e.target.value })}
                placeholder="e.g. llama3.2, qwen3.5:2b"
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            )}
          </label>

          <div className="flex items-end">
            <button
              type="button"
              disabled={testingLocal}
              onClick={handleTestLocal}
              className="inline-flex h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap text-slate-950 transition hover:brightness-110 disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${testingLocal ? "animate-spin" : ""}`} />
              {testingLocal ? "Checking..." : "Test & Load"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
              <span>Route:</span>
              <select
                value={settings.localConnectionMode}
                onChange={(e) =>
                  onUpdateSettings({
                    localConnectionMode: e.target.value as LocalConnectionMode,
                  })
                }
                className="rounded-lg border px-2 py-1 text-xs outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="browser">Browser direct (CORS)</option>
                <option value="server">Server proxy</option>
              </select>
            </label>

            <label className="flex cursor-pointer items-center gap-2" style={{ color: "var(--text-secondary)" }}>
              <input
                type="checkbox"
                checked={settings.localBrowserSpeechFallback}
                onChange={(e) =>
                  onUpdateSettings({ localBrowserSpeechFallback: e.target.checked })
                }
                className="accent-cyan-400"
              />
              Use browser speech fallback when Google TTS is unavailable
            </label>
          </div>
          <span style={{ color: "var(--text-muted)" }}>
            {LOCAL_PRESETS[settings.localPreset]?.hint}
          </span>
        </div>

        {localStatus && (
          <p className="text-xs font-medium text-emerald-400">{localStatus}</p>
        )}
        {localError && (
          <p className="text-xs font-medium text-rose-400">{localError}</p>
        )}
      </section>

      {/* Local Session Lock */}
      <section className="panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="max-w-lg">
          <h2 className="font-display flex items-center gap-2 text-base font-bold" style={{ color: "var(--text-primary)" }}>
            <Lock className="h-4 w-4" style={{ color: "var(--accent)" }} />
            Local Session Lock
          </h2>
          <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
            Optional SHA-256 hashed local PIN to lock this browser session. No server credentials are stored in this panel.
          </p>
          {pinNotice && (
            <p className="mt-2 text-xs font-medium" style={{ color: "var(--accent)" }}>
              {pinNotice}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="password"
            placeholder="New PIN (4+ chars)"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            className="w-44 rounded-xl border px-3 py-2 text-sm outline-none"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
          <button
            type="button"
            onClick={handleSavePin}
            className="cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-950"
            style={{ backgroundColor: "var(--accent)" }}
          >
            {settings.pinEnabled ? "Change PIN" : "Enable Lock"}
          </button>
          {settings.pinEnabled && (
            <>
              <button
                type="button"
                onClick={onLockNow}
                className="cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium"
                style={{
                  borderColor: "var(--accent-border)",
                  color: "var(--accent)",
                }}
              >
                Lock Now
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({ pinEnabled: false, pinHash: "" });
                  setPinNotice("Local session lock disabled.");
                }}
                className="cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-muted)",
                }}
              >
                Disable
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
