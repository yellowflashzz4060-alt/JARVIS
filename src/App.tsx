import { useEffect, useRef, useState } from "react";
import { Download, Lock, RefreshCw } from "lucide-react";
import { ActionsView } from "./components/ActionsView";
import { ConfigView } from "./components/ConfigView";
import { ConfirmModal } from "./components/ConfirmModal";
import { CoreView } from "./components/CoreView";
import { Sidebar } from "./components/Sidebar";
import { SystemView } from "./components/SystemView";
import { VoiceStudioView } from "./components/VoiceStudioView";
import {
  AudioClipRecorder,
  Base64AudioPlayer,
  PcmStreamPlayer,
  float32ToPcm16Base64,
} from "./lib/audio";
import {
  buildClientSystemInstruction,
  chatWithLocalModel,
  speakWithBrowserVoice,
  stopBrowserVoice,
} from "./lib/localAi";
import {
  detectIstQuestion,
  detectVoiceIntent,
  formatIstClock,
  parseSlashCommand,
} from "./lib/commands";
import {
  getIstDayKey,
  getIstTimestamp,
  hashPin,
  loadAuditEvents,
  loadMemory,
  loadMessages,
  loadNotes,
  loadProfile,
  loadSettings,
  loadTasks,
  loadWorkspaceFiles,
  redactSecrets,
  saveAuditEvents,
  saveMemory,
  saveMessages,
  saveNotes,
  saveProfile,
  saveSettings,
  saveTasks,
  saveWorkspaceFiles,
} from "./lib/storage";
import type {
  AssistantState,
  AuditEvent,
  ChatMessage,
  ConfirmRequest,
  HealthPayload,
  JarvisSettings,
  MemoryItem,
  NavTab,
  NoteItem,
  ProfileField,
  TaskItem,
  VoiceOption,
  WorkspaceFile,
} from "./types";

const DEFAULT_VOICE_LIST: VoiceOption[] = [
  { id: "Kore", display_name: "Kore", gender: "female" },
  { id: "Zephyr", display_name: "Zephyr", gender: "female" },
  { id: "Charon", display_name: "Charon", gender: "male" },
  { id: "Puck", display_name: "Puck", gender: "male" },
  { id: "Fenrir", display_name: "Fenrir", gender: "male" },
  { id: "Aoede", display_name: "Aoede", gender: "female" },
  { id: "Leda", display_name: "Leda", gender: "female" },
  { id: "Orus", display_name: "Orus", gender: "male" },
];

const VIEW_SUBTITLES: Record<NavTab, string> = {
  core: "Command Center",
  voice: "Google Voice & Speech-to-Speech Studio",
  actions: "Workspace Actions",
  system: "Memory, Profile & Audit",
  config: "Preferences & Security",
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("core");
  const [settings, setSettings] = useState<JarvisSettings>(() => loadSettings());
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages());
  const [notes, setNotes] = useState<NoteItem[]>(() => loadNotes());
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadTasks());
  const [memory, setMemory] = useState<MemoryItem[]>(() => loadMemory());
  const [profile, setProfile] = useState<ProfileField[]>(() => loadProfile());
  const [files, setFiles] = useState<WorkspaceFile[]>(() => loadWorkspaceFiles());
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(() => loadAuditEvents());

  const [assistantState, setAssistantState] = useState<AssistantState>("ready");
  const [statusDetail, setStatusDetail] = useState("");
  const [audioLevel, setAudioLevel] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isV2sBusy, setIsV2sBusy] = useState(false);
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [liveInterimText, setLiveInterimText] = useState("");

  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [voices, setVoices] = useState<VoiceOption[]>(DEFAULT_VOICE_LIST);
  const [now, setNow] = useState(() => new Date());
  const [notice, setNotice] = useState("");
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);

  const [locked, setLocked] = useState<boolean>(() => {
    const s = loadSettings();
    return Boolean(s.pinEnabled && s.pinHash);
  });
  const [unlockInput, setUnlockInput] = useState("");
  const [unlockError, setUnlockError] = useState("");

  const recorderRef = useRef<AudioClipRecorder | null>(null);
  const playerRef = useRef<Base64AudioPlayer | null>(null);
  const recordingModeRef = useRef<"stt" | "v2s">("stt");
  const installPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveInputCtxRef = useRef<AudioContext | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmPlayerRef = useRef<PcmStreamPlayer | null>(null);
  const liveUserMsgIdRef = useRef<string | null>(null);
  const liveBotMsgIdRef = useRef<string | null>(null);
  const isLiveSpeakingRef = useRef(false);

  // Sync theme, accent, brightness on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", settings.theme);
    root.setAttribute("data-accent", settings.accent);
    root.style.setProperty("--ui-brightness", String(settings.brightness / 100));
    if (settings.theme === "light") {
      root.classList.remove("dark");
    } else {
      root.classList.add("dark");
    }
    saveSettings(settings);
  }, [settings]);

  useEffect(() => saveMessages(messages), [messages]);
  useEffect(() => saveNotes(notes), [notes]);
  useEffect(() => saveTasks(tasks), [tasks]);
  useEffect(() => saveMemory(memory), [memory]);
  useEffect(() => saveProfile(profile), [profile]);
  useEffect(() => saveWorkspaceFiles(files), [files]);
  useEffect(() => saveAuditEvents(auditEvents), [auditEvents]);

  // Live IST clock
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Capture PWA install prompt if browser offers it
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      installPromptRef.current = e as BeforeInstallPromptEvent;
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Init audio players & cleanup
  useEffect(() => {
    playerRef.current = new Base64AudioPlayer();
    pcmPlayerRef.current = new PcmStreamPlayer((lvl) => {
      setAudioLevel(lvl);
      if (lvl > 0.02) {
        isLiveSpeakingRef.current = true;
        setIsSpeakingAudio(true);
        setAssistantState("speaking");
      } else if (isLiveSpeakingRef.current && lvl === 0) {
        isLiveSpeakingRef.current = false;
        setIsSpeakingAudio(false);
        setAssistantState((prev) => (prev === "speaking" ? "listening" : prev));
      }
    });
    return () => {
      recorderRef.current?.cancel();
      playerRef.current?.stop();
      stopLiveVoice();
      pcmPlayerRef.current?.close();
    };
  }, []);

  // Fetch server health & preset Google voice catalog
  async function refreshStatus(showToast = false) {
    try {
      const [hRes, vRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/voices"),
      ]);
      if (hRes.ok) {
        const hData = (await hRes.json()) as HealthPayload;
        setHealth(hData);
      }
      if (vRes.ok) {
        const vData = (await vRes.json()) as { voices?: VoiceOption[] };
        if (Array.isArray(vData.voices) && vData.voices.length > 0) {
          setVoices(vData.voices);
        }
      }
      if (showToast) {
        setNotice("Models and voice catalog refreshed.");
        window.setTimeout(() => setNotice(""), 3200);
      }
    } catch {
      if (showToast) {
        setNotice("Could not reach the backend server.");
        window.setTimeout(() => setNotice(""), 3200);
      }
    }
  }

  useEffect(() => {
    refreshStatus(false);
  }, []);

  function addAudit(
    category: AuditEvent["category"],
    action: string,
    status: AuditEvent["status"],
    detail: string
  ) {
    const event: AuditEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: getIstTimestamp(),
      category,
      action,
      status,
      detail: redactSecrets(detail).slice(0, 160),
    };
    setAuditEvents((prev) => [event, ...prev].slice(0, 250));
  }

  function pushMessage(msg: Omit<ChatMessage, "id" | "timestamp">) {
    const full: ChatMessage = {
      ...msg,
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: getIstTimestamp(),
    };
    setMessages((prev) => [...prev, full]);
    return full;
  }

  function stopSpeaking() {
    playerRef.current?.stop();
    stopBrowserVoice();
    pcmPlayerRef.current?.interrupt();
    isLiveSpeakingRef.current = false;
    setIsSpeakingAudio(false);
    setAudioLevel(0);
    setAssistantState((prev) => (prev === "speaking" ? (isLiveActive ? "listening" : "ready") : prev));
  }

  function stopLiveVoice() {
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
      try {
        liveWsRef.current.close();
      } catch {
        // Already closed
      }
      liveWsRef.current = null;
    }
    pcmPlayerRef.current?.interrupt();
    liveUserMsgIdRef.current = null;
    liveBotMsgIdRef.current = null;
    isLiveSpeakingRef.current = false;
    setIsLiveActive(false);
    setIsSpeakingAudio(false);
    setLiveInterimText("");
    setAudioLevel(0);
    setAssistantState("ready");
    setStatusDetail("");
  }

  async function startLiveVoice() {
    stopSpeaking();
    stopLiveVoice();
    setAssistantState("thinking");
    setStatusDetail("Connecting to Gemini 4 Live voice session...");
    setLiveInterimText("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: settings.micDeviceId
          ? { deviceId: { exact: settings.micDeviceId } }
          : true,
      });
      liveStreamRef.current = stream;

      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const params = new URLSearchParams({
        mode: "voice",
        voice: settings.liveVoiceName || settings.voiceName || "Zephyr",
        responseLang: settings.responseLanguage,
        addressName: settings.addressName,
      });
      const ws = new WebSocket(`${proto}//${window.location.host}/api/live?${params.toString()}`);
      liveWsRef.current = ws;

      const appendLiveBubble = (
        role: "user" | "assistant",
        chunk: string
      ) => {
        const refObj = role === "user" ? liveUserMsgIdRef : liveBotMsgIdRef;
        if (role === "user") {
          liveBotMsgIdRef.current = null;
        } else {
          liveUserMsgIdRef.current = null;
        }

        const existingId = refObj.current;
        if (!existingId) {
          const newId = `live-${role}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
          refObj.current = newId;
          setMessages((prev) => [
            ...prev,
            {
              id: newId,
              role,
              senderLabel: role === "user" ? `${settings.addressName} (Live)` : "JARVIS (Live)",
              text: chunk,
              timestamp: getIstTimestamp(),
              model: role === "assistant" ? "gemini-4-live" : undefined,
            },
          ]);
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === existingId ? { ...m, text: `${m.text}${chunk}` } : m
            )
          );
        }
      };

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
            setIsLiveActive(true);
            setAssistantState("listening");
            setStatusDetail("Hands-free Gemini Live active. Speak naturally — interrupt anytime.");
            addAudit("voice", "live-voice", "allowed", `Connected to ${msg.model || "gemini-4-live"}`);
          } else if (msg.type === "audio" && msg.data) {
            pcmPlayerRef.current?.playChunk(msg.data);
          } else if (msg.type === "inputTranscript" && msg.text) {
            setLiveInterimText(msg.text.trim());
            appendLiveBubble("user", msg.text);
          } else if (msg.type === "outputTranscript" && msg.text) {
            setLiveInterimText("");
            appendLiveBubble("assistant", msg.text);
          } else if (msg.type === "interrupted") {
            pcmPlayerRef.current?.interrupt();
            liveBotMsgIdRef.current = null;
            isLiveSpeakingRef.current = false;
            setIsSpeakingAudio(false);
            setAssistantState("listening");
          } else if (msg.type === "turnComplete") {
            liveUserMsgIdRef.current = null;
            liveBotMsgIdRef.current = null;
          } else if (msg.type === "error") {
            setAssistantState("error");
            setStatusDetail(msg.message || "Gemini Live session error.");
            addAudit("voice", "live-voice", "error", msg.message || "Live API error");
          } else if (msg.type === "closed") {
            stopLiveVoice();
          }
        } catch {
          // Ignore malformed event
        }
      };

      ws.onerror = () => {
        setAssistantState("error");
        setStatusDetail("Could not connect to Gemini Live voice server.");
        addAudit("voice", "live-voice", "error", "WebSocket connection failed");
        stopLiveVoice();
      };

      ws.onclose = () => {
        if (liveWsRef.current === ws) {
          stopLiveVoice();
        }
      };

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      liveInputCtxRef.current = inputCtx;
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      liveProcessorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const channel = e.inputBuffer.getChannelData(0);
        // Compute gentle mic level for reactor animation when user speaks
        if (!isLiveSpeakingRef.current) {
          let sum = 0;
          for (let i = 0; i < channel.length; i += 16) sum += channel[i] * channel[i];
          const rms = Math.sqrt(sum / Math.max(1, channel.length / 16));
          setAudioLevel(Math.min(1, rms * 4.5));
        }
        const pcmBase64 = float32ToPcm16Base64(channel);
        ws.send(JSON.stringify({ audio: pcmBase64 }));
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Microphone access denied.";
      setAssistantState("error");
      setStatusDetail(msg);
      addAudit("voice", "live-voice", "error", msg);
      stopLiveVoice();
    }
  }

  async function speakText(text: string, msgId?: string) {
    if (!text.trim()) return;
    stopSpeaking();
    setAssistantState("speaking");
    setStatusDetail("Synthesizing response with Google TTS...");
    setIsSpeakingAudio(true);

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          model: settings.ttsModel,
          voice: settings.voiceName,
          style: settings.speechStyle,
          language: settings.responseLanguage,
          speed: settings.speechSpeed,
        }),
      });
      const data = (await res.json()) as {
        audio?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.audio) {
        throw new Error(data.error || "TTS failed.");
      }

      const mime = data.mimeType || "audio/wav";
      if (msgId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId ? { ...m, audioBase64: data.audio, audioMimeType: mime } : m
          )
        );
      }

      setStatusDetail("");
      await playerRef.current?.play(data.audio, mime, () => {
        setIsSpeakingAudio(false);
        setAudioLevel(0);
        setAssistantState("ready");
      });
    } catch (err) {
      if (settings.localBrowserSpeechFallback) {
        const started = speakWithBrowserVoice(
          text,
          settings.responseLanguage,
          settings.speechSpeed,
          () => {
            setIsSpeakingAudio(false);
            setAudioLevel(0);
            setAssistantState("ready");
          }
        );
        if (started) {
          setStatusDetail("Using local browser speech.");
          addAudit("voice", "browser-tts", "allowed", "Used browser speech fallback");
          return;
        }
      }
      setIsSpeakingAudio(false);
      setAssistantState("ready");
      setStatusDetail("");
      addAudit(
        "voice",
        "tts",
        "error",
        err instanceof Error ? err.message : "Could not synthesize speech."
      );
    }
  }

  async function handlePlayMessageAudio(msg: ChatMessage) {
    if (msg.audioBase64) {
      stopSpeaking();
      setAssistantState("speaking");
      setIsSpeakingAudio(true);
      await playerRef.current?.play(msg.audioBase64, msg.audioMimeType || "audio/wav", () => {
        setIsSpeakingAudio(false);
        setAssistantState("ready");
      });
      return;
    }
    await speakText(msg.text, msg.id);
  }

  async function handleSendText(rawOverride?: string) {
    const text = (rawOverride ?? inputValue).trim();
    if (!text) return;

    stopSpeaking();
    if (rawOverride === undefined) setInputValue("");

    const voiceIntent = detectVoiceIntent(text);
    const shouldSpeak = settings.speakEnabled || voiceIntent.wantsVoiceReply;

    // Handle repeat / read aloud locally
    if (voiceIntent.isRepeat || voiceIntent.isReadAloud) {
      const lastAssistant = [...messages]
        .reverse()
        .find((m) => m.role === "assistant" && !m.error);
      if (lastAssistant) {
        pushMessage({ role: "user", senderLabel: settings.addressName, text });
        await handlePlayMessageAudio(lastAssistant);
        return;
      }
    }

    pushMessage({ role: "user", senderLabel: settings.addressName, text });

    // Local IST clock checks (always exact, no model call needed)
    const clockReply = detectIstQuestion(text, settings.clockFormat);
    if (clockReply) {
      const bot = pushMessage({ role: "assistant", senderLabel: "JARVIS", text: clockReply });
      addAudit("chat", "clock-ist", "allowed", clockReply);
      if (shouldSpeak) await speakText(clockReply, bot.id);
      return;
    }

    // Slash commands
    const cmd = parseSlashCommand(text);
    if (cmd.type === "clear") {
      setMessages([]);
      setAssistantState("ready");
      setStatusDetail("");
      return;
    }

    if (cmd.type === "help") {
      pushMessage({
        role: "system",
        senderLabel: "JARVIS",
        text: "Available commands: /time, /date, /day, /month, /briefing, /create-note Title | Content, /read-note Title, /remember item, /remember-long item, /recall-memory, /summarize-file path, /clear.",
      });
      return;
    }

    if (cmd.type === "create-note") {
      setConfirmReq({
        category: "Notes",
        title: "Create note",
        summary: `Save note "${cmd.title}"${cmd.content ? ` with content: ${cmd.content}` : ""}.`,
        actionLabel: "Save Note",
        onConfirm: () => {
          const item: NoteItem = {
            id: `note-${Date.now()}`,
            title: cmd.title,
            content: cmd.content,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          setNotes((prev) => [item, ...prev]);
          addAudit("notes", "create-note", "allowed", `Saved note "${cmd.title}"`);
          pushMessage({
            role: "assistant",
            senderLabel: "JARVIS",
            text: `Saved note "${cmd.title}", ${settings.addressName}.`,
          });
        },
      });
      return;
    }

    if (cmd.type === "read-note") {
      const found = notes.find(
        (n) => n.title.toLowerCase().includes(cmd.title.toLowerCase())
      );
      if (!found) {
        pushMessage({
          role: "assistant",
          senderLabel: "JARVIS",
          text: `I could not find a note matching "${cmd.title}".`,
        });
        return;
      }
      setConfirmReq({
        category: "Notes",
        title: `Read note "${found.title}"`,
        summary: `Display and optionally read aloud note "${found.title}".`,
        actionLabel: "Approve Read",
        onConfirm: () => {
          const reply = `${found.title}: ${found.content || "(empty)"}`;
          const bot = pushMessage({ role: "assistant", senderLabel: "JARVIS", text: reply });
          addAudit("notes", "read-note", "allowed", `Read note "${found.title}"`);
          if (shouldSpeak) speakText(reply, bot.id);
        },
      });
      return;
    }

    if (cmd.type === "remember") {
      setConfirmReq({
        category: cmd.tier === "long" ? "Long-Term Memory" : "Short-Term Memory",
        title: "Save memory item",
        summary: `Store "${cmd.text}" in ${cmd.tier === "long" ? "Long-Term Secured Memory" : "today's Short-Term Memory"}.`,
        actionLabel: "Approve & Store",
        onConfirm: () => {
          setMemory((prev) => [
            {
              id: `mem-${Date.now()}`,
              tier: cmd.tier,
              text: redactSecrets(cmd.text),
              createdAt: new Date().toISOString(),
              istDayKey: getIstDayKey(),
            },
            ...prev,
          ]);
          addAudit("memory", "remember", "allowed", `Stored ${cmd.tier}-term memory`);
          pushMessage({
            role: "assistant",
            senderLabel: "JARVIS",
            text: `Stored in ${cmd.tier === "long" ? "long-term" : "daily short-term"} memory.`,
          });
        },
      });
      return;
    }

    if (cmd.type === "recall-memory") {
      const summary =
        memory.length === 0
          ? "No memories are stored yet."
          : memory
              .slice(0, 10)
              .map((m) => `[${m.tier === "long" ? "Long" : "Daily"}] ${m.text}`)
              .join("\n");
      const bot = pushMessage({ role: "assistant", senderLabel: "JARVIS", text: summary });
      addAudit("memory", "recall-memory", "allowed", `Recalled ${memory.length} memory items`);
      if (shouldSpeak && memory.length > 0) await speakText(summary, bot.id);
      return;
    }

    if (cmd.type === "summarize-file") {
      const file = files.find((f) =>
        f.name.toLowerCase().includes(cmd.path.toLowerCase())
      );
      if (!file) {
        pushMessage({
          role: "assistant",
          senderLabel: "JARVIS",
          text: `No workspace file matched "${cmd.path}". Open Actions → Workspace Files to view or add files.`,
        });
        return;
      }
      setConfirmReq({
        category: "Workspace file",
        title: `Summarize ${file.name}`,
        summary: `Send "${file.name}" to Gemini for summarization after secret redaction.`,
        actionLabel: "Approve & Summarize",
        onConfirm: async () => {
          setAssistantState("thinking");
          try {
            const res = await fetch("/api/summarize", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                title: file.name,
                kind: "workspace file",
                content: file.content,
                responseLanguage: settings.responseLanguage,
              }),
            });
            const data = (await res.json()) as { summary?: string; error?: string };
            if (!res.ok) throw new Error(data.error || "Summarization failed.");
            const bot = pushMessage({
              role: "assistant",
              senderLabel: "JARVIS",
              text: data.summary || "",
              model: "gemini-3.5-flash-lite",
            });
            setAssistantState("ready");
            addAudit("system", "summarize-file", "allowed", file.name);
            if (shouldSpeak && data.summary) await speakText(data.summary, bot.id);
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Summarization failed.";
            pushMessage({ role: "assistant", senderLabel: "JARVIS", text: msg, error: true });
            setAssistantState("error");
            addAudit("system", "summarize-file", "error", msg);
          }
        },
      });
      return;
    }

    // Briefing or general Gemini chat
    const promptToSend =
      cmd.type === "briefing"
        ? `Give me a concise daily briefing including today's open tasks (${tasks.filter((t) => !t.done).map((t) => t.title).join(", ") || "none"}), recent notes (${notes.slice(0, 3).map((n) => n.title).join(", ") || "none"}), and current IST time.`
        : text;

    setAssistantState("thinking");
    setStatusDetail(
      settings.aiProvider === "local"
        ? `Waiting for local model (${settings.localModel || "unset"})...`
        : `Waiting for ${settings.chatModel}...`
    );

    const historyPayload = messages
      .filter((m) => m.role === "user" || (m.role === "assistant" && !m.error))
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    const memoryContext = memory
      .slice(0, 6)
      .map((m) => `- (${m.tier}) ${m.text}`)
      .join("\n");

    const profileSummary = profile
      .slice(0, 6)
      .map((p) => `${p.key}: ${p.value}`)
      .join("\n");

    const callGemini = async () => {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: promptToSend,
          model: settings.chatModel,
          history: historyPayload,
          addressName: settings.addressName,
          responseLanguage: settings.responseLanguage,
          voiceMode: shouldSpeak,
          memoryContext,
          profileSummary,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || "Failed to get response from Gemini.");
      }
      return { reply: data.reply, model: data.model || settings.chatModel };
    };

    const callLocal = async () => {
      const systemInstruction = buildClientSystemInstruction({
        addressName: settings.addressName,
        responseLanguage: settings.responseLanguage,
        voiceMode: shouldSpeak,
        memoryContext,
        profileSummary,
      });
      return chatWithLocalModel({
        baseUrl: settings.localBaseUrl,
        model: settings.localModel,
        connectionMode: settings.localConnectionMode,
        message: promptToSend,
        history: historyPayload,
        systemInstruction,
      });
    };

    try {
      let result: { reply: string; model: string };
      if (settings.aiProvider === "local") {
        result = await callLocal();
      } else if (settings.aiProvider === "auto") {
        try {
          result = await callGemini();
        } catch (geminiErr) {
          addAudit(
            "chat",
            "auto-fallback",
            "allowed",
            `Gemini unavailable (${geminiErr instanceof Error ? geminiErr.message : "error"}); trying local model`
          );
          result = await callLocal();
        }
      } else {
        result = await callGemini();
      }

      const bot = pushMessage({
        role: "assistant",
        senderLabel: "JARVIS",
        text: result.reply,
        model: result.model,
      });
      addAudit("chat", "reply", "allowed", `Model: ${result.model}`);
      setStatusDetail("");
      if (shouldSpeak) {
        await speakText(result.reply, bot.id);
      } else {
        setAssistantState("ready");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not reach AI model.";
      pushMessage({ role: "assistant", senderLabel: "JARVIS", text: msg, error: true });
      setAssistantState("error");
      setStatusDetail(msg);
      addAudit("chat", "reply", "error", msg);
    }
  }

  async function startRecording(mode: "stt" | "v2s") {
    stopSpeaking();
    recordingModeRef.current = mode;
    try {
      const recorder = new AudioClipRecorder();
      recorderRef.current = recorder;
      setIsRecording(true);
      setAssistantState("listening");
      setStatusDetail(
        mode === "v2s"
          ? "Recording for Voice-to-Speech. Tap Stop when done."
          : "Listening for speech transcription. Tap Stop when done."
      );
      await recorder.start({
        deviceId: settings.micDeviceId || undefined,
        maxDurationMs: 20000,
        onLevel: (lvl) => setAudioLevel(lvl),
        onAutoStop: () => {
          finishRecording();
        },
      });
    } catch (err) {
      setIsRecording(false);
      setAudioLevel(0);
      setAssistantState("error");
      const msg = err instanceof Error ? err.message : "Microphone permission denied.";
      setStatusDetail(msg);
      addAudit("voice", "mic-capture", "error", msg);
    }
  }

  async function finishRecording() {
    setIsRecording(false);
    setAudioLevel(0);
    const clip = await recorderRef.current?.stop();
    if (!clip) {
      setAssistantState("ready");
      setStatusDetail("");
      return;
    }

    if (recordingModeRef.current === "v2s") {
      setIsV2sBusy(true);
      setAssistantState("thinking");
      setStatusDetail("Running Voice-to-Speech pipeline (STT → Gemini → TTS)...");
      try {
        const res = await fetch("/api/voice-to-speech", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: clip.base64,
            mimeType: clip.mimeType,
            sttLanguage: settings.sttLanguage,
            chatModel: settings.chatModel,
            ttsModel: settings.ttsModel,
            voice: settings.voiceName,
            style: settings.speechStyle,
            responseLanguage: settings.responseLanguage,
            addressName: settings.addressName,
            speed: settings.speechSpeed,
            history: messages
              .filter((m) => m.role === "user" || (m.role === "assistant" && !m.error))
              .slice(-4)
              .map((m) => ({ role: m.role, text: m.text })),
          }),
        });
        const data = (await res.json()) as {
          transcript?: string;
          reply?: string;
          audio?: string;
          mimeType?: string;
          error?: string;
          timings?: { totalMs: number };
        };
        if (!res.ok || !data.audio || !data.reply) {
          throw new Error(data.error || "Voice-to-Speech pipeline failed.");
        }

        pushMessage({
          role: "user",
          senderLabel: `${settings.addressName} (Voice)`,
          text: data.transcript || "",
        });
        pushMessage({
          role: "assistant",
          senderLabel: "JARVIS",
          text: data.reply,
          model: `${settings.chatModel} + ${settings.ttsModel}`,
          audioBase64: data.audio,
          audioMimeType: data.mimeType || "audio/wav",
        });
        addAudit(
          "voice",
          "voice-to-speech",
          "allowed",
          `Spoken reply in ${data.timings?.totalMs || 0}ms`
        );

        setAssistantState("speaking");
        setStatusDetail("");
        setIsSpeakingAudio(true);
        await playerRef.current?.play(data.audio, data.mimeType || "audio/wav", () => {
          setIsSpeakingAudio(false);
          setAssistantState("ready");
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Voice-to-Speech failed.";
        pushMessage({ role: "assistant", senderLabel: "JARVIS", text: msg, error: true });
        setAssistantState("error");
        setStatusDetail(msg);
        addAudit("voice", "voice-to-speech", "error", msg);
      } finally {
        setIsV2sBusy(false);
      }
      return;
    }

    // STT only -> send transcribed command
    setAssistantState("thinking");
    setStatusDetail("Transcribing with Gemini 3.5 Transcribe...");
    try {
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: clip.base64,
          mimeType: clip.mimeType,
          sttLanguage: settings.sttLanguage,
        }),
      });
      const data = (await res.json()) as { transcript?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Transcription failed.");
      addAudit("voice", "stt", "allowed", "Transcribed microphone utterance");
      if (!data.transcript) {
        setAssistantState("ready");
        setStatusDetail("No clear speech detected. Please try again.");
        return;
      }
      await handleSendText(data.transcript);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Transcription failed.";
      pushMessage({ role: "assistant", senderLabel: "JARVIS", text: msg, error: true });
      setAssistantState("error");
      setStatusDetail(msg);
      addAudit("voice", "stt", "error", msg);
    }
  }

  async function handleInstallClick() {
    if (installPromptRef.current) {
      await installPromptRef.current.prompt();
      installPromptRef.current = null;
      return;
    }
    setNotice("To install, open your browser menu and choose 'Add to Home screen' or 'Install app'.");
    window.setTimeout(() => setNotice(""), 4500);
  }

  async function handleUnlock() {
    const digest = await hashPin(unlockInput.trim());
    if (digest === settings.pinHash) {
      setLocked(false);
      setUnlockInput("");
      setUnlockError("");
      addAudit("security", "unlock", "allowed", "Session unlocked");
    } else {
      setUnlockError("Incorrect PIN. Please try again.");
      addAudit("security", "unlock", "denied", "Incorrect unlock PIN");
    }
  }

  const clock = formatIstClock(now, settings.clockFormat);

  if (locked) {
    return (
      <div className="hud-bg flex h-full items-center justify-center p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleUnlock();
          }}
          className="panel w-full max-w-sm space-y-4 rounded-2xl p-6 text-center"
        >
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
          >
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              JARVIS Locked
            </h1>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              Enter your local session PIN to continue.
            </p>
          </div>
          <input
            type="password"
            value={unlockInput}
            onChange={(e) => setUnlockInput(e.target.value)}
            placeholder="Session PIN"
            className="w-full rounded-xl border px-3.5 py-2.5 text-center text-sm outline-none"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
          {unlockError && <p className="text-xs text-rose-400">{unlockError}</p>}
          <button
            type="submit"
            className="w-full cursor-pointer rounded-xl py-2.5 text-sm font-semibold text-slate-950"
            style={{ backgroundColor: "var(--accent)" }}
          >
            Unlock
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="app-brightness hud-bg flex h-full overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelect={(t) => setActiveTab(t)}
        assistantState={assistantState}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean, single-line Top Header — fixes JARVI [S] overlap completely */}
        <header
          className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 md:px-6"
          style={{
            backgroundColor: "var(--bg-surface-muted)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="min-w-0">
            <h2
              className="font-display text-lg font-bold tracking-[0.22em] whitespace-nowrap sm:text-xl"
              style={{ color: "var(--text-primary)" }}
            >
              JARVIS
            </h2>
            <p
              className="truncate text-[11px] font-medium tracking-wider uppercase"
              style={{ color: "var(--accent)" }}
            >
              {VIEW_SUBTITLES[activeTab]}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleInstallClick}
              className="hidden cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition hover:opacity-90 sm:inline-flex"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </button>
            <button
              type="button"
              onClick={() => refreshStatus(true)}
              className="hidden cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition hover:opacity-90 md:inline-flex"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Check Updates
            </button>

            <div className="text-right">
              <p
                className="font-mono-num text-xs font-semibold whitespace-nowrap sm:text-sm"
                style={{ color: "var(--text-primary)" }}
              >
                {clock.time}
              </p>
              <p
                className="font-mono-num text-[10px] whitespace-nowrap"
                style={{ color: "var(--text-muted)" }}
              >
                {clock.date}
              </p>
            </div>
          </div>
        </header>

        {notice && (
          <div
            className="shrink-0 border-b px-5 py-2 text-xs font-medium"
            style={{
              backgroundColor: "var(--accent-soft)",
              borderColor: "var(--accent-border)",
              color: "var(--text-primary)",
            }}
          >
            {notice}
          </div>
        )}

        {/* Active View */}
        {activeTab === "core" && (
          <CoreView
            assistantState={assistantState}
            statusDetail={statusDetail}
            audioLevel={audioLevel}
            settings={settings}
            apiConfigured={health ? health.configured : null}
            messages={messages}
            inputValue={inputValue}
            auditCount={auditEvents.length}
            isRecording={isRecording}
            isVoiceToSpeechBusy={isV2sBusy}
            isSpeakingAudio={isSpeakingAudio}
            isLiveActive={isLiveActive}
            liveInterimText={liveInterimText}
            onInputChange={setInputValue}
            onSend={() => {
              if (isLiveActive && liveWsRef.current?.readyState === WebSocket.OPEN && inputValue.trim()) {
                const msg = inputValue.trim();
                setInputValue("");
                pushMessage({ role: "user", senderLabel: settings.addressName, text: msg });
                liveWsRef.current.send(JSON.stringify({ text: msg }));
                return;
              }
              handleSendText();
            }}
            onToggleMic={() => {
              if (isLiveActive) {
                stopLiveVoice();
                return;
              }
              if (isRecording) finishRecording();
              else startRecording("stt");
            }}
            onVoiceToSpeech={() => {
              if (isLiveActive) stopLiveVoice();
              if (isRecording) finishRecording();
              else startRecording("v2s");
            }}
            onToggleLive={() => {
              if (isLiveActive) stopLiveVoice();
              else startLiveVoice();
            }}
            onToggleSpeak={() => {
              setSettings((prev) => ({ ...prev, speakEnabled: !prev.speakEnabled }));
              if (settings.speakEnabled) stopSpeaking();
            }}
            onStopAudio={stopSpeaking}
            onPlayMessageAudio={handlePlayMessageAudio}
            onClearChat={() => {
              setMessages([]);
              setAssistantState("ready");
              setStatusDetail("");
            }}
            onOpenVoiceStudio={() => setActiveTab("voice")}
            onSwitchProvider={(provider) => {
              setSettings((prev) => ({ ...prev, aiProvider: provider }));
              addAudit("system", "switch-provider", "allowed", `Switched AI engine to ${provider}`);
            }}
          />
        )}

        {activeTab === "voice" && (
          <VoiceStudioView
            settings={settings}
            voices={voices}
            apiConfigured={health ? health.configured : null}
            onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onAudit={(category, action, status, detail) =>
              addAudit(category, action, status, detail)
            }
          />
        )}

        {activeTab === "actions" && (
          <ActionsView
            notes={notes}
            tasks={tasks}
            files={files}
            settings={settings}
            onSaveNote={(title, content) => {
              setNotes((prev) => [
                {
                  id: `note-${Date.now()}`,
                  title,
                  content,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
                ...prev,
              ]);
              addAudit("notes", "save-note", "allowed", title);
            }}
            onDeleteNote={(id) => {
              setNotes((prev) => prev.filter((n) => n.id !== id));
              addAudit("notes", "delete-note", "allowed", id);
            }}
            onAddTask={(title, priority) => {
              setTasks((prev) => [
                {
                  id: `task-${Date.now()}`,
                  title,
                  priority,
                  done: false,
                  createdAt: new Date().toISOString(),
                },
                ...prev,
              ]);
              addAudit("tasks", "add-task", "allowed", title);
            }}
            onToggleTask={(id) => {
              setTasks((prev) =>
                prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
              );
            }}
            onDeleteTask={(id) => {
              setTasks((prev) => prev.filter((t) => t.id !== id));
            }}
            onAddFile={(name, content) => {
              setFiles((prev) => [
                {
                  id: `file-${Date.now()}`,
                  name,
                  content,
                  sizeBytes: new TextEncoder().encode(content).length,
                  updatedAt: new Date().toISOString(),
                },
                ...prev,
              ]);
              addAudit("system", "add-file", "allowed", name);
            }}
            onRequestConfirm={setConfirmReq}
            onAudit={(category, action, status, detail) =>
              addAudit(category, action, status, detail)
            }
          />
        )}

        {activeTab === "system" && (
          <SystemView
            memory={memory}
            profile={profile}
            auditEvents={auditEvents}
            health={health}
            onAddMemory={(text, tier) => {
              setMemory((prev) => [
                {
                  id: `mem-${Date.now()}`,
                  tier,
                  text: redactSecrets(text),
                  createdAt: new Date().toISOString(),
                  istDayKey: getIstDayKey(),
                },
                ...prev,
              ]);
              addAudit("memory", "add-memory", "allowed", `Tier: ${tier}`);
            }}
            onDeleteMemory={(id) => {
              setMemory((prev) => prev.filter((m) => m.id !== id));
            }}
            onSetProfileField={(key, value) => {
              setProfile((prev) => {
                const safeVal = redactSecrets(value);
                const exists = prev.some((p) => p.key.toLowerCase() === key.toLowerCase());
                if (exists) {
                  return prev.map((p) =>
                    p.key.toLowerCase() === key.toLowerCase()
                      ? { ...p, value: safeVal, updatedAt: new Date().toISOString() }
                      : p
                  );
                }
                return [...prev, { key, value: safeVal, updatedAt: new Date().toISOString() }];
              });
              addAudit("memory", "update-profile", "allowed", `Updated field "${key}"`);
            }}
            onDeleteProfileField={(key) => {
              setProfile((prev) => prev.filter((p) => p.key !== key));
            }}
            onClearAudit={() => setAuditEvents([])}
            onRequestConfirm={setConfirmReq}
          />
        )}

        {activeTab === "config" && (
          <ConfigView
            settings={settings}
            voices={voices}
            onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            onLockNow={() => setLocked(true)}
          />
        )}
      </div>

      <ConfirmModal
        request={confirmReq}
        onApprove={async () => {
          const current = confirmReq;
          setConfirmReq(null);
          if (current) await current.onConfirm();
        }}
        onDeny={() => {
          if (confirmReq) {
            addAudit("security", confirmReq.category, "denied", `Denied: ${confirmReq.title}`);
          }
          setConfirmReq(null);
        }}
      />
    </div>
  );
}
