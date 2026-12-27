import type { LocalConnectionMode, LocalPreset } from "../types";
import { redactSecrets } from "./storage";

export const LOCAL_PRESETS: Record<
  LocalPreset,
  { label: string; baseUrl: string; defaultModel: string; hint: string }
> = {
  ollama: {
    label: "Ollama",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "llama3.2",
    hint: "Run with OLLAMA_ORIGINS=\"*\" ollama serve for direct browser access.",
  },
  lmstudio: {
    label: "LM Studio",
    baseUrl: "http://localhost:1234/v1",
    defaultModel: "local-model",
    hint: "Start the Local Server in LM Studio and enable CORS.",
  },
  openjarvis: {
    label: "OpenJarvis",
    baseUrl: "http://localhost:8000/v1",
    defaultModel: "qwen3.5:2b",
    hint: "Connect to your local OpenJarvis OpenAI-compatible server.",
  },
  custom: {
    label: "Custom URL",
    baseUrl: "http://localhost:8080/v1",
    defaultModel: "",
    hint: "Any OpenAI-compatible /v1 endpoint (llama.cpp, vLLM, tunnel).",
  },
};

export function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

export async function fetchLocalModels(
  baseUrl: string,
  connectionMode: LocalConnectionMode
): Promise<string[]> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  if (!cleanUrl) {
    throw new Error("Enter a local AI endpoint URL first.");
  }

  if (connectionMode === "server") {
    const res = await fetch("/api/local/models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ baseUrl: cleanUrl }),
    });
    const data = (await res.json()) as { models?: string[]; error?: string };
    if (!res.ok) throw new Error(data.error || "Could not load models via server proxy.");
    return data.models || [];
  }

  // Direct browser call (works with local Ollama / LM Studio / OpenJarvis when CORS is enabled)
  const modelsUrl = cleanUrl.endsWith("/v1")
    ? `${cleanUrl}/models`
    : `${cleanUrl}/v1/models`;

  try {
    const res = await fetch(modelsUrl, { signal: AbortSignal.timeout(7000) });
    if (res.ok) {
      const data = (await res.json()) as {
        data?: Array<{ id?: string; name?: string }>;
        models?: Array<{ id?: string; name?: string }>;
      };
      const items = data.data || data.models || [];
      return items
        .map((m) => m.id || m.name || "")
        .filter((s) => s.length > 0);
    }
  } catch {
    // Try Ollama native /api/tags fallback next
  }

  const rootUrl = cleanUrl.replace(/\/v1$/, "");
  try {
    const res = await fetch(`${rootUrl}/api/tags`, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) {
      throw new Error(`Local server responded with HTTP ${res.status}.`);
    }
    const data = (await res.json()) as { models?: Array<{ name?: string; model?: string }> };
    return (data.models || [])
      .map((m) => m.name || m.model || "")
      .filter((s) => s.length > 0);
  } catch (err) {
    throw new Error(
      err instanceof Error && err.name === "TypeError"
        ? "Could not reach local AI server from browser. Start Ollama/LM Studio with CORS enabled (e.g. OLLAMA_ORIGINS=\"*\") or switch to Server Proxy if using a reachable URL."
        : err instanceof Error
          ? err.message
          : "Failed to connect to local AI server."
    );
  }
}

export async function chatWithLocalModel(options: {
  baseUrl: string;
  model: string;
  connectionMode: LocalConnectionMode;
  message: string;
  history: Array<{ role: string; text: string }>;
  systemInstruction: string;
}): Promise<{ reply: string; model: string }> {
  const cleanUrl = normalizeBaseUrl(options.baseUrl);
  const modelName = options.model.trim();
  if (!cleanUrl || !modelName) {
    throw new Error("Configure both a local AI endpoint URL and a model name in Config.");
  }

  const messages = [
    { role: "system", content: options.systemInstruction },
    ...options.history
      .slice(-8)
      .map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: redactSecrets(m.text),
      })),
    { role: "user", content: redactSecrets(options.message) },
  ];

  if (options.connectionMode === "server") {
    const res = await fetch("/api/local/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseUrl: cleanUrl,
        model: modelName,
        messages,
      }),
    });
    const data = (await res.json()) as { reply?: string; model?: string; error?: string };
    if (!res.ok || !data.reply) {
      throw new Error(data.error || "Local model request failed via server proxy.");
    }
    return { reply: data.reply, model: data.model || `local:${modelName}` };
  }

  const chatUrl = cleanUrl.endsWith("/v1")
    ? `${cleanUrl}/chat/completions`
    : `${cleanUrl}/v1/chat/completions`;

  try {
    const res = await fetch(chatUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: modelName,
        messages,
        stream: false,
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(errText || `Local AI returned HTTP ${res.status}.`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      message?: { content?: string };
    };
    const reply = (
      data.choices?.[0]?.message?.content ||
      data.message?.content ||
      ""
    ).trim();
    if (!reply) {
      throw new Error("Local AI model returned an empty reply.");
    }
    return { reply, model: `local:${modelName}` };
  } catch (err) {
    if (err instanceof Error && err.name === "TypeError") {
      throw new Error(
        "Browser could not reach your local AI model. Confirm Ollama/LM Studio/OpenJarvis is running with CORS allowed, or switch provider to Gemini API."
      );
    }
    throw err;
  }
}

export function buildClientSystemInstruction(params: {
  addressName: string;
  responseLanguage: string;
  voiceMode: boolean;
  memoryContext?: string;
  profileSummary?: string;
}): string {
  const istNow = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
    timeStyle: "medium",
  }).format(new Date());

  const langLine =
    params.responseLanguage === "ta"
      ? "Respond clearly and politely in natural Tamil."
      : params.responseLanguage === "thanglish"
        ? "Respond politely in natural Thanglish (Tamil written in English letters mixed with everyday English)."
        : "Respond politely and concisely in natural English.";

  const parts = [
    `You are JARVIS, a calm, polite personal voice assistant.`,
    `Address the user politely as "${params.addressName || "Sir"}" when natural.`,
    `Current IST time: ${istNow}.`,
    langLine,
    params.voiceMode
      ? "Keep replies brief and conversational (1 to 3 sentences, plain text without markdown)."
      : "Be concise and clear.",
  ];
  if (params.memoryContext) {
    parts.push(`Approved memory:\n${redactSecrets(params.memoryContext).slice(0, 1200)}`);
  }
  if (params.profileSummary) {
    parts.push(`Profile:\n${redactSecrets(params.profileSummary).slice(0, 500)}`);
  }
  return parts.join("\n\n");
}

export function speakWithBrowserVoice(
  text: string,
  responseLanguage: string,
  speed: number,
  onDone: () => void
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang =
      responseLanguage === "ta" ? "ta-IN" : "en-IN";
    utterance.rate = Math.max(0.7, Math.min(1.4, speed || 1));
    utterance.onend = onDone;
    utterance.onerror = onDone;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopBrowserVoice(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
