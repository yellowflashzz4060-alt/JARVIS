"use strict";

const TOKEN_KEY = "jarvis_session_token";
const PREFERENCES_KEY = "jarvis_interface_preferences";
const CONVERSATION_SIZE_KEY = "jarvis_conversation_size";
const CHAT_HISTORY_KEY = "jarvis_chat_history_v1";
const LOCAL_GEMMA_STORAGE_KEY = "jarvis_local_gemma_v1";
const LOCAL_GEMMA_MODEL_ID = "gemma3:4b";
const LOCAL_GEMMA_INSTALL_URL = "https://ollama.com/library/gemma3:4b";
const LOCAL_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const GOOGLE_VOICE_AUDIO_CACHE_NAME = "jarvis-google-voice-cache-v1";
const GOOGLE_VOICE_PREWARM_PHRASES = Object.freeze([
  "JARVIS Live Mode Activated.",
  "JARVIS Voice Mode Deactivated.",
  "I'm listening, Sir.",
  "Please say approve or deny.",
  "Action approved and completed.",
  "Good to hear you, Sir.",
  "Offline Voice Engine is ready.",
]);
const MAX_CHAT_HISTORY_ENTRIES = 500;
const DEFAULT_CONVERSATION_RATIO = 0.78;
const CONVERSATION_RESIZER_TRACK_HEIGHT = 16;
const IST_TIME_ZONE = "Asia/Kolkata";
const BROWSER_BRIDGE_CHANNEL = "jarvis-approved-browser-action";
const BROWSER_BRIDGE_TIMEOUT_MS = 1_000;
const UPDATE_CHECK_URL = "https://api.github.com/repos/dg-prof/JARVIS-downloads/releases/latest";
const UPDATE_CHECK_CACHE_MS = 7 * 24 * 60 * 60 * 1000;
const TAMIL_SCRIPT = /[\u0B80-\u0BFF]/u;
const SPEECH_RECOGNITION_LANGUAGE_NAMES = Object.freeze({
  en: "English",
  ta: "Tamil",
  hi: "Hindi",
});
const VOICE_SPEECH_RMS_THRESHOLD = 0.007;
const VOICE_MIN_SPEECH_FRAMES = 2;
const VOICE_END_OF_SPEECH_SILENCE_MS = 550;
const VOICE_EMPTY_TRANSCRIPT_RETRY_MS = 750;
const VOICE_MAX_CAPTURE_MS = 30_000;
const REQUEST_TIMEOUT_MS = 95_000;
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let wakeWord = "Jarvis";
let desktopRecognitionLanguage = "";
let pendingDesktopRecognitionLanguage = "";
let desktopRecognitionLanguageEnvironmentControlled = false;
const DEFAULT_PREFERENCES = Object.freeze({
  displayName: "",
  ownerName: "Sir",
  userMessageName: "SYSTEM USER",
  accent: "cyan",
  responseLanguage: "english",
  recognitionLanguage: "en",
  themeMode: "dark",
  interfaceBrightness: 100,
  fontSizePercent: 100,
  clock24Hour: false,
  autoScroll: true,
  speechSpeed: 1.0,
  speechClarity: 1.0,
  voiceModel: "Charon",
  speechRecognitionModelId: "gemini-4-live",
  microphoneDeviceId: "",
  speechOutputEnabled: true,
  speechOutputConfigured: false,
});
const DEFAULT_VOICE_MODELS = Object.freeze([
  { id: "Charon", name: "Google Charon (Male — Default · Offline Ready)" },
  { id: "Orus", name: "Google Orus (Male — Crisp, Executive)" },
  { id: "Fenrir", name: "Google Fenrir (Male — Grounded, Resonant)" },
  { id: "Puck", name: "Google Puck (Male — Energetic, Expressive)" },
  { id: "indian_english", name: "Google Indian English — Male (Charon)" },
  { id: "us_english", name: "Google US English — Male (Orus)" },
  { id: "Kore", name: "Google Kore (Female — Warm, Balanced)" },
  { id: "Zephyr", name: "Google Zephyr (Female — Bright, Clear)" },
  { id: "Aoede", name: "Google Aoede (Female — Melodic, Calm)" },
  { id: "Leda", name: "Google Leda (Female — Clear, Polite)" },
]);
const DEFAULT_SPEECH_RECOGNITION_MODELS = Object.freeze([
  {
    id: "gemini-4-live",
    name: "Google Voice Engine — JARVIS Live",
    profile: "Default real-time voice-to-voice + automatic offline fallback",
  },
  {
    id: "gemini-3.5-transcribe",
    name: "Google Gemini 3.5 Transcribe",
    profile: "Cloud STT (EN / TA / HI) with offline fallback",
  },
  {
    id: "offline-google-voice",
    name: "Google On-Device Voice Engine (Local)",
    profile: "Runs locally using official Google Chrome on-device speech & cached Google audio",
  },
]);
const reactor = document.getElementById("reactor");
const stateLabel = document.getElementById("state-label");
const REACTOR_MOTIONS = Object.freeze([
  "FLOAT",
  "RADAR",
  "ORBIT",
  "VOICE-WAVE",
  "PENDULUM",
  "SPIRAL",
  "HEARTBEAT",
  "VORTEX",
  "SCAN",
  "TILT-WAVE",
  "BOUNCE",
  "FLARE",
]);
let reactorMotionIndex = 0;
let previousReactorState = "";
const transcript = document.getElementById("transcript");
const homeView = document.getElementById("home-view");
const conversationResizer = document.getElementById("conversation-resizer");
const commandForm = document.getElementById("command-form");
const commandInput = document.getElementById("command");
const authModal = document.getElementById("auth-modal");
const authForm = document.getElementById("auth-form");
const sessionPassword = document.getElementById("session-password");
const authError = document.getElementById("auth-error");
const modal = document.getElementById("confirmation-modal");
const confirmationSummary = document.getElementById("confirmation-summary");
const settingsModal = document.getElementById("settings-modal");
const settingsSaveStatus = document.getElementById("settings-save-status");
const personalProfileStatus = document.getElementById("personal-profile-status");
const profileNameInput = document.getElementById("profile-name");
const profileEmailInput = document.getElementById("profile-email");
const profileAddressInput = document.getElementById("profile-address");
const profileFatherNameInput = document.getElementById("profile-father-name");
let personalProfileLoaded = false;
const summarizeTextForm = document.getElementById("summarize-text-form");
const summaryTextInput = document.getElementById("summary-text");
const summaryStatus = document.getElementById("summary-status");
const summaryOutput = document.getElementById("summary-output");
const generalSettingsPanel = document.getElementById("general-settings-panel");
const providerSettingsPanel = document.getElementById("provider-settings-panel");
const localSystemSettingsPanel = document.getElementById("local-system-settings-panel");
const customSettingsPanel = document.getElementById("custom-settings-panel");
const displaySettingsPanel = document.getElementById("display-settings-panel");
const profileSettingsPanel = document.getElementById("profile-settings-panel");
const contactDeveloperPanel = document.getElementById("contact-developer-panel");
const securitySettingsPanel = document.getElementById("security-settings-panel");
const generalSettingsButton = document.getElementById("settings-general-button");
const providerSettingsButton = document.getElementById("settings-provider-button");
const localSystemSettingsButton = document.getElementById("settings-local-system-button");
const customSettingsButton = document.getElementById("settings-custom-button");
const displaySettingsButton = document.getElementById("settings-display-button");
const accentColorSelect = document.getElementById("accent-color");
const systemDisplayBrightnessInput = document.getElementById(
  "system-display-brightness",
);
const systemDisplayBrightnessValue = document.getElementById(
  "system-display-brightness-value",
);
const systemDisplayBrightnessStatus = document.getElementById(
  "system-display-brightness-status",
);
const refreshSystemDisplayBrightnessButton = document.getElementById(
  "refresh-system-display-brightness",
);
const applySystemDisplayBrightnessButton = document.getElementById(
  "apply-system-display-brightness",
);
let currentSystemBrightnessLevels = null;
const profileSettingsButton = document.getElementById("settings-profile-button");
const contactDeveloperButton = document.getElementById(
  "settings-contact-developer-button",
);
const securitySettingsButton = document.getElementById("settings-security-button");
const passwordForm = document.getElementById("password-form");
const currentSessionPassword = document.getElementById("current-session-password");
const newSessionPassword = document.getElementById("new-session-password");
const confirmSessionPassword = document.getElementById("confirm-session-password");
const passwordError = document.getElementById("password-error");
const websitePasswordForm = document.getElementById("website-password-form");
const currentWebsitePassword = document.getElementById(
  "current-website-password",
);
const newWebsitePassword = document.getElementById("new-website-password");
const confirmWebsitePassword = document.getElementById("confirm-website-password");
const websitePasswordError = document.getElementById("website-password-error");
const currentWebsitePasswordField = document.getElementById(
  "current-website-password-field",
);
const websiteResetCodeField = document.getElementById(
  "website-reset-code-field",
);
const websiteResetCode = document.getElementById("website-reset-code");
const websitePasswordManagerStatus = document.getElementById(
  "website-password-manager-status",
);
const microphoneDeviceSelect = document.getElementById("microphone-device");
const microphoneDeviceStatus = document.getElementById("microphone-device-status");
const voiceModelSelect = document.getElementById("voice-model");
const voiceProviderStatus = document.getElementById("voice-provider-status");
const saveVoiceProviderButton = document.getElementById("save-voice-provider");
const voiceRecognizerStatus = document.getElementById("voice-recognizer-status");
const desktopRecognitionLanguageStatus = document.getElementById(
  "desktop-recognition-language-status",
);
const applyDesktopRecognitionLanguageButton = document.getElementById(
  "apply-desktop-recognition-language",
);
const speechRecognitionModelSelect = document.getElementById("speech-recognition-model");
const speechRecognitionModelStatus = document.getElementById(
  "speech-recognition-model-status",
);
const saveSpeechRecognitionModelButton = document.getElementById(
  "save-speech-recognition-model",
);
const resetSpeechRecognitionModelButton = document.getElementById(
  "reset-speech-recognition-model",
);
const apiProviderSelect = document.getElementById("api-provider-select");
const apiProviderModel = document.getElementById("api-provider-model");
const apiProviderKey = document.getElementById("api-provider-key");
const apiProviderCredentialFields = document.getElementById(
  "api-provider-credential-fields",
);
const apiProviderStatus = document.getElementById("api-provider-status");
const saveApiProviderKeyButton = document.getElementById("save-api-provider-key");
const removeApiProviderKeyButton = document.getElementById("remove-api-provider-key");
const activateApiProviderButton = document.getElementById("activate-api-provider");
const localGemmaStatusEl = document.getElementById("local-gemma-status");
const localGemmaProgressEl = document.getElementById("local-gemma-progress");
const localGemmaProgressFill = document.getElementById("local-gemma-progress-fill");
const gemma3DownloadLink = document.getElementById("gemma3-download-link");
const ollamaRuntimeDownloadLink = document.getElementById("ollama-runtime-download-link");
const copyGemma3CommandButton = document.getElementById("copy-gemma3-command");
const pullLocalGemmaButton = document.getElementById("pull-local-gemma-btn");
const fetchLocalGemmaButton = document.getElementById("fetch-local-gemma-btn");
const updateButton = document.getElementById("update-button");
const updateModal = document.getElementById("update-modal");
const updateMessage = document.getElementById("update-message");
const updateResultTitle = document.getElementById("update-result-title");
const updateResultDetail = document.getElementById("update-result-detail");
const openPrivateSiteButton = document.getElementById("open-private-site");
const privateSitePassword = document.getElementById("private-site-password");
let preferences = { ...DEFAULT_PREFERENCES };
let defaultOwnerName = DEFAULT_PREFERENCES.ownerName;
let ownerNameCustomized = false;
let pendingActionId = null;
let pendingToolName = null;
let activeSettingsSection = "general";
let pendingSettingsReturnSection = null;
let sessionToken = null;
try {
  sessionStorage.removeItem(TOKEN_KEY);
} catch {
  // Ignore storage errors
}
let authMode = "login";
let accountHasPin = false;
let activeUnlockMethod = "pin";
const authPinSection = document.getElementById("auth-pin-section");
const authPinInput = document.getElementById("auth-pin-input");
const authPasswordSection = document.getElementById("auth-password-section");
const authSignupPinField = document.getElementById("auth-signup-pin-field");
const authSignupPinInput = document.getElementById("auth-signup-pin");
const toggleAuthModeBtn = document.getElementById("toggle-auth-mode-btn");
const authSwitchActions = document.getElementById("auth-switch-actions");
let authUsernameInput = document.getElementById("auth-username");
let authUsernameField = document.getElementById("auth-username-field");
let authConfirmPasswordInput = document.getElementById("auth-confirm-password");
let authConfirmPasswordField = document.getElementById("auth-confirm-password-field");
let authKicker = document.getElementById("auth-kicker");
let authTitle = document.getElementById("auth-title");
let authSubtitle = document.getElementById("auth-subtitle");
let authPasswordLabel = document.getElementById("auth-password-label");
let authSubmitButton = document.getElementById("auth-submit-button");
let voiceEnabled = false;
let voiceAvailable = true;
let liveVoiceAvailable = false;
let liveVoiceActive = false;
let liveVoiceWs = null;
let offlineSpeechRecognition = null;
let liveNextPlaybackTime = 0;
let liveActiveSources = [];
let liveUserLineEl = null;
let liveUserTranscriptBuffer = "";
let liveAssistantLineEl = null;
let liveAssistantTranscriptBuffer = "";
let tamilVoiceAvailable = false;
let availableVoiceModels = new Map();
let defaultVoiceModel = "";
let availableSpeechRecognitionModels = new Map();
let configuredSpeechRecognitionModelId = "gemini-4-live";
let pendingSpeechRecognitionModelId = "";
let speechRecognitionModelEnvironmentControlled = false;
let speechRecognitionModelsAvailable = true;
let runtimeInternetOffline = !navigator.onLine;
let backendReachable = true;
let activeOfflineUtterance = null;
function isOfflineMode() {
  return !navigator.onLine || runtimeInternetOffline || !backendReachable;
}
let apiProviders = new Map();
let activeApiProvider = "configured";
let awaitingLocalGemmaInstall = false;
let localGemmaFetchInFlight = null;
let localGemmaPullInFlight = false;
let localGemmaState = {
  installed: false,
  runtimeReachable: false,
  model: LOCAL_GEMMA_MODEL_ID,
  source: "none",
  active: false,
};
try {
  const savedLocalGemma = localStorage.getItem(LOCAL_GEMMA_STORAGE_KEY);
  if (savedLocalGemma) {
    const parsedGemma = JSON.parse(savedLocalGemma);
    if (parsedGemma && typeof parsedGemma === "object") {
      localGemmaState = {
        installed: parsedGemma.installed === true,
        runtimeReachable: parsedGemma.runtimeReachable === true,
        model: typeof parsedGemma.model === "string" && parsedGemma.model.trim()
          ? parsedGemma.model.trim()
          : LOCAL_GEMMA_MODEL_ID,
        source: typeof parsedGemma.source === "string" ? parsedGemma.source : "none",
        active: parsedGemma.active === true,
      };
    }
  }
} catch {
  // Ignore storage errors
}
if (localGemmaState.active && localGemmaState.installed) {
  activeApiProvider = "local_gemma";
}

function saveLocalGemmaState() {
  try {
    localStorage.setItem(LOCAL_GEMMA_STORAGE_KEY, JSON.stringify(localGemmaState));
  } catch {
    // Ignore storage errors
  }
}

function matchesLocalGemmaTag(name) {
  if (typeof name !== "string") return false;
  const normalized = name.trim().toLowerCase();
  return (
    normalized === "gemma3:4b" ||
    normalized.startsWith("gemma3:4b-") ||
    /^gemma-?3[:/-]4b\b/i.test(normalized)
  );
}
let voiceStream = null;
let voiceContext = null;
let voiceProcessor = null;
const voiceCaptureWorkletModules = new WeakMap();
let voiceSource = null;
let voiceCaptureBusy = false;
let voiceSessionId = 0;
let emptyTranscriptNotified = false;
let waitingForWakeCommand = false;
let voiceAudio = null;
let voicePlaybackContext = null;
let livePlaybackContext = null;
let voicePlaybackUserActivated = false;
let speechPlaybackId = 0;
let transcriptScrollFrame = 0;
let statusUpdateInFlight = null;
let sendInFlight = false;
let lastAssistantReply = "";
let conversationRatio = DEFAULT_CONVERSATION_RATIO;
let conversationResizePointerId = null;
let conversationResizeStartY = 0;
let conversationResizeStartRatio = DEFAULT_CONVERSATION_RATIO;
let conversationResizeTrackSpace = 0;
let conversationSizeStorageErrorReported = false;
let authTokenPromise = null;
let resolveAuthToken = null;
let pendingSessionPassword = null;
function setUpdateMessage(state, title, detail) {
  updateMessage.dataset.state = state;
  updateResultTitle.textContent = title;
  updateResultDetail.textContent = detail;
}

async function checkForUpdate() {
  void UPDATE_CHECK_CACHE_MS;
  void UPDATE_CHECK_URL;
  setUpdateMessage(
    "idle",
    "Private website ready",
    "Automatic update downloads are disabled by the local-only security policy. Use your existing JARVIS installer or package updater.",
  );
}

updateButton.addEventListener("click", () => {
  updateModal.showModal();
  void checkForUpdate();
});

document.getElementById("close-update").addEventListener("click", () => {
  updateModal.close();
});

openPrivateSiteButton.addEventListener("click", async () => {
  let localPassword = privateSitePassword.value.trim();
  let refocusPassword = false;
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(localPassword)) {
    setUpdateMessage(
      "error",
      "Local password required",
      "Enter your current local JARVIS password to create one-time access.",
    );
    privateSitePassword.focus();
    return;
  }
  openPrivateSiteButton.disabled = true;
  privateSitePassword.disabled = true;
  setUpdateMessage(
    "checking",
    "Creating one-time access",
    "Connecting to the protected JARVIS website…",
  );
  try {
    const result = await api("/website/login-code", {
      method: "POST",
      body: "{}",
    }, localPassword);
    if (
      typeof result.code !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(result.code) ||
      typeof result.website_url !== "string"
    ) {
      throw new Error("The local app returned invalid one-time access details.");
    }
    const websiteUrl = new URL(result.website_url);
    if (
      websiteUrl.protocol !== "https:" ||
      websiteUrl.username ||
      websiteUrl.password ||
      websiteUrl.pathname !== "/" ||
      websiteUrl.search ||
      websiteUrl.hash
    ) {
      throw new Error("The configured protected website URL is invalid.");
    }
    websiteUrl.hash = `jarvis-code=${result.code}`;
    setUpdateMessage(
      "checking",
      "Opening private website",
      "Redirecting with secure one-time access…",
    );
    window.location.assign(websiteUrl.href);
  } catch (error) {
    const detail =
      error instanceof Error && error.message === "Authentication required."
        ? "The local JARVIS password was not accepted. Check it and try again."
        : error instanceof Error
          ? error.message
          : "An unexpected one-time login error occurred.";
    setUpdateMessage(
      "error",
      "Could not open the private website",
      detail,
    );
    refocusPassword = true;
  } finally {
    localPassword = "";
    privateSitePassword.value = "";
    privateSitePassword.disabled = false;
    openPrivateSiteButton.disabled = false;
    if (refocusPassword) privateSitePassword.focus();
  }
});

function setText(id, value) {
  const element = document.getElementById(id);
  if (!element) return;
  const nextValue = String(value);
  if (element.textContent !== nextValue) element.textContent = nextValue;
}

function containsTamilScript(text) {
  return TAMIL_SCRIPT.test(text);
}

function requestsSpokenReply(message) {
  return (
    /^\s*(?:(?:(?:can|could|would)\s+you|please)\s+)?(?:please\s+)?(?:speak|say|read|repeat)\b/i.test(message) ||
    /\b(?:speak|say|read|repeat|tell|talk|pronounce)\b.*\b(?:aloud|out loud|in (?:a |your )?voice|with (?:your )?voice|verbally|as audio|by voice)\b/i.test(message)
  );
}

function isSpokenFollowUp(message) {
  return /^(?:please\s+)?(?:(?:say|speak|read|repeat|tell)(?:\s+(?:it|that|the previous reply))?\s+)?(?:in (?:a |your )?voice|with (?:your )?voice|aloud|out loud|as audio|verbally|by voice)(?:\s+please)?[.!?]*$/i.test(
    message.trim(),
  );
}

function stripOptionalWakeWord(text) {
  const normalized = text.trim();
  const escapedWakeWord = wakeWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const wakeWordPattern = new RegExp(
    `^${escapedWakeWord}(?:[,.:;!? ]+|$)`,
    "iu",
  );
  const match = wakeWordPattern.exec(normalized);
  return match ? normalized.slice(match[0].length).trim() : normalized;
}

function voiceListeningDescription() {
  if (liveVoiceActive) {
    return `JARVIS Live (Google Engine) active. Speak naturally; "${wakeWord}" is optional.`;
  }
  return `Listening locally. Speak naturally; "${wakeWord}" is optional. JARVIS responds after each pause.`;
}

function microphoneOffDescription() {
  return `Microphone is off. Spoken replies are ${preferences.speechOutputEnabled ? "on" : "off"}.`;
}

function scheduleTranscriptScroll() {
  if (!preferences.autoScroll || transcriptScrollFrame !== 0) return;
  transcriptScrollFrame = window.requestAnimationFrame(() => {
    transcriptScrollFrame = 0;
    transcript.scrollTop = transcript.scrollHeight;
  });
}

function updateVoiceControls() {
  const voiceButton = document.getElementById("voice-button");
  const liveBadge = document.getElementById("live-badge");
  const reactorCaption = reactor.querySelector(".reactor-caption");
  const voiceLinkElement = document.getElementById("voice-availability");
  const offlineActive = isOfflineMode();
  const effectiveLiveReady = liveVoiceAvailable && !offlineActive;
  const state = !voiceAvailable
    ? "setup"
    : voiceEnabled
      ? "on"
      : "off";
  voiceButton.disabled = !voiceAvailable;
  voiceButton.dataset.enabled = String(voiceEnabled);
  voiceButton.dataset.state = state;
  voiceButton.title = !voiceAvailable
    ? "Voice setup required"
    : liveVoiceActive
      ? "JARVIS Live on (click to stop)"
      : voiceEnabled
        ? offlineActive
          ? "Offline Google Voice listening (click to stop)"
          : "Microphone on"
        : effectiveLiveReady
          ? "Start JARVIS Live (Google Voice)"
          : "Start Google Voice Engine (Offline Ready)";
  voiceButton.setAttribute(
    "aria-label",
    !voiceAvailable
      ? "Google Voice configuration is required"
      : voiceEnabled
        ? "Disable voice interaction"
        : effectiveLiveReady
          ? "Enable JARVIS Live voice interaction"
          : "Enable Google Voice interaction (Offline Ready)",
  );
  if (liveBadge) {
    liveBadge.dataset.live = liveVoiceActive
      ? "active"
      : effectiveLiveReady
        ? "ready"
        : "offline";
    liveBadge.innerHTML = liveVoiceActive
      ? "<span></span> JARVIS LIVE · ON"
      : effectiveLiveReady
        ? "<span></span> JARVIS LIVE"
        : "<span></span> OFFLINE READY";
  }
  if (reactorCaption) {
    reactorCaption.textContent = liveVoiceActive
      ? "LIVE ACTIVE"
      : effectiveLiveReady
        ? "JARVIS LIVE"
        : offlineActive
          ? "OFFLINE VOICE"
          : "VOICE LINK";
  }
  if (voiceLinkElement && voiceAvailable) {
    const label = liveVoiceActive
      ? "JARVIS LIVE"
      : effectiveLiveReady
        ? "LIVE READY"
        : "OFFLINE READY";
    setText("voice-availability", label);
    voiceLinkElement.dataset.state = "ready";
  }
  setText(
    "stage-description",
    !voiceAvailable
      ? "Google Voice is unavailable."
      : voiceEnabled
        ? voiceListeningDescription()
        : microphoneOffDescription(),
  );
}

function toPcmChunk(samples) {
  const pcm = new Int16Array(samples.length);
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index]));
    pcm[index] = sample < 0 ? sample * 32768 : sample * 32767;
  }
  return pcm.buffer;
}

function getLivePlaybackAudioContext() {
  if (!livePlaybackContext || livePlaybackContext.state === "closed") {
    try {
      livePlaybackContext = new AudioContext({ sampleRate: 24000 });
    } catch {
      livePlaybackContext = new AudioContext();
    }
  }
  return livePlaybackContext;
}

function unlockAudioPlayback() {
  try {
    voicePlaybackUserActivated = true;
    voicePlaybackContext ||= new AudioContext();
    if (voicePlaybackContext.state === "suspended") {
      void voicePlaybackContext.resume().catch((error) => {
        addLine("SYSTEM", `Audio output could not start: ${error.message}`, "system-line");
      });
    }
    const liveCtx = getLivePlaybackAudioContext();
    if (liveCtx.state === "suspended") {
      void liveCtx.resume().catch(() => {});
    }
  } catch (error) {
    addLine("SYSTEM", `Audio output could not start: ${error.message}`, "system-line");
  }
}

document.addEventListener("pointerdown", unlockAudioPlayback, { once: true });
document.addEventListener("keydown", unlockAudioPlayback, { once: true });

function setState(state) {
  reactor.dataset.state = state;
  if (state !== previousReactorState) {
    reactor.dataset.motion = REACTOR_MOTIONS[reactorMotionIndex];
    reactorMotionIndex = (reactorMotionIndex + 1) % REACTOR_MOTIONS.length;
  }
  previousReactorState = state;
  reactor.setAttribute("aria-label", `Assistant ${state.toLowerCase()}`);
  stateLabel.textContent = state;
  setText("session-state", state === "IDLE" ? "READY" : state);
}

function setAssistantStatus(online) {
  const statusElement = document.getElementById("assistant-status");
  if (!statusElement) return;
  statusElement.dataset.state = online ? "online" : "offline";
  statusElement.textContent = `ASSISTANT STATUS : ${online ? "ONLINE" : "OFFLINE"}`;
  statusElement.style.color = online ? "var(--cyan)" : "#ff9e9e";
}

function recoverAfterSpeechFailure() {
  if (liveVoiceActive) {
    setState("LISTENING");
    return;
  }
  if (voiceEnabled) {
    setState("LISTENING");
    window.setTimeout(() => void startVoiceCapture(), 500);
  } else {
    setState("IDLE");
  }
}

async function createVoiceCaptureProcessor(context) {
  if (!context.audioWorklet || typeof context.createBufferSource !== "function") {
    throw new Error("This browser does not support local audio worklets.");
  }
  let workletModule = voiceCaptureWorkletModules.get(context);
  if (!workletModule) {
    workletModule = context.audioWorklet.addModule("/voice-capture-worklet.js");
    voiceCaptureWorkletModules.set(context, workletModule);
  }
  try {
    await workletModule;
  } catch (error) {
    voiceCaptureWorkletModules.delete(context);
    throw error;
  }
  return new AudioWorkletNode(context, "jarvis-capture");
}

function applyUnlockMethod() {
  if (authMode !== "login") return;
  const isPin = activeUnlockMethod === "pin" && accountHasPin;
  if (authPinSection) authPinSection.hidden = !isPin;
  if (authPasswordSection) authPasswordSection.hidden = isPin;
  if (sessionPassword) sessionPassword.required = !isPin;
  if (authSubtitle) {
    authSubtitle.textContent = isPin
      ? "Enter your 4-digit PIN for instant access"
      : "Enter your master password to unlock JARVIS.";
  }
  if (toggleAuthModeBtn) {
    toggleAuthModeBtn.textContent = isPin
      ? "Use Master Password"
      : "Use 4-Digit PIN";
  }
  if (authSubmitButton) {
    authSubmitButton.textContent = isPin ? "UNLOCK WITH PIN" : "UNLOCK";
  }
  if (isPin && authPinInput) {
    authPinInput.focus();
  } else if (!isPin && sessionPassword) {
    sessionPassword.focus();
  }
}

if (toggleAuthModeBtn) {
  toggleAuthModeBtn.addEventListener("click", () => {
    activeUnlockMethod = activeUnlockMethod === "pin" ? "password" : "pin";
    applyUnlockMethod();
  });
}

if (authPinInput) {
  authPinInput.addEventListener("input", () => {
    const pin = (authPinInput.value || "").replace(/\D/g, "").slice(0, 4);
    authPinInput.value = pin;
    authError.textContent = "";
    if (pin.length === 4) {
      authForm.requestSubmit();
    }
  });
}

function applyAuthModalMode(mode) {
  authMode = mode === "signup" ? "signup" : "login";
  const isSignup = authMode === "signup";
  if (authKicker) {
    authKicker.textContent = isSignup
      ? "FIRST-TIME SETUP // CREATE ACCOUNT"
      : "LOCAL ACCESS // AUTHENTICATION REQUIRED";
  }
  if (authTitle) {
    authTitle.textContent = isSignup ? "Sign up for JARVIS" : "Unlock JARVIS";
  }
  if (authUsernameField) authUsernameField.hidden = !isSignup;
  if (authUsernameInput) authUsernameInput.required = isSignup;
  if (authConfirmPasswordField) authConfirmPasswordField.hidden = !isSignup;
  if (authConfirmPasswordInput) authConfirmPasswordInput.required = isSignup;
  if (authSignupPinField) authSignupPinField.hidden = !isSignup;

  if (isSignup) {
    if (authSubtitle) {
      authSubtitle.textContent = "Create your master credentials and optional 4-digit PIN.";
    }
    if (authPinSection) authPinSection.hidden = true;
    if (authPasswordSection) authPasswordSection.hidden = false;
    if (sessionPassword) {
      sessionPassword.required = true;
      sessionPassword.autocomplete = "new-password";
    }
    if (authSwitchActions) authSwitchActions.hidden = true;
    if (authSubmitButton) authSubmitButton.textContent = "SIGN UP & UNLOCK";
  } else {
    if (sessionPassword) sessionPassword.autocomplete = "current-password";
    if (authSwitchActions) authSwitchActions.hidden = !accountHasPin;
    activeUnlockMethod = accountHasPin ? "pin" : "password";
    applyUnlockMethod();
  }
}

async function readJsonSafely(response, fallbackMessage = "Unexpected response from server.") {
  const raw = await response.text();
  if (!raw || !raw.trim()) {
    return {};
  }
  try {
    return JSON.parse(raw);
  } catch {
    if (/^<!doctype\s+html|^<html\b/i.test(raw.trim())) {
      throw new Error(
        "The server returned an HTML page instead of JSON. Refresh the app or check that the JARVIS backend is running."
      );
    }
    throw new Error(fallbackMessage);
  }
}

async function refreshAuthMode() {
  try {
    const authRes = await fetch("/auth/status", { credentials: "same-origin" });
    backendReachable = true;
    if (authRes.ok) {
      const authData = await readJsonSafely(authRes);
      accountHasPin = authData?.hasPin === true;
      applyAuthModalMode(authData?.needsSignup ? "signup" : "login");
      return;
    }
  } catch {
    backendReachable = false;
  }
  applyAuthModalMode("login");
}

function obtainToken(errorMessage = "") {
  if (sessionToken) return Promise.resolve(true);
  if (authTokenPromise) return authTokenPromise;

  authError.textContent = errorMessage;
  sessionPassword.value = "";
  if (authPinInput) authPinInput.value = "";
  if (authConfirmPasswordInput) authConfirmPasswordInput.value = "";
  if (authUsernameInput) authUsernameInput.value = "";
  if (authSignupPinInput) authSignupPinInput.value = "";
  authTokenPromise = new Promise((resolve) => {
    resolveAuthToken = resolve;
  });
  if (!authModal.open) authModal.showModal();
  if (authMode === "signup" && authUsernameInput) {
    authUsernameInput.focus();
  } else if (activeUnlockMethod === "pin" && accountHasPin && authPinInput) {
    authPinInput.focus();
  } else if (sessionPassword) {
    sessionPassword.focus();
  }
  return authTokenPromise;
}

function finishAuthTokenPrompt(accepted) {
  const resolve = resolveAuthToken;
  resolveAuthToken = null;
  authTokenPromise = null;
  if (authModal.open) authModal.close();
  if (resolve) resolve(accepted);
}

authModal.addEventListener("cancel", (event) => {
  event.preventDefault();
});

async function authenticatedFetch(path, options = {}, tokenOverride, config = {}) {
  const useTokenOverride = tokenOverride !== undefined;
  const promptForAuth = config.promptForAuth !== false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const errorMessage = attempt === 0 ? "" : "Session expired or locked. Unlock JARVIS to continue.";
    if (!useTokenOverride) {
      if (!promptForAuth && !sessionToken) {
        const err = new Error("Unlock JARVIS to access this synced setting.");
        err.code = "AUTH_REQUIRED";
        throw err;
      }
      if (promptForAuth && !(await obtainToken(errorMessage))) {
        throw new Error("A local session password is required.");
      }
    }
    const token = useTokenOverride ? tokenOverride : sessionToken;
    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS,
    );
    let response;
    try {
      response = await fetch(path, {
        ...options,
        credentials: "same-origin",
        signal: controller.signal,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error(
          "The request timed out. Check that the JARVIS server is running.",
        );
      }
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
    if (response.status !== 401) return response;
    if (useTokenOverride) return response;

    sessionToken = null;
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
    if (!promptForAuth) {
      const err = new Error("Unlock JARVIS to access this synced setting.");
      err.code = "AUTH_REQUIRED";
      throw err;
    }
    await refreshAuthMode();
    if (attempt === 1) {
      throw new Error("Authentication rejected. Enter your password to unlock JARVIS.");
    }
  }
  throw new Error("The authenticated request could not be completed.");
}

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authError.textContent = "";

  if (authSubmitButton) authSubmitButton.disabled = true;
  try {
    if (authMode === "signup") {
      const username = (authUsernameInput?.value || "").trim();
      const password = sessionPassword.value;
      const confirmPassword = authConfirmPasswordInput?.value || "";
      const pin = (authSignupPinInput?.value || "").trim();

      if (username.length < 2 || username.length > 40) {
        authError.textContent = "Choose a username between 2 and 40 characters.";
        authUsernameInput?.focus();
        return;
      }
      if (!password || password.length < 4) {
        authError.textContent = "Password must be at least 4 characters.";
        sessionPassword.focus();
        return;
      }
      if (password !== confirmPassword) {
        authError.textContent = "Passwords do not match.";
        authConfirmPasswordInput?.focus();
        return;
      }
      if (pin && !/^\d{4}$/.test(pin)) {
        authError.textContent = "PIN must be exactly 4 numeric digits.";
        authSignupPinInput?.focus();
        return;
      }

      const res = await fetch("/auth/signup", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, confirmPassword, pin }),
      });
      const body = await readJsonSafely(res, "Could not read sign-up response.");
      if (!res.ok) {
        authError.textContent = typeof body.detail === "string" ? body.detail : "Could not create account.";
        return;
      }
      if (!body.token) {
        authError.textContent = "Server did not return a session token. Please refresh and try again.";
        return;
      }
      sessionToken = body.token;
      accountHasPin = body.hasPin === true || Boolean(pin);
      if (typeof body.username === "string" && body.username.trim()) {
        defaultOwnerName = body.username.trim();
        if (!ownerNameCustomized) {
          preferences = { ...preferences, ownerName: defaultOwnerName };
        }
      }
      applyAuthModalMode("login");
      sessionPassword.value = "";
      if (authConfirmPasswordInput) authConfirmPasswordInput.value = "";
      if (authUsernameInput) authUsernameInput.value = "";
      if (authSignupPinInput) authSignupPinInput.value = "";
      finishAuthTokenPrompt(true);
      return;
    }

    // Login mode: check if 4-digit PIN is active
    if (activeUnlockMethod === "pin" && accountHasPin) {
      const pin = (authPinInput?.value || "").trim();
      if (!pin || pin.length !== 4) {
        authError.textContent = "Enter your 4-digit PIN.";
        authPinInput?.focus();
        return;
      }

      const res = await fetch("/auth/unlock-pin", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const body = await readJsonSafely(res, "Could not read unlock response.");
      if (!res.ok) {
        authError.textContent = typeof body.detail === "string" ? body.detail : "Incorrect PIN. Try again.";
        if (authPinInput) {
          authPinInput.value = "";
          authPinInput.focus();
        }
        return;
      }
      if (!body.token) {
        authError.textContent = "Server did not return a session token. Please refresh and try again.";
        return;
      }
      sessionToken = body.token;
      if (authPinInput) authPinInput.value = "";
      finishAuthTokenPrompt(true);
      return;
    }

    // Master password login
    const password = sessionPassword.value;
    if (!password) {
      authError.textContent = "Password is required.";
      sessionPassword.focus();
      return;
    }

    const res = await fetch("/auth/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const body = await readJsonSafely(res, "Could not read unlock response.");
    if (!res.ok) {
      authError.textContent = typeof body.detail === "string" ? body.detail : "Incorrect password. Try again.";
      sessionPassword.value = "";
      sessionPassword.focus();
      return;
    }
    if (!body.token) {
      authError.textContent = "Server did not return a session token. Please refresh and try again.";
      return;
    }
    sessionToken = body.token;
    sessionPassword.value = "";
    finishAuthTokenPrompt(true);
  } catch (error) {
    authError.textContent = error instanceof Error ? error.message : "Authentication failed.";
  } finally {
    if (authSubmitButton) authSubmitButton.disabled = false;
  }
});

document.getElementById("cancel-auth").addEventListener("click", () => {
  document.getElementById("connection-label").textContent = "PASSWORD REQUIRED";
  finishAuthTokenPrompt(false);
});

window.addEventListener("pagehide", () => {
  if (!sessionToken) return;
  const tokenToRevoke = sessionToken;
  sessionToken = null;
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    const payload = new Blob([JSON.stringify({ token: tokenToRevoke })], {
      type: "application/json",
    });
    navigator.sendBeacon("/auth/logout", payload);
  } catch {
    // Ignore unload beacon failures
  }
});

async function api(path, options = {}, tokenOverride, config = {}) {
  const response = await authenticatedFetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  }, tokenOverride, config);
  if (!response.ok) {
    let detail = `Local request failed (${response.status}).`;
    let fallbackBody = null;
    try {
      const body = await readJsonSafely(response, detail);
      fallbackBody = body;
      if (typeof body.detail === "string") detail = body.detail;
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : detail);
    }
    const err = new Error(detail);
    if (fallbackBody && fallbackBody.local_gemma_browser_fallback === true) {
      err.localGemmaFallback = true;
      err.localGemmaModel = fallbackBody.model || LOCAL_GEMMA_MODEL_ID;
    }
    throw err;
  }
  return readJsonSafely(response, `Invalid JSON response from ${path}.`);
}

let chatHistoryEntries = [];
try {
  const savedHistoryRaw = localStorage.getItem(CHAT_HISTORY_KEY);
  const parsedHistory = savedHistoryRaw ? JSON.parse(savedHistoryRaw) : [];
  if (Array.isArray(parsedHistory)) {
    chatHistoryEntries = parsedHistory
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          (item.speaker === "YOU" || item.speaker === "JARVIS") &&
          typeof item.text === "string" &&
          item.text.trim().length > 0,
      )
      .slice(-MAX_CHAT_HISTORY_ENTRIES);
  }
} catch {
  chatHistoryEntries = [];
}

function saveStoredChatHistory() {
  try {
    localStorage.setItem(
      CHAT_HISTORY_KEY,
      JSON.stringify(chatHistoryEntries.slice(-MAX_CHAT_HISTORY_ENTRIES)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function formatHistoryTimestamp(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "--";
  try {
    return date.toLocaleString("en-IN", {
      timeZone: IST_TIME_ZONE,
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: !preferences.clock24Hour,
    });
  } catch {
    return date.toLocaleTimeString();
  }
}

function renderChatHistoryPane() {
  const listEl = document.getElementById("history-list");
  const countEl = document.getElementById("history-count");
  const searchEl = document.getElementById("history-search");
  if (!listEl) return;

  const query = (searchEl?.value || "").trim().toLowerCase();
  const filtered = query
    ? chatHistoryEntries.filter(
        (item) =>
          item.text.toLowerCase().includes(query) ||
          (item.speakerLabel || item.speaker).toLowerCase().includes(query) ||
          (item.mode || "").toLowerCase().includes(query),
      )
    : chatHistoryEntries;

  if (countEl) {
    countEl.textContent = `${filtered.length} MESSAGE${filtered.length === 1 ? "" : "S"}`;
  }

  listEl.replaceChildren();
  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = query
      ? "No saved messages match your search."
      : "No saved chat history yet. Start talking or messaging with JARVIS.";
    listEl.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (let i = filtered.length - 1; i >= 0; i -= 1) {
    const entry = filtered[i];
    const card = document.createElement("article");
    card.className = "history-item";
    card.dataset.speaker = entry.speaker;

    const head = document.createElement("div");
    head.className = "history-item-head";

    const speakerSpan = document.createElement("span");
    speakerSpan.className = "history-item-speaker";
    speakerSpan.textContent =
      entry.speaker === "YOU"
        ? entry.speakerLabel || preferences.userMessageName || "YOU"
        : "JARVIS";

    const metaSpan = document.createElement("span");
    metaSpan.className = "history-item-meta";

    const modeBadge = document.createElement("span");
    modeBadge.className = "history-item-mode";
    modeBadge.textContent = (entry.mode || "chat").toUpperCase();

    const timeSpan = document.createElement("time");
    timeSpan.dateTime = entry.timestamp || "";
    timeSpan.textContent = formatHistoryTimestamp(entry.timestamp);

    metaSpan.append(modeBadge, timeSpan);
    head.append(speakerSpan, metaSpan);

    const textP = document.createElement("p");
    textP.className = "history-item-text";
    textP.textContent = entry.text;

    card.append(head, textP);
    fragment.appendChild(card);
  }
  listEl.appendChild(fragment);
}

function createHistoryId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `hist-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function recordChatHistoryEntry(speaker, text, options = {}) {
  const cleanText = String(text || "").trim();
  if ((speaker !== "YOU" && speaker !== "JARVIS") || !cleanText) return;

  const entry = {
    id: options.id || createHistoryId(),
    speaker,
    speakerLabel:
      speaker === "YOU"
        ? preferences.userMessageName || "SYSTEM USER"
        : "JARVIS",
    text: cleanText,
    timestamp: options.timestamp || new Date().toISOString(),
    mode:
      options.mode === "voice" || options.mode === "live" || options.mode === "offline"
        ? options.mode
        : "chat",
  };

  if (chatHistoryEntries.some((item) => item.id === entry.id)) return;
  chatHistoryEntries.push(entry);
  if (chatHistoryEntries.length > MAX_CHAT_HISTORY_ENTRIES) {
    chatHistoryEntries = chatHistoryEntries.slice(-MAX_CHAT_HISTORY_ENTRIES);
  }
  saveStoredChatHistory();
  if (document.getElementById("history-view")?.classList.contains("active")) {
    renderChatHistoryPane();
  }

  if (sessionToken && navigator.onLine) {
    void api(
      "/api/history",
      {
        method: "POST",
        body: JSON.stringify(entry),
      },
      undefined,
      { promptForAuth: false },
    ).catch(() => {});
  }
}

async function syncChatHistoryFromServer() {
  if (!sessionToken || !navigator.onLine) return;
  try {
    const data = await api("/api/history", {}, undefined, { promptForAuth: false });
    if (!Array.isArray(data?.entries)) return;
    const byId = new Map();
    for (const item of data.entries) {
      if (item && typeof item.id === "string" && item.text) {
        byId.set(item.id, item);
      }
    }
    for (const localItem of chatHistoryEntries) {
      if (localItem && typeof localItem.id === "string" && !byId.has(localItem.id)) {
        byId.set(localItem.id, localItem);
        void api(
          "/api/history",
          { method: "POST", body: JSON.stringify(localItem) },
          undefined,
          { promptForAuth: false },
        ).catch(() => {});
      }
    }
    chatHistoryEntries = Array.from(byId.values())
      .sort((a, b) => Date.parse(a.timestamp || "") - Date.parse(b.timestamp || ""))
      .slice(-MAX_CHAT_HISTORY_ENTRIES);
    saveStoredChatHistory();
    renderChatHistoryPane();
  } catch {
    // Keep local history available offline
  }
}

function addLine(speaker, text, className, systemTone = "error", lineOptions = {}) {
  if (
    speaker === "JARVIS" &&
    className !== "system-message" &&
    className !== "thinking-message"
  ) {
    lastAssistantReply = String(text);
  }
  const line = document.createElement("div");
  line.className = `message ${className || ""}`;
  if (speaker === "SYSTEM" && className === "system-line") {
    line.dataset.tone = systemTone;
  }
  const content = document.createElement("div");
  const label = document.createElement("small");
  label.textContent =
    speaker === "YOU"
      ? preferences.userMessageName
      : speaker === "JARVIS"
        ? "JARVI"
        : speaker;
  const body = document.createElement("p");
  if (className === "thinking-message") {
    body.textContent = "Thinking";
    const dots = document.createElement("span");
    dots.className = "thinking-dots";
    dots.setAttribute("aria-hidden", "true");
    for (let index = 0; index < 3; index += 1) {
      dots.appendChild(document.createElement("span"));
    }
    body.appendChild(dots);
  } else {
    body.textContent = text;
  }
  if (className === "speaker-assistant") {
    body.className = "message-assistant-bubble";
  } else if (speaker === "SYSTEM" && className === "system-line") {
    body.className = "message-system-bubble";
  }
  const avatar = document.createElement("span");
  avatar.className = "message-avatar";
  if (speaker === "SYSTEM") {
    avatar.classList.add("system-message-avatar");
    avatar.textContent = "◫";
  } else if (speaker === "YOU") {
    avatar.textContent = "⚙";
  } else {
    const icon = document.createElement("img");
    icon.className = "message-reactor-icon";
    icon.src = "/icon.svg?v=3";
    icon.alt = "";
    avatar.append(icon);
  }
  avatar.setAttribute("aria-hidden", "true");
  const speakerHeader = document.createElement("div");
  speakerHeader.className = "message-speaker";
  if (speaker === "JARVIS") {
    label.setAttribute("aria-hidden", "true");
    speakerHeader.setAttribute("role", "group");
    speakerHeader.setAttribute("aria-label", "JARVIS");
    speakerHeader.append(label, avatar);
  } else if (speaker === "YOU") {
    speakerHeader.append(label, avatar);
  } else {
    speakerHeader.append(avatar, label);
  }
  content.appendChild(speakerHeader);
  if (speaker === "YOU") {
    const bubble = document.createElement("div");
    bubble.className = "message-user-bubble";
    bubble.append(body);
    content.appendChild(bubble);
  } else {
    content.appendChild(body);
  }
  line.appendChild(content);
  transcript.appendChild(line);
  if (preferences.autoScroll) transcript.scrollTop = transcript.scrollHeight;

  if (
    !lineOptions.skipHistory &&
    (speaker === "YOU" || speaker === "JARVIS") &&
    className !== "system-message" &&
    className !== "thinking-message"
  ) {
    recordChatHistoryEntry(speaker, text, {
      mode: lineOptions.historyMode || "chat",
    });
  }

  return line;
}

function conversationTrackSpace() {
  const styles = getComputedStyle(homeView);
  const verticalPadding =
    Number.parseFloat(styles.paddingTop) + Number.parseFloat(styles.paddingBottom);
  const rowGap = Number.parseFloat(styles.rowGap) || 0;
  return Math.max(
    0,
    homeView.clientHeight -
      verticalPadding -
      rowGap * 2 -
      CONVERSATION_RESIZER_TRACK_HEIGHT,
  );
}

function conversationRatioBounds(trackSpace = conversationTrackSpace()) {
  const styles = getComputedStyle(homeView);
  const configuredHeroMin =
    Number.parseFloat(styles.getPropertyValue("--hero-min")) || 0;
  const heroMin = Math.max(configuredHeroMin, 112);
  const conversationMin =
    Number.parseFloat(styles.getPropertyValue("--conversation-min")) || 0;
  if (trackSpace < heroMin + conversationMin || trackSpace <= 0) {
    return { min: 0.35, max: 0.65 };
  }
  return {
    min: conversationMin / trackSpace,
    max: 1 - heroMin / trackSpace,
  };
}

function applyReactorScale() {
  const stage = document.querySelector(".assistant-stage");
  const reactor = document.querySelector(".stage-grid > .reactor");
  if (!stage || !reactor) return;
  const availableHeight = stage.clientHeight;
  const availableWidth = stage.clientWidth;
  stage.dataset.density =
    availableHeight < 180
      ? "compact"
      : availableHeight < 240
        ? "medium"
        : "regular";
  const size = Math.max(
    88,
    Math.min(
      232,
      availableHeight - 24,
      availableWidth * 0.28,
    ),
  );
  reactor.style.setProperty("--reactor-size", `${Math.round(size)}px`);
  reactor.style.width = `${Math.round(size)}px`;
  reactor.style.height = `${Math.round(size)}px`;
}

let reactorScaleFrame = 0;
function scheduleReactorScale() {
  if (reactorScaleFrame) return;
  reactorScaleFrame = window.requestAnimationFrame(() => {
    reactorScaleFrame = 0;
    applyReactorScale();
  });
}

function setConversationRatio(ratio) {
  const bounds = conversationRatioBounds();
  conversationRatio = Math.max(bounds.min, Math.min(bounds.max, ratio));
  const trackSpace = conversationTrackSpace();
  const heroHeight = Math.max(
    0,
    trackSpace * (1 - conversationRatio),
  );
  const conversationHeight = Math.max(
    0,
    trackSpace * conversationRatio,
  );
  homeView.style.gridTemplateRows =
    `${heroHeight}px 16px ${conversationHeight}px`;
  conversationResizer.setAttribute("aria-valuemin", String(Math.round(bounds.min * 100)));
  conversationResizer.setAttribute("aria-valuemax", String(Math.round(bounds.max * 100)));
  conversationResizer.setAttribute("aria-valuenow", String(Math.round(conversationRatio * 100)));
  conversationResizer.setAttribute(
    "aria-valuetext",
    `Conversation panel height ${Math.round(conversationRatio * 100)} percent of the workspace`,
  );
  scheduleReactorScale();
}

function persistConversationRatio() {
  try {
    localStorage.setItem(CONVERSATION_SIZE_KEY, String(conversationRatio));
  } catch (error) {
    if (conversationSizeStorageErrorReported) return;
    conversationSizeStorageErrorReported = true;
    addLine(
      "SYSTEM",
      `Conversation height could not be saved: ${error.message}`,
      "system-line",
    );
  }
}

function restoreConversationRatio() {
  setConversationRatio(DEFAULT_CONVERSATION_RATIO);
  try {
    const savedRatio = localStorage.getItem(CONVERSATION_SIZE_KEY);
    if (savedRatio === null) return;
    const ratio = Number(savedRatio);
    // Upgrade the previous default while retaining custom divider positions.
    if (ratio === 0.64) {
      setConversationRatio(DEFAULT_CONVERSATION_RATIO);
      persistConversationRatio();
      return;
    }
    if (!Number.isFinite(ratio) || ratio < 0.35 || ratio > 0.8) {
      addLine(
        "SYSTEM",
        "Saved conversation height is invalid; the default layout was restored.",
        "system-line",
        "processing",
      );
      return;
    }
    setConversationRatio(ratio);
  } catch (error) {
    addLine(
      "SYSTEM",
      `Conversation height could not be restored: ${error.message}`,
      "system-line",
    );
  }
}

function saveConversationRatioFromKey(event) {
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    const step = event.shiftKey ? 0.08 : 0.04;
    setConversationRatio(
      conversationRatio + (event.key === "ArrowUp" ? step : -step),
    );
  } else if (event.key === "Home") {
    setConversationRatio(conversationRatioBounds().min);
  } else if (event.key === "End") {
    setConversationRatio(conversationRatioBounds().max);
  } else {
    return;
  }
  event.preventDefault();
  persistConversationRatio();
}

conversationResizer.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 && event.pointerType === "mouse") return;
  event.preventDefault();
  conversationResizePointerId = event.pointerId;
  conversationResizeStartY = event.clientY;
  conversationResizeStartRatio = conversationRatio;
  conversationResizeTrackSpace = conversationTrackSpace();
  conversationResizer.setPointerCapture(event.pointerId);
  document.body.dataset.conversationResizing = "true";
});

conversationResizer.addEventListener("pointermove", (event) => {
  if (event.pointerId !== conversationResizePointerId) return;
  const delta = (conversationResizeStartY - event.clientY) /
    Math.max(1, conversationResizeTrackSpace);
  setConversationRatio(conversationResizeStartRatio + delta);
});

function finishConversationResize(event) {
  if (event.pointerId !== conversationResizePointerId) return;
  conversationResizePointerId = null;
  delete document.body.dataset.conversationResizing;
  if (conversationResizer.hasPointerCapture(event.pointerId)) {
    conversationResizer.releasePointerCapture(event.pointerId);
  }
  persistConversationRatio();
}

conversationResizer.addEventListener("pointerup", finishConversationResize);
conversationResizer.addEventListener("pointercancel", finishConversationResize);
conversationResizer.addEventListener("keydown", saveConversationRatioFromKey);
conversationResizer.addEventListener("dblclick", () => {
  setConversationRatio(DEFAULT_CONVERSATION_RATIO);
  persistConversationRatio();
});
window.addEventListener("resize", () => setConversationRatio(conversationRatio));
restoreConversationRatio();

function applyPreferences() {
  previewMiniTheme(preferences.accent);
  document.documentElement.dataset.theme = preferences.themeMode;
  document.documentElement.style.setProperty(
    "--interface-brightness",
    String(preferences.interfaceBrightness / 100),
  );
  document.documentElement.style.setProperty(
    "--interface-font-scale",
    String(preferences.fontSizePercent / 100),
  );
  document.querySelectorAll(".speaker-user small").forEach((label) => {
    label.textContent = preferences.userMessageName;
  });
  updateSpeechOutputControl();
  const greeting = document.querySelector(".stage-copy h1");
  if (greeting) greeting.textContent = preferences.displayName
    ? `Voice link ready, ${preferences.displayName}.`
    : "Voice link ready.";
  updateClock();
}

function loadPreferences() {
  try {
    const stored = localStorage.getItem(PREFERENCES_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (
        !parsed ||
        typeof parsed !== "object" ||
        typeof parsed.displayName !== "string" ||
        parsed.displayName.length > 32 ||
        !["cyan", "violet", "amber"].includes(parsed.accent) ||
        (parsed.themeMode !== undefined &&
          !["dark", "light", "glass"].includes(parsed.themeMode)) ||
        (parsed.interfaceBrightness !== undefined &&
          (!Number.isInteger(parsed.interfaceBrightness) ||
            parsed.interfaceBrightness < 60 ||
            parsed.interfaceBrightness > 120 ||
            (parsed.interfaceBrightness - 60) % 5 !== 0)) ||
        typeof parsed.clock24Hour !== "boolean" ||
        typeof parsed.autoScroll !== "boolean"
      ) {
        throw new Error("Saved interface preferences are invalid.");
      }
      delete parsed.compactLayout;
      delete parsed.browserWakeListenerEnabled;
      const speechSpeed = parsed.speechSpeed === undefined
        ? DEFAULT_PREFERENCES.speechSpeed
        : parsed.speechSpeed;
      const speechClarity = parsed.speechClarity === undefined
        ? DEFAULT_PREFERENCES.speechClarity
        : parsed.speechClarity;
      const microphoneDeviceId = parsed.microphoneDeviceId === undefined
        ? DEFAULT_PREFERENCES.microphoneDeviceId
        : parsed.microphoneDeviceId;
      const responseLanguage = parsed.responseLanguage === undefined
        ? DEFAULT_PREFERENCES.responseLanguage
        : parsed.responseLanguage;
      const recognitionLanguage = parsed.recognitionLanguage === undefined
        ? DEFAULT_PREFERENCES.recognitionLanguage
        : parsed.recognitionLanguage;
      const themeMode = parsed.themeMode === undefined
        ? DEFAULT_PREFERENCES.themeMode
        : parsed.themeMode;
      const interfaceBrightness = Math.min(
        parsed.interfaceBrightness === undefined
          ? DEFAULT_PREFERENCES.interfaceBrightness
          : parsed.interfaceBrightness,
        100,
      );
      const fontSizePercent = parsed.fontSizePercent === undefined
        ? DEFAULT_PREFERENCES.fontSizePercent
        : typeof parsed.fontSizePercent === "number"
          ? Math.min(parsed.fontSizePercent, 100)
          : parsed.fontSizePercent;
      const ownerName = parsed.ownerName === undefined
        ? DEFAULT_PREFERENCES.ownerName
        : parsed.ownerName;
      const userMessageName = parsed.userMessageName === undefined
        ? DEFAULT_PREFERENCES.userMessageName
        : parsed.userMessageName;
      const speechOutputConfigured = parsed.speechOutputConfigured === undefined
        ? DEFAULT_PREFERENCES.speechOutputConfigured
        : parsed.speechOutputConfigured;
      const storedSpeechOutputEnabled = parsed.speechOutputEnabled === undefined
        ? DEFAULT_PREFERENCES.speechOutputEnabled
        : parsed.speechOutputEnabled;
      const speechOutputEnabled = speechOutputConfigured
        ? storedSpeechOutputEnabled
        : DEFAULT_PREFERENCES.speechOutputEnabled;
      const voiceModel = parsed.voiceModel === undefined
        ? DEFAULT_PREFERENCES.voiceModel
        : parsed.voiceModel;
      if (
        typeof speechSpeed !== "number" ||
        !Number.isFinite(speechSpeed) ||
        speechSpeed < 0.75 ||
        speechSpeed > 1.25 ||
        typeof speechClarity !== "number" ||
        !Number.isFinite(speechClarity) ||
        speechClarity < 0 ||
        speechClarity > 1 ||
        typeof microphoneDeviceId !== "string" ||
        microphoneDeviceId.length > 512 ||
        !["english", "tamil", "thanglish"].includes(responseLanguage) ||
        !["en", "ta", "hi"].includes(recognitionLanguage) ||
        !["dark", "light", "glass"].includes(themeMode) ||
        !Number.isInteger(interfaceBrightness) ||
        interfaceBrightness < 60 ||
        interfaceBrightness > 100 ||
        (interfaceBrightness - 60) % 5 !== 0 ||
        !Number.isInteger(fontSizePercent) ||
        fontSizePercent < 80 ||
        fontSizePercent > 100 ||
        (fontSizePercent - 80) % 5 !== 0 ||
        typeof speechOutputEnabled !== "boolean" ||
        typeof storedSpeechOutputEnabled !== "boolean" ||
        typeof speechOutputConfigured !== "boolean" ||
        (speechOutputConfigured && typeof parsed.speechOutputEnabled !== "boolean") ||
        typeof voiceModel !== "string" ||
        !/^[A-Za-z][A-Za-z0-9._-]{0,63}$/u.test(voiceModel) ||
        typeof ownerName !== "string" ||
        !ownerName.trim() ||
        ownerName.length > 60 ||
        /[\u0000-\u001f\u007f]/u.test(ownerName) ||
        typeof userMessageName !== "string" ||
        !userMessageName.trim() ||
        userMessageName.length > 60 ||
        /[\u0000-\u001f\u007f]/u.test(userMessageName)
      ) {
        throw new Error("Saved interface preferences are invalid.");
      }
      const speechRecognitionModelId =
        typeof parsed.speechRecognitionModelId === "string" &&
        ["gemini-4-live", "gemini-3.5-transcribe", "offline-google-voice"].includes(parsed.speechRecognitionModelId)
          ? parsed.speechRecognitionModelId
          : DEFAULT_PREFERENCES.speechRecognitionModelId;
      configuredSpeechRecognitionModelId = speechRecognitionModelId;
      preferences = {
        ...DEFAULT_PREFERENCES,
        ...parsed,
        speechSpeed,
        speechClarity,
        microphoneDeviceId,
        speechOutputEnabled,
        speechOutputConfigured,
        voiceModel,
        speechRecognitionModelId,
        responseLanguage,
        recognitionLanguage,
        themeMode,
        interfaceBrightness,
        fontSizePercent,
        ownerName: ownerName.trim(),
        userMessageName: userMessageName.trim(),
      };
      ownerNameCustomized = parsed.ownerName !== undefined;
    }
  } catch (error) {
    ownerNameCustomized = false;
    addLine("SYSTEM", `Interface preferences could not be loaded: ${error.message}`, "system-line");
  }
  applyPreferences();
}

function showSettingsSection(section) {
  activeSettingsSection = section;
  const generalSelected = section === "general";
  const providerSelected = section === "provider";
  const localSystemSelected = section === "local-system";
  const customSelected = section === "custom";
  const displaySelected = section === "display";
  const profileSelected = section === "profile";
  const contactDeveloperSelected = section === "contact-developer";
  const securitySelected = section === "security";
  generalSettingsPanel.hidden = !generalSelected;
  providerSettingsPanel.hidden = !providerSelected;
  localSystemSettingsPanel.hidden = !localSystemSelected;
  customSettingsPanel.hidden = !customSelected;
  displaySettingsPanel.hidden = !displaySelected;
  profileSettingsPanel.hidden = !profileSelected;
  contactDeveloperPanel.hidden = !contactDeveloperSelected;
  securitySettingsPanel.hidden = !securitySelected;
  generalSettingsButton.setAttribute("aria-pressed", String(generalSelected));
  providerSettingsButton.setAttribute("aria-pressed", String(providerSelected));
  localSystemSettingsButton.setAttribute("aria-pressed", String(localSystemSelected));
  customSettingsButton.setAttribute("aria-pressed", String(customSelected));
  displaySettingsButton.setAttribute("aria-pressed", String(displaySelected));
  profileSettingsButton.setAttribute("aria-pressed", String(profileSelected));
  contactDeveloperButton.setAttribute(
    "aria-pressed",
    String(contactDeveloperSelected),
  );
  securitySettingsButton.setAttribute("aria-pressed", String(securitySelected));
}

function closeSettingsForConfirmation() {
  if (!settingsModal.open) return;
  pendingSettingsReturnSection = activeSettingsSection;
  settingsModal.close();
}

function restoreSettingsAfterConfirmation() {
  if (pendingSettingsReturnSection === null) return;
  const section = pendingSettingsReturnSection;
  pendingSettingsReturnSection = null;
  if (!settingsModal.open) settingsModal.showModal();
  showSettingsSection(section);
}

function syncSettingsFields() {
  document.getElementById("display-name").value = preferences.displayName;
  document.getElementById("owner-name").value = preferences.ownerName;
  document.getElementById("user-message-name").value = preferences.userMessageName;
  accentColorSelect.value = preferences.accent;
  document.getElementById("response-language").value = preferences.responseLanguage;
  document.getElementById("recognition-language").value =
    preferences.recognitionLanguage;
  updateDesktopRecognitionLanguageStatus(
    desktopRecognitionLanguage,
    pendingDesktopRecognitionLanguage,
    desktopRecognitionLanguageEnvironmentControlled,
  );
  document.getElementById("theme-mode").value = preferences.themeMode;
  document.getElementById("interface-brightness").value =
    String(preferences.interfaceBrightness);
  updateBrightnessLabel();
  document.getElementById("interface-font-size").value =
    String(preferences.fontSizePercent);
  updateFontSizeLabel();
  document.getElementById("clock-format").value =
    preferences.clock24Hour ? "24" : "12";
  document.getElementById("auto-scroll").checked = preferences.autoScroll;
  document.getElementById("speech-speed").value = String(preferences.speechSpeed);
  document.getElementById("speech-clarity").value = String(preferences.speechClarity);
  voiceModelSelect.value = preferences.voiceModel;
  updateApiProviderControls();
  resetSpeechRecognitionModelSelection();
  microphoneDeviceSelect.replaceChildren();
  const defaultMicrophoneOption = document.createElement("option");
  defaultMicrophoneOption.value = "";
  defaultMicrophoneOption.textContent = "System default microphone";
  microphoneDeviceSelect.append(defaultMicrophoneOption);
  if (preferences.microphoneDeviceId) {
    const savedMicrophoneOption = document.createElement("option");
    savedMicrophoneOption.value = preferences.microphoneDeviceId;
    savedMicrophoneOption.textContent = "Saved microphone";
    microphoneDeviceSelect.append(savedMicrophoneOption);
    microphoneDeviceSelect.value = preferences.microphoneDeviceId;
  } else {
    microphoneDeviceSelect.value = "";
  }
  updateSpeechSettingLabels();
}

function openSettings() {
  resetPasswordForm();
  resetWebsitePasswordForm();
  const resetStatus = document.getElementById("custom-settings-reset-status");
  if (resetStatus) resetStatus.textContent = "";
  showSettingsSection("general");
  syncSettingsFields();
  if (!settingsModal.open) {
    settingsModal.showModal();
  }
  void loadPersonalProfile();
  void refreshMicrophoneDevices();
}

async function loadPersonalProfile() {
  personalProfileLoaded = false;
  document.getElementById("save-personal-profile").disabled = true;
  if (!sessionToken) {
    if (!profileNameInput.value && preferences.ownerName) {
      profileNameInput.value = preferences.ownerName;
    }
    personalProfileStatus.textContent = "Unlock JARVIS to load and sync your saved profile.";
    return;
  }
  personalProfileStatus.textContent = "Loading encrypted profile…";
  try {
    const profile = await api("/profile", {}, undefined, { promptForAuth: false });
    profileNameInput.value = profile.name;
    profileEmailInput.value = profile.email;
    profileAddressInput.value = profile.address || "";
    profileFatherNameInput.value = profile.father_name;
    personalProfileLoaded = true;
    document.getElementById("save-personal-profile").disabled = false;
    personalProfileStatus.textContent = "Profile is encrypted on this PC.";
  } catch (error) {
    personalProfileLoaded = false;
    if (error && error.code === "AUTH_REQUIRED") {
      personalProfileStatus.textContent = "Unlock JARVIS to load and sync your saved profile.";
      return;
    }
    personalProfileStatus.textContent = "Profile could not be loaded.";
    addLine("SYSTEM", error.message, "system-line");
  }
}

function updateVoiceModelChoices(models, defaultModel) {
  availableVoiceModels = new Map();
  if (Array.isArray(models)) {
    for (const model of models) {
      if (
        model &&
        typeof model.id === "string" &&
        /^[A-Za-z][A-Za-z0-9._-]{0,63}$/u.test(model.id) &&
        typeof model.name === "string" &&
        model.name.length <= 80
      ) {
        availableVoiceModels.set(model.id, model.name);
      }
    }
  }
  defaultVoiceModel = availableVoiceModels.has(defaultModel)
    ? defaultModel
    : availableVoiceModels.keys().next().value || "";
  voiceModelSelect.replaceChildren();
  for (const [modelId, modelName] of availableVoiceModels) {
    const option = document.createElement("option");
    option.value = modelId;
    option.textContent = modelName;
    voiceModelSelect.append(option);
  }
  voiceModelSelect.disabled = availableVoiceModels.size === 0;
  saveVoiceProviderButton.disabled = availableVoiceModels.size === 0;
  if (availableVoiceModels.size === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No English voice models installed";
    voiceModelSelect.append(option);
    voiceProviderStatus.textContent = "No installed English voice models are available.";
    return;
  }
  const selectedModel = availableVoiceModels.has(preferences.voiceModel)
    ? preferences.voiceModel
    : defaultVoiceModel;
  voiceModelSelect.value = selectedModel;
  preferences = { ...preferences, voiceModel: selectedModel };
  voiceProviderStatus.textContent =
    `Current English voice: ${availableVoiceModels.get(selectedModel)}.`;
}

function updateSpeechRecognitionModelChoices(
  models,
  currentModelId,
  pendingModelId,
  environmentControlled,
) {
  const previousSelection = speechRecognitionModelSelect.value;
  const modelIdPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u;
  availableSpeechRecognitionModels = new Map();
  speechRecognitionModelsAvailable = Array.isArray(models);
  configuredSpeechRecognitionModelId =
    typeof currentModelId === "string" && modelIdPattern.test(currentModelId)
      ? currentModelId
      : "";
  pendingSpeechRecognitionModelId =
    typeof pendingModelId === "string" && modelIdPattern.test(pendingModelId)
      ? pendingModelId
      : "";
  speechRecognitionModelEnvironmentControlled = environmentControlled === true;

  if (speechRecognitionModelsAvailable) {
    for (const model of models) {
      if (
        model &&
        typeof model.id === "string" &&
        modelIdPattern.test(model.id) &&
        typeof model.name === "string" &&
        model.name.length <= 120 &&
        typeof model.profile === "string" &&
        model.profile.length <= 160 &&
        !availableSpeechRecognitionModels.has(model.id)
      ) {
        availableSpeechRecognitionModels.set(model.id, {
          name: model.name,
          profile: model.profile,
        });
      }
    }
  }

  speechRecognitionModelSelect.replaceChildren();
  for (const [modelId, model] of availableSpeechRecognitionModels) {
    const option = document.createElement("option");
    option.value = modelId;
    option.textContent = `${model.name} — ${model.profile}`;
    speechRecognitionModelSelect.append(option);
  }
  if (
    configuredSpeechRecognitionModelId &&
    !availableSpeechRecognitionModels.has(configuredSpeechRecognitionModelId)
  ) {
    const option = document.createElement("option");
    option.value = configuredSpeechRecognitionModelId;
    option.textContent = `Current: ${configuredSpeechRecognitionModelId} (not detected)`;
    option.disabled = true;
    speechRecognitionModelSelect.append(option);
  }
  if (
    pendingSpeechRecognitionModelId &&
    pendingSpeechRecognitionModelId !== configuredSpeechRecognitionModelId &&
    !availableSpeechRecognitionModels.has(pendingSpeechRecognitionModelId)
  ) {
    const option = document.createElement("option");
    option.value = pendingSpeechRecognitionModelId;
    option.textContent = `Saved: ${pendingSpeechRecognitionModelId} (not detected)`;
    option.disabled = true;
    speechRecognitionModelSelect.append(option);
  }
  if (availableSpeechRecognitionModels.size === 0 &&
      !configuredSpeechRecognitionModelId) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No installed local models found";
    option.disabled = true;
    speechRecognitionModelSelect.append(option);
  }

  const savedModelId =
    pendingSpeechRecognitionModelId || configuredSpeechRecognitionModelId;
  const selectedId = availableSpeechRecognitionModels.has(previousSelection)
    ? previousSelection
    : savedModelId;
  if ([...speechRecognitionModelSelect.options].some(
    (option) => option.value === selectedId
  )) {
    speechRecognitionModelSelect.value = selectedId;
  }
  speechRecognitionModelSelect.disabled =
    speechRecognitionModelEnvironmentControlled ||
    availableSpeechRecognitionModels.size === 0;
  resetSpeechRecognitionModelButton.disabled = !savedModelId;
  updateSpeechRecognitionModelControls();
}

function updateSpeechRecognitionModelControls() {
  const selectedId = speechRecognitionModelSelect.value;
  const selectedModel = availableSpeechRecognitionModels.get(selectedId);
  const savedModelId =
    pendingSpeechRecognitionModelId || configuredSpeechRecognitionModelId;
  saveSpeechRecognitionModelButton.disabled =
    speechRecognitionModelEnvironmentControlled ||
    !selectedModel ||
    selectedId === savedModelId;

  if (speechRecognitionModelEnvironmentControlled) {
    speechRecognitionModelStatus.textContent =
      "Model selection is managed by JARVIS_WHISPER_MODEL_PATH in the environment.";
  } else if (!speechRecognitionModelsAvailable) {
    speechRecognitionModelStatus.textContent =
      "Speech model settings are unavailable. Restart JARVIS to load them.";
  } else if (availableSpeechRecognitionModels.size === 0) {
    speechRecognitionModelStatus.textContent =
      "Google Voice Engine is unavailable. Add GEMINI_API_KEY to enable it.";
  } else if (pendingSpeechRecognitionModelId &&
      selectedId === pendingSpeechRecognitionModelId) {
    speechRecognitionModelStatus.textContent =
      `${selectedModel?.name || "The selected model"} is saved for Google Voice.`;
  } else if (selectedModel && selectedId === configuredSpeechRecognitionModelId) {
    speechRecognitionModelStatus.textContent =
      `${selectedModel.name} is active as the default voice engine.`;
  } else if (selectedModel) {
    speechRecognitionModelStatus.textContent =
      `${selectedModel.name} selected — ${selectedModel.profile}. Approve to switch immediately.`;
  } else {
    speechRecognitionModelStatus.textContent =
      "Select a Google Voice Engine mode.";
  }
}

function updateDesktopRecognitionLanguageStatus(
  activeLanguage,
  pendingLanguage,
  environmentControlled,
) {
  desktopRecognitionLanguage = activeLanguage;
  pendingDesktopRecognitionLanguage = pendingLanguage || "";
  desktopRecognitionLanguageEnvironmentControlled = environmentControlled === true;
  const activeName = SPEECH_RECOGNITION_LANGUAGE_NAMES[activeLanguage];
  const pendingName = SPEECH_RECOGNITION_LANGUAGE_NAMES[pendingLanguage];
  if (environmentControlled === true) {
    desktopRecognitionLanguageStatus.textContent =
      "Native recognition language is managed by JARVIS_WHISPER_LANGUAGE in the environment.";
    applyDesktopRecognitionLanguageButton.disabled = true;
    return;
  }
  if (!activeName) {
    desktopRecognitionLanguageStatus.textContent =
      "Native speech settings are unavailable. Restart JARVIS to load them.";
    applyDesktopRecognitionLanguageButton.disabled = true;
    return;
  }
  desktopRecognitionLanguageStatus.textContent = pendingName
    ? `${activeName} is active on the desktop; ${pendingName} is saved and will apply after restart.`
    : `${activeName} is active for the native desktop wake listener.`;
  const selectedLanguage = document.getElementById("recognition-language").value;
  applyDesktopRecognitionLanguageButton.disabled =
    !SPEECH_RECOGNITION_LANGUAGE_NAMES[selectedLanguage] ||
    selectedLanguage === (pendingName ? pendingLanguage : activeLanguage);
}

function resetSpeechRecognitionModelSelection() {
  const savedModelId =
    pendingSpeechRecognitionModelId || configuredSpeechRecognitionModelId;
  if ([...speechRecognitionModelSelect.options].some(
    (option) => option.value === savedModelId
  )) {
    speechRecognitionModelSelect.value = savedModelId;
  }
  updateSpeechRecognitionModelControls();
}

function renderLocalGemmaStatus() {
  if (!localGemmaStatusEl) return;
  if (localGemmaPullInFlight) return;
  if (localGemmaState.installed) {
    const activeNote = activeApiProvider === "local_gemma" || localGemmaState.active
      ? "Active for chat & offline replies."
      : "Fetched and ready—select Local AI (Google Gemma 3 4B) and click USE SELECTED PROVIDER.";
    localGemmaStatusEl.textContent = `Google Gemma 3 4B (${localGemmaState.model}) installed and fetched into JARVIS. ${activeNote}`;
    if (fetchLocalGemmaButton) {
      fetchLocalGemmaButton.textContent =
        activeApiProvider === "local_gemma" ? "REFRESH LOCAL AI" : "FETCH & ACTIVATE";
    }
    return;
  }
  if (localGemmaState.runtimeReachable) {
    localGemmaStatusEl.textContent =
      "Local runtime found on 127.0.0.1:11434, but Google Gemma 3 4B is not installed yet. Click INSTALL VIA RUNTIME or run ollama pull gemma3:4b.";
  } else {
    localGemmaStatusEl.textContent =
      "Google Gemma 3 4B is not fetched yet. Click DOWNLOAD GEMMA 3 4B to install it, then click FETCH LOCAL AI.";
  }
  if (fetchLocalGemmaButton) fetchLocalGemmaButton.textContent = "FETCH LOCAL AI";
}

function updateApiProviderChoices(settings) {
  const previousSelection = apiProviderSelect.value;
  apiProviders = new Map();
  if (settings?.local_gemma && typeof settings.local_gemma === "object") {
    const serverGemma = settings.local_gemma;
    const gemmaInstalled = serverGemma.installed === true || localGemmaState.installed;
    localGemmaState = {
      ...localGemmaState,
      installed: gemmaInstalled,
      runtimeReachable:
        serverGemma.runtime_reachable === true || localGemmaState.runtimeReachable,
      model: serverGemma.model || localGemmaState.model || LOCAL_GEMMA_MODEL_ID,
      source:
        serverGemma.source && serverGemma.source !== "none"
          ? serverGemma.source
          : localGemmaState.source,
      active: settings?.active_provider === "local_gemma",
    };
    saveLocalGemmaState();
  }
  if (settings && Array.isArray(settings.providers)) {
    for (const provider of settings.providers) {
      if (
        provider &&
        ["configured", "openai", "gemini", "claude", "local_gemma"].includes(provider.id) &&
        typeof provider.name === "string" &&
        provider.name.length <= 80 &&
        typeof provider.configured === "boolean" &&
        (provider.model === null ||
          (typeof provider.model === "string" && provider.model.length <= 128))
      ) {
        if (provider.id === "local_gemma" && localGemmaState.installed) {
          apiProviders.set(provider.id, {
            ...provider,
            configured: true,
            model: localGemmaState.model || provider.model || LOCAL_GEMMA_MODEL_ID,
          });
        } else {
          apiProviders.set(provider.id, provider);
        }
      }
    }
  }
  if (!apiProviders.has("local_gemma")) {
    apiProviders.set("local_gemma", {
      id: "local_gemma",
      name: "Local AI (Google Gemma 3 4B)",
      configured: localGemmaState.installed,
      model: localGemmaState.model || LOCAL_GEMMA_MODEL_ID,
    });
  }
  activeApiProvider = apiProviders.has(settings?.active_provider)
    ? settings.active_provider
    : localGemmaState.active && localGemmaState.installed
      ? "local_gemma"
      : "";
  apiProviderSelect.replaceChildren();
  for (const [providerId, provider] of apiProviders) {
    const option = document.createElement("option");
    option.value = providerId;
    option.textContent = provider.id === "local_gemma" && !provider.configured
      ? `${provider.name} (Install Required)`
      : provider.name;
    apiProviderSelect.append(option);
  }
  if (apiProviders.size === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Provider settings unavailable";
    apiProviderSelect.append(option);
    apiProviderSelect.disabled = true;
    apiProviderCredentialFields.hidden = true;
    saveApiProviderKeyButton.disabled = true;
    removeApiProviderKeyButton.disabled = true;
    activateApiProviderButton.disabled = true;
    apiProviderStatus.textContent = "Provider settings are unavailable.";
    renderLocalGemmaStatus();
    return;
  }

  apiProviderSelect.disabled = false;
  const selectedProvider = apiProviders.has(previousSelection)
    ? previousSelection
    : activeApiProvider;
  apiProviderSelect.value = selectedProvider;
  if (apiProviderModel.dataset.provider !== selectedProvider) {
    apiProviderModel.value = apiProviders.get(selectedProvider)?.model || "";
    apiProviderModel.dataset.provider = selectedProvider;
  }
  updateApiProviderControls();
  renderLocalGemmaStatus();
}

function updateApiProviderControls() {
  const selectedProvider = apiProviders.get(apiProviderSelect.value);
  if (!selectedProvider) return;
  const externalProvider = ["openai", "gemini", "claude"].includes(
    selectedProvider.id,
  );
  const isLocalGemma = selectedProvider.id === "local_gemma";
  apiProviderCredentialFields.hidden = !externalProvider;
  apiProviderModel.disabled = !externalProvider;
  apiProviderKey.disabled = !externalProvider;
  saveApiProviderKeyButton.disabled = !externalProvider;
  removeApiProviderKeyButton.disabled =
    !externalProvider || !selectedProvider.configured;
  activateApiProviderButton.disabled =
    selectedProvider.id === activeApiProvider ||
    ((externalProvider || isLocalGemma) && !selectedProvider.configured);
  const active = apiProviders.get(activeApiProvider);
  const activeModel = active?.model ? ` / ${active.model}` : "";
  const keyStatus = externalProvider
    ? selectedProvider.configured
      ? "Saved key available."
      : "No key saved."
    : isLocalGemma
      ? selectedProvider.configured
        ? `Google Gemma 3 4B (${selectedProvider.model || LOCAL_GEMMA_MODEL_ID}) fetched & ready locally.`
        : "Not fetched yet — download Google Gemma 3 4B below and click Fetch Local AI."
      : "";
  apiProviderStatus.textContent =
    `Active: ${active?.name || "unknown"}${activeModel}. ${keyStatus}`;
}

async function refreshMicrophoneDevices({ requestPermission = false } = {}) {
  if (!navigator.mediaDevices?.enumerateDevices) {
    microphoneDeviceStatus.textContent = "Microphone selection is unavailable in this browser.";
    return;
  }
  try {
    if (requestPermission) {
      if (!navigator.mediaDevices.getUserMedia) {
        microphoneDeviceStatus.textContent = (
          "This browser cannot request microphone access."
        );
        return;
      }
      microphoneDeviceStatus.textContent = "Requesting microphone access…";
      const permissionStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      for (const track of permissionStream.getTracks()) track.stop();
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    const inputs = devices.filter((device) => device.kind === "audioinput");
    const selectedDeviceId = preferences.microphoneDeviceId;
    microphoneDeviceSelect.replaceChildren();
    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "System default microphone";
    microphoneDeviceSelect.append(defaultOption);
    let selectedDeviceAvailable = false;
    let availableDeviceCount = 0;
    for (const device of inputs) {
      if (!device.deviceId) continue;
      availableDeviceCount += 1;
      const option = document.createElement("option");
      option.value = device.deviceId;
      option.textContent = device.label || `Microphone ${availableDeviceCount}`;
      microphoneDeviceSelect.append(option);
      if (device.deviceId === selectedDeviceId) selectedDeviceAvailable = true;
    }
    if (selectedDeviceId && selectedDeviceAvailable) {
      microphoneDeviceSelect.value = selectedDeviceId;
      microphoneDeviceStatus.textContent = (
        "Microphone choice stays in this browser. Audio is not saved."
      );
    } else if (selectedDeviceId) {
      microphoneDeviceSelect.value = "";
      microphoneDeviceStatus.textContent = (
        "The saved microphone is unavailable; the system default is selected."
      );
    } else if (availableDeviceCount === 0) {
      microphoneDeviceStatus.textContent = (
        "No microphone inputs were listed. Check Windows input settings and refresh again."
      );
    } else {
      microphoneDeviceSelect.value = "";
      microphoneDeviceStatus.textContent = (
        "Microphone choice stays in this browser. Audio is not saved."
      );
    }
  } catch (error) {
    const message = error.name === "NotAllowedError" || error.name === "SecurityError"
      ? "Microphone permission was denied. Allow access in browser settings, then refresh."
      : error.name === "NotFoundError"
        ? "No microphone was found. Connect or enable one, then refresh."
        : `Microphones could not be listed (${error.name || "unknown error"}).`;
    microphoneDeviceStatus.textContent = message;
  }
}

function resetPasswordForm() {
  passwordForm.reset();
  newSessionPassword.type = "password";
  const revealButton = document.getElementById("reveal-session-password");
  revealButton.textContent = "SHOW";
  revealButton.setAttribute("aria-pressed", "false");
  passwordError.textContent = "";
}

function updateSpeechSettingLabels() {
  const speed = Number(document.getElementById("speech-speed").value);
  const clarity = Number(document.getElementById("speech-clarity").value);
  document.getElementById("speech-speed-value").textContent = `${speed.toFixed(2)}x`;
  document.getElementById("speech-clarity-value").textContent =
    `${Math.round(clarity * 100)}%`;
}

function updateBrightnessLabel() {
  document.getElementById("interface-brightness-value").textContent =
    `${document.getElementById("interface-brightness").value}%`;
}

function updateFontSizeLabel() {
  document.getElementById("interface-font-size-value").textContent =
    `${document.getElementById("interface-font-size").value}%`;
}

function previewMiniTheme(accent) {
  document.documentElement.dataset.accent = accent;
  const styles = getComputedStyle(document.documentElement);
  reactorMiniTheme = accent;
  reactorAccentColor = styles.getPropertyValue("--reactor-accent").trim();
  reactorAccentRgb = styles.getPropertyValue("--reactor-accent-rgb").trim();
  scheduleReactorSphereFrame();
}

function updateSystemDisplayBrightnessControls() {
  const selectedBrightness = Number(systemDisplayBrightnessInput.value);
  systemDisplayBrightnessValue.textContent = currentSystemBrightnessLevels
    ? `${selectedBrightness}%`
    : "--%";
  systemDisplayBrightnessInput.disabled = currentSystemBrightnessLevels === null;
  applySystemDisplayBrightnessButton.disabled =
    currentSystemBrightnessLevels === null ||
    !currentSystemBrightnessLevels.some(
      (level) => level !== selectedBrightness,
    );
}

async function refreshSystemDisplayBrightness() {
  currentSystemBrightnessLevels = null;
  refreshSystemDisplayBrightnessButton.disabled = true;
  updateSystemDisplayBrightnessControls();
  systemDisplayBrightnessStatus.textContent =
    "Checking Windows-managed display brightness...";
  try {
    const response = await api("/tools/get_system_display_brightness", {
      method: "POST",
      body: JSON.stringify({ arguments: {} }),
    }, undefined, { promptForAuth: false });
    if (
      response.status !== "success" ||
      !response.result ||
      typeof response.result !== "object" ||
      Array.isArray(response.result)
    ) {
      throw new Error("Windows brightness status was unavailable.");
    }
    const result = response.result;
    if (result.available === false && typeof result.message === "string") {
      systemDisplayBrightnessStatus.textContent = result.message;
      return;
    }
    if (
      result.available !== true ||
      !Array.isArray(result.brightness_levels) ||
      result.brightness_levels.length === 0 ||
      !result.brightness_levels.every(
        (level) => Number.isInteger(level) && level >= 0 && level <= 100,
      )
    ) {
      throw new Error("Windows returned invalid display brightness levels.");
    }
    currentSystemBrightnessLevels = result.brightness_levels;
    const brightness = Math.round(
      currentSystemBrightnessLevels.reduce((total, level) => total + level, 0) /
        currentSystemBrightnessLevels.length,
    );
    systemDisplayBrightnessInput.value = String(brightness);
    updateSystemDisplayBrightnessControls();
    const levels = currentSystemBrightnessLevels
      .map((level) => `${level}%`)
      .join(", ");
    systemDisplayBrightnessStatus.textContent =
      `Current Windows brightness: ${levels} across ` +
      `${currentSystemBrightnessLevels.length} supported display(s).`;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "An unknown error occurred.";
    systemDisplayBrightnessStatus.textContent =
      `System brightness could not be read: ${message}`;
  } finally {
    refreshSystemDisplayBrightnessButton.disabled = false;
    updateSystemDisplayBrightnessControls();
  }
}

function showConfirmation(actionId, summary, toolName) {
  pendingActionId = actionId;
  pendingToolName = toolName;
  confirmationSummary.textContent = summary || "A sensitive action is waiting for your decision.";
  setState("AWAITING CONFIRMATION");
  modal.showModal();
}

function formatStorageBytes(value) {
  if (!Number.isFinite(value) || value < 0) return "Unavailable";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return value.toFixed(unit === 0 ? 0 : 2).replace(/\.00$/, "") + " " + units[unit];
}

function updateMemoryCapacity(memory) {
  if (
    !memory ||
    !Number.isFinite(memory.used_bytes) ||
    !Number.isFinite(memory.limit_bytes) ||
    memory.used_bytes < 0 ||
    memory.limit_bytes <= 0
  ) {
    const card = document.getElementById("memory-capacity-card");
    const label = document.getElementById("memory-capacity-label");
    const bar = document.getElementById("memory-capacity-bar");
    const warning = document.getElementById("memory-capacity-warning");
    if (card) card.dataset.state = "unavailable";
    if (label) label.textContent = "Memory usage unavailable";
    if (bar) {
      bar.setAttribute("aria-valuenow", "0");
      const fill = bar.querySelector("i");
      if (fill) fill.style.width = "0%";
    }
    if (warning) warning.textContent = "Restart JARVIS to refresh memory usage.";
    setText("temporary-memory-label", "Temporary // UNAVAILABLE");
    setText("long-term-memory-label", "Long-term // UNAVAILABLE");
    return;
  }
  const card = document.getElementById("memory-capacity-card");
  const label = document.getElementById("memory-capacity-label");
  const bar = document.getElementById("memory-capacity-bar");
  const warning = document.getElementById("memory-capacity-warning");
  const percentage = Math.min(100, memory.used_bytes / memory.limit_bytes * 100);
  const percentLabel = percentage > 0 && percentage < 0.1
    ? "<0.1%" : percentage.toFixed(1).replace(/\.0$/, "") + "%";
  label.textContent = formatStorageBytes(memory.used_bytes) + " / " +
    formatStorageBytes(memory.limit_bytes) + " (" + percentLabel + ")";
  bar.setAttribute("aria-valuenow", String(Math.round(percentage)));
  bar.querySelector("i").style.width = `${percentage}%`;
  const warningMessages = {
    warning: "One memory tier is approaching its limit.",
    critical: "One memory tier is nearly full. New writes may fail.",
    over_limit: "Existing memory exceeds a tier limit; new writes are blocked.",
  };
  const warningLevel = warningMessages[memory.warning] ? memory.warning : "ready";
  card.dataset.state = warningLevel;
  warning.textContent = warningMessages[memory.warning] || "";
  const temporary = memory.temporary;
  const longTerm = memory.long_term;
  if (temporary && Number.isFinite(temporary.used_bytes) && Number.isFinite(temporary.limit_bytes)) {
    setText(
      "temporary-memory-label",
      `Temporary // ${formatStorageBytes(temporary.used_bytes)} / ${formatStorageBytes(temporary.limit_bytes)}`,
    );
  }
  if (longTerm && Number.isFinite(longTerm.used_bytes) && Number.isFinite(longTerm.limit_bytes)) {
    setText(
      "long-term-memory-label",
      `Long-term // ${formatStorageBytes(longTerm.used_bytes)} / ${formatStorageBytes(longTerm.limit_bytes)}`,
    );
  }
}

function renderSystemDetails(status) {
  const memory = status.memory_capacity;
  const formatBytes = formatStorageBytes;
  setText("detail-provider", status.provider || "Unavailable");
  setText("detail-model", status.model || "Unavailable");
  setText("detail-engine", status.provider || "Unavailable");
  setText("detail-voice", status.voice_available ? status.voice_model || "Local voice" : "Unavailable");
  setText("detail-tamil", status.tamil_voice_available ? "Available" : "Unavailable");
  setText("detail-wake", status.wake_word_enabled === false
    ? "Disabled" : status.wake_word || "Unavailable");
  setText("detail-used", formatBytes(memory?.used_bytes));
  setText("detail-limit", formatBytes(memory?.limit_bytes));
  setText("detail-capacity", memory ? memory.warning || "Ready" : "Unavailable");
  setText(
    "detail-used",
    memory?.temporary
      ? `Temporary ${formatBytes(memory.temporary.used_bytes)} / ${formatBytes(memory.temporary.limit_bytes)}`
      : formatBytes(memory?.used_bytes),
  );
  setText(
    "detail-limit",
    memory?.long_term
      ? `Long-term ${formatBytes(memory.long_term.used_bytes)} / ${formatBytes(memory.long_term.limit_bytes)}`
      : formatBytes(memory?.limit_bytes),
  );
}

document.getElementById("refresh-system-status")?.addEventListener("click", async () => {
  const button = document.getElementById("refresh-system-status");
  const message = document.getElementById("status-refresh-message");
  button.disabled = true;
  message.textContent = "Refreshing status...";
  try {
    await updateStatus();
    if (!message.textContent.includes("Restart JARVIS")) {
      message.textContent = "Status refreshed at " + new Date().toLocaleTimeString();
    }
  } catch (error) {
    message.textContent = "Refresh failed: " + (error.message || "Local service unavailable");
  } finally {
    button.disabled = false;
  }
});

function applyBuiltInOfflineVoiceDefaults() {
  voiceAvailable = true;
  tamilVoiceAvailable = true;
  const offlineActive = isOfflineMode();
  const offlineLabel = offlineActive
    ? "Google Voice Engine (Offline Mode) // READY"
    : "Google Voice Engine (JARVIS Live + Offline Ready) // READY";
  if (voiceRecognizerStatus) voiceRecognizerStatus.textContent = offlineLabel;
  updateVoiceModelChoices(DEFAULT_VOICE_MODELS, preferences.voiceModel || "Charon");
  updateSpeechRecognitionModelChoices(
    DEFAULT_SPEECH_RECOGNITION_MODELS,
    configuredSpeechRecognitionModelId || preferences.speechRecognitionModelId || "gemini-4-live",
    "",
    false,
  );
  const voiceLinkElement = document.getElementById("voice-availability");
  setText("voice-availability", offlineActive ? "OFFLINE READY" : "LIVE READY");
  if (voiceLinkElement) voiceLinkElement.dataset.state = "ready";
  setText(
    "system-voice",
    `${availableVoiceModels.get(preferences.voiceModel) || "Google Charon"} · Offline Ready`,
  );
  const customTtsSupportStatus = document.getElementById("custom-tts-support-status");
  if (customTtsSupportStatus && offlineActive) {
    customTtsSupportStatus.textContent =
      "Google Voice Engine Local Offline Mode active. Spoken replies use cached official Google Gemini voices and installed Google voices without network.";
  }
  const speechOutputButton = document.getElementById("speech-output-button");
  if (speechOutputButton) speechOutputButton.disabled = false;
  reactor.disabled = false;
  if (localGemmaState.installed) {
    updateApiProviderChoices({
      active_provider: localGemmaState.active ? "local_gemma" : "configured",
      providers: [
        {
          id: "configured",
          name: "Offline Google Voice Mode",
          configured: true,
          model: "offline-built-in",
        },
        {
          id: "local_gemma",
          name: "Local AI (Google Gemma 3 4B)",
          configured: true,
          model: localGemmaState.model || LOCAL_GEMMA_MODEL_ID,
        },
      ],
    });
    if (localGemmaState.active || activeApiProvider === "local_gemma") {
      const localLabel = `Local AI (Google Gemma 3 4B) / ${localGemmaState.model || LOCAL_GEMMA_MODEL_ID}`;
      setText("provider", localLabel);
      setText("system-provider", localLabel);
    }
  } else {
    renderLocalGemmaStatus();
  }
  updateVoiceControls();
  updateSpeechOutputControl();
}

function buildOfflineFallbackNotice(ownerName = preferences.ownerName || "Sir") {
  const owner = ownerName || "Sir";
  return `Google Voice Engine is ready locally, ${owner}. Tell me the time, date, math, percentages, unit conversions, your profile details, or connect Google Gemma 3 4B for full offline Q&A.`;
}

function buildClientOfflineReply(message, ownerName = preferences.ownerName || "Sir") {
  const trimmed = String(message || "").trim();
  const lower = trimmed
    .toLowerCase()
    .replace(/^(?:(?:hey|okay|ok)\s+)?jarvis[,.:;!? ]*/i, "")
    .trim();
  const owner = ownerName || "Sir";
  const nowStr = new Date().toLocaleString("en-IN", {
    timeZone: IST_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: !preferences.clock24Hour,
  });
  const dateStr = new Date().toLocaleDateString("en-IN", {
    timeZone: IST_TIME_ZONE,
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  if (!lower || /^(hi|hello|hey|good morning|good afternoon|good evening|vanakkam)\b/iu.test(lower)) {
    return `Good to hear you, ${owner}. Google Voice Engine is active and ready.`;
  }
  if (/\b(time|what time|current time|neram)\b/iu.test(lower)) {
    return `The current time is ${nowStr} IST, ${owner}.`;
  }
  if (/\b(tomorrow|yesterday)\b/iu.test(lower)) {
    const offset = /\btomorrow\b/i.test(lower) ? 86_400_000 : -86_400_000;
    const label = offset > 0 ? "Tomorrow" : "Yesterday";
    const target = new Date(Date.now() + offset).toLocaleDateString("en-IN", {
      timeZone: IST_TIME_ZONE,
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
    return `${label} is ${target}, ${owner}.`;
  }
  if (/\b(date|day|today|thethi)\b/iu.test(lower)) {
    return `Today is ${dateStr}, ${owner}.`;
  }
  if (/\b(who am i|my name)\b/iu.test(lower)) {
    const profileName = (profileNameInput?.value || "").trim() || preferences.displayName || owner;
    return `You are ${profileName}, ${owner}.`;
  }
  if (/\b(my email|email address)\b/iu.test(lower)) {
    const savedEmail = (profileEmailInput?.value || "").trim();
    return savedEmail
      ? `Your saved email is ${savedEmail}, ${owner}.`
      : `No email address is saved in your local profile yet, ${owner}.`;
  }
  if (/\b(who are you|your name|what are you|who made you)\b/iu.test(lower)) {
    return `I am JARVIS by DG Labs, running official Google Voice Engines locally, ${owner}.`;
  }
  if (/\b(status|voice|offline|engine|recognizer|provider)\b/iu.test(lower)) {
    const localBrain = localGemmaState.installed
      ? `Local Google Gemma 3 4B (${localGemmaState.model}) is also ready.`
      : "Deterministic local replies and Chat History are ready.";
    return `Official Google Voice Engine is active without network, ${owner}. ${localBrain}`;
  }
  if (/\b(help|commands|what can you do)\b/iu.test(lower)) {
    return `Even offline, ${owner}, I can answer time, dates, spoken math and percentages, unit conversions, search Chat History, speak via Google Voice Engine, and use Google Gemma 3 4B when installed.`;
  }
  if (/\b(last question|what did i ask|recent chat|search history)\b/iu.test(lower)) {
    const lastUser = [...chatHistoryEntries].reverse().find((item) => item.speaker === "YOU" && item.text !== trimmed);
    return lastUser
      ? `Your previous message was: "${lastUser.text}", ${owner}.`
      : `There are no earlier saved questions in Chat History yet, ${owner}.`;
  }

  // Spoken percentages (e.g. "what is 15 percent of 240")
  const pctMatch = lower.match(/(?:what is|calculate|find)?\s*(-?\d+(?:\.\d+)?)\s*(?:%|percent)\s+of\s+(-?\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const value = Number(((pct / 100) * base).toFixed(6));
      return `${pct} percent of ${base} equals ${value}, ${owner}.`;
    }
  }

  // Square root
  const sqrtMatch = lower.match(/(?:square root|sqrt)\s+(?:of\s+)?(\d+(?:\.\d+)?)/i);
  if (sqrtMatch) {
    const num = Number(sqrtMatch[1]);
    if (Number.isFinite(num) && num >= 0) {
      return `The square root of ${num} is ${Number(Math.sqrt(num).toFixed(6))}, ${owner}.`;
    }
  }

  // Exact unit conversions
  const convMatch = lower.match(/(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*(km|kilometers?|mi|miles?|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit|cm|in|inches)\s+(?:to|in)\s+(km|kilometers?|mi|miles?|kg|kilograms?|lbs?|pounds?|c|celsius|f|fahrenheit|cm|in|inches)/i);
  if (convMatch) {
    const val = Number(convMatch[1]);
    const from = convMatch[2].toLowerCase();
    const to = convMatch[3].toLowerCase();
    if (Number.isFinite(val)) {
      if (from.startsWith("km") && to.startsWith("mi")) return `${val} kilometers equals ${(val * 0.621371).toFixed(2)} miles, ${owner}.`;
      if (from.startsWith("mi") && to.startsWith("km")) return `${val} miles equals ${(val * 1.60934).toFixed(2)} kilometers, ${owner}.`;
      if (from.startsWith("kg") && (to.startsWith("lb") || to.startsWith("pound"))) return `${val} kilograms equals ${(val * 2.20462).toFixed(2)} pounds, ${owner}.`;
      if ((from.startsWith("lb") || from.startsWith("pound")) && to.startsWith("kg")) return `${val} pounds equals ${(val * 0.453592).toFixed(2)} kilograms, ${owner}.`;
      if (from.startsWith("c") && !from.startsWith("cm") && to.startsWith("f")) return `${val}°C equals ${((val * 9) / 5 + 32).toFixed(1)}°F, ${owner}.`;
      if (from.startsWith("f") && to.startsWith("c") && !to.startsWith("cm")) return `${val}°F equals ${(((val - 32) * 5) / 9).toFixed(1)}°C, ${owner}.`;
      if (from === "cm" && to.startsWith("in")) return `${val} cm equals ${(val / 2.54).toFixed(2)} inches, ${owner}.`;
      if (from.startsWith("in") && to === "cm") return `${val} inches equals ${(val * 2.54).toFixed(2)} cm, ${owner}.`;
    }
  }

  // Verbal & symbolic arithmetic ("what is 12 times 8", "45 + 19")
  const verbalMath = lower
    .replace(/^(?:\/calculate|calculate|calc|what is|what's|compute|solve)\s+/i, "")
    .replace(/\bmultiplied by\b|\btimes\b|\bx\b/gi, "*")
    .replace(/\bdivided by\b|\bover\b/gi, "/")
    .replace(/\bplus\b|\badded to\b/gi, "+")
    .replace(/\bminus\b|\bsubtracted by\b/gi, "-")
    .replace(/\bmodulo\b|\bmod\b/gi, "%")
    .replace(/\?+$/, "")
    .trim();
  if (/^[0-9+\-*/().\s]+$/.test(verbalMath) && /[+\-*/]/.test(verbalMath)) {
    try {
      const value = Function(`"use strict"; return (${verbalMath});`)();
      if (typeof value === "number" && Number.isFinite(value)) {
        return `${verbalMath} equals ${Number(value.toFixed(6))}, ${owner}.`;
      }
    } catch {
      // Ignore invalid expressions
    }
  }

  return null;
}

async function updateStatus(options = {}) {
  if (statusUpdateInFlight) return statusUpdateInFlight;
  statusUpdateInFlight = api("/status", {}, undefined, {
    promptForAuth: options.promptForAuth !== false,
  });
  let status;
  try {
    status = await statusUpdateInFlight;
    backendReachable = true;
    setAssistantStatus(true);
    setText("system-connection", window.location.host + " / Connected");
  } catch (error) {
    if (!navigator.onLine || /failed to fetch|networkerror|offline/i.test(error?.message || "")) {
      backendReachable = false;
    }
    setAssistantStatus(false);
    setText("system-connection", navigator.onLine ? "Unavailable" : "Offline Mode");
    applyBuiltInOfflineVoiceDefaults();
    throw error;
  } finally {
    statusUpdateInFlight = null;
  }
  updateMemoryCapacity(status.memory_capacity);
  renderSystemDetails(status);
  if (typeof status.user_name === "string" && status.user_name.trim()) {
    defaultOwnerName = status.user_name.trim();
    if (!ownerNameCustomized) {
      preferences = { ...preferences, ownerName: defaultOwnerName };
      if (settingsModal.open) {
        document.getElementById("owner-name").value = defaultOwnerName;
      }
    }
  }
  const modelConnection = `${status.provider} / ${status.model}`;
  setText("provider", modelConnection);
  setText("system-provider", modelConnection);
  const runtime = status.runtime;
  const refreshMessage = document.getElementById("status-refresh-message");
  if (refreshMessage) {
    refreshMessage.textContent = runtime
      ? "Status updated at " + new Date().toLocaleTimeString()
      : "Runtime details unavailable. Restart JARVIS to load the latest service.";
  }
  const seconds = runtime?.uptime_seconds;
  const uptime = Number.isFinite(seconds) && seconds >= 0
    ? String(Math.floor(seconds / 3600)) + "h " +
      String(Math.floor((seconds % 3600) / 60)) + "m " +
      String(Math.floor(seconds % 60)) + "s"
    : "Unavailable";
  setText("system-uptime", uptime);
  setText("system-version", runtime?.jarvis_version || "Unavailable");
  setText("system-os", runtime?.operating_system || "Unavailable");
  setText("system-python", runtime?.python_version || "Unavailable");
  setText("system-refreshed", new Date().toLocaleTimeString());
  document.getElementById("provider")?.setAttribute("title", modelConnection);
  document.getElementById("system-provider")?.setAttribute("title", modelConnection);
  setText("security", status.security_lock);
  setText("hero-security", status.security_lock);
  setText("audit-count", status.audit_log_count);
  setText("system-audit", `${status.audit_log_count} EVENTS`);
  const canChangeWebsitePassword =
    status.website_password_change_available === true;
  websitePasswordForm.hidden = !canChangeWebsitePassword;
  websitePasswordManagerStatus.dataset.state = canChangeWebsitePassword
    ? "ready"
    : "unavailable";
  websitePasswordManagerStatus.textContent = canChangeWebsitePassword
    ? "READY"
    : "NOT CONFIGURED";
  document.getElementById("website-password-unavailable").hidden =
    canChangeWebsitePassword;
  const offlineNow = !navigator.onLine || runtimeInternetOffline;
  voiceAvailable = true;
  liveVoiceAvailable = !offlineNow && status.live_voice_available === true;
  voiceRecognizerStatus.textContent = offlineNow
    ? "Google Voice Engine (Offline Mode) // READY"
    : status.voice_engine_label
      ? status.voice_engine_label
      : "Google Voice Engine (JARVIS Live + Offline Ready) // READY";
  tamilVoiceAvailable = status.tamil_voice_available === true;
  const customTtsSupportStatus = document.getElementById(
    "custom-tts-support-status",
  );
  if (customTtsSupportStatus) {
    customTtsSupportStatus.textContent = offlineNow
      ? "Google Voice Engine Offline Mode active. Spoken replies and voice commands run locally without network."
      : "Google Voice Engine active (Gemini 3.8 TTS + Gemini 3.5 Transcribe + Gemini 4 Live + Offline Fallback). English, Tamil, Hindi, and Thanglish supported.";
  }
  updateVoiceModelChoices(status.voice_models, status.default_voice_model);
  updateSpeechRecognitionModelChoices(
    status.speech_recognition_models,
    preferences.speechRecognitionModelId || status.speech_recognition_model_id,
    status.speech_recognition_model_pending_id,
    status.speech_recognition_model_environment_override,
  );
  updateDesktopRecognitionLanguageStatus(
    status.speech_recognition_language,
    status.speech_recognition_language_pending,
    status.speech_recognition_language_environment_override,
  );
  updateApiProviderChoices(status.api_provider_settings);
  wakeWord = status.wake_word || "Jarvis";
  const voiceStatus = offlineNow
    ? `${availableVoiceModels.get(preferences.voiceModel) || "Google Charon"} · Offline Ready`
    : `${liveVoiceAvailable ? "Google Live + " : ""}${availableVoiceModels.get(preferences.voiceModel) || status.voice_model || "Google"}`;
  const voiceLinkStatus = liveVoiceActive
    ? "JARVIS LIVE"
    : liveVoiceAvailable
      ? "LIVE READY"
      : "OFFLINE READY";
  const voiceLinkElement = document.getElementById("voice-availability");
  setText("voice-availability", voiceLinkStatus);
  if (voiceLinkElement) voiceLinkElement.dataset.state = "ready";
  setText("system-voice", voiceStatus);
  const voiceBar = document.getElementById("voice-bar");
  if (voiceBar) voiceBar.classList.toggle("status-bar-active", true);
  const speechOutputButton = document.getElementById("speech-output-button");
  speechOutputButton.disabled = false;
  updateVoiceControls();
  updateSpeechOutputControl();
  reactor.disabled = false;
  document.getElementById("connection-label").textContent = offlineNow
    ? "LOCAL LINK // OFFLINE"
    : "LOCAL LINK // SECURE";
  if (status.pending_confirmations.length > 0 && !pendingActionId) {
    const action = status.pending_confirmations[0];
    showConfirmation(action.action_id, action.summary, action.tool_name);
  } else if (!pendingActionId && !voiceEnabled) {
    setState(status.state);
  }
}

function getGoogleAudioCacheRequest(text, voiceModel, speed) {
  const normalized = String(text || "").trim().replace(/\s+/g, " ");
  const voiceKey = String(voiceModel || "Charon").trim() || "Charon";
  const speedKey = Number(speed || 1.0).toFixed(2);
  const url = `${window.location.origin}/__google_voice_cache__?v=${encodeURIComponent(voiceKey)}&s=${encodeURIComponent(speedKey)}&t=${encodeURIComponent(normalized.slice(0, 220))}`;
  return new Request(url);
}

async function getCachedGoogleTtsBuffer(text, voiceModel, speed) {
  if (!("caches" in window)) return null;
  try {
    const cache = await caches.open(GOOGLE_VOICE_AUDIO_CACHE_NAME);
    const match = await cache.match(getGoogleAudioCacheRequest(text, voiceModel, speed));
    if (!match) return null;
    const buf = await match.arrayBuffer();
    return buf.byteLength > 44 ? buf : null;
  } catch {
    return null;
  }
}

async function saveGoogleTtsToCache(text, voiceModel, speed, arrayBuffer) {
  if (!("caches" in window) || !arrayBuffer || arrayBuffer.byteLength <= 44 || arrayBuffer.byteLength > 3_500_000) {
    return;
  }
  try {
    const cache = await caches.open(GOOGLE_VOICE_AUDIO_CACHE_NAME);
    await cache.put(
      getGoogleAudioCacheRequest(text, voiceModel, speed),
      new Response(arrayBuffer.slice(0), {
        headers: { "Content-Type": "audio/wav" },
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

let googleVoicePrewarmDone = false;
async function prewarmOfficialGoogleVoiceCache() {
  if (
    googleVoicePrewarmDone ||
    isOfflineMode() ||
    !sessionToken ||
    sessionToken === "offline-pwa-session"
  ) {
    return;
  }
  googleVoicePrewarmDone = true;
  const voiceModel = preferences.voiceModel || "Charon";
  const speed = preferences.speechSpeed || 1.0;
  for (const phrase of GOOGLE_VOICE_PREWARM_PHRASES) {
    try {
      const existing = await getCachedGoogleTtsBuffer(phrase, voiceModel, speed);
      if (existing) continue;
      const response = await authenticatedFetch("/voice/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: phrase,
          voice_mode: true,
          speed,
          clarity: preferences.speechClarity,
          voice_model: voiceModel,
        }),
      });
      if (!response.ok) break;
      const buf = await (await response.blob()).arrayBuffer();
      await saveGoogleTtsToCache(phrase, voiceModel, speed, buf);
    } catch {
      break;
    }
  }
}

async function playGoogleAudioArrayBuffer(
  rawArrayBuffer,
  playbackId,
  { keepOpenOnEnd = false } = {},
) {
  if (!voicePlaybackContext || voicePlaybackContext.state !== "running") {
    if (!voicePlaybackUserActivated || !voicePlaybackContext) {
      return false;
    }
    await voicePlaybackContext.resume();
  }
  if (voicePlaybackContext.state !== "running") {
    return false;
  }
  const audioBuffer = await voicePlaybackContext.decodeAudioData(rawArrayBuffer.slice(0));
  if (playbackId !== speechPlaybackId) return false;
  const audio = voicePlaybackContext.createBufferSource();
  audio.buffer = audioBuffer;
  audio.connect(voicePlaybackContext.destination);
  voiceAudio = audio;
  setState("SPEAKING");

  const donePromise = new Promise((resolve) => {
    audio.addEventListener("ended", () => {
      if (voiceAudio === audio) voiceAudio = null;
      resolve(true);
      if (keepOpenOnEnd || playbackId !== speechPlaybackId) return;
      if (liveVoiceActive) {
        setState("LISTENING");
        return;
      }
      const activeProcessor = voiceProcessor;
      if (!voiceCaptureBusy && activeProcessor) {
        activeProcessor.disconnect();
        if (voiceProcessor === activeProcessor) voiceProcessor = null;
      }
      if (voiceEnabled && !voiceCaptureBusy) void startVoiceCapture();
      else if (!voiceCaptureBusy) setState("IDLE");
    });
  });

  audio.start();
  if (voiceEnabled && !liveVoiceActive && !waitingForWakeCommand && !keepOpenOnEnd) {
    await startBargeInMonitor(audio);
  }
  if (keepOpenOnEnd) {
    await donePromise;
  }
  return true;
}

function splitSpeechSentences(text) {
  const cleaned = String(text || "").trim().replace(/\s+/g, " ");
  if (cleaned.length <= 90) return [cleaned];
  const parts = cleaned.match(/[^.!?]+(?:[.!?]+|$)/g) || [cleaned];
  const merged = [];
  let current = "";
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    if (!current) {
      current = part;
    } else if (current.length < 48 || part.length < 28) {
      current = `${current} ${part}`;
    } else {
      merged.push(current);
      current = part;
    }
  }
  if (current) merged.push(current);
  return merged.slice(0, 4);
}

async function fetchOrCacheGoogleTtsBuffer(segment, voiceModel, speed) {
  const cached = await getCachedGoogleTtsBuffer(segment, voiceModel, speed);
  if (cached) return { buffer: cached, offline: false, detail: "" };
  if (isOfflineMode() || sessionToken === "offline-pwa-session") {
    return { buffer: null, offline: true, detail: "" };
  }
  const response = await authenticatedFetch("/voice/synthesize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: segment,
      voice_mode: true,
      speed,
      clarity: preferences.speechClarity,
      voice_model: voiceModel,
    }),
  });
  if (!response.ok) {
    let detail = "Cloud speech synthesis unavailable.";
    let offline = response.status === 503 || response.status >= 500;
    try {
      const body = await readJsonSafely(response, detail);
      if (typeof body.detail === "string") detail = body.detail;
      if (body.offline_fallback === true) offline = true;
    } catch {
      // Treat gateway failures cleanly
    }
    return { buffer: null, offline, detail };
  }
  const rawBuffer = await (await response.blob()).arrayBuffer();
  void saveGoogleTtsToCache(segment, voiceModel, speed, rawBuffer);
  return { buffer: rawBuffer, offline: false, detail: "" };
}

function isOfficialGoogleVoice(voice) {
  if (!voice) return false;
  const identity = `${voice.name || ""} ${voice.voiceURI || ""}`;
  return /\bgoogle\b|com\.google\.android\.tts/i.test(identity);
}

function pickInstalledOfflineVoice(voicePreference, preferTamil) {
  if (!("speechSynthesis" in window)) return null;
  const allVoices = window.speechSynthesis.getVoices() || [];
  const googleVoices = allVoices.filter(isOfficialGoogleVoice);
  if (googleVoices.length === 0) return null;
  if (preferTamil) {
    const tamilVoice = googleVoices.find((v) => /^ta\b/i.test(v.lang));
    if (tamilVoice) return tamilVoice;
  }
  const wantFemale = ["Kore", "Zephyr", "Aoede", "Leda"].includes(voicePreference);
  const wantUs = voicePreference === "Orus" || voicePreference === "us_english";
  const wantIndia = voicePreference === "Charon" || voicePreference === "indian_english";
  const scored = googleVoices
    .filter((v) => /^en\b/i.test(v.lang))
    .map((v) => {
      let score = 10;
      const name = (v.name || "").toLowerCase();
      if (wantFemale && /\bfemale\b|kore|zephyr|aoede|leda/.test(name)) score += 4;
      if (!wantFemale && /\bmale\b|charon|orus|fenrir|puck/.test(name)) score += 4;
      if (wantIndia && /en-in|india/.test(`${v.lang} ${name}`.toLowerCase())) score += 3;
      if (wantUs && /en-us|us english/.test(`${v.lang} ${name}`.toLowerCase())) score += 3;
      if (v.localService) score += 5;
      return { v, score };
    })
    .sort((a, b) => b.score - a.score);
  return scored[0]?.v || googleVoices[0] || null;
}

let missingGoogleVoiceNotified = false;
function speakOfflineWithGoogleEngine(text, playbackId) {
  if (!("speechSynthesis" in window)) {
    return false;
  }
  const isTamil = containsTamilScript(text);
  const chosenVoice = pickInstalledOfflineVoice(preferences.voiceModel, isTamil);
  if (!chosenVoice) {
    if (!missingGoogleVoiceNotified) {
      missingGoogleVoiceNotified = true;
      addLine(
        "SYSTEM",
        "No official local Google TTS voice pack was found for uncached speech in this browser. Open once online in Google Chrome to cache official Google Gemini voices locally.",
        "system-line",
        "processing",
      );
    }
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }
    if (synth.paused) {
      synth.resume();
    }
    const utterance = new SpeechSynthesisUtterance(text);
    activeOfflineUtterance = utterance;
    utterance.voice = chosenVoice;
    utterance.lang = chosenVoice.lang || (isTamil ? "ta-IN" : "en-IN");
    const rawSpeed = Number(preferences.speechSpeed) || 1.0;
    utterance.rate = Math.max(0.8, Math.min(1.6, rawSpeed));
    utterance.pitch = ["Charon", "Fenrir"].includes(preferences.voiceModel) ? 0.94 : 1.0;
    utterance.onend = () => {
      if (activeOfflineUtterance === utterance) activeOfflineUtterance = null;
      if (playbackId !== speechPlaybackId) return;
      if (liveVoiceActive) {
        setState("LISTENING");
      } else if (voiceEnabled && !voiceCaptureBusy) {
        void startVoiceCapture();
      } else if (!voiceCaptureBusy) {
        setState("IDLE");
      }
    };
    utterance.onerror = () => {
      if (activeOfflineUtterance === utterance) activeOfflineUtterance = null;
      if (playbackId !== speechPlaybackId) return;
      recoverAfterSpeechFailure();
    };
    setState("SPEAKING");
    synth.speak(utterance);
    return true;
  } catch {
    activeOfflineUtterance = null;
    return false;
  }
}

async function speakText(text, { requested = false } = {}) {
    const playbackId = ++speechPlaybackId;
    const previousAudio = voiceAudio;
    voiceAudio = null;
    if (previousAudio) previousAudio.stop();
    if ("speechSynthesis" in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      try { window.speechSynthesis.cancel(); } catch {}
    }

    if (!preferences.speechOutputEnabled && !requested) return false;
    const voiceModel = preferences.voiceModel || "Charon";
    const speed = preferences.speechSpeed || 1.0;

    // Fast hit from official Google Gemini audio cache
    const cachedWhole = await getCachedGoogleTtsBuffer(text, voiceModel, speed);
    if (playbackId !== speechPlaybackId) return false;
    if (cachedWhole) {
      if (await playGoogleAudioArrayBuffer(cachedWhole, playbackId)) {
        return true;
      }
    }

    if (isOfflineMode() || sessionToken === "offline-pwa-session") {
      if (speakOfflineWithGoogleEngine(text, playbackId)) return true;
      recoverAfterSpeechFailure();
      return false;
    }

    try {
      const segments = splitSpeechSentences(text);
      // Pipeline all segments in parallel so audio starts cleanly on sentence 1
      const segmentPromises = segments.map((seg) =>
        fetchOrCacheGoogleTtsBuffer(seg, voiceModel, speed),
      );
      for (let i = 0; i < segmentPromises.length; i += 1) {
        const res = await segmentPromises[i];
        if (playbackId !== speechPlaybackId) return false;
        if (!res.buffer) {
          if (res.offline) {
            runtimeInternetOffline = true;
            applyBuiltInOfflineVoiceDefaults();
            const remaining = segments.slice(i).join(" ");
            if (speakOfflineWithGoogleEngine(remaining, playbackId)) {
              return true;
            }
          }
          addLine("SYSTEM", res.detail || "Cloud speech synthesis unavailable.", "system-line");
          recoverAfterSpeechFailure();
          return false;
        }
        const isLast = i === segmentPromises.length - 1;
        const ok = await playGoogleAudioArrayBuffer(res.buffer, playbackId, {
          keepOpenOnEnd: !isLast,
        });
        if (!ok) {
          if (speakOfflineWithGoogleEngine(text, playbackId)) return true;
          throw new Error("Click or tap the JARVIS window once to enable audio playback.");
        }
      }
      return true;
    } catch (error) {
      if (playbackId !== speechPlaybackId) return false;
      runtimeInternetOffline = true;
      applyBuiltInOfflineVoiceDefaults();
      if (speakOfflineWithGoogleEngine(text, playbackId)) {
        return true;
      }
      addLine("SYSTEM", `Speech playback failed: ${error.message}`, "system-line");
      recoverAfterSpeechFailure();
      return false;
    }
  }

async function startBargeInMonitor(audio) {
  if (!voiceEnabled || !voiceSource || !voiceContext || voiceCaptureBusy) return;
  const captureSessionId = voiceSessionId;
  const context = voiceContext;
  const source = voiceSource;
  if (context.state === "suspended") await context.resume();
  if (
    captureSessionId !== voiceSessionId ||
    !voiceEnabled ||
    voiceContext !== context ||
    voiceSource !== source
  ) return;

  let processor;
  try {
    processor = await createVoiceCaptureProcessor(context);
  } catch (error) {
    if (captureSessionId !== voiceSessionId || !voiceEnabled) return;
    addLine(
      "SYSTEM",
      `Voice capture could not start: ${error instanceof Error ? error.message : "Audio worklet unavailable."}`,
      "system-line",
    );
    stopVoiceCapture();
    return;
  }
  if (captureSessionId !== voiceSessionId || !voiceEnabled) {
    processor.disconnect();
    return;
  }
  const preRoll = [];
  let chunks = [];
  let speechFrames = 0;
  let lastSpeechAt = 0;
  let speechDetected = false;
  voiceProcessor = processor;

  processor.port.onmessage = (event) => {
    if (
      captureSessionId !== voiceSessionId ||
      !voiceEnabled ||
      voiceProcessor !== processor
    ) return;

    const input = event.data;
    if (!(input instanceof Float32Array)) return;
    let sum = 0;
    for (let index = 0; index < input.length; index += 1) {
      sum += input[index] * input[index];
    }
    const pcmChunk = toPcmChunk(input);
    const rms = Math.sqrt(sum / input.length);

    if (!speechDetected) {
      preRoll.push(pcmChunk);
      if (preRoll.length > 6) preRoll.shift();
      speechFrames = rms > VOICE_SPEECH_RMS_THRESHOLD ? speechFrames + 1 : 0;
      if (speechFrames >= 2) {
        speechDetected = true;
        voiceCaptureBusy = true;
        emptyTranscriptNotified = false;
        chunks = preRoll.slice();
        lastSpeechAt = Date.now();
        setState("LISTENING");
        if (voiceAudio === audio) audio.stop();
      }
    } else {
      chunks.push(pcmChunk);
      if (rms > VOICE_SPEECH_RMS_THRESHOLD) lastSpeechAt = Date.now();
      if (Date.now() - lastSpeechAt > VOICE_END_OF_SPEECH_SILENCE_MS) {
        processor.disconnect();
        if (voiceProcessor === processor) voiceProcessor = null;
        void transcribeCapturedVoice(chunks);
      }
    }
  };

  source.connect(processor);
  processor.connect(context.destination);
}

async function sendMessage(message, { fromVoice = false } = {}) {
    const normalized = message.trim();
    if (!normalized || sendInFlight) return;
    const speechFollowUp = isSpokenFollowUp(normalized);
    const speechRequested = requestsSpokenReply(normalized) || speechFollowUp;
    const shouldSpeak = preferences.speechOutputEnabled || speechRequested;
    sendInFlight = true;
    commandInput.value = "";
    commandInput.style.height = "auto";
    const sendButton = document.querySelector(".send-button");
    commandForm.setAttribute("aria-busy", "true");
    transcript.setAttribute("aria-busy", "true");
    if (sendButton) {
      sendButton.disabled = true;
      sendButton.setAttribute("aria-busy", "true");
      sendButton.setAttribute("aria-label", "JARVIS is responding");
    }
    const chatMode = fromVoice ? "voice" : "chat";
    addLine("YOU", normalized, "speaker-user", "error", { historyMode: chatMode });
    setState("THINKING");
    let thinkingMessage = null;
    const thinkingNotice = window.setTimeout(() => {
      thinkingMessage = addLine("JARVIS", "Thinking", "thinking-message");
    }, 180);
    try {
      if (isBrowserCommand(normalized) && !(await isBrowserBridgeAvailable())) {
        addLine(
          "SYSTEM",
          "Load the optional J.A.R.V.I.S. Chrome extension and refresh this page before using browser actions.",
          "system-line",
          "processing",
        );
        setState("IDLE");
        return;
      }
      if (speechFollowUp) {
        const reply = lastAssistantReply || "Certainly, Sir. What would you like me to say?";
        if (!lastAssistantReply) {
          addLine("JARVIS", reply, "speaker-assistant", "error", { historyMode: chatMode });
        }
        setState("SPEAKING");
        const played = await speakText(reply, { requested: true });
        if (!voiceEnabled && !played) setState("IDLE");
        return;
      }
      if (isOfflineMode() || sessionToken === "offline-pwa-session") {
        let replyMode = "offline";
        let offlineReply = buildClientOfflineReply(normalized, preferences.ownerName);
        if (!offlineReply && localGemmaState.installed) {
          try {
            const gemmaRes = await chatWithBrowserLocalGemma(normalized, localGemmaState.model, {
              voiceMode: fromVoice || speechRequested,
            });
            offlineReply = gemmaRes.reply;
            replyMode = "local";
          } catch {
            // Fall back cleanly if local Gemma runtime is stopped
          }
        }
        if (!offlineReply) {
          offlineReply = buildOfflineFallbackNotice(preferences.ownerName);
        }
        addLine("JARVIS", offlineReply, "speaker-assistant", "error", { historyMode: replyMode });
        setState("SPEAKING");
        const played = shouldSpeak
          ? await speakText(offlineReply, { requested: speechRequested })
          : false;
        if (!played) {
          if (voiceEnabled && !voiceCaptureBusy) void startVoiceCapture();
          else setState("IDLE");
        }
        return;
      }
      const response = await api("/chat", {
        method: "POST",
        body: JSON.stringify({
          message: normalized,
          voice_mode: fromVoice || speechRequested,
          response_language: preferences.responseLanguage,
          user_name: preferences.ownerName,
        }),
      });
      const replyMode = response.model === "offline-built-in" ? "offline" : chatMode;
      addLine("JARVIS", response.message, "speaker-assistant", "error", {
        historyMode: replyMode,
      });
      if (response.status === "pending_confirmation") {
        showConfirmation(response.action_id, response.summary, response.tool_name);
        if (shouldSpeak) {
          const confirmationSpeech =
            response.tool_name === "save_notepad_note"
              ? "I drafted the note. Review it and approve if you want me to save it in Notepad."
              : response.summary || response.message;
          await speakText(confirmationSpeech, { requested: speechRequested });
        }
      } else {
        setState("SPEAKING");
        const played = shouldSpeak
          ? await speakText(response.message, { requested: speechRequested })
          : false;
        if (!played) {
          if (liveVoiceActive) setState("LISTENING");
          else if (voiceEnabled) void startVoiceCapture();
          else setState("IDLE");
        }
      }
      void updateStatus().catch(() => {});
    } catch (error) {
      const owner = preferences.ownerName || "Sir";
      if (error?.localGemmaFallback) {
        try {
          const gemmaRes = await chatWithBrowserLocalGemma(normalized, error.localGemmaModel, {
            voiceMode: fromVoice || speechRequested,
          });
          addLine("JARVIS", gemmaRes.reply, "speaker-assistant", "error", { historyMode: chatMode });
          setState("SPEAKING");
          const played = shouldSpeak
            ? await speakText(gemmaRes.reply, { requested: speechRequested })
            : false;
          if (!played) {
            if (liveVoiceActive) setState("LISTENING");
            else if (voiceEnabled) void startVoiceCapture();
            else setState("IDLE");
          }
          return;
        } catch (localErr) {
          addLine(
            "SYSTEM",
            `Local Google Gemma 3 4B could not be reached (${localErr.message}). Ensure Gemma 3 4B runtime is running.`,
            "system-line",
          );
          setState("IDLE");
          return;
        }
      }
      if (!navigator.onLine || /failed to fetch|networkerror|offline|timed out/i.test(error?.message || "")) {
        runtimeInternetOffline = true;
        if (!navigator.onLine) backendReachable = false;
        applyBuiltInOfflineVoiceDefaults();
        let localReply = buildClientOfflineReply(normalized, owner);
        let replyMode = "offline";
        if (!localReply && localGemmaState.installed) {
          try {
            const gemmaRes = await chatWithBrowserLocalGemma(normalized, localGemmaState.model, {
              voiceMode: fromVoice || speechRequested,
            });
            localReply = gemmaRes.reply;
            replyMode = "local";
          } catch {
            // Fall back cleanly
          }
        }
        if (!localReply) {
          localReply = buildOfflineFallbackNotice(owner);
        }
        addLine("JARVIS", localReply, "speaker-assistant", "error", { historyMode: replyMode });
        if (shouldSpeak) {
          await speakText(localReply, { requested: speechRequested });
        }
      } else {
        addLine("SYSTEM", error.message, "system-line");
      }
      if (liveVoiceActive) {
        setState("LISTENING");
      } else {
        setState("IDLE");
        if (voiceEnabled && !voiceCaptureBusy) window.setTimeout(() => void startVoiceCapture(), 500);
      }
    } finally {
      window.clearTimeout(thinkingNotice);
      if (thinkingMessage) thinkingMessage.remove();
      sendInFlight = false;
      commandForm.removeAttribute("aria-busy");
      transcript.removeAttribute("aria-busy");
      if (sendButton) {
        sendButton.disabled = false;
        sendButton.removeAttribute("aria-busy");
        sendButton.setAttribute("aria-label", "Send message");
      }
    }
  }

function isBrowserCommand(message) {
  const normalized = message
    .trim()
    .replace(/^(?:(?:hey|okay|ok)[, ]+)?jarvis(?:[,.:;!? ]+|$)/iu, "")
    .trim()
    .toLowerCase();
  return (
    normalized === "/browser-read" ||
    normalized === "read current browser tab" ||
    normalized === "read my current browser tab" ||
    normalized === "read current chrome tab" ||
    normalized.startsWith("/browser-click ") ||
    normalized.startsWith("/browser-type ")
  );
}

function isBrowserBridgeAvailable() {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (available) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      window.removeEventListener("message", handleMessage);
      resolve(available);
    };
    const handleMessage = (event) => {
      if (
        event.source === window &&
        event.origin === window.location.origin &&
        event.data?.channel === BROWSER_BRIDGE_CHANNEL &&
        event.data?.type === "ready"
      ) {
        finish(true);
      }
    };
    const timeoutId = window.setTimeout(
      () => finish(false),
      BROWSER_BRIDGE_TIMEOUT_MS,
    );
    window.addEventListener("message", handleMessage);
    window.postMessage(
      { channel: BROWSER_BRIDGE_CHANNEL, type: "ping" },
      window.location.origin,
    );
  });
}

function stopOfflineSpeechRecognition() {
  if (!offlineSpeechRecognition) return;
  const activeRec = offlineSpeechRecognition;
  offlineSpeechRecognition = null;
  try {
    activeRec.abort();
  } catch {
    // Already stopped
  }
}

function startOfflineSpeechRecognition({
  preferProcessLocally = true,
  allowServerAudioFallback = true,
} = {}) {
  if (!voiceEnabled || liveVoiceActive) return false;
  const RecognitionCtor =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!RecognitionCtor) {
    if (allowServerAudioFallback && backendReachable && sessionToken !== "offline-pwa-session") {
      void startVoiceCapture({ forceServerAudio: true });
      return true;
    }
    addLine(
      "SYSTEM",
      "Official Google on-device speech recognition requires Google Chrome with Web Speech support.",
      "system-line",
      "processing",
    );
    stopVoiceCapture();
    return false;
  }
  stopOfflineSpeechRecognition();
  const captureSessionId = voiceSessionId;
  const targetLang =
    preferences.recognitionLanguage === "ta"
      ? "ta-IN"
      : preferences.recognitionLanguage === "hi"
        ? "hi-IN"
        : "en-IN";
  const rec = new RecognitionCtor();
  offlineSpeechRecognition = rec;
  rec.lang = targetLang;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  let usedLocalProcessFlag = false;
  if (preferProcessLocally && "processLocally" in rec) {
    try {
      rec.processLocally = true;
      usedLocalProcessFlag = true;
    } catch {
      usedLocalProcessFlag = false;
    }
  }
  if (preferProcessLocally && typeof RecognitionCtor.available === "function") {
    void Promise.resolve(
      RecognitionCtor.available({ langs: [targetLang], processLocally: true }),
    ).then((availability) => {
      if (
        (availability === "downloadable" || availability === "after-download") &&
        typeof RecognitionCtor.install === "function"
      ) {
        return RecognitionCtor.install({ langs: [targetLang] }).catch(() => false);
      }
      return availability;
    }).catch(() => {});
  }
  let handledResult = false;
  let interimCommitTimer = 0;
  let latestInterimText = "";
  const commitTranscript = (rawText) => {
    if (interimCommitTimer) {
      window.clearTimeout(interimCommitTimer);
      interimCommitTimer = 0;
    }
    const clean = String(rawText || "").trim();
    if (!clean || handledResult || captureSessionId !== voiceSessionId || !voiceEnabled) return;
    handledResult = true;
    voiceCaptureBusy = false;
    if (offlineSpeechRecognition === rec) {
      offlineSpeechRecognition = null;
      try { rec.stop(); } catch {}
    }
    const stripped = stripOptionalWakeWord(clean);
    if (!stripped) {
      const ack = "I'm listening, Sir.";
      addLine("JARVIS", ack, "speaker-assistant", "error", { historyMode: "voice" });
      if (preferences.speechOutputEnabled) void speakText(ack);
      else window.setTimeout(() => void startVoiceCapture(), 80);
      return;
    }
    void sendMessage(stripped, { fromVoice: true });
  };
  voiceCaptureBusy = true;
  setState("LISTENING");

  rec.onresult = (event) => {
    if (captureSessionId !== voiceSessionId || !voiceEnabled || offlineSpeechRecognition !== rec) {
      return;
    }
    const lastIdx = event.results.length - 1;
    const result = event.results[lastIdx];
    const spoken = (result?.[0]?.transcript || "").trim();
    if (!spoken || handledResult) return;
    if (result?.isFinal) {
      commitTranscript(spoken);
      return;
    }
    latestInterimText = spoken;
    if (interimCommitTimer) window.clearTimeout(interimCommitTimer);
    if (spoken.split(/\s+/).length >= 2 || spoken.length >= 8) {
      interimCommitTimer = window.setTimeout(() => {
        commitTranscript(latestInterimText);
      }, 360);
    }
  };

  rec.onerror = (event) => {
    if (interimCommitTimer) {
      window.clearTimeout(interimCommitTimer);
      interimCommitTimer = 0;
    }
    if (captureSessionId !== voiceSessionId || offlineSpeechRecognition !== rec) return;
    offlineSpeechRecognition = null;
    voiceCaptureBusy = false;
    if (event.error === "no-speech") {
      if (voiceEnabled) window.setTimeout(() => void startVoiceCapture(), 80);
      return;
    }
    if (
      usedLocalProcessFlag &&
      !isOfflineMode() &&
      (event.error === "service-not-allowed" || event.error === "language-not-supported")
    ) {
      handledResult = true;
      startOfflineSpeechRecognition({
        preferProcessLocally: false,
        allowServerAudioFallback,
      });
      return;
    }
    if (event.error === "network" || event.error === "service-not-allowed" || event.error === "language-not-supported") {
      if (allowServerAudioFallback && !isOfflineMode() && backendReachable && sessionToken !== "offline-pwa-session") {
        handledResult = true;
        void startVoiceCapture({ forceServerAudio: true });
        return;
      }
      addLine(
        "SYSTEM",
        "Official Google on-device speech pack is required for zero-network dictation (Chrome on-device Google Speech). Cached official Google Voice responses remain active.",
        "system-line",
        "processing",
      );
      stopVoiceCapture();
      return;
    }
    if (event.error !== "aborted") {
      addLine("SYSTEM", `Google Voice Recognizer error: ${event.error}`, "system-line");
      stopVoiceCapture();
    }
  };

  rec.onend = () => {
    if (interimCommitTimer) {
      window.clearTimeout(interimCommitTimer);
      interimCommitTimer = 0;
    }
    if (offlineSpeechRecognition === rec) {
      offlineSpeechRecognition = null;
    }
    voiceCaptureBusy = false;
    if (captureSessionId === voiceSessionId && voiceEnabled && !handledResult && !sendInFlight) {
      window.setTimeout(() => void startVoiceCapture(), 80);
    }
  };

  try {
    rec.start();
    return true;
  } catch (err) {
    offlineSpeechRecognition = null;
    voiceCaptureBusy = false;
    if (usedLocalProcessFlag && !isOfflineMode()) {
      return startOfflineSpeechRecognition({
        preferProcessLocally: false,
        allowServerAudioFallback,
      });
    }
    addLine("SYSTEM", `Could not start Google Voice Recognizer: ${err.message}`, "system-line");
    stopVoiceCapture();
    return false;
  }
}

async function startVoiceCapture({ forceServerAudio = false } = {}) {
    if (!voiceEnabled || !voiceAvailable || voiceCaptureBusy || liveVoiceActive) return;
    if (!forceServerAudio && (isOfflineMode() || configuredSpeechRecognitionModelId === "offline-google-voice")) {
      if (startOfflineSpeechRecognition()) return;
    }
    const captureSessionId = voiceSessionId;
    if (!voiceStream) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            ...(preferences.microphoneDeviceId
              ? { deviceId: { exact: preferences.microphoneDeviceId } }
              : {}),
          },
        });
        if (captureSessionId !== voiceSessionId || !voiceEnabled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        voiceStream = stream;
        voiceContext = new AudioContext({ sampleRate: 16000 });
        voiceSource = voiceContext.createMediaStreamSource(voiceStream);
      } catch (error) {
        if (captureSessionId !== voiceSessionId || !voiceEnabled) return;
        const message = error.name === "NotAllowedError" || error.name === "SecurityError"
          ? "Microphone access is blocked. Allow microphone access for 127.0.0.1 in your browser's site settings, then try again."
          : error.name === "NotFoundError"
            ? preferences.microphoneDeviceId
              ? "The selected microphone is unavailable. Choose a different input in Settings."
              : "No microphone was found. Connect or enable a microphone, then try again."
            : `Microphone access failed (${error.name || "unknown error"}).`;
        addLine("SYSTEM", message, "system-line");
        stopVoiceCapture();
        return;
      }
    }
    try {
      if (voiceContext.state === "suspended") await voiceContext.resume();
    } catch (error) {
      if (captureSessionId !== voiceSessionId || !voiceEnabled) return;
      addLine("SYSTEM", `Microphone audio could not start: ${error.message}`, "system-line");
      stopVoiceCapture();
      return;
    }
    if (captureSessionId !== voiceSessionId || !voiceEnabled) return;

    voiceCaptureBusy = true;
    setState("LISTENING");
    const chunks = [];
    let speechStarted = false;
    let speechFrames = 0;
    let lastSpeechAt = 0;
    const startedAt = Date.now();
    let processed = false;
    let mutedSince = null;

    let processor;
    try {
      processor = await createVoiceCaptureProcessor(voiceContext);
    } catch (error) {
      if (captureSessionId !== voiceSessionId || !voiceEnabled) return;
      voiceCaptureBusy = false;
      addLine(
        "SYSTEM",
        `Voice capture could not start: ${error instanceof Error ? error.message : "Audio worklet unavailable."}`,
        "system-line",
      );
      stopVoiceCapture();
      return;
    }
    if (captureSessionId !== voiceSessionId || !voiceEnabled) {
      processor.disconnect();
      return;
    }
    voiceProcessor = processor;
    processor.port.onmessage = (event) => {
      if (processed || !voiceEnabled || voiceProcessor !== processor) return;
      const input = event.data;
      if (!(input instanceof Float32Array)) return;
      const microphoneTrack = voiceStream?.getAudioTracks()[0];
      if (microphoneTrack?.muted) {
        if (mutedSince === null) mutedSince = Date.now();
        if (Date.now() - mutedSince > 1500) {
          processed = true;
          processor.disconnect();
          if (voiceProcessor === processor) voiceProcessor = null;
          voiceCaptureBusy = false;
          addLine(
            "SYSTEM",
            "The microphone is not sending audio. Check its hardware mute and Windows input settings, then turn the mic on again.",
            "system-line",
          );
          stopVoiceCapture();
        }
        return;
      }
      mutedSince = null;
      let sum = 0;
      for (let index = 0; index < input.length; index += 1) sum += input[index] * input[index];
      const rms = Math.sqrt(sum / input.length);
      if (rms > VOICE_SPEECH_RMS_THRESHOLD) {
        speechFrames += 1;
        lastSpeechAt = Date.now();
        if (speechFrames >= VOICE_MIN_SPEECH_FRAMES && !speechStarted) {
          speechStarted = true;
          emptyTranscriptNotified = false;
        }
      } else if (!speechStarted) {
        speechFrames = 0;
      }
      chunks.push(toPcmChunk(input));
      const elapsed = Date.now() - startedAt;
      const silenceElapsed = speechStarted ? Date.now() - lastSpeechAt : elapsed;
      if (!speechStarted && elapsed > VOICE_MAX_CAPTURE_MS) {
        processed = true;
        processor.disconnect();
        if (voiceProcessor === processor) voiceProcessor = null;
        voiceCaptureBusy = false;
        if (!emptyTranscriptNotified) {
          addLine(
            "SYSTEM",
            "I can't hear your voice. Check your microphone and try again.",
            "system-line",
          );
          emptyTranscriptNotified = true;
        }
        setState("IDLE");
        if (voiceEnabled) window.setTimeout(() => void startVoiceCapture(), 1000);
        return;
      }
      if (
        speechStarted &&
        (
          silenceElapsed > VOICE_END_OF_SPEECH_SILENCE_MS ||
          elapsed >= VOICE_MAX_CAPTURE_MS
        )
      ) {
        processed = true;
        processor.disconnect();
        if (voiceProcessor === processor) voiceProcessor = null;
        void transcribeCapturedVoice(chunks);
      }
    };
    voiceSource.connect(processor);
    processor.connect(voiceContext.destination);
  }

  async function transcribeCapturedVoice(chunks) {
    const captureSessionId = voiceSessionId;
    const byteLength = chunks.reduce((total, chunk) => total + chunk.byteLength, 0);
    const pcm = new Uint8Array(byteLength);
    let offset = 0;
    for (const chunk of chunks) {
      pcm.set(new Uint8Array(chunk), offset);
      offset += chunk.byteLength;
    }
    setState("THINKING");
    let busyRetryAfterSeconds = 0;
    try {
      const recognitionLanguage = encodeURIComponent(
        preferences.recognitionLanguage,
      );
      const response = await authenticatedFetch(
        `/voice/transcribe?language=${recognitionLanguage}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/octet-stream",
            Authorization: `Bearer ${sessionToken}`,
          },
          body: pcm,
        },
      );
      if (!response.ok) {
        let detail = `Voice transcription unavailable (${response.status}).`;
        let useOffline = response.status === 503 || response.status >= 500;
        try {
          const body = await readJsonSafely(response, detail);
          if (typeof body.detail === "string") detail = body.detail;
          if (body.offline_fallback === true) useOffline = true;
        } catch {
          // Keep status-based detail
        }
        if (useOffline) {
          runtimeInternetOffline = true;
          applyBuiltInOfflineVoiceDefaults();
          voiceCaptureBusy = false;
          if (startOfflineSpeechRecognition({ allowServerAudioFallback: false })) return;
        }
        busyRetryAfterSeconds = Number.parseInt(
          response.headers.get("Retry-After") || "",
          10,
        ) || 0;
        throw new Error(detail);
      }
      const result = await readJsonSafely(response, "Invalid JSON response from voice transcription.");
      if (captureSessionId !== voiceSessionId || !voiceEnabled) return;
      voiceCaptureBusy = false;
      let transcript = (result.transcript || "").trim();
      if (!transcript) {
        if (!emptyTranscriptNotified) {
          addLine(
            "SYSTEM",
            "I couldn't understand that. Please repeat it.",
            "system-line",
            "processing",
          );
          emptyTranscriptNotified = true;
        }
        setState("IDLE");
        if (voiceEnabled) {
          window.setTimeout(
            () => void startVoiceCapture(),
            VOICE_EMPTY_TRANSCRIPT_RETRY_MS,
          );
        }
        return;
      }
      emptyTranscriptNotified = false;
      transcript = stripOptionalWakeWord(transcript);
      if (!transcript) {
        if (pendingActionId) {
          if (preferences.speechOutputEnabled) {
            await speakText("Please say approve or deny.");
          } else {
            setState("LISTENING");
            window.setTimeout(() => void startVoiceCapture(), 250);
          }
        } else {
          waitingForWakeCommand = true;
          const acknowledgement = "I'm listening, Sir.";
          addLine("JARVIS", acknowledgement, "speaker-assistant", "error", { historyMode: "voice" });
          if (preferences.speechOutputEnabled) {
            setState("SPEAKING");
            await speakText(acknowledgement);
          } else {
            setState("LISTENING");
            window.setTimeout(() => void startVoiceCapture(), 250);
          }
        }
        return;
      }
      waitingForWakeCommand = false;
      if (pendingActionId) {
        addLine("YOU", transcript, "speaker-user", "error", { historyMode: "voice" });
        const choice = transcript.toLowerCase().replace(/[.!?]+$/u, "").trim();
        if (choice === "approve" || choice === "yes") {
          await resolveConfirmation(true);
        } else if (choice === "deny" || choice === "no") {
          await resolveConfirmation(false);
        } else {
          await speakText("Please say approve or deny.");
        }
      } else {
        await sendMessage(transcript, { fromVoice: true });
      }
    } catch (error) {
      if (captureSessionId !== voiceSessionId || !voiceEnabled) return;
      voiceCaptureBusy = false;
      if (!navigator.onLine || /failed to fetch|networkerror|offline|timed out/i.test(error?.message || "")) {
        runtimeInternetOffline = true;
        if (!navigator.onLine) backendReachable = false;
        applyBuiltInOfflineVoiceDefaults();
        if (startOfflineSpeechRecognition({ allowServerAudioFallback: false })) return;
      }
      addLine("SYSTEM", error.message, "system-line");
      setState("IDLE");
      if (voiceEnabled) {
        const retryDelay = busyRetryAfterSeconds > 0
          ? Math.max(busyRetryAfterSeconds * 1000, 5000)
          : 500;
        window.setTimeout(() => void startVoiceCapture(), retryDelay);
      }
    }
  }

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const parts = [];
  const chunk = 0x4000;
  for (let i = 0; i < bytes.length; i += chunk) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunk)));
  }
  return btoa(parts.join(""));
}

function stopLiveAudioPlayback() {
  for (const src of liveActiveSources) {
    try {
      src.stop();
    } catch {
      // Already stopped
    }
  }
  liveActiveSources = [];
  liveNextPlaybackTime = 0;
}

function queueLivePcmAudio(base64Pcm) {
  if (!base64Pcm) return;
  try {
    const ctx = getLivePlaybackAudioContext();
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const binary = atob(base64Pcm);
    const len = binary.length;
    const sampleCount = len >> 1;
    if (sampleCount <= 0) return;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) bytes[i] = binary.charCodeAt(i);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const buffer = ctx.createBuffer(1, sampleCount, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      channel[i] = view.getInt16(i * 2, true) / 32768;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    const now = ctx.currentTime;
    if (liveNextPlaybackTime < now) liveNextPlaybackTime = now + 0.02;
    source.start(liveNextPlaybackTime);
    liveNextPlaybackTime += buffer.duration;
    liveActiveSources.push(source);
    source.addEventListener("ended", () => {
      liveActiveSources = liveActiveSources.filter((s) => s !== source);
      if (liveVoiceActive && liveActiveSources.length === 0) {
        setState("LISTENING");
      }
    });
  } catch (error) {
    addLine("SYSTEM", `Live audio playback error: ${error.message}`, "system-line");
  }
}

function flushLiveTranscriptBuffers() {
  const userText = liveUserTranscriptBuffer.trim();
  if (userText) {
    recordChatHistoryEntry("YOU", userText, { mode: "live" });
  }
  const assistantText = liveAssistantTranscriptBuffer.trim();
  if (assistantText) {
    recordChatHistoryEntry("JARVIS", assistantText, { mode: "live" });
  }
  liveUserLineEl = null;
  liveUserTranscriptBuffer = "";
  liveAssistantLineEl = null;
  liveAssistantTranscriptBuffer = "";
}

function closeLiveVoiceSession() {
  liveVoiceActive = false;
  flushLiveTranscriptBuffers();
  stopLiveAudioPlayback();
  if (liveVoiceWs) {
    const ws = liveVoiceWs;
    liveVoiceWs = null;
    try {
      ws.close();
    } catch {
      // Already closed
    }
  }
}

async function startJarvisLiveSession() {
  const captureSessionId = voiceSessionId;
  const voiceName =
    preferences.voiceModel === "us_english"
      ? "Orus"
      : preferences.voiceModel === "indian_english"
        ? "Charon"
        : preferences.voiceModel || "Charon";
  const respLang = preferences.responseLanguage === "tamil"
    ? "ta"
    : preferences.responseLanguage === "thanglish"
      ? "thanglish"
      : "en";
  const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const params = new URLSearchParams({
    mode: "voice",
    voice: voiceName,
    responseLang: respLang,
    addressName: preferences.ownerName || "Sir",
  });
  if (sessionToken && sessionToken !== "local-open-session") {
    params.set("token", sessionToken);
  }
  const wsUrl = `${wsProtocol}//${window.location.host}/api/live?${params.toString()}`;

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...(preferences.microphoneDeviceId
          ? { deviceId: { exact: preferences.microphoneDeviceId } }
          : {}),
      },
    });
  } catch (error) {
    addLine("SYSTEM", `Microphone access failed (${error.name || "error"}).`, "system-line");
    stopVoiceCapture();
    return false;
  }

  if (captureSessionId !== voiceSessionId || !voiceEnabled) {
    for (const track of stream.getTracks()) track.stop();
    return false;
  }

  voiceStream = stream;
  voiceContext = new AudioContext({ sampleRate: 16000 });
  if (voiceContext.state === "suspended") {
    await voiceContext.resume().catch(() => {});
  }
  voiceSource = voiceContext.createMediaStreamSource(voiceStream);

  let processor;
  try {
    processor = await createVoiceCaptureProcessor(voiceContext);
  } catch (error) {
    addLine("SYSTEM", `Audio worklet unavailable: ${error.message}`, "system-line");
    stopVoiceCapture();
    return false;
  }
  if (captureSessionId !== voiceSessionId || !voiceEnabled) {
    processor.disconnect();
    return false;
  }
  voiceProcessor = processor;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };

    const ws = new WebSocket(wsUrl);
    liveVoiceWs = ws;
    setState("THINKING");

    const connectTimer = window.setTimeout(() => {
      if (!liveVoiceActive) {
        closeLiveVoiceSession();
        finish(false);
      }
    }, 9000);

    ws.addEventListener("message", (event) => {
      if (captureSessionId !== voiceSessionId || liveVoiceWs !== ws) return;
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.type === "ready") {
        window.clearTimeout(connectTimer);
        liveVoiceActive = true;
        updateVoiceControls();
        setState("LISTENING");
        processor.port.onmessage = (audioEvent) => {
          if (
            captureSessionId !== voiceSessionId ||
            !liveVoiceActive ||
            liveVoiceWs !== ws ||
            ws.readyState !== WebSocket.OPEN
          ) {
            return;
          }
          const input = audioEvent.data;
          if (!(input instanceof Float32Array)) return;
          const pcmBuffer = toPcmChunk(input);
          ws.send(JSON.stringify({ audio: arrayBufferToBase64(pcmBuffer) }));
        };
        voiceSource.connect(processor);
        processor.connect(voiceContext.destination);
        addLine(
          "SYSTEM",
          preferences.speechOutputEnabled
            ? "JARVIS Live (Google Engine) connected."
            : "JARVIS Live connected. Click VOICE (top-right) to turn spoken audio ON.",
          "system-line",
          "processing",
        );
        finish(true);
      } else if (msg.type === "inputTranscript" && typeof msg.text === "string") {
        if (liveAssistantTranscriptBuffer.trim()) {
          recordChatHistoryEntry("JARVIS", liveAssistantTranscriptBuffer.trim(), { mode: "live" });
          liveAssistantLineEl = null;
          liveAssistantTranscriptBuffer = "";
        }
        liveUserTranscriptBuffer += msg.text;
        if (!liveUserLineEl) {
          liveUserLineEl = addLine(
            "YOU",
            liveUserTranscriptBuffer.trim(),
            "speaker-user",
            "error",
            { skipHistory: true },
          );
        } else {
          const p = liveUserLineEl.querySelector("p");
          if (p) p.textContent = liveUserTranscriptBuffer.trim();
          scheduleTranscriptScroll();
        }
      } else if (msg.type === "outputTranscript" && typeof msg.text === "string") {
        if (liveUserTranscriptBuffer.trim()) {
          recordChatHistoryEntry("YOU", liveUserTranscriptBuffer.trim(), { mode: "live" });
        }
        if (liveUserLineEl) {
          liveUserLineEl = null;
          liveUserTranscriptBuffer = "";
        }
        liveAssistantTranscriptBuffer += msg.text;
        lastAssistantReply = liveAssistantTranscriptBuffer.trim();
        if (!liveAssistantLineEl) {
          liveAssistantLineEl = addLine(
            "JARVIS",
            lastAssistantReply,
            "speaker-assistant",
            "error",
            { skipHistory: true },
          );
        } else {
          const p = liveAssistantLineEl.querySelector("p");
          if (p) p.textContent = lastAssistantReply;
          scheduleTranscriptScroll();
        }
      } else if (msg.type === "audio" && typeof msg.data === "string") {
        if (preferences.speechOutputEnabled) {
          setState("SPEAKING");
          queueLivePcmAudio(msg.data);
        }
      } else if (msg.type === "interrupted") {
        stopLiveAudioPlayback();
        flushLiveTranscriptBuffers();
        setState("LISTENING");
      } else if (msg.type === "turnComplete") {
        flushLiveTranscriptBuffers();
        if (liveActiveSources.length === 0) setState("LISTENING");
      } else if (msg.type === "error") {
        window.clearTimeout(connectTimer);
        if (msg.message) {
          addLine("SYSTEM", `JARVIS Live: ${msg.message}`, "system-line");
        }
        if (!liveVoiceActive) {
          closeLiveVoiceSession();
          finish(false);
        }
      } else if (msg.type === "closed") {
        window.clearTimeout(connectTimer);
        if (!liveVoiceActive) {
          closeLiveVoiceSession();
          finish(false);
        } else if (voiceEnabled) {
          closeLiveVoiceSession();
          updateVoiceControls();
          setState("IDLE");
        }
      }
    });

    ws.addEventListener("error", () => {
      window.clearTimeout(connectTimer);
      if (!liveVoiceActive) {
        closeLiveVoiceSession();
        finish(false);
      }
    });

    ws.addEventListener("close", () => {
      window.clearTimeout(connectTimer);
      if (!liveVoiceActive) {
        finish(false);
      }
    });
  });
}

async function enableVoice() {
    if (!voiceAvailable) {
      addLine("SYSTEM", "Google Voice is unavailable. Check GEMINI_API_KEY on the server.", "system-line", "processing");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      addLine("SYSTEM", "This browser cannot provide local microphone capture.", "system-line");
      return;
    }
    unlockAudioPlayback();
    voiceSessionId += 1;
    closeLiveVoiceSession();
    if (voiceProcessor) voiceProcessor.disconnect();
    voiceProcessor = null;
    voiceCaptureBusy = false;
    voiceEnabled = true;
    emptyTranscriptNotified = false;
    waitingForWakeCommand = false;
    updateVoiceControls();
    if (
      !isOfflineMode() &&
      liveVoiceAvailable &&
      configuredSpeechRecognitionModelId !== "gemini-3.5-transcribe" &&
      configuredSpeechRecognitionModelId !== "offline-google-voice"
    ) {
      const startedLive = await startJarvisLiveSession();
      if (startedLive) {
        void speakText("JARVIS Live Mode Activated.", { requested: true });
        return;
      }
      if (!voiceEnabled) return;
      runtimeInternetOffline = true;
      applyBuiltInOfflineVoiceDefaults();
      // Cleanly fall back to turn-by-turn Google Voice STT or built-in offline recognizer
      if (voiceProcessor) {
        voiceProcessor.disconnect();
        voiceProcessor = null;
      }
      if (voiceSource) {
        voiceSource.disconnect();
        voiceSource = null;
      }
      if (voiceStream) {
        for (const track of voiceStream.getTracks()) track.stop();
        voiceStream = null;
      }
      if (voiceContext) {
        void voiceContext.close();
        voiceContext = null;
      }
    }
    void speakText("JARVIS Live Mode Activated.", { requested: true });
    if (isOfflineMode() || configuredSpeechRecognitionModelId === "offline-google-voice") {
      if (startOfflineSpeechRecognition()) return;
    }
    await startVoiceCapture();
  }

function stopVoiceCapture() {
    voiceSessionId += 1;
    voiceEnabled = false;
    waitingForWakeCommand = false;
    speechPlaybackId += 1;
    closeLiveVoiceSession();
    stopOfflineSpeechRecognition();
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    if (voiceAudio) {
      const activeAudio = voiceAudio;
      voiceAudio = null;
      activeAudio.stop();
    }
    const activeProcessor = voiceProcessor;
    voiceProcessor = null;
    if (activeProcessor) activeProcessor.disconnect();
    const activeSource = voiceSource;
    voiceSource = null;
    if (activeSource) activeSource.disconnect();
    if (voiceStream) {
      for (const track of voiceStream.getTracks()) track.stop();
      voiceStream = null;
    }
    if (voiceContext) {
      void voiceContext.close();
      voiceContext = null;
    }
    voiceCaptureBusy = false;
    updateVoiceControls();
    setState("IDLE");
  }

function disableVoice() {
    if (!voiceEnabled) return;
    stopVoiceCapture();
    void speakText("JARVIS Voice Mode Deactivated.", { requested: true });
  }

document.getElementById("voice-button").addEventListener("click", () => {
  if (voiceEnabled) disableVoice();
  else void enableVoice();
});

const liveBadgeButton = document.getElementById("live-badge");
if (liveBadgeButton) {
  liveBadgeButton.setAttribute("role", "button");
  liveBadgeButton.setAttribute("tabindex", "0");
  liveBadgeButton.title = "Toggle JARVIS Live (Google Live Engine)";
  liveBadgeButton.addEventListener("click", () => {
    if (voiceEnabled) disableVoice();
    else void enableVoice();
  });
  liveBadgeButton.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (voiceEnabled) disableVoice();
      else void enableVoice();
    }
  });
}

function updateSpeechOutputControl() {
  const button = document.getElementById("speech-output-button");
  if (!button) return;
  const enabled = preferences.speechOutputEnabled;
  button.textContent = enabled ? "ON" : "OFF";
  button.dataset.enabled = String(enabled);
  button.setAttribute("aria-pressed", String(enabled));
  button.setAttribute(
    "aria-label",
    enabled ? "Turn voice replies off" : "Turn voice replies on",
  );
}

document.getElementById("speech-output-button").addEventListener("click", () => {
  unlockAudioPlayback();
  const enabled = !preferences.speechOutputEnabled;
  preferences = {
    ...preferences,
    speechOutputEnabled: enabled,
    speechOutputConfigured: true,
  };
  updateSpeechOutputControl();
  updateVoiceControls();
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  } catch (error) {
    addLine("SYSTEM", `Speech output preference could not be saved: ${error.message}`, "system-line");
  }
  if (enabled) {
    if (liveVoiceActive) {
      void getLivePlaybackAudioContext().resume().catch(() => {});
    }
    void speakText("JARVIS Live Mode Activated.", { requested: true });
    return;
  }

  speechPlaybackId += 1;
  stopLiveAudioPlayback();
  if (voiceAudio) {
    const activeAudio = voiceAudio;
    voiceAudio = null;
    activeAudio.stop();
  }
  void speakText("JARVIS Voice Mode Deactivated.", { requested: true });
});

let reactorPointerId = null;
let reactorDragMoved = false;
let reactorDragStartX = 0;
let reactorDragStartY = 0;
let reactorDragBaseYaw = 0;
let reactorDragBasePitch = 0;
let reactorYaw = 0;
let reactorPitch = 0;
let reactorReturnAnimation = null;
let reactorSphereFrame = null;
let reactorMiniTheme = "cyan";
let reactorAccentColor = "#70dbff";
let reactorAccentRgb = "112, 219, 255";

const reactorSphereCanvas = reactor.querySelector(".reactor-sphere");
const reactorSphereContext = reactorSphereCanvas?.getContext("2d");

function scheduleReactorSphereFrame() {
  if (
    !reactorSphereContext ||
    !reactorSphereCanvas ||
    document.hidden ||
    reactorSphereFrame !== null
  ) {
    return;
  }
  reactorSphereFrame = requestAnimationFrame(() => {
    reactorSphereFrame = null;
    drawReactorSphere();
  });
}

function releaseReactorToNeutral() {
  if (reactorReturnAnimation !== null) cancelAnimationFrame(reactorReturnAnimation);
  if (prefersReducedMotion.matches) {
    reactorYaw = 0;
    reactorPitch = 0;
    scheduleReactorSphereFrame();
    return;
  }
  const startedAt = performance.now();
  const startYaw = reactorYaw;
  const startPitch = reactorPitch;
  const duration = 520;
  const easeOutCubic = (value) => 1 - Math.pow(1 - value, 3);

  const returnFrame = (now) => {
    const progress = Math.min((now - startedAt) / duration, 1);
    const eased = easeOutCubic(progress);
    reactorYaw = startYaw + (0 - startYaw) * eased;
    reactorPitch = startPitch + (0 - startPitch) * eased;
    scheduleReactorSphereFrame();
    if (progress < 1) {
      reactorReturnAnimation = requestAnimationFrame(returnFrame);
    } else {
      reactorYaw = 0;
      reactorPitch = 0;
      reactorReturnAnimation = null;
    }
  };

  reactorReturnAnimation = requestAnimationFrame(returnFrame);
}

function drawReactorSphere() {
  if (!reactorSphereContext || !reactorSphereCanvas) return;
  const context = reactorSphereContext;
  const accentColor = (alpha, cyanColor) =>
    reactorMiniTheme === "cyan"
      ? cyanColor
      : `rgba(${reactorAccentRgb}, ${alpha})`;
  const size = reactorSphereCanvas.width;
  const center = size / 2;
  const radius = size * 0.43;
  context.clearRect(0, 0, size, size);

  const surface = context.createRadialGradient(
    center - radius * 0.28,
    center - radius * 0.32,
    radius * 0.04,
    center,
    center,
    radius,
  );
  surface.addColorStop(0, "rgba(224, 252, 255, .38)");
  surface.addColorStop(0.16, accentColor(0.16, "rgba(112, 219, 255, .16)"));
  surface.addColorStop(0.48, "rgba(20, 67, 88, .42)");
  surface.addColorStop(0.78, "rgba(6, 24, 35, .88)");
  surface.addColorStop(1, "rgba(1, 7, 11, .98)");
  context.beginPath();
  context.arc(center, center, radius, 0, Math.PI * 2);
  context.fillStyle = surface;
  context.fill();

  context.save();
  context.beginPath();
  context.arc(center, center, radius - 2, 0, Math.PI * 2);
  context.clip();

  const highlightX = center - radius * (0.24 + Math.sin(reactorYaw) * 0.08);
  const highlightY = center - radius * (0.26 + Math.sin(reactorPitch) * 0.06);
  const highlight = context.createRadialGradient(highlightX, highlightY, 2, highlightX, highlightY, radius * 0.78);
  highlight.addColorStop(0, "rgba(210, 248, 255, .28)");
  highlight.addColorStop(0.28, accentColor(0.08, "rgba(112, 219, 255, .08)"));
  highlight.addColorStop(1, accentColor(0, "rgba(112, 219, 255, 0)"));
  context.fillStyle = highlight;
  context.fillRect(center - radius, center - radius, radius * 2, radius * 2);
  context.restore();

  const nucleus = context.createRadialGradient(
    center - radius * 0.08,
    center - radius * 0.09,
    2,
    center,
    center,
    radius * 0.22,
  );
  nucleus.addColorStop(0, "#eaffff");
  nucleus.addColorStop(
    0.18,
    reactorMiniTheme === "cyan" ? "#70dbff" : reactorAccentColor,
  );
  nucleus.addColorStop(
    0.62,
    accentColor(0.55, "#176a89"),
  );
  nucleus.addColorStop(1, "#082331");
  context.beginPath();
  context.arc(center, center, radius * 0.16, 0, Math.PI * 2);
  context.fillStyle = nucleus;
  context.shadowBlur = 16;
  context.shadowColor = accentColor(0.86, "rgba(112, 219, 255, .86)");
  context.fill();
  context.shadowBlur = 0;

  context.beginPath();
  context.arc(center, center, radius - 2, 0, Math.PI * 2);
  context.strokeStyle = accentColor(0.72, "rgba(177, 238, 255, .72)");
  context.lineWidth = 1.4;
  context.stroke();

  if (
    !prefersReducedMotion.matches &&
    (reactorPointerId !== null || reactorReturnAnimation !== null)
  ) {
    scheduleReactorSphereFrame();
  }
}

scheduleReactorSphereFrame();

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (reactorSphereFrame !== null) cancelAnimationFrame(reactorSphereFrame);
    reactorSphereFrame = null;
    return;
  }
  scheduleReactorSphereFrame();
});

prefersReducedMotion.addEventListener("change", () => {
  if (prefersReducedMotion.matches && reactorReturnAnimation !== null) {
    cancelAnimationFrame(reactorReturnAnimation);
    reactorReturnAnimation = null;
    reactorYaw = 0;
    reactorPitch = 0;
  }
  scheduleReactorSphereFrame();
});

reactor.addEventListener("pointerdown", (event) => {
  reactorPointerId = event.pointerId;
  reactorDragMoved = false;
  reactorDragStartX = event.clientX;
  reactorDragStartY = event.clientY;
  reactorDragBaseYaw = reactorYaw;
  reactorDragBasePitch = reactorPitch;
  reactor.classList.add("dragging");
  reactor.setPointerCapture(event.pointerId);
});

reactor.addEventListener("pointermove", (event) => {
  if (reactorPointerId !== event.pointerId) return;
  const deltaX = event.clientX - reactorDragStartX;
  const deltaY = event.clientY - reactorDragStartY;
  if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) reactorDragMoved = true;
  reactorYaw = reactorDragBaseYaw + deltaX * 0.012;
  reactorPitch = Math.max(-1.2, Math.min(1.2, reactorDragBasePitch + deltaY * 0.012));
  scheduleReactorSphereFrame();
});

reactor.addEventListener("pointerup", (event) => {
  if (reactorPointerId !== event.pointerId) return;
  reactorPointerId = null;
  reactor.classList.remove("dragging");
  if (reactor.hasPointerCapture(event.pointerId)) reactor.releasePointerCapture(event.pointerId);
  releaseReactorToNeutral();
});

reactor.addEventListener("pointercancel", () => {
  reactorPointerId = null;
  reactor.classList.remove("dragging");
  releaseReactorToNeutral();
});

reactor.addEventListener("dblclick", () => {
  reactorYaw = 0;
  reactorPitch = 0;
  scheduleReactorSphereFrame();
});

reactor.addEventListener("keydown", (event) => {
  const step = event.shiftKey ? 0.28 : 0.1;
  if (event.key === "ArrowUp") reactorPitch = Math.max(-1.2, reactorPitch - step);
  else if (event.key === "ArrowDown") reactorPitch = Math.min(1.2, reactorPitch + step);
  else if (event.key === "ArrowLeft") reactorYaw -= step;
  else if (event.key === "ArrowRight") reactorYaw += step;
  else return;
  event.preventDefault();
  scheduleReactorSphereFrame();
});

reactor.addEventListener("click", (event) => {
  if (reactorDragMoved) {
    reactorDragMoved = false;
    event.preventDefault();
    return;
  }
  if (voiceEnabled) disableVoice();
  else void enableVoice();
});

document.querySelectorAll("[data-command]").forEach((button) => {
  button.addEventListener("click", () => {
    const command = button.dataset.command;
    if (!command || sendInFlight) return;
    if (document.getElementById("actions-view").classList.contains("active")) {
      switchView("home");
    }
    if (button.hasAttribute("data-compose")) {
      commandInput.value = command;
      commandInput.focus();
      commandInput.setSelectionRange(command.length, command.length);
      return;
    }
    void sendMessage(command);
  });
});

function switchView(viewName) {
  document.querySelectorAll(".workspace-view").forEach((view) => {
    view.classList.toggle("active", view.id === `${viewName}-view`);
  });
  document.querySelectorAll(".rail-button[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === viewName);
  });
  const labels = {
    home: "COMMAND CENTER",
    actions: "ACTION MATRIX",
    system: "SYSTEM STATUS",
    history: "CHAT HISTORY",
    apps: "APP LAUNCHER & TABS",
    screen: "LIVE SCREEN SHARE",
  };
  setText("sector-label", labels[viewName] || "COMMAND CENTER");
  if (viewName === "home" && preferences.autoScroll) {
    transcript.scrollTop = transcript.scrollHeight;
  } else if (viewName === "history") {
    renderChatHistoryPane();
    void syncChatHistoryFromServer();
  }
}

// App Launcher & Launched Tabs Logic
const launchedApps = new Map();
let activeAppTab = "launcher";

function launchApp(appId, appName) {
  const tabsBar = document.getElementById("launched-tabs-bar");
  const framesContainer = document.getElementById("launched-app-frames");
  if (!tabsBar || !framesContainer) return;

  if (!launchedApps.has(appId)) {
    const tabBtn = document.createElement("button");
    tabBtn.className = "launched-tab";
    tabBtn.type = "button";
    tabBtn.dataset.appTab = appId;
    tabBtn.innerHTML = `${appName} <span class="close-tab" title="Close tab">×</span>`;
    tabBtn.addEventListener("click", (e) => {
      if (e.target.classList.contains("close-tab")) {
        e.stopPropagation();
        closeLaunchedApp(appId);
        return;
      }
      switchLaunchedAppTab(appId);
    });
    tabsBar.appendChild(tabBtn);

    const frameDiv = document.createElement("div");
    frameDiv.className = "launched-app-content";
    frameDiv.id = `launched-app-${appId}`;
    frameDiv.hidden = true;

    if (appId === "code") {
      frameDiv.innerHTML = `<div class="p-4 space-y-3"><h3 class="font-bold text-lg">Code Studio Playground</h3><textarea class="w-full h-64 p-3 rounded bg-black/40 border border-cyan-500/30 text-cyan-200 font-mono" placeholder="// Write JavaScript or Markdown here...">console.log("JARVIS Code Studio active");</textarea><button class="button-primary" type="button">Run Code</button></div>`;
    } else if (appId === "notepad") {
      frameDiv.innerHTML = `<div class="p-4 space-y-3"><h3 class="font-bold text-lg">Secure Notepad</h3><textarea class="w-full h-64 p-3 rounded bg-black/40 border border-cyan-500/30 text-cyan-200" placeholder="Draft secure notes here..."></textarea></div>`;
    } else if (appId === "calc") {
      frameDiv.innerHTML = `<div class="p-4 space-y-3 max-w-sm"><h3 class="font-bold text-lg">Quantum Calculator</h3><input type="text" id="calc-input" class="w-full p-2.5 rounded bg-black/40 border border-cyan-500/30 font-mono" value="25 * 4 + 10"><div id="calc-result" class="p-3 bg-black/60 rounded font-mono text-cyan-300">Result: 110</div></div>`;
    } else if (appId === "terminal") {
      frameDiv.innerHTML = `<div class="p-4 space-y-3"><h3 class="font-bold text-lg">JARVIS Terminal Shell</h3><div class="p-3 bg-black/80 rounded font-mono text-xs text-green-400 h-64 overflow-y-auto">JARVIS OS Kernel v0.1.0 (Ready)<br>&gt; system diagnostic check: OK<br>&gt; google voice engines: active</div></div>`;
    } else if (appId === "browser") {
      frameDiv.innerHTML = `<div class="p-4 space-y-3"><h3 class="font-bold text-lg">Web Sandbox</h3><input type="url" class="w-full p-2.5 rounded bg-black/40 border border-cyan-500/30" placeholder="https://example.com" value="https://www.google.com"><iframe src="https://www.wikipedia.org" class="w-full h-96 rounded border border-cyan-500/30 bg-white"></iframe></div>`;
    }

    framesContainer.appendChild(frameDiv);
    launchedApps.set(appId, { tabBtn, frameDiv, appName });
  }

  switchView("apps");
  switchLaunchedAppTab(appId);
  addLine("SYSTEM", `Launched app "${appName}" as a new workspace tab.`, "system-line", "success");
}

function switchLaunchedAppTab(appId) {
  activeAppTab = appId;
  const launcherGrid = document.getElementById("app-launcher-grid");
  const framesContainer = document.getElementById("launched-app-frames");
  if (launcherGrid) launcherGrid.hidden = appId !== "launcher";
  if (framesContainer) framesContainer.hidden = appId === "launcher";

  document.querySelectorAll(".launched-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.appTab === appId);
  });

  for (const [id, data] of launchedApps.entries()) {
    data.frameDiv.hidden = id !== appId;
  }
}

function closeLaunchedApp(appId) {
  const data = launchedApps.get(appId);
  if (!data) return;
  data.tabBtn.remove();
  data.frameDiv.remove();
  launchedApps.delete(appId);
  if (activeAppTab === appId) {
    switchLaunchedAppTab("launcher");
  }
}

document.querySelectorAll("[data-launch-app]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const appId = btn.dataset.launchApp;
    const title = btn.querySelector("strong")?.textContent || appId;
    launchApp(appId, title);
  });
});

const defaultAppLauncherTabBtn = document.querySelector('[data-app-tab="launcher"]');
if (defaultAppLauncherTabBtn) {
  defaultAppLauncherTabBtn.addEventListener("click", () => switchLaunchedAppTab("launcher"));
}

// Screen Sharing Logic
let screenStream = null;
const startScreenShareBtn = document.getElementById("start-screen-share");
const stopScreenShareBtn = document.getElementById("stop-screen-share");
const screenShareVideo = document.getElementById("screen-share-video");
const screenSharePlaceholder = document.getElementById("screen-share-placeholder");

if (startScreenShareBtn) {
  startScreenShareBtn.addEventListener("click", async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      screenStream = stream;
      if (screenShareVideo) {
        screenShareVideo.srcObject = stream;
        screenShareVideo.hidden = false;
      }
      if (screenSharePlaceholder) screenSharePlaceholder.hidden = true;
      if (startScreenShareBtn) startScreenShareBtn.disabled = true;
      if (stopScreenShareBtn) stopScreenShareBtn.disabled = false;
      addLine("SYSTEM", "Live screen sharing started with JARVIS.", "system-line", "success");
      stream.getVideoTracks()[0].onended = () => {
        stopScreenShare();
      };
    } catch (err) {
      addLine("SYSTEM", `Screen share failed: ${err.message}`, "system-line", "error");
    }
  });
}

if (stopScreenShareBtn) {
  stopScreenShareBtn.addEventListener("click", stopScreenShare);
}

function stopScreenShare() {
  if (screenStream) {
    screenStream.getTracks().forEach((track) => track.stop());
    screenStream = null;
  }
  if (screenShareVideo) {
    screenShareVideo.srcObject = null;
    screenShareVideo.hidden = true;
  }
  if (screenSharePlaceholder) screenSharePlaceholder.hidden = false;
  if (startScreenShareBtn) startScreenShareBtn.disabled = false;
  if (stopScreenShareBtn) stopScreenShareBtn.disabled = true;
  addLine("SYSTEM", "Live screen sharing stopped.", "system-line", "success");
}

document.querySelectorAll(".rail-button[data-view], .rail-brand[data-view]").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

commandInput.addEventListener("input", () => {
  commandInput.style.height = "auto";
  commandInput.style.height = `${Math.min(commandInput.scrollHeight, 160)}px`;
});

commandInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.shiftKey) return;
  event.preventDefault();
  if (!sendInFlight) commandForm.requestSubmit();
});

commandForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = commandInput.value.trim();
  if (!message) return;
  unlockAudioPlayback();
  await sendMessage(message);
});

async function resolveConfirmation(approved) {
  if (!pendingActionId) return;
  const actionId = pendingActionId;
  const toolName = pendingToolName;
  const sessionPasswordToActivate = pendingSessionPassword;
  let result = null;
  let spokenReply = null;
  pendingActionId = null;
  pendingToolName = null;
  pendingSessionPassword = null;
  modal.close();
  try {
    result = await api(`/confirm/${encodeURIComponent(actionId)}`, {
      method: "POST",
      body: JSON.stringify({ approved }),
    });
    if (result.status === "denied") {
      if (toolName === "select_voice_recognition_language") {
        desktopRecognitionLanguageStatus.textContent =
          "Language change denied; the current desktop setting is unchanged.";
      }
      addLine("JARVIS", "Action denied.", "speaker-assistant");
      spokenReply = "Action denied.";
    } else if (toolName === "request_website_password_reset") {
      currentWebsitePasswordField.hidden = true;
      currentWebsitePassword.required = false;
      websiteResetCodeField.hidden = false;
      websiteResetCode.required = true;
      const expiresMinutes = Number(result.result?.expires_minutes) || 10;
      if (result.result?.email_sent === true) {
        const recipient = result.result.recipient_masked || "your Gmail";
        const message =
          `A one-time reset code was sent to ${recipient}. ` +
          `It expires in ${expiresMinutes} minutes.`;
        addLine("JARVIS", message, "speaker-assistant");
        websitePasswordManagerStatus.dataset.state = "pending";
        websitePasswordManagerStatus.textContent = "RESET CODE SENT";
        websitePasswordError.textContent = "";
        spokenReply = message;
      } else if (typeof result.result?.gmail_compose_url === "string") {
        const message =
          `Gmail compose opened with a one-time code that expires in ` +
          `${expiresMinutes} minutes. Send the email, then enter the code below.`;
        addLine("JARVIS", message, "speaker-assistant");
        websitePasswordManagerStatus.dataset.state = "pending";
        websitePasswordManagerStatus.textContent = "RESET CODE READY";
        websitePasswordError.textContent =
          "Gmail SMTP is not configured. Send the compose email, then enter the code.";
        window.open(result.result.gmail_compose_url, "_blank", "noopener,noreferrer");
        spokenReply = message;
      } else {
        addLine("JARVIS", "The reset-code request was completed.", "speaker-assistant");
        spokenReply = "The reset-code request was completed.";
      }
    } else if (toolName === "change_session_password") {
      if (result.result?.updated && typeof result.result?.token === "string") {
        sessionToken = result.result.token;
        addLine("JARVIS", "Password changed.", "speaker-assistant");
        spokenReply = "Password changed.";
      } else {
        sessionToken = null;
        addLine("JARVIS", "Password changed. Sign in again to continue.", "speaker-assistant");
        spokenReply = "Password changed. Sign in again to continue.";
      }
    } else if (toolName === "change_website_password") {
      websitePasswordManagerStatus.dataset.state = "updated";
      websitePasswordManagerStatus.textContent = "PASSWORD UPDATED";
      addLine(
        "JARVIS",
        "Website access password changed. Existing visitor sessions are signed out.",
        "speaker-assistant",
      );
      spokenReply = "Website access password changed.";
    } else if (toolName === "save_api_credential") {
      const providerName =
        apiProviders.get(result.result?.provider)?.name || "API provider";
      addLine(
        "JARVIS",
        `${providerName} key encrypted and saved on this PC. It is not active until selected.`,
        "speaker-assistant",
      );
      spokenReply = "The API key was encrypted and saved locally.";
    } else if (toolName === "remove_api_credential") {
      addLine("JARVIS", "Saved API key removed.", "speaker-assistant");
      spokenReply = "The saved API key was removed.";
    } else if (toolName === "clear_temporary_memory" && result.result?.cleared === true) {
      addLine(
        "JARVIS",
        "Today's temporary chat history and temporary entries were cleared.",
        "speaker-assistant",
      );
      spokenReply = "Today's short-term memory was cleared.";
    } else if (toolName === "read_temporary_memory") {
      const entries = Array.isArray(result.result?.entries)
        ? result.result.entries.filter((entry) => typeof entry === "string")
        : [];
      const message = entries.length
        ? `Temporary memory: ${entries.join("\n")}`
        : "Temporary memory is empty.";
      addLine("JARVIS", message, "speaker-assistant");
      spokenReply = message;
    } else if (toolName === "read_personal_profile") {
      const parts = [];
      if (result.result?.name) parts.push(`Name: ${result.result.name}`);
      if (result.result?.email) parts.push(`Gmail/email: ${result.result.email}`);
      if (result.result?.address) parts.push(`Address: ${result.result.address}`);
      const message = parts.length
        ? `Personal profile:\n${parts.join("\n")}`
        : "Personal profile is empty.";
      addLine("JARVIS", message, "speaker-assistant");
      spokenReply = message;
    } else if (
      toolName === "save_personal_profile" &&
      result.result?.saved === true
    ) {
      addLine("JARVIS", "Personal profile saved encrypted on this PC.", "speaker-assistant");
      personalProfileStatus.textContent = "Profile saved encrypted on this PC.";
      spokenReply = "Personal profile saved on this PC.";
      await loadPersonalProfile();
    } else if (toolName === "select_api_provider") {
      const providerName =
        apiProviders.get(result.result?.provider)?.name || "selected provider";
      addLine("JARVIS", `Chat now uses ${providerName}.`, "speaker-assistant");
      spokenReply = `Chat now uses ${providerName}.`;
    } else if (
      toolName === "select_voice_recognizer_model" &&
      result.result?.saved === true
    ) {
      const modelName =
        typeof result.result.model_name === "string"
          ? result.result.model_name
          : "The selected local model";
      const message = result.result.restart_required === true
        ? `${modelName} is saved for speech recognition. Restart JARVIS to apply it; the chat language model is unchanged.`
        : `${modelName} matches the active speech recognizer. No restart is needed.`;
      addLine("JARVIS", message, "speaker-assistant");
      speechRecognitionModelStatus.textContent = message;
      spokenReply = message;
    } else if (
      toolName === "select_voice_recognition_language" &&
      result.result?.saved === true
    ) {
      const languageName =
        SPEECH_RECOGNITION_LANGUAGE_NAMES[result.result.language] ||
        "Selected language";
      const message = result.result.restart_required === true
        ? `${languageName} is saved for native desktop recognition. Restart JARVIS to apply it; browser recognition is unchanged.`
        : `${languageName} is already active for native desktop recognition.`;
      addLine("JARVIS", message, "speaker-assistant");
      desktopRecognitionLanguageStatus.textContent = message;
      spokenReply = message;
    } else if (
      toolName === "save_notepad_note" &&
      result.result?.saved === true &&
      result.result?.opened === true &&
      typeof result.result?.path === "string"
    ) {
      const message = `Saved and opened in Notepad: ${result.result.path}`;
      addLine("JARVIS", message, "speaker-assistant");
      spokenReply = "The note was saved and opened in Notepad.";
    } else if (toolName === "browser_tab_action" && result.browser_action_ready) {
      result = await runApprovedBrowserAction(actionId);
      if (result.status === "completed" && result.operation === "read") {
        const summary = result.summary
          ? `Summary: ${result.summary}\n\n`
          : "";
        const summaryError = result.summary_error
          ? `${result.summary_error}\n\n`
          : "";
        const summaryNote = result.summary_note
          ? `${result.summary_note}\n\n`
          : "";
        addLine(
          "JARVIS",
          `${result.title}\n${result.url}\n\n${summary}${summaryError}${summaryNote}${result.content}`,
          "speaker-assistant",
        );
        spokenReply =
          result.summary || "I read the Chrome tab. Its content is shown in the conversation.";
        lastAssistantReply = spokenReply;
      } else if (result.status === "completed") {
        addLine("JARVIS", result.message, "speaker-assistant");
        spokenReply = result.message;
        lastAssistantReply = spokenReply;
      } else {
        addLine("SYSTEM", result.message, "system-line");
        spokenReply = result.message;
      }
    } else if (toolName === "read_note" && result.result?.found) {
      addLine("JARVIS", `${result.result.title}: ${result.result.content}`, "speaker-assistant");
    } else if (toolName === "read_note") {
      addLine("JARVIS", `No note titled “${result.result?.title}” was found.`, "speaker-assistant");
    } else if (toolName === "get_daily_briefing" && result.result?.summary) {
      addLine("JARVIS", result.result.summary, "speaker-assistant");
    } else if (toolName === "summarize_workspace_file" && typeof result.result === "string") {
      addLine("JARVIS", result.result, "speaker-assistant");
    } else if (toolName === "read_owner_memory") {
      const entries = Array.isArray(result.result?.entries)
        ? result.result.entries.filter((entry) => typeof entry === "string")
        : [];
      const message = entries.length
        ? `Saved memory: ${entries.join("\n")}`
        : "Owner Secured Memory is empty.";
      addLine("JARVIS", message, "speaker-assistant");
      spokenReply = entries.length
        ? `Your saved memory is: ${entries.join(". ")}`
        : "Owner Secured Memory is empty.";
    } else {
      addLine("JARVIS", "Action approved and completed.", "speaker-assistant");
      spokenReply = "Action approved and completed.";
    }
  } catch (error) {
    addLine("SYSTEM", error.message, "system-line");
  }
  setState("IDLE");
  restoreSettingsAfterConfirmation();
  await updateStatus();
  if (preferences.speechOutputEnabled && result) {
    await speakText(spokenReply || "Action approved and completed.");
  }
}

async function runApprovedBrowserAction(actionId) {
  const extensionResult = await new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      window.removeEventListener("message", handleMessage);
      reject(new Error("Chrome did not return a result. Verify the granted tab before retrying."));
    }, 10_000);
    function handleMessage(event) {
      if (
        event.source !== window ||
        event.origin !== window.location.origin ||
        event.data?.channel !== BROWSER_BRIDGE_CHANNEL ||
        event.data?.type !== "result" ||
        event.data?.action_id !== actionId
      ) {
        return;
      }
      window.clearTimeout(timeoutId);
      window.removeEventListener("message", handleMessage);
      if (typeof event.data.success !== "boolean") {
        reject(new Error("The Chrome extension returned an invalid result."));
        return;
      }
      resolve({
        success: event.data.success,
        title: event.data.title,
        url: event.data.url,
        content: event.data.content,
        message: event.data.message,
        error: event.data.error,
      });
    }
    window.addEventListener("message", handleMessage);
    window.postMessage(
      {
        channel: BROWSER_BRIDGE_CHANNEL,
        type: "execute",
        action: {
          action_id: actionId,
          authorization: sessionToken,
        },
      },
      window.location.origin,
    );
  }).catch(async (error) => {
    try {
      return await api("/browser/result", {
        method: "POST",
        body: JSON.stringify({
          action_id: actionId,
          success: false,
          error: "The Chrome bridge did not return a result.",
          response_language: preferences.responseLanguage,
        }),
      });
    } catch {
      throw error;
    }
  });
  if (extensionResult.status === "failed") return extensionResult;
  return api("/browser/result", {
    method: "POST",
    body: JSON.stringify({
      action_id: actionId,
      ...extensionResult,
      response_language: preferences.responseLanguage,
    }),
  });
}

document.getElementById("approve-button").addEventListener("click", () => {
  void resolveConfirmation(true);
});
document.getElementById("deny-button").addEventListener("click", () => {
  void resolveConfirmation(false);
});

function updateClock() {
  const now = new Date();
  const clock = document.getElementById("clock");
  const date = document.getElementById("calendar-date");
  const timeFormatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: !preferences.clock24Hour,
  });
  clock.textContent = `${timeFormatter.format(now).toUpperCase()} IST`;
  clock.dateTime = now.toISOString();
  date.textContent = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(now);
  date.dateTime = now.toISOString();
}

function setBatteryUnavailable(message) {
  const batteryStatus = document.getElementById("battery-status");
  batteryStatus.dataset.state = "unavailable";
  batteryStatus.setAttribute("aria-label", "Battery status unavailable");
  batteryStatus.title = message;
  document.getElementById("battery-percent").textContent = "--%";
  document.getElementById("battery-state").textContent = "UNAVAILABLE";
  document.getElementById("battery-fill").style.width = "0%";
}

async function initializeBatteryStatus() {
  if (typeof navigator.getBattery !== "function") {
    setBatteryUnavailable("Battery details are not available in this browser or device.");
    return;
  }

  try {
    const battery = await navigator.getBattery();
    const renderBatteryStatus = () => {
      if (
        !Number.isFinite(battery.level) ||
        battery.level < 0 ||
        battery.level > 1 ||
        typeof battery.charging !== "boolean"
      ) {
        setBatteryUnavailable("The browser returned invalid battery information.");
        return;
      }

      const percent = Math.round(battery.level * 100);
      const state = battery.charging ? "CHARGING" : "ON BATTERY";
      const batteryStatus = document.getElementById("battery-status");
      batteryStatus.dataset.state = battery.charging
        ? "charging"
        : percent <= 20
          ? "low"
          : "normal";
      batteryStatus.setAttribute(
        "aria-label",
        `Battery ${percent}%, ${state.toLowerCase()}`,
      );
      document.getElementById("battery-percent").textContent = `${percent}%`;
      document.getElementById("battery-state").textContent = state;
      document.getElementById("battery-fill").style.width = `${percent}%`;

      let title = `Battery ${percent}%, ${state.toLowerCase()}.`;
      if (
        battery.charging &&
        Number.isFinite(battery.chargingTime) &&
        battery.chargingTime > 0
      ) {
        const estimatedFullTime = new Date(
          Date.now() + battery.chargingTime * 1000,
        );
        const formatter = new Intl.DateTimeFormat("en-IN", {
          timeZone: IST_TIME_ZONE,
          hour: "2-digit",
          minute: "2-digit",
          hour12: !preferences.clock24Hour,
        });
        title += ` Estimated full charge at ${formatter.format(estimatedFullTime).toUpperCase()} IST.`;
      }
      batteryStatus.title = title;
    };

    battery.addEventListener("levelchange", renderBatteryStatus);
    battery.addEventListener("chargingchange", renderBatteryStatus);
    battery.addEventListener("chargingtimechange", renderBatteryStatus);
    renderBatteryStatus();
  } catch (error) {
    const message = error instanceof Error
      ? `Battery status could not be read: ${error.message}`
      : "Battery status could not be read.";
    setBatteryUnavailable(message);
  }
}

async function requestApiProviderAction(
  toolName,
  argumentsValue,
  userMessage,
  statusTarget = apiProviderStatus,
) {
  try {
    const response = await api(`/tools/${toolName}`, {
      method: "POST",
      body: JSON.stringify({ arguments: argumentsValue }),
    });
    if (
      response.status !== "pending_confirmation" ||
      typeof response.action_id !== "string"
    ) {
      throw new Error("Settings change did not enter the approval flow.");
    }
    closeSettingsForConfirmation();
    addLine("YOU", userMessage, "speaker-user");
    showConfirmation(response.action_id, response.summary, response.tool_name);
  } catch (error) {
    statusTarget.textContent =
      error instanceof Error ? error.message : "Settings could not be changed.";
  }
}

apiProviderSelect.addEventListener("change", () => {
  const selectedProvider = apiProviders.get(apiProviderSelect.value);
  apiProviderKey.value = "";
  apiProviderModel.value = selectedProvider?.model || "";
  apiProviderModel.dataset.provider = apiProviderSelect.value;
  updateApiProviderControls();
});

saveApiProviderKeyButton.addEventListener("click", async () => {
  const provider = apiProviderSelect.value;
  const model = apiProviderModel.value.trim();
  const apiKey = apiProviderKey.value;
  if (!["openai", "gemini", "claude"].includes(provider)) {
    apiProviderStatus.textContent = "Select an external API provider first.";
    return;
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/u.test(model)) {
    apiProviderStatus.textContent = "Enter a valid model ID from the provider.";
    apiProviderModel.focus();
    return;
  }
  if (apiKey.length < 12 || apiKey.length > 512) {
    apiProviderStatus.textContent = "Enter an API key with 12–512 characters.";
    apiProviderKey.focus();
    return;
  }
  apiProviderKey.value = "";
  await requestApiProviderAction(
    "save_api_credential",
    { provider, model, api_key: apiKey },
    `Save ${apiProviders.get(provider)?.name || "API provider"} key`,
  );
});

removeApiProviderKeyButton.addEventListener("click", async () => {
  const provider = apiProviderSelect.value;
  if (!["openai", "gemini", "claude"].includes(provider)) return;
  await requestApiProviderAction(
    "remove_api_credential",
    { provider },
    `Delete saved ${apiProviders.get(provider)?.name || "API provider"} key`,
  );
});

async function probeBrowserLocalGemma() {
  try {
    const response = await fetch(`${LOCAL_OLLAMA_BASE_URL}/api/tags`, {
      method: "GET",
      signal: AbortSignal.timeout(2200),
    });
    if (!response.ok) {
      return { runtimeReachable: false, installed: false, model: LOCAL_GEMMA_MODEL_ID };
    }
    const payload = await response.json().catch(() => ({}));
    const models = Array.isArray(payload.models) ? payload.models : [];
    const match = models.find(
      (entry) => matchesLocalGemmaTag(entry?.name) || matchesLocalGemmaTag(entry?.model),
    );
    const detectedModel =
      (match?.name && matchesLocalGemmaTag(match.name) ? match.name : match?.model) ||
      LOCAL_GEMMA_MODEL_ID;
    return {
      runtimeReachable: true,
      installed: Boolean(match),
      model: detectedModel,
    };
  } catch {
    return { runtimeReachable: false, installed: false, model: LOCAL_GEMMA_MODEL_ID };
  }
}

async function chatWithBrowserLocalGemma(message, modelOverride, { voiceMode = true } = {}) {
  const model = modelOverride || localGemmaState.model || LOCAL_GEMMA_MODEL_ID;
  const owner = preferences.ownerName || "Sir";
  const systemPrompt = voiceMode
    ? `You are JARVIS powered locally by Google Gemma 3 4B. Address "${owner}" politely. Answer accurately and directly in 1 to 2 crisp spoken sentences without markdown bullets.`
    : `You are JARVIS powered locally by Google Gemma 3 4B. Address the user politely as "${owner}". Respond accurately and concisely in English unless another language is requested.`;
  const historyMessages = [];
  for (const entry of chatHistoryEntries.slice(-6)) {
    if (entry?.text?.trim()) {
      historyMessages.push({
        role: entry.speaker === "JARVIS" ? "assistant" : "user",
        content: entry.text.slice(0, 600),
      });
    }
  }
  const upstream = await fetch(`${LOCAL_OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        ...historyMessages,
        { role: "user", content: String(message || "").slice(0, 6000) },
      ],
      stream: false,
      keep_alive: "30m",
      options: {
        temperature: 0.2,
        top_p: 0.9,
        num_predict: voiceMode ? 140 : 600,
      },
    }),
  });
  if (!upstream.ok) {
    throw new Error(`HTTP ${upstream.status}`);
  }
  const data = await upstream.json();
  const reply = (data?.message?.content || data?.response || "").trim();
  if (!reply) {
    throw new Error("Local Gemma 3 4B returned an empty reply.");
  }
  return { reply, model: `local:${model}` };
}

async function fetchAndSyncLocalGemma({ activate = false, silent = false } = {}) {
  if (localGemmaFetchInFlight) return localGemmaFetchInFlight;
  if (!silent && localGemmaStatusEl) {
    localGemmaStatusEl.textContent = "Scanning device for installed Google Gemma 3 4B…";
  }
  localGemmaFetchInFlight = (async () => {
    try {
      const browserProbe = await probeBrowserLocalGemma();
      let serverResult = null;
      if (sessionToken && sessionToken !== "offline-pwa-session" && navigator.onLine) {
        try {
          serverResult = await api("/api/local-ai/fetch", {
            method: "POST",
            body: JSON.stringify({
              browserDetected: browserProbe.installed,
              model: browserProbe.model,
              activate,
            }),
          }, undefined, { promptForAuth: false });
        } catch {
          serverResult = null;
        }
      }

      const installed = Boolean(serverResult?.installed || browserProbe.installed);
      const runtimeReachable = Boolean(
        serverResult?.runtimeReachable || browserProbe.runtimeReachable || installed,
      );
      const model = serverResult?.model || browserProbe.model || LOCAL_GEMMA_MODEL_ID;
      const source = serverResult?.installed
        ? serverResult.source || "server"
        : browserProbe.installed
          ? "browser"
          : "none";

      localGemmaState = {
        installed,
        runtimeReachable,
        model,
        source,
        active: installed && (serverResult?.active === true || activate || localGemmaState.active),
      };
      saveLocalGemmaState();

      if (installed) {
        awaitingLocalGemmaInstall = false;
        if (activate) {
          activeApiProvider = "local_gemma";
          localGemmaState.active = true;
          saveLocalGemmaState();
        }
        if (apiProviders.has("local_gemma")) {
          apiProviders.set("local_gemma", {
            id: "local_gemma",
            name: "Local AI (Google Gemma 3 4B)",
            configured: true,
            model,
          });
        }
        apiProviderSelect.value = "local_gemma";
        updateApiProviderChoices({
          active_provider: activeApiProvider || "local_gemma",
          local_gemma: {
            installed: true,
            runtime_reachable: true,
            model,
            source,
          },
          providers: Array.from(apiProviders.values()),
        });
        if (activate) {
          setText("provider", `Local AI (Google Gemma 3 4B) / ${model}`);
          setText("system-provider", `Local AI (Google Gemma 3 4B) / ${model}`);
          if (!silent) {
            addLine(
              "SYSTEM",
              `Fetched Google Gemma 3 4B (${model}) and connected Local AI into JARVIS.`,
              "system-line",
              "processing",
            );
          }
        } else if (!silent) {
          addLine(
            "SYSTEM",
            `Google Gemma 3 4B (${model}) detected and fetched into JARVIS.`,
            "system-line",
            "processing",
          );
        }
      } else {
        renderLocalGemmaStatus();
        if (!silent && !runtimeReachable) {
          addLine(
            "SYSTEM",
            "Google Gemma 3 4B runtime not detected yet. Use DOWNLOAD GEMMA 3 4B to install it on this PC, then click FETCH LOCAL AI.",
            "system-line",
          );
        }
      }
      return { installed, runtimeReachable, model, source };
    } finally {
      localGemmaFetchInFlight = null;
    }
  })();
  return localGemmaFetchInFlight;
}

async function pullLocalGemmaModel() {
  if (localGemmaPullInFlight) return;
  localGemmaPullInFlight = true;
  if (pullLocalGemmaButton) pullLocalGemmaButton.disabled = true;
  if (localGemmaProgressEl) localGemmaProgressEl.hidden = false;
  if (localGemmaProgressFill) localGemmaProgressFill.style.width = "6%";
  if (localGemmaStatusEl) {
    localGemmaStatusEl.textContent = "Connecting to local runtime to install Google Gemma 3 4B…";
  }

  const handleNdjsonStream = async (response) => {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const item = JSON.parse(trimmed);
          const status = item.status || "Downloading Google Gemma 3 4B…";
          if (typeof item.total === "number" && item.total > 0 && typeof item.completed === "number") {
            const pct = Math.min(100, Math.round((item.completed / item.total) * 100));
            if (localGemmaProgressFill) localGemmaProgressFill.style.width = `${pct}%`;
            if (localGemmaStatusEl) {
              localGemmaStatusEl.textContent = `Installing Google Gemma 3 4B: ${status} (${pct}%)`;
            }
          } else if (localGemmaStatusEl) {
            localGemmaStatusEl.textContent = `Google Gemma 3 4B: ${status}`;
          }
        } catch {
          // Ignore non-JSON status lines
        }
      }
    }
  };

  try {
    let pulled = false;
    if (sessionToken && sessionToken !== "offline-pwa-session" && navigator.onLine) {
      try {
        const resp = await authenticatedFetch("/api/local-ai/pull", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activate: true }),
        });
        if (resp.ok && resp.body) {
          await handleNdjsonStream(resp);
          pulled = true;
        }
      } catch {
        // Fallback to direct loopback runtime below
      }
    }

    if (!pulled) {
      const browserPull = await fetch(`${LOCAL_OLLAMA_BASE_URL}/api/pull`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: LOCAL_GEMMA_MODEL_ID, stream: true }),
      });
      if (!browserPull.ok || !browserPull.body) {
        throw new Error(
          "Local runtime not installed yet. Click DOWNLOAD GEMMA 3 4B / INSTALL RUNTIME first.",
        );
      }
      await handleNdjsonStream(browserPull);
      pulled = true;
    }

    if (pulled) {
      if (localGemmaProgressFill) localGemmaProgressFill.style.width = "100%";
      await fetchAndSyncLocalGemma({ activate: true });
    }
  } catch (error) {
    if (localGemmaStatusEl) {
      localGemmaStatusEl.textContent =
        error instanceof Error
          ? error.message
          : "Could not install automatically. Click DOWNLOAD GEMMA 3 4B to install.";
    }
  } finally {
    localGemmaPullInFlight = false;
    if (pullLocalGemmaButton) pullLocalGemmaButton.disabled = false;
    window.setTimeout(() => {
      if (localGemmaProgressEl && !localGemmaPullInFlight) {
        localGemmaProgressEl.hidden = true;
      }
    }, 2000);
    renderLocalGemmaStatus();
  }
}

gemma3DownloadLink?.addEventListener("click", () => {
  awaitingLocalGemmaInstall = true;
  if (localGemmaStatusEl) {
    localGemmaStatusEl.textContent =
      "Install Google Gemma 3 4B (ollama pull gemma3:4b), then return here or click FETCH LOCAL AI.";
  }
});

ollamaRuntimeDownloadLink?.addEventListener("click", () => {
  awaitingLocalGemmaInstall = true;
  if (localGemmaStatusEl) {
    localGemmaStatusEl.textContent =
      "After installing the local runtime, run ollama pull gemma3:4b and click FETCH LOCAL AI.";
  }
});

copyGemma3CommandButton?.addEventListener("click", async () => {
  const command = "ollama pull gemma3:4b";
  try {
    await navigator.clipboard.writeText(command);
    copyGemma3CommandButton.textContent = "COPIED";
    window.setTimeout(() => {
      if (copyGemma3CommandButton) copyGemma3CommandButton.textContent = "COPY COMMAND";
    }, 1800);
  } catch {
    if (localGemmaStatusEl) {
      localGemmaStatusEl.textContent = "Run this command to install: ollama pull gemma3:4b";
    }
  }
});

fetchLocalGemmaButton?.addEventListener("click", () => {
  void fetchAndSyncLocalGemma({ activate: true });
});

pullLocalGemmaButton?.addEventListener("click", () => {
  void pullLocalGemmaModel();
});

activateApiProviderButton.addEventListener("click", async () => {
  const provider = apiProviderSelect.value;
  if (!apiProviders.has(provider)) return;
  if (provider === "local_gemma" && (isOfflineMode() || sessionToken === "offline-pwa-session")) {
    if (!localGemmaState.installed) {
      apiProviderStatus.textContent = "Install Google Gemma 3 4B and click Fetch Local AI first.";
      return;
    }
    activeApiProvider = "local_gemma";
    localGemmaState.active = true;
    saveLocalGemmaState();
    updateApiProviderControls();
    renderLocalGemmaStatus();
    setText("provider", `Local AI (Google Gemma 3 4B) / ${localGemmaState.model}`);
    setText("system-provider", `Local AI (Google Gemma 3 4B) / ${localGemmaState.model}`);
    return;
  }
  await requestApiProviderAction(
    "select_api_provider",
    { provider },
    `Use ${apiProviders.get(provider)?.name || "selected provider"} for chat`,
  );
});

document.getElementById("settings-button").addEventListener("click", openSettings);
generalSettingsButton.addEventListener("click", () => {
  resetPasswordForm();
  resetWebsitePasswordForm();
  showSettingsSection("general");
});
providerSettingsButton.addEventListener("click", () => {
  showSettingsSection("provider");
});
localSystemSettingsButton.addEventListener("click", () => {
  showSettingsSection("local-system");
});
customSettingsButton.addEventListener("click", () => {
  showSettingsSection("custom");
});
displaySettingsButton.addEventListener("click", () => {
  showSettingsSection("display");
  void refreshSystemDisplayBrightness();
});
profileSettingsButton.addEventListener("click", () => {
  showSettingsSection("profile");
});
contactDeveloperButton.addEventListener("click", () => {
  showSettingsSection("contact-developer");
});
securitySettingsButton.addEventListener("click", () => {
  showSettingsSection("security");
});
document.getElementById("reset-api-provider-form").addEventListener("click", () => {
  apiProviderSelect.value = activeApiProvider;
  apiProviderModel.value = apiProviders.get(activeApiProvider)?.model || "";
  apiProviderModel.dataset.provider = activeApiProvider;
  apiProviderKey.value = "";
  updateApiProviderControls();
});
speechRecognitionModelSelect.addEventListener(
  "change",
  updateSpeechRecognitionModelControls,
);
resetSpeechRecognitionModelButton.addEventListener(
  "click",
  resetSpeechRecognitionModelSelection,
);
saveSpeechRecognitionModelButton.addEventListener("click", () => {
  const modelId = speechRecognitionModelSelect.value;
  const model = availableSpeechRecognitionModels.get(modelId);
  if (!model) {
    speechRecognitionModelStatus.textContent =
      "Select a Google Voice Engine mode.";
    return;
  }
  configuredSpeechRecognitionModelId = modelId;
  preferences = { ...preferences, speechRecognitionModelId: modelId };
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  } catch {
    // Ignore storage quota errors
  }
  if (isOfflineMode() || sessionToken === "offline-pwa-session") {
    updateSpeechRecognitionModelControls();
    speechRecognitionModelStatus.textContent =
      `${model.name} is saved and active locally in Offline Mode.`;
    return;
  }
  void requestApiProviderAction(
    "select_voice_recognizer_model",
    { model_id: modelId },
    `Request approval to use ${model.name} for User Voice Recognizer`,
    speechRecognitionModelStatus,
  );
});
applyDesktopRecognitionLanguageButton.addEventListener("click", () => {
  const language = document.getElementById("recognition-language").value;
  const languageName = SPEECH_RECOGNITION_LANGUAGE_NAMES[language];
  if (!languageName) {
    desktopRecognitionLanguageStatus.textContent =
      "Choose English, Tamil, or Hindi before applying the desktop setting.";
    return;
  }
  void requestApiProviderAction(
    "select_voice_recognition_language",
    { language },
    `Request approval to use ${languageName} for native desktop speech recognition`,
    desktopRecognitionLanguageStatus,
  );
});
document.getElementById("reset-custom-settings").addEventListener("click", () => {
  if (!window.confirm(
    "Reset Custom JARVIS to the default response language, voice recognition language, and speech settings?",
  )) {
    const status = document.getElementById("custom-settings-reset-status");
    if (status) status.textContent = "Reset cancelled. Current custom settings were kept.";
    return;
  }
  document.getElementById("response-language").value =
    DEFAULT_PREFERENCES.responseLanguage;
  document.getElementById("recognition-language").value =
    DEFAULT_PREFERENCES.recognitionLanguage;
  document.getElementById("speech-speed").value =
    String(DEFAULT_PREFERENCES.speechSpeed);
  document.getElementById("speech-clarity").value =
    String(DEFAULT_PREFERENCES.speechClarity);
  microphoneDeviceSelect.value = DEFAULT_PREFERENCES.microphoneDeviceId;
  updateSpeechSettingLabels();
  updateDesktopRecognitionLanguageStatus(
    desktopRecognitionLanguage,
    pendingDesktopRecognitionLanguage,
    desktopRecognitionLanguageEnvironmentControlled,
  );
  const status = document.getElementById("custom-settings-reset-status");
  if (status) status.textContent = "Custom JARVIS defaults selected. Choose SAVE SETTINGS to apply them.";
});
document.getElementById("reset-voice-provider").addEventListener("click", () => {
  if (!availableVoiceModels.has(defaultVoiceModel)) {
    voiceProviderStatus.textContent =
      "No installed English voice model is available to select.";
    return;
  }
  voiceModelSelect.value = defaultVoiceModel;
  voiceProviderStatus.textContent = "Default voice selected. Save to apply.";
});
saveVoiceProviderButton.addEventListener("click", () => {
  const voiceModel = voiceModelSelect.value;
  const voiceName = availableVoiceModels.get(voiceModel);
  if (!voiceName) {
    voiceProviderStatus.textContent = "Choose an installed English voice model.";
    addLine("SYSTEM", "Choose an installed English voice model.", "system-line");
    return;
  }
  const nextPreferences = { ...preferences, voiceModel };
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(nextPreferences));
  } catch (error) {
    const message = `Voice provider preference could not be saved: ${error.message}`;
    voiceProviderStatus.textContent = message;
    addLine("SYSTEM", message, "system-line");
    return;
  }
  preferences = nextPreferences;
  applyPreferences();
  voiceProviderStatus.textContent = `${voiceName} is saved for English spoken replies.`;
});
document.getElementById("reset-display-settings").addEventListener("click", () => {
  document.getElementById("theme-mode").value = DEFAULT_PREFERENCES.themeMode;
  document.getElementById("interface-brightness").value =
    String(DEFAULT_PREFERENCES.interfaceBrightness);
  updateBrightnessLabel();
  document.getElementById("interface-font-size").value =
    String(DEFAULT_PREFERENCES.fontSizePercent);
  updateFontSizeLabel();
  accentColorSelect.value = DEFAULT_PREFERENCES.accent;
  previewMiniTheme(DEFAULT_PREFERENCES.accent);
  document.getElementById("clock-format").value =
    DEFAULT_PREFERENCES.clock24Hour ? "24" : "12";
  document.getElementById("auto-scroll").checked =
    DEFAULT_PREFERENCES.autoScroll;
});
refreshSystemDisplayBrightnessButton.addEventListener("click", () => {
  void refreshSystemDisplayBrightness();
});
systemDisplayBrightnessInput.addEventListener("input", () => {
  updateSystemDisplayBrightnessControls();
  const brightness = systemDisplayBrightnessInput.value;
  systemDisplayBrightnessStatus.textContent =
    `Selected Windows system brightness: ${brightness}%. Applying it requires approval.`;
});
applySystemDisplayBrightnessButton.addEventListener("click", () => {
  const brightness = Number(systemDisplayBrightnessInput.value);
  if (
    currentSystemBrightnessLevels === null ||
    !Number.isInteger(brightness) ||
    brightness < 0 ||
    brightness > 100
  ) {
    systemDisplayBrightnessStatus.textContent =
      "Refresh Windows brightness and choose a level from 0% to 100%.";
    return;
  }
  systemDisplayBrightnessStatus.textContent =
    `Waiting for approval to set Windows system brightness to ${brightness}%.`;
  void requestApiProviderAction(
    "set_system_display_brightness",
    { brightness },
    `Set Windows system display brightness to ${brightness}%`,
    systemDisplayBrightnessStatus,
  );
});
document.getElementById("reset-local-system-settings").addEventListener("click", () => {
  microphoneDeviceSelect.value = DEFAULT_PREFERENCES.microphoneDeviceId;
  document.getElementById("recognition-language").value =
    pendingDesktopRecognitionLanguage ||
    desktopRecognitionLanguage ||
    DEFAULT_PREFERENCES.recognitionLanguage;
  updateDesktopRecognitionLanguageStatus(
    desktopRecognitionLanguage,
    pendingDesktopRecognitionLanguage,
    desktopRecognitionLanguageEnvironmentControlled,
  );
});
document.getElementById("reset-personal-profile").addEventListener("click", () => {
  void loadPersonalProfile();
});
document.getElementById("reset-session-password-form").addEventListener("click", () => {
  resetPasswordForm();
});
document.getElementById("reset-website-password-form").addEventListener("click", () => {
  resetWebsitePasswordForm();
});
const signOutBtn = document.getElementById("settings-sign-out-btn");
if (signOutBtn) {
  signOutBtn.addEventListener("click", () => {
    sessionToken = null;
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore
    }
    settingsModal.close();
    addLine("SYSTEM", "Signed out successfully. Session locked.", "system-line", "success");
    void obtainToken("Enter your password or 4-digit PIN to unlock JARVIS.");
  });
}

const factoryResetBtn = document.getElementById("settings-factory-reset-btn");
if (factoryResetBtn) {
  factoryResetBtn.addEventListener("click", () => {
    const password = window.prompt("WARNING: Factory reset will permanently wipe all stored data, notes, tasks, and history, resetting JARVIS to first-time setup.\n\nEnter your local password to confirm:");
    if (!password) return;
    
    settingsModal.close();
    void (async () => {
      try {
        const res = await api("/auth/reset-factory", {
          method: "POST",
          body: JSON.stringify({ password }),
        });
        if (res && res.ok) {
          sessionToken = null;
          try {
            localStorage.clear();
            sessionStorage.clear();
          } catch {
            // Ignore
          }
          alert("Factory reset completed successfully. JARVIS will now reload.");
          window.location.reload();
        }
      } catch (err) {
        alert(`Factory reset failed: ${err instanceof Error ? err.message : "Incorrect password."}`);
      }
    })();
  });
}
document.getElementById("refresh-microphones").addEventListener("click", () => {
  void refreshMicrophoneDevices({ requestPermission: true });
});
document.getElementById("save-personal-profile").addEventListener("click", async () => {
  if (!personalProfileLoaded) {
    personalProfileStatus.textContent =
      "Load the encrypted profile before saving to preserve existing details.";
    return;
  }
  if (!profileEmailInput.reportValidity()) return;
  const saveButton = document.getElementById("save-personal-profile");
  saveButton.disabled = true;
  personalProfileStatus.textContent = "Requesting approval…";
  try {
    const response = await api("/tools/save_personal_profile", {
      method: "POST",
      body: JSON.stringify({
        arguments: {
          name: profileNameInput.value.trim(),
          email: profileEmailInput.value.trim(),
          father_name: profileFatherNameInput.value.trim(),
          address: profileAddressInput.value.trim(),
        },
      }),
    });
    if (response.status !== "pending_confirmation") {
      throw new Error("Profile changes were not staged for approval.");
    }
    personalProfileStatus.textContent = "Waiting for your approval.";
    closeSettingsForConfirmation();
    showConfirmation(response.action_id, response.summary, response.tool_name);
  } catch (error) {
    personalProfileStatus.textContent = "Profile could not be saved.";
    addLine("SYSTEM", error.message, "system-line");
  } finally {
    saveButton.disabled = !personalProfileLoaded;
  }
});
summarizeTextForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = summaryTextInput.value;
  if (!text.trim()) return;
  const submitButton = summarizeTextForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  summaryOutput.hidden = true;
  summaryStatus.textContent = "Summarizing with AI…";
  try {
    const response = await api("/summarize", {
      method: "POST",
      body: JSON.stringify({
        source: document.getElementById("summary-source").value,
        text,
        response_language: preferences.responseLanguage,
      }),
    });
    if (typeof response.summary !== "string" || !response.summary.trim()) {
      throw new Error("The AI model returned an empty summary.");
    }
    summaryOutput.textContent = response.summary;
    summaryOutput.hidden = false;
    summaryStatus.textContent = "Summary complete. Source text was not saved.";
  } catch (error) {
    summaryStatus.textContent = `Summary failed: ${error.message}`;
  } finally {
    submitButton.disabled = false;
  }
});
document.getElementById("close-settings").addEventListener("click", () => {
  settingsModal.close();
});
settingsModal.addEventListener("close", () => {
  settingsSaveStatus.textContent = "";
  resetPasswordForm();
  resetWebsitePasswordForm();
  apiProviderKey.value = "";
  accentColorSelect.value = preferences.accent;
  previewMiniTheme(preferences.accent);
});
document.getElementById("speech-speed").addEventListener("input", updateSpeechSettingLabels);
document.getElementById("speech-clarity").addEventListener("input", updateSpeechSettingLabels);
document.getElementById("recognition-language").addEventListener("change", () => {
  updateDesktopRecognitionLanguageStatus(
    desktopRecognitionLanguage,
    pendingDesktopRecognitionLanguage,
    desktopRecognitionLanguageEnvironmentControlled,
  );
});
document.getElementById("interface-brightness").addEventListener(
  "input",
  updateBrightnessLabel,
);
document.getElementById("interface-font-size").addEventListener(
  "input",
  updateFontSizeLabel,
);
accentColorSelect.addEventListener("change", () => {
  previewMiniTheme(accentColorSelect.value);
});
for (const input of [apiProviderModel, apiProviderKey]) {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") event.preventDefault();
  });
}
function reportSettingsValidation(_speaker, message) {
  settingsSaveStatus.textContent = message;
}

document.getElementById("settings-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const displayName = document.getElementById("display-name").value.trim();
  const ownerName = document.getElementById("owner-name").value.trim();
  const userMessageName = document.getElementById("user-message-name").value.trim();
  if (displayName.length > 32) {
    reportSettingsValidation("SYSTEM", "Greeting names must be 32 characters or fewer.", "system-line");
    return;
  }
  if (
    !ownerName ||
    ownerName.length > 60 ||
    /[\u0000-\u001f\u007f]/u.test(ownerName)
  ) {
    reportSettingsValidation("SYSTEM", "Enter a valid name of up to 60 characters.", "system-line");
    return;
  }
  if (
    !userMessageName ||
    userMessageName.length > 60 ||
    /[\u0000-\u001f\u007f]/u.test(userMessageName)
  ) {
    reportSettingsValidation("SYSTEM", "Enter a valid conversation name of up to 60 characters.", "system-line");
    return;
  }
  const speechSpeed = Number(document.getElementById("speech-speed").value);
  const speechClarity = Number(document.getElementById("speech-clarity").value);
  const voiceModel = voiceModelSelect.value || preferences.voiceModel;
  const responseLanguage = document.getElementById("response-language").value;
  const microphoneDeviceId = microphoneDeviceSelect.value;
  if (
    !Number.isFinite(speechSpeed) ||
    speechSpeed < 0.75 ||
    speechSpeed > 1.25 ||
    !Number.isFinite(speechClarity) ||
    speechClarity < 0 ||
    speechClarity > 1
  ) {
    reportSettingsValidation("SYSTEM", "Speech settings are outside the supported range.", "system-line");
    return;
  }
  if (!["english", "tamil", "thanglish"].includes(responseLanguage)) {
    reportSettingsValidation("SYSTEM", "Choose English, Tamil, or Thanglish as the response language.", "system-line");
    return;
  }
  const recognitionLanguage = document.getElementById(
    "recognition-language",
  ).value;
  if (!["en", "ta", "hi"].includes(recognitionLanguage)) {
    reportSettingsValidation(
      "SYSTEM",
      "Choose English, Tamil, or Hindi as the voice recognition language.",
      "system-line",
    );
    return;
  }
  const themeMode = document.getElementById("theme-mode").value;
  const interfaceBrightness = Number(
    document.getElementById("interface-brightness").value,
  );
  const fontSizePercent = Number(
    document.getElementById("interface-font-size").value,
  );
  const clockFormat = document.getElementById("clock-format").value;
  if (
    !["dark", "light", "glass"].includes(themeMode) ||
    !Number.isInteger(interfaceBrightness) ||
    interfaceBrightness < 60 ||
    interfaceBrightness > 100 ||
    (interfaceBrightness - 60) % 5 !== 0 ||
    !Number.isInteger(fontSizePercent) ||
    fontSizePercent < 80 ||
    fontSizePercent > 100 ||
    (fontSizePercent - 80) % 5 !== 0 ||
    !["12", "24"].includes(clockFormat)
  ) {
    reportSettingsValidation("SYSTEM", "Choose valid display, brightness, and clock settings.", "system-line");
    return;
  }
  if (
    availableVoiceModels.size > 0 &&
    !availableVoiceModels.has(voiceModel)
  ) {
    reportSettingsValidation("SYSTEM", "Choose an installed English voice model.", "system-line");
    return;
  }
  const nextPreferences = {
    ...preferences,
    displayName,
    ownerName,
    userMessageName,
    accent: accentColorSelect.value,
    responseLanguage,
    recognitionLanguage,
    themeMode,
    interfaceBrightness,
    fontSizePercent,
    clock24Hour: clockFormat === "24",
    autoScroll: document.getElementById("auto-scroll").checked,
    speechSpeed,
    speechClarity,
    voiceModel,
    microphoneDeviceId,
  };
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(nextPreferences));
  } catch (error) {
    settingsSaveStatus.textContent = "Settings could not be saved.";
    reportSettingsValidation("SYSTEM", `Interface preferences could not be saved: ${error.message}`, "system-line");
    return;
  }
  const microphoneChanged = (
    nextPreferences.microphoneDeviceId !== preferences.microphoneDeviceId
  );
  preferences = nextPreferences;
  ownerNameCustomized = true;
  applyPreferences();
  settingsSaveStatus.textContent = "Settings saved in this browser.";
  if (microphoneChanged && voiceEnabled) {
    disableVoice();
    reportSettingsValidation(
      "SYSTEM",
      "Microphone input changed. Turn MIC ON to apply it.",
      "system-line",
      "processing",
    );
  }
});
document.getElementById("reset-settings").addEventListener("click", () => {
  try {
    localStorage.removeItem(PREFERENCES_KEY);
  } catch (error) {
    settingsSaveStatus.textContent = "Settings could not be reset.";
    addLine("SYSTEM", `Interface preferences could not be reset: ${error.message}`, "system-line");
    return;
  }
  ownerNameCustomized = false;
  preferences = {
    ...DEFAULT_PREFERENCES,
    ownerName: defaultOwnerName,
    voiceModel: defaultVoiceModel || DEFAULT_PREFERENCES.voiceModel,
  };
  applyPreferences();
  syncSettingsFields();
  settingsSaveStatus.textContent = "Interface preferences reset to defaults.";
  openSettings();
});

document.getElementById("generate-session-password").addEventListener("click", () => {
  const generated = generateSecurePassword(12);
  newSessionPassword.value = generated;
  confirmSessionPassword.value = generated;
  passwordError.textContent = "";
});

function generateSecurePassword(length = 43) {
  const bytes = crypto.getRandomValues(new Uint8Array(Math.ceil(length * 3 / 4)));
  const binary = String.fromCharCode(...bytes);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "")
    .slice(0, length);
}

document.getElementById("generate-website-password").addEventListener("click", () => {
  const generated = generateSecurePassword();
  newWebsitePassword.value = generated;
  confirmWebsitePassword.value = generated;
  websitePasswordError.textContent = "";
});

document.getElementById("forgot-website-password").addEventListener("click", async () => {
  try {
    const response = await api("/tools/request_website_password_reset", {
      method: "POST",
      body: JSON.stringify({ arguments: {} }),
    });
    if (
      response.status !== "pending_confirmation" ||
      typeof response.action_id !== "string"
    ) {
      throw new Error("Reset-code request did not enter the approval flow.");
    }
    closeSettingsForConfirmation();
    addLine("YOU", "Request website password reset code", "speaker-user");
    showConfirmation(response.action_id, response.summary, response.tool_name);
  } catch (error) {
    websitePasswordManagerStatus.dataset.state = "ready";
    websitePasswordManagerStatus.textContent = "READY";
    websitePasswordError.textContent =
      error instanceof Error ? error.message : "Reset-code request failed.";
  }
});

document.getElementById("reveal-website-password").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const revealing = newWebsitePassword.type === "password";
  newWebsitePassword.type = revealing ? "text" : "password";
  button.textContent = revealing ? "HIDE" : "SHOW";
  button.setAttribute("aria-pressed", String(revealing));
});

function resetWebsitePasswordForm() {
  websitePasswordForm.reset();
  currentWebsitePasswordField.hidden = false;
  currentWebsitePassword.required = true;
  websiteResetCodeField.hidden = true;
  websiteResetCode.required = false;
  newWebsitePassword.type = "password";
  const revealButton = document.getElementById("reveal-website-password");
  revealButton.textContent = "SHOW";
  revealButton.setAttribute("aria-pressed", "false");
  websitePasswordError.textContent = "";
}

websitePasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const currentPassword = currentWebsitePassword.value;
  const resetCode = websiteResetCode.value.trim();
  const newPassword = newWebsitePassword.value;
  if (!resetCode && !/^[A-Za-z0-9_-]{32,128}$/.test(currentPassword)) {
    websitePasswordError.textContent =
      "Enter your current 32–128 character JARVIS password.";
    currentWebsitePassword.focus();
    return;
  }
  if (resetCode && !/^[A-Za-z0-9_-]{12}$/.test(resetCode)) {
    websitePasswordError.textContent =
      "Enter the 12-character one-time reset code.";
    websiteResetCode.focus();
    return;
  }
  if ([...newPassword].length < 16 || [...newPassword].length > 128) {
    websitePasswordError.textContent = "Use a password with 16–128 characters.";
    return;
  }
  if (newPassword !== confirmWebsitePassword.value) {
    websitePasswordError.textContent = "The passwords do not match.";
    return;
  }

  websitePasswordError.textContent = "";
  websitePasswordManagerStatus.dataset.state = "pending";
  websitePasswordManagerStatus.textContent = "APPROVAL REQUIRED";
  try {
    const response = await api("/tools/change_website_password", {
      method: "POST",
      body: JSON.stringify({
        arguments: resetCode
          ? { reset_code: resetCode, new_password: newPassword }
          : { current_password: currentPassword, new_password: newPassword },
      }),
    });
    if (
      response.status !== "pending_confirmation" ||
      typeof response.action_id !== "string"
    ) {
      throw new Error("Website password change did not enter the approval flow.");
    }
    resetWebsitePasswordForm();
    closeSettingsForConfirmation();
    addLine("YOU", "Change website visitor password", "speaker-user");
    showConfirmation(response.action_id, response.summary, response.tool_name);
  } catch (error) {
    const message = error.message;
    resetWebsitePasswordForm();
    websitePasswordManagerStatus.dataset.state = "ready";
    websitePasswordManagerStatus.textContent = "READY";
    websitePasswordError.textContent = message;
  }
});

document.getElementById("reveal-session-password").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const revealing = newSessionPassword.type === "password";
  newSessionPassword.type = revealing ? "text" : "password";
  button.textContent = revealing ? "HIDE" : "SHOW";
  button.setAttribute("aria-pressed", String(revealing));
});

passwordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const currentPassword = currentSessionPassword.value;
  const newPassword = newSessionPassword.value;
  if (
    newPassword.length < 4 ||
    newPassword.length > 12 ||
    !/^[\x20-\x7E]+$/.test(newPassword) ||
    newPassword !== newPassword.trim()
  ) {
    passwordError.textContent =
      "Use 4–12 printable characters without leading or trailing spaces.";
    return;
  }
  if (newPassword === currentPassword) {
    passwordError.textContent = "Choose a new password different from the current one.";
    return;
  }
  if (newPassword !== confirmSessionPassword.value) {
    passwordError.textContent = "The passwords do not match.";
    return;
  }

  passwordError.textContent = "";
  try {
    const response = await api("/tools/change_session_password", {
      method: "POST",
      body: JSON.stringify({
        arguments: {
          current_password: currentPassword,
          new_password: newPassword,
        },
      }),
    });
    if (
      response.status !== "pending_confirmation" ||
      typeof response.action_id !== "string"
    ) {
      throw new Error("Password change did not enter the approval flow.");
    }
    pendingSessionPassword = newPassword;
    resetPasswordForm();
    closeSettingsForConfirmation();
    addLine("YOU", "Change local app password", "speaker-user");
    showConfirmation(
      response.action_id,
      response.summary,
      response.tool_name,
    );
  } catch (error) {
    currentSessionPassword.value = "";
    passwordError.textContent = error.message;
  }
});

document.getElementById("clear-transcript").addEventListener("click", () => {
  if (!window.confirm("Clear the messages shown in this page? Saved chat history stays available in the History pane.")) return;
  transcript.replaceChildren();
  lastAssistantReply = "";
});

document.getElementById("history-search")?.addEventListener("input", () => {
  renderChatHistoryPane();
});

document.getElementById("refresh-history")?.addEventListener("click", () => {
  renderChatHistoryPane();
  void syncChatHistoryFromServer();
});

document.getElementById("clear-history")?.addEventListener("click", async () => {
  if (!window.confirm("Clear all saved chat history between you and JARVIS?")) return;
  chatHistoryEntries = [];
  saveStoredChatHistory();
  renderChatHistoryPane();
  if (sessionToken && navigator.onLine) {
    try {
      await api("/api/history", { method: "DELETE" }, undefined, { promptForAuth: false });
    } catch {
      // Already cleared locally
    }
  }
});

renderChatHistoryPane();

updateClock();
void initializeBatteryStatus();
window.setInterval(updateClock, 30000);
loadPreferences();
window.setInterval(() => {
  if (sessionToken && document.visibilityState === "visible") {
    void updateStatus({ promptForAuth: false }).catch(() => {});
  }
}, 30000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    if (sessionToken) {
      void updateStatus({ promptForAuth: false }).catch(() => {});
    }
    if (awaitingLocalGemmaInstall) {
      void fetchAndSyncLocalGemma({ silent: false, activate: true });
    }
  }
});

window.addEventListener("focus", () => {
  if (awaitingLocalGemmaInstall) {
    void fetchAndSyncLocalGemma({ silent: false, activate: true });
  }
});

window.addEventListener("error", (event) => {
  if (event.error instanceof Error) {
    addLine("SYSTEM", `Interface error: ${event.error.message}`, "system-line");
  }
});

window.addEventListener("unhandledrejection", (event) => {
  const message = event.reason instanceof Error
    ? event.reason.message
    : "An unexpected interface request failed.";
  addLine("SYSTEM", message, "system-line");
});

if ("speechSynthesis" in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    window.speechSynthesis.getVoices();
  });
}

window.addEventListener("online", async () => {
  runtimeInternetOffline = false;
  if (sessionToken === "offline-pwa-session") {
    sessionToken = null;
  }
  try {
    await refreshAuthMode();
    if (!(await obtainToken())) return;
    await updateStatus({ promptForAuth: false });
    await syncChatHistoryFromServer();
    void fetchAndSyncLocalGemma({ silent: true, activate: false });
    void prewarmOfficialGoogleVoiceCache();
  } catch {
    applyBuiltInOfflineVoiceDefaults();
  }
});
window.addEventListener("offline", () => {
  runtimeInternetOffline = true;
  if (liveVoiceActive) {
    closeLiveVoiceSession();
  }
  setAssistantStatus(false);
  setText("system-connection", "Offline Mode");
  applyBuiltInOfflineVoiceDefaults();
});

applyBuiltInOfflineVoiceDefaults();

void (async () => {
  try {
    await refreshAuthMode();
    if (!backendReachable && !navigator.onLine) {
      sessionToken = "offline-pwa-session";
      setAssistantStatus(false);
      setText("system-connection", "Offline Mode");
      applyBuiltInOfflineVoiceDefaults();
      void fetchAndSyncLocalGemma({ silent: true, activate: false });
      addLine(
        "SYSTEM",
        "Google Voice Engine Offline Mode active. Voice Provider, User Voice Recognizer, local commands, and Chat History remain ready without network.",
        "system-line",
        "processing",
      );
      return;
    }
    if (!(await obtainToken())) return;
    await updateStatus();
    await syncChatHistoryFromServer();
    void fetchAndSyncLocalGemma({ silent: true, activate: false });
    void prewarmOfficialGoogleVoiceCache();
  } catch (error) {
    applyBuiltInOfflineVoiceDefaults();
    if (!navigator.onLine || /failed to fetch|networkerror|offline/i.test(error?.message || "")) {
      addLine(
        "SYSTEM",
        "Google Voice Engine Offline Mode active without network.",
        "system-line",
        "processing",
      );
    } else {
      addLine("SYSTEM", error.message, "system-line");
    }
  }
})();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch((error) => {
      addLine(
        "SYSTEM",
        `Offline installation support is unavailable: ${error.message}`,
        "system-line",
      );
    });
  });
}
