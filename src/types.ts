export type NavTab = "core" | "voice" | "actions" | "system" | "config";

export type AssistantState =
  | "ready"
  | "listening"
  | "thinking"
  | "speaking"
  | "error";

export type AppTheme = "jarvis" | "dark" | "light";
export type AccentColor = "cyan" | "emerald" | "amber" | "indigo";
export type ResponseLanguage = "en" | "ta" | "thanglish";
export type SttLanguage = "en" | "ta" | "hi" | "auto";
export type ClockFormat = "12h" | "24h";

export type ChatModelId = "gemini-helium" | "gemini-3.5-flash-lite";
export type TtsModelId = "gemini-3.8-flash-lite-tts" | "gemini-3.8-flash-tts";
export type AiProvider = "gemini" | "local" | "auto";
export type LocalPreset = "ollama" | "lmstudio" | "openjarvis" | "custom";
export type LocalConnectionMode = "browser" | "server";

export interface VoiceOption {
  id: string;
  display_name?: string;
  description?: string;
  gender?: string;
  language_code?: string;
  accent?: string;
}

export interface HealthPayload {
  ok: boolean;
  configured: boolean;
  serverTimeIst: string;
  models: {
    chat: Array<{ id: string; label: string; note: string }>;
    stt: Array<{ id: string; label: string; note: string }>;
    tts: Array<{ id: string; label: string; note: string }>;
    live: Array<{ id: string; label: string; note: string }>;
  };
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  senderLabel: string;
  text: string;
  timestamp: string;
  model?: string;
  audioBase64?: string;
  audioMimeType?: string;
  error?: boolean;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  done: boolean;
  priority: "low" | "normal" | "high";
  createdAt: string;
}

export interface MemoryItem {
  id: string;
  tier: "short" | "long";
  text: string;
  createdAt: string;
  istDayKey: string;
}

export interface ProfileField {
  key: string;
  value: string;
  updatedAt: string;
}

export interface WorkspaceFile {
  id: string;
  name: string;
  content: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  category: "chat" | "voice" | "memory" | "notes" | "tasks" | "security" | "system";
  action: string;
  status: "allowed" | "denied" | "error";
  detail: string;
}

export interface JarvisSettings {
  greeting: string;
  addressName: string;
  theme: AppTheme;
  accent: AccentColor;
  brightness: number;
  clockFormat: ClockFormat;
  responseLanguage: ResponseLanguage;
  sttLanguage: SttLanguage;
  aiProvider: AiProvider;
  chatModel: ChatModelId;
  localPreset: LocalPreset;
  localBaseUrl: string;
  localModel: string;
  localConnectionMode: LocalConnectionMode;
  localBrowserSpeechFallback: boolean;
  ttsModel: TtsModelId;
  voiceName: string;
  liveVoiceName: string;
  speechStyle: string;
  speechSpeed: number;
  speakEnabled: boolean;
  micDeviceId: string;
  wakeWordEnabled: boolean;
  pinEnabled: boolean;
  pinHash: string;
}

export interface ConfirmRequest {
  title: string;
  summary: string;
  category: string;
  actionLabel?: string;
  onConfirm: () => void | Promise<void>;
}
