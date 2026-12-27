# Running JARVIS Independently on Windows

This project runs completely standalone on Windows 10 / 11 using Node.js—no local LLM installation or cloud hosting required.

## 1. Prerequisites
- **Node.js 22 LTS** (recommended) from <https://nodejs.org/>
- A **Google Gemini API key** (free tier works)

## 2. Quick Start (Double-Click)
1. Extract or copy this project folder anywhere on your PC (e.g., `C:\JARVIS`).
2. Double-click **`start-jarvis.bat`** (or right-click **`start-jarvis.ps1`** → *Run with PowerShell*).
3. On first run, it automatically:
   - Creates `.env` from `.env.example` (if missing)
   - Installs Node dependencies (`npm install`)
   - Builds the production interface (`npm run build`)
   - Starts the standalone local server on `http://127.0.0.1:3000` (local-only, no firewall prompt)
   - Opens **JARVIS** in your default browser

## 3. Configure AI & Google Voice
Open `.env` in Notepad and fill in the keys you want (never share or commit `.env`):
- `GEMINI_API_KEY` — a **Gemini free-tier API key works** for **Google Gemini** chat (`gemini-helium` with automatic `gemini-3.5-flash-lite` fallback), **Google Voice** (male default **Charon**, plus **Orus**, **Fenrir**, **Puck**, and female voices), and **JARVIS Live** (`gemini-4-live`).
- `OPENAI_API_KEY` *(optional)* — enables ChatGPT chat.
- `ANTHROPIC_API_KEY` *(optional)* — enables Anthropic Claude chat.

You can also switch between **Auto (Google Gemini + Live)**, **Google Gemini API**, **OpenAI (ChatGPT)**, and **Anthropic Claude** inside **Settings → AI Provider**.

## 4. Account & Unlock Password
- On first open, JARVIS prompts you once to **Sign up** with a username and password.
- Your password is stored as a salted hash locally in **`data\auth.json`** (never stored in plain text).
- Closing or refreshing the browser signs out automatically and asks for your password to **Unlock JARVIS**.
- To reset your account completely, stop JARVIS, delete `data\auth.json`, and launch it again.

## 5. Desktop Shortcut / Install as App
- **Browser App Window:** In Chrome or Edge at `http://localhost:3000`, click the **Install** icon in the address bar to launch JARVIS as its own standalone desktop app window.
- **Launcher Shortcut:** Right-click `start-jarvis.bat` → *Show more options* → *Send to* → *Desktop (create shortcut)*.

## 6. Manual Commands (Optional)
```bat
npm install
npm run build
set NODE_ENV=production
set HOST=127.0.0.1
node server.ts
```
Press `Ctrl+C` in the terminal window to stop the server.
