# JARVIS

A secure, local-first personal AI assistant MVP for Windows, built with Python 3.11+.
It provides a browser-based local HUD backed by an authenticated FastAPI service.

## Architecture

- **Python 3.11+** keeps the tools approachable and has a mature local AI/audio ecosystem.
- **FastAPI + Pydantic** provide a typed local API, validated tool inputs, and a simple HUD backend.
- **Ollama** is the default local model provider; the provider interface also supports an explicitly configured external API.
- **SQLite + Fernet encryption** store notes, tasks, and conversation memory locally; audit records keep redacted metadata only.
- Memory is split into a 1 GB temporary encrypted SQLite tier and a 4 GB long-term encrypted Owner Secured Memory tier. The HUD reports each tier and warns at 80% and 90%. Existing data is preserved if a tier is already over limit.
- Short-term storage holds the current IST day of JARVIS/user chat history and explicitly saved temporary items, then purges them automatically after that day. Temporary and long-term reads/writes require confirmation.
- Long-term personal profile storage keeps approved name, email/Gmail, address, and existing profile fields encrypted on this PC. Natural requests such as "remember my Gmail is ...", "save my address: ...", or "what is my address?" use confirmation-gated profile tools.
- The Settings panel stores a name and email address in the encrypted profile. Older father's-name values remain preserved when the profile is edited but are no longer shown in the profile pane. Saving requires approval, and profile fields are not included in AI prompts.
- **The browser HUD** is a lightweight desktop interface served only on `127.0.0.1`.
- **The optional Chrome bridge** uses a local Manifest V3 extension and `activeTab`; it never attaches to Chrome's remote-debugging port.
- **Optional voice adapters** keep speech-to-text, text-to-speech, and wake-word handling modular.

```text
jarvis/
  api/            FastAPI routes and local browser HUD
  core/           Settings, encrypted memory, orchestration, model providers
  security/       Authentication, audit, confirmations, text sanitization
  tools/          Typed allowlisted tools and workspace file access
  voice/          Optional local audio/STT/TTS interfaces and adapters
tests/            Security, API, tool, memory, and voice tests
```

## MVP capabilities

- Chat with the configured model, without automatic tool execution.
- Reuse existing encrypted SQLite conversation history only with Ollama; ordinary chat turns are not persisted.
- Create notes and tasks only after approving the prompt.
- Read notes or request a briefing only after approving the prompt.
- Save only explicitly selected items to encrypted `data/Owner Secured Memory.enc`
  after approval; recalling saved entries also requires approval. The file uses
  the local `JARVIS_DATA_ENCRYPTION_KEY` Fernet key and is never sent to an LLM.
- Paste webpage or email text into **Actions → Summarize webpage or email** for a
  local-model summary. Summaries use local Ollama, even when cloud chat is selected. The text is not saved in
  conversation memory or sent to an external provider; automatic webpage/email
  importing is not included.
- Summarize `.txt`, `.md`, `.csv`, or `.log` files under the designated workspace
  (maximum 1 MiB) only after approval. With an external model selected, the prompt
  explicitly says the file's redacted text will be sent to that provider.
- Run bounded arithmetic and retrieve the current time.
- Read or interact with one Chrome tab granted from the extension popup; each operation requires a separate J.A.R.V.I.S. approval.

JARVIS has no general-purpose filesystem browser or shell-command tool. The default
workspace is the `workspace/` directory; file paths in commands are relative to it.

## Setup on Windows

Requires Python 3.11 or newer and [Ollama](https://ollama.com/) for the default
offline model.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
Copy-Item .env.example .env
ollama pull qwen3.5:4b
```

Set `JARVIS_SESSION_TOKEN` to a locally generated random token of at least 32
characters and `JARVIS_DATA_ENCRYPTION_KEY` to a Fernet key in `.env`. Generate
them locally:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Keep the default `JARVIS_LLM_PROVIDER=ollama` for offline operation. To use an
external API, explicitly set `JARVIS_LLM_PROVIDER=api` and configure
`JARVIS_API_KEY`; only the current text turn is sent after common secret and
identifier redactions. Prior conversation turns and audio are never uploaded. You
can set `JARVIS_WORKSPACE_PATH` to a different designated folder; keep that folder
private and do not place secrets in files you ask an external model to summarize.

The HUD Settings panel can also save separate OpenAI/ChatGPT, Gemini, and Claude
API keys. They are encrypted in `data/api_credentials.enc` using
`JARVIS_DATA_ENCRYPTION_KEY`, never returned to the browser, and each save,
delete, or provider switch requires approval. Local Ollama remains the default;
cloud chat is used only after selecting a configured provider and approving the
switch. Cloud requests send sanitized current text only, not audio or earlier
conversation turns. API usage can incur separate charges; a ChatGPT subscription
does not include OpenAI API credits. Enter a model ID supplied by the provider.

Start JARVIS with:

```powershell
python -m jarvis.api
```

Open the local HUD at `http://127.0.0.1:8765`, then enter the session token. Try
`/create-note title | content`, `/read-note title`, `/briefing`, `/time`,
`/date`, `/day`, `/month`, or `/summarize-file notes/today.txt`. Natural
questions about the clock use the computer's system clock, converted to IST, and
return only the fields requested. Changing the system date or time changes
J.A.R.V.I.S.'s next clock response; changing only the system time zone does not
change its IST display.
To store a personal item, state the item and
explicitly ask JARVIS to save it in memory; use `/remember <item>` as a shortcut.
Ask JARVIS to recall your saved memory or use `/recall-memory` to retrieve it.
Both saving and reading require approval, and ordinary conversation is not added
to this file.
The Settings panel's Security section lets you change the local session
password after entering the current password and approving the change. This
updates the ignored `.env` file and takes effect in both local interfaces. New
passwords may contain 4–12 printable characters without leading or trailing
spaces; existing passwords remain valid until changed.
The owner's Windows desktop can also be configured to change the protected
website visitor password after an explicit in-app approval. See
[packaging/WINDOWS.md](packaging/WINDOWS.md) for the optional DPAPI-protected
owner-token setup; this credential is not included in the distributed bundle.
The Forgot Password flow issues a 10-minute one-time code for the configured
`JARVIS_PASSWORD_RESET_RECIPIENT`. Automatic delivery requires Gmail SMTP
credentials in the local ignored `.env` file (`JARVIS_SMTP_USERNAME` and
`JARVIS_SMTP_PASSWORD`, using a Gmail app password). Port 587 uses STARTTLS;
port 465 uses implicit TLS. Without SMTP credentials, JARVIS opens a prefilled
Gmail compose window; the user must send that email, so delivery is not automatic.
When running the source checkout, use
`packaging\Start-JARVIS-Web-Source.cmd` for the browser HUD or
`packaging\Start-JARVIS-Source.cmd` for the desktop window after owner setup.
These launchers load the Windows-protected owner credential into the local API
process without printing or persisting it. Starting the API directly with
`python -m jarvis.api` does not load that credential, so the protected-site
action cannot create a one-time login code. With owner configuration loaded,
the update dialog asks for the current local JARVIS password, then opens the
protected site in the current tab using a separate, two-minute code. The
password is used only for that authenticated request and is not saved; the
one-time code does not change the permanent visitor password.

## Desktop app

For downloadable Windows files, run the **Windows companion bundle** workflow
in GitHub Actions or download its artifacts from a tagged build. It creates a
per-user installer and portable ZIP; neither contains credentials,
language-model weights, or voice-model weights. The source repository remains private. Public releases are hosted separately
in the `dg-prof/JARVIS-downloads` repository. GitHub Pages is disabled while the
password-gated Cloudflare site is prepared; do not treat the page as published
until the Worker is deployed and its owner-controlled password is configured.
See [cloudflare/README.md](cloudflare/README.md) for deployment steps.
See [packaging/WINDOWS.md](packaging/WINDOWS.md) for user setup and privacy
details. The bundle is unsigned; verify its published SHA-256 checksum.
The HUD checks the public `JARVIS-downloads` releases weekly while it is open
and shows a notice when a newer stable version is available. Checking sends
only an unauthenticated request for public release metadata to GitHub; it does
not send local settings or conversation data. Users choose whether to open and
install each release; JARVIS never installs an update automatically. To publish
an update, keep `jarvis/__init__.py` and the project version in `pyproject.toml`
in sync, then publish a matching `v<version>` release in the public downloads
repository. Build the installer and portable ZIP with the companion workflow,
then attach the approved artifacts and checksums to that public release.

To apply local Copilot changes to the installed Windows app, use **Terminal >
Run Task > Update installed J.A.R.V.I.S.** in VS Code. Close the app first and
type `UPDATE` when prompted. The task rebuilds from this workspace and replaces
only the program folder; it preserves local configuration and data and keeps
the previous program folder as a rollback copy. This is a local update and does
not publish a release.

Install the native-window extra and launch J.A.R.V.I.S.:

```powershell
python -m pip install -e ".[desktop]"
python -m jarvis.desktop
```

On Windows, the desktop window uses the installed Microsoft Edge WebView2
runtime. The desktop app starts its own API on an available loopback port, so it
can run alongside the webpage at `http://127.0.0.1:8765`. Both interfaces remain
local-only; neither binds to a network-facing address. The regular webpage
continues to start with `python -m jarvis.api`.

The HUD has an **INSTALL APP** button and can be installed from supported
browsers as a PWA. It must be served from HTTPS or localhost; when hosted, the
site must use HTTPS. Installation does not grant device access. Browser
microphone capture stays off until enabled and still requires browser
permission; local PC tools require the separately installed local companion.
With the browser microphone enabled, speech is transcribed locally from short
in-memory PCM chunks and sent after each pause; saying "Jarvis" is optional.
Audio is never persisted or sent to an external speech provider. Allow
microphone access for `127.0.0.1` in the browser's site settings if prompted.
The native Windows app has a separate local, always-on wake listener that
listens only for "JARVIS"; it can wake without browser microphone permission or
an open browser tab, and ignores other speech. Wait for its acknowledgment,
then say the command. Use the browser MIC ON/OFF control for browser voice input
and SPEAK ON/OFF for spoken replies independently.
Spoken replies are enabled by default. Click or tap the JARVIS window once to
enable playback in browsers that block audio before user interaction.
Whisper recognizes English by default, with Tamil and Hindi selectable in
Custom JARVIS for browser microphone input. The same pane can separately apply
that language to the native desktop wake listener; changing it requires
approval and a JARVIS restart. `JARVIS_WHISPER_LANGUAGE` can override the native
setting with `en`, `ta`, or `hi`. Recognition language is independent of JARVIS's
response language; the assistant also understands Thanglish and code-switching.
Each voice utterance is capped at 20 seconds to prevent noisy
microphone input from keeping local transcription busy. Replies follow the
response language selected in Settings. English replies use natural Indian
English with light, context-appropriate Indian-English slang. Tamil-script
replies use the local Tamil Piper voice when installed; English and Thanglish
use the English voice selected in Settings. Local Ollama requests keep the model warm for
15 minutes, and voice replies use only the four most recent conversation turns
to reduce prompt-processing time. Requests to speak, say, repeat, or read
something aloud also trigger local speech when SPEAK is off. In the native
Windows app, say the configured wake word (default "Jarvis") alone and wait for
the acknowledgment, then give a command; other speech is ignored. Set
`JARVIS_WAKE_WORD` in `.env` to change it. Say the configured wake word while
JARVIS is speaking to interrupt playback; the new utterance is transcribed
locally. Other background audio is ignored.
A follow-up such as “in voice” speaks JARVIS's most recent reply.
The default
US-English Piper voice is the male `john` medium
model at `models/en_US-john-medium.onnx` (with its `.onnx.json` companion).
The Tamil voice is the male Valluvar Neural medium Piper model (about 64 MB) at
`models/ta_IN-ValluvarNeural-medium.onnx` (with its `.onnx.json` companion); download
only those two files from the
[Apache-2.0 Tamil Piper model](https://huggingface.co/Jeyaram-K/piper-tamil-voices)
if they are not present. Set `JARVIS_PIPER_MODEL_PATH` or
`JARVIS_TAMIL_PIPER_MODEL_PATH` in `.env` to select different local voices.
The optional local male Indian-English Pocket-TTS model can be installed with
`.\.venv\Scripts\python.exe .\packaging\install_indian_english_voice.py`.
It downloads a pinned, integrity-checked checkpoint and unpacks it into the
per-user `JARVIS\models\indian_english` directory; runtime speech stays local.
When installed, it is the default English voice.
The English voice selector in Settings can switch between Indian English and
the configured Piper English voice when both are installed. Tamil-script
replies continue to use the Tamil model. Set
`JARVIS_INDIAN_ENGLISH_MODEL_PATH` to use a different local model directory.
The HUD's Settings panel lets you personalize the greeting and the name
J.A.R.V.I.S. uses to address you, choose dark, light, or the JARVIS blue-glass
appearance, set interface brightness, accent, 12- or 24-hour clock, transcript
scrolling, speech speed, and clarity, select a microphone,
choose an installed English voice model in the AI Provider pane, and choose
English, Tamil, or
Thanglish for JARVIS's model-generated typed and spoken chat replies. These
interface preferences, including selected voice and language, address name,
and device identifier, are stored only in that browser. The address name defaults to the
local `JARVIS_USER_NAME` setting, can be overridden in the interface, and is
included with chat requests. When explicitly configured, an external model also
receives it in the prompt. Audio is not stored. Model files and security
settings remain on this PC and in the local `.env` file.
The AI PROVIDER pane also selects an installed Faster-Whisper speech-recognition
model independently of the chat language model. Smaller models use less memory
and run faster; larger models may be more accurate. Saving a selection requires
approval, updates only `JARVIS_WHISPER_MODEL_PATH` in `.env`, and takes effect
after restarting JARVIS. The selector never downloads model files.
Browser speech decoding uses the selected language (English by default; Tamil
and Hindi are optional selections). The browser setting is saved in that
browser; the separately approved native language is stored in `.env`. Audio
remains in memory only.

Desktop control is intentionally narrow. JARVIS can ask to open Calculator,
Notepad, File Explorer, or Command Prompt, but every launch requires a visible
approval and it cannot execute arbitrary shell commands or control applications
without a registered, typed tool.

To have JARVIS draft and save a note in Notepad, include that request in your
chat task (for example, “Write a packing checklist and save it in Notepad”).
JARVIS shows the complete draft for approval before saving a new `.txt` file
under `workspace/notes/` and opening it in Notepad. Existing note files are
never overwritten.

## Optional Chrome tab access

The Chrome bridge is separate from the HUD and is not installed automatically.
It works with the normal local HUD at `http://127.0.0.1:8765` (not the installed
PWA):

1. Open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**.
   Select the repository's `browser_extension/` folder.
2. Open a webpage you want J.A.R.V.I.S. to access, click the extension icon, and
   choose **Grant this tab**. Granting a tab only enables access; it does not read
   or change its contents.
3. Return to the J.A.R.V.I.S. HUD and use `/browser-read`,
   `/browser-click <exact button label>`, or
   `/browser-type <exact field label> | <text>`.
4. Review and approve each operation in J.A.R.V.I.S. To switch tabs, grant the
   newly selected tab from the extension popup. **Revoke access** removes the
   current grant.

The bridge reads only visible page text, clicks a button with an exact label, or
types into a visible text/search field. It does not follow links, enter password
fields, submit typed text itself, run page-provided code, or control ungranted
tabs. A page may still react to text entry. A button click can submit data or
change a page, so its confirmation summary calls this out. Page text is not
written to the database or audit log. With local Ollama, J.A.R.V.I.S. summarizes
a read page locally; when an external model is configured, the page text is
shown locally and is not sent to that provider. The extension uses the HUD's
Bearer session token only for the authenticated, one-time action claim; it
does not persist the token.

Run keyboard-only mode with `python -m jarvis`, or use `python -m jarvis --voice`
after installing the optional voice extra and placing local models at the
configured paths. Voice mode captures PCM in memory, uses local VAD/STT/TTS, and
accepts keyboard approval for sensitive actions. Barge-in stops active playback;
text mode remains available without audio hardware or optional voice packages.

## Roadmap

- Add preview-and-confirm operations to organize files only inside the designated workspace.
- Add an explicit allowlist for opening selected applications; never accept arbitrary shell commands.
- Add browser microphone UI with a secure local audio bridge, retaining the same confirmation and no-audio-persistence rules.
- Add custom tools one at a time with typed inputs, audit records, and approval tests.

Install voice dependencies with `python -m pip install -e ".[voice]"`. Place
pre-downloaded faster-whisper and Piper model files in the ignored `models/`
directory. Audio stays in memory and is never sent to an external service.
