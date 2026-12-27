import type {
  AuditEvent,
  ChatMessage,
  JarvisSettings,
  MemoryItem,
  NoteItem,
  ProfileField,
  TaskItem,
  WorkspaceFile,
} from "../types";

const KEYS = {
  settings: "jarvis.settings.v1",
  messages: "jarvis.messages.v1",
  notes: "jarvis.notes.v1",
  tasks: "jarvis.tasks.v1",
  memory: "jarvis.memory.v1",
  profile: "jarvis.profile.v1",
  files: "jarvis.files.v1",
  audit: "jarvis.audit.v1",
};

export const SHORT_TERM_CAP_BYTES = 1 * 1024 * 1024 * 1024; // 1 GB policy tier
export const LONG_TERM_CAP_BYTES = 4 * 1024 * 1024 * 1024; // 4 GB policy tier

export function getIstDayKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function getIstTimestamp(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

export function redactSecrets(input: string): string {
  if (!input) return "";
  return input
    .replace(/\bAIza[0-9A-Za-z\-_]{20,}\b/g, "[REDACTED_KEY]")
    .replace(/\bsk-[0-9A-Za-z\-_]{16,}\b/g, "[REDACTED_KEY]")
    .replace(/\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(
      /\b(password|passwd|secret|api[_-]?key|token|smtp[_-]?password|session[_-]?token|encryption[_-]?key)\s*[:=]\s*["']?[^\s"',;]+["']?/gi,
      "$1=[REDACTED]"
    );
}

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`jarvis-local-pin:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const DEFAULT_SETTINGS: JarvisSettings = {
  greeting: "Voice link ready.",
  addressName: "Sir",
  theme: "jarvis",
  accent: "cyan",
  brightness: 100,
  clockFormat: "12h",
  responseLanguage: "en",
  sttLanguage: "auto",
  aiProvider: "gemini",
  chatModel: "gemini-helium",
  localPreset: "ollama",
  localBaseUrl: "http://localhost:11434/v1",
  localModel: "llama3.2",
  localConnectionMode: "browser",
  localBrowserSpeechFallback: true,
  ttsModel: "gemini-3.8-flash-lite-tts",
  voiceName: "Kore",
  liveVoiceName: "Zephyr",
  speechStyle: "Calm, clear, polite personal assistant",
  speechSpeed: 1.0,
  speakEnabled: true,
  micDeviceId: "",
  wakeWordEnabled: false,
  pinEnabled: false,
  pinHash: "",
};

const SAMPLE_FILES: WorkspaceFile[] = [
  {
    id: "file-welcome",
    name: "notes/assistant-guide.md",
    sizeBytes: 392,
    updatedAt: new Date().toISOString(),
    content: `# JARVIS Quick Guide

- Speak with the microphone button or type any command below.
- Use /time, /date, /day, or /month for instant IST clock checks.
- Use /create-note Title | Content to save an approved note.
- Use /remember item to store a note in short-term memory.
- Open Voice Studio to test Google STT, TTS, dual-speaker voice design, chained Voice-to-Speech, and Gemini Live real-time audio.`,
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadSettings(): JarvisSettings {
  const stored = safeRead<Partial<JarvisSettings>>(KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

export function saveSettings(settings: JarvisSettings): void {
  safeWrite(KEYS.settings, settings);
}

export function loadMessages(): ChatMessage[] {
  const stored = safeRead<ChatMessage[]>(KEYS.messages, []);
  if (stored.length > 0) return stored.slice(-80);
  return [
    {
      id: "msg-welcome",
      role: "system",
      senderLabel: "JARVIS",
      text: "Session ready. Speak with the mic button, use Voice Studio for Google voice-to-speech, or type a command below.",
      timestamp: getIstTimestamp(),
    },
  ];
}

export function saveMessages(messages: ChatMessage[]): void {
  // Never store large base64 audio payloads in localStorage
  const compact = messages.slice(-80).map((m) => ({
    ...m,
    audioBase64: undefined,
    audioMimeType: undefined,
  }));
  safeWrite(KEYS.messages, compact);
}

export function loadNotes(): NoteItem[] {
  return safeRead<NoteItem[]>(KEYS.notes, []);
}

export function saveNotes(notes: NoteItem[]): void {
  safeWrite(KEYS.notes, notes);
}

export function loadTasks(): TaskItem[] {
  return safeRead<TaskItem[]>(KEYS.tasks, []);
}

export function saveTasks(tasks: TaskItem[]): void {
  safeWrite(KEYS.tasks, tasks);
}

export function loadMemory(): MemoryItem[] {
  const today = getIstDayKey();
  const items = safeRead<MemoryItem[]>(KEYS.memory, []);
  // Auto-rollover short-term memory at IST midnight
  const filtered = items.filter((item) => item.tier === "long" || item.istDayKey === today);
  if (filtered.length !== items.length) {
    safeWrite(KEYS.memory, filtered);
  }
  return filtered;
}

export function saveMemory(items: MemoryItem[]): void {
  safeWrite(KEYS.memory, items);
}

export function loadProfile(): ProfileField[] {
  return safeRead<ProfileField[]>(KEYS.profile, []);
}

export function saveProfile(fields: ProfileField[]): void {
  safeWrite(KEYS.profile, fields);
}

export function loadWorkspaceFiles(): WorkspaceFile[] {
  const files = safeRead<WorkspaceFile[]>(KEYS.files, []);
  return files.length > 0 ? files : SAMPLE_FILES;
}

export function saveWorkspaceFiles(files: WorkspaceFile[]): void {
  safeWrite(KEYS.files, files);
}

export function loadAuditEvents(): AuditEvent[] {
  return safeRead<AuditEvent[]>(KEYS.audit, []);
}

export function saveAuditEvents(events: AuditEvent[]): void {
  safeWrite(KEYS.audit, events.slice(0, 250));
}

export function estimateBytes(value: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    return 0;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
