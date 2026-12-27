import { useState } from "react";
import {
  Calculator,
  Check,
  FileText,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { evaluateSafeMath } from "../lib/commands";
import type {
  ConfirmRequest,
  JarvisSettings,
  NoteItem,
  TaskItem,
  WorkspaceFile,
} from "../types";

interface ActionsViewProps {
  notes: NoteItem[];
  tasks: TaskItem[];
  files: WorkspaceFile[];
  settings: JarvisSettings;
  onSaveNote: (title: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  onAddTask: (title: string, priority: TaskItem["priority"]) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onAddFile: (name: string, content: string) => void;
  onRequestConfirm: (req: ConfirmRequest) => void;
  onAudit: (
    category: "notes" | "tasks" | "system",
    action: string,
    status: "allowed" | "error",
    detail: string
  ) => void;
}

type ActionTab = "summarize" | "notes" | "tasks" | "files" | "calc";

export function ActionsView({
  notes,
  tasks,
  files,
  settings,
  onSaveNote,
  onDeleteNote,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onAddFile,
  onRequestConfirm,
  onAudit,
}: ActionsViewProps) {
  const [tab, setTab] = useState<ActionTab>("summarize");

  // Summarize state
  const [sumTitle, setSumTitle] = useState("");
  const [sumKind, setSumKind] = useState<"webpage" | "email" | "document">("webpage");
  const [sumInput, setSumInput] = useState("");
  const [sumResult, setSumResult] = useState("");
  const [sumBusy, setSumBusy] = useState(false);
  const [sumError, setSumError] = useState("");

  // Notes state
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");

  // Tasks state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskItem["priority"]>("normal");

  // Workspace files state
  const [fileName, setFileName] = useState("");
  const [fileBody, setFileBody] = useState("");
  const [fileSummary, setFileSummary] = useState("");

  // Calculator state
  const [mathExpr, setMathExpr] = useState("(1250 * 0.18) + 450");
  const [mathOut, setMathOut] = useState<string>("675");

  async function runSummarize(title: string, kind: string, content: string, target: "sum" | "file") {
    if (!content.trim()) return;
    setSumBusy(true);
    setSumError("");
    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          kind,
          content,
          responseLanguage: settings.responseLanguage,
        }),
      });
      const data = (await res.json()) as { summary?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Summarization failed.");
      if (target === "sum") setSumResult(data.summary || "");
      else setFileSummary(data.summary || "");
      onAudit("system", "summarize", "allowed", `Summarized ${kind}: ${title}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Summarization failed.";
      setSumError(msg);
      onAudit("system", "summarize", "error", msg);
    } finally {
      setSumBusy(false);
    }
  }

  function handleEvaluateMath() {
    try {
      const val = evaluateSafeMath(mathExpr);
      if (val === null) {
        setMathOut("Invalid expression");
      } else {
        setMathOut(String(Number(val.toPrecision(12))));
      }
    } catch (err) {
      setMathOut(err instanceof Error ? err.message : "Error");
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-5">
      <div className="panel rounded-2xl p-5">
        <h1 className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>
          Actions & Workspace Tools
        </h1>
        <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
          Summarize text, manage approval-gated notes and tasks, inspect workspace files, and run safe calculations.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { id: "summarize" as ActionTab, label: "Summarize", icon: Sparkles },
            { id: "notes" as ActionTab, label: `Notes (${notes.length})`, icon: FileText },
            { id: "tasks" as ActionTab, label: `Tasks (${tasks.length})`, icon: Check },
            { id: "files" as ActionTab, label: `Workspace Files (${files.length})`, icon: FileText },
            { id: "calc" as ActionTab, label: "Calculator", icon: Calculator },
          ].map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSumError("");
                  setTab(id);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition"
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

      {sumError && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {sumError}
        </div>
      )}

      {tab === "summarize" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="panel space-y-3 rounded-2xl p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
              <input
                type="text"
                placeholder="Title (optional)"
                value={sumTitle}
                onChange={(e) => setSumTitle(e.target.value)}
                className="rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
              <select
                value={sumKind}
                onChange={(e) => setSumKind(e.target.value as typeof sumKind)}
                className="rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="webpage">Webpage text</option>
                <option value="email">Email thread</option>
                <option value="document">Document</option>
              </select>
            </div>
            <textarea
              rows={8}
              value={sumInput}
              onChange={(e) => setSumInput(e.target.value)}
              placeholder="Paste article, email, or document text here..."
              className="w-full rounded-xl border p-3 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <button
              type="button"
              disabled={sumBusy || !sumInput.trim()}
              onClick={() => runSummarize(sumTitle || "Pasted text", sumKind, sumInput, "sum")}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Sparkles className="h-4 w-4" />
              {sumBusy ? "Summarizing..." : "Summarize"}
            </button>
          </section>

          <section className="panel rounded-2xl p-5">
            <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              Summary
            </h2>
            <p
              className="mt-3 text-sm leading-relaxed whitespace-pre-wrap"
              style={{ color: sumResult ? "var(--text-primary)" : "var(--text-muted)" }}
            >
              {sumResult || "Your concise summary, key points, and action items will appear here."}
            </p>
          </section>
        </div>
      )}

      {tab === "notes" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <section className="panel space-y-3 rounded-2xl p-5">
            <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              New Note
            </h2>
            <input
              type="text"
              placeholder="Note title"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <textarea
              rows={5}
              placeholder="Note content..."
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              className="w-full rounded-xl border p-3 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <button
              type="button"
              disabled={!noteTitle.trim()}
              onClick={() => {
                const t = noteTitle.trim();
                const c = noteContent.trim();
                onRequestConfirm({
                  category: "Notes",
                  title: "Save note",
                  summary: `Title: ${t}\n\n${c || "(Empty body)"}`,
                  actionLabel: "Save Note",
                  onConfirm: () => {
                    onSaveNote(t, c);
                    setNoteTitle("");
                    setNoteContent("");
                  },
                });
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Plus className="h-4 w-4" />
              Save Note
            </button>
          </section>

          <section className="panel space-y-3 rounded-2xl p-5">
            <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              Saved Notes
            </h2>
            {notes.length === 0 ? (
              <p className="py-6 text-sm" style={{ color: "var(--text-muted)" }}>
                No notes saved yet. Add one here or run /create-note Title | Content from Core.
              </p>
            ) : (
              <div className="space-y-2.5">
                {notes.map((n) => (
                  <div key={n.id} className="panel-muted rounded-xl p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                        {n.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        className="cursor-pointer p-1 text-rose-400 hover:text-rose-300"
                        aria-label={`Delete note ${n.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed whitespace-pre-wrap" style={{ color: "var(--text-secondary)" }}>
                      {n.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "tasks" && (
        <section className="panel space-y-4 rounded-2xl p-5">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Add a task..."
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="min-w-[200px] flex-1 rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as TaskItem["priority"])}
              className="rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
            <button
              type="button"
              disabled={!taskTitle.trim()}
              onClick={() => {
                onAddTask(taskTitle.trim(), taskPriority);
                setTaskTitle("");
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>

          {tasks.length === 0 ? (
            <p className="py-6 text-sm" style={{ color: "var(--text-muted)" }}>
              No tasks yet. Add your first priority item above.
            </p>
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="panel-muted flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(t.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                  >
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border"
                      style={{
                        borderColor: t.done ? "#34d399" : "var(--border-strong)",
                        backgroundColor: t.done ? "rgba(52,211,153,0.18)" : "transparent",
                        color: "#34d399",
                      }}
                    >
                      {t.done && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span
                      className={`truncate text-sm ${t.done ? "line-through opacity-60" : ""}`}
                      style={{ color: "var(--text-primary)" }}
                    >
                      {t.title}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className="text-[11px] font-medium uppercase"
                      style={{
                        color:
                          t.priority === "high"
                            ? "#f87171"
                            : t.priority === "normal"
                              ? "var(--accent)"
                              : "var(--text-muted)",
                      }}
                    >
                      {t.priority}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(t.id)}
                      className="cursor-pointer p-1 text-rose-400 hover:text-rose-300"
                      aria-label={`Delete task ${t.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "files" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="panel space-y-3 rounded-2xl p-5">
            <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              Workspace Files (.txt, .md, .csv, .log)
            </h2>
            <div className="space-y-2">
              {files.map((f) => (
                <div key={f.id} className="panel-muted flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                      {f.name}
                    </p>
                    <p className="font-mono-num text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {f.sizeBytes} bytes
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={sumBusy}
                    onClick={() => {
                      onRequestConfirm({
                        category: "Workspace file",
                        title: `Summarize ${f.name}`,
                        summary: `Send the contents of "${f.name}" (${f.sizeBytes} bytes) to Gemini for summarization after secret redaction.`,
                        actionLabel: "Approve & Summarize",
                        onConfirm: () => {
                          runSummarize(f.name, "workspace file", f.content, "file");
                        },
                      });
                    }}
                    className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap"
                    style={{
                      borderColor: "var(--accent-border)",
                      color: "var(--accent)",
                    }}
                  >
                    Summarize
                  </button>
                </div>
              ))}
            </div>

            <div className="border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
              <input
                type="text"
                placeholder="File path (e.g. notes/plan.md)"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
              <textarea
                rows={4}
                placeholder="File contents..."
                value={fileBody}
                onChange={(e) => setFileBody(e.target.value)}
                className="mt-2 w-full rounded-xl border p-3 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
              <button
                type="button"
                disabled={!fileName.trim() || !fileBody.trim()}
                onClick={() => {
                  onAddFile(fileName.trim(), fileBody);
                  setFileName("");
                  setFileBody("");
                }}
                className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50"
                style={{ backgroundColor: "var(--accent)" }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Workspace File
              </button>
            </div>
          </section>

          <section className="panel rounded-2xl p-5">
            <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              File Summary
            </h2>
            <p
              className="mt-3 text-sm leading-relaxed whitespace-pre-wrap"
              style={{ color: fileSummary ? "var(--text-primary)" : "var(--text-muted)" }}
            >
              {fileSummary || "Choose any workspace file on the left to approve and summarize it."}
            </p>
          </section>
        </div>
      )}

      {tab === "calc" && (
        <section className="panel max-w-xl space-y-4 rounded-2xl p-5">
          <h2 className="font-display text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            Safe Arithmetic Calculator
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={mathExpr}
              onChange={(e) => setMathExpr(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleEvaluateMath()}
              className="font-mono-num flex-1 rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <button
              type="button"
              onClick={handleEvaluateMath}
              className="cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-slate-950"
              style={{ backgroundColor: "var(--accent)" }}
            >
              Compute
            </button>
          </div>
          <div className="panel-muted rounded-xl p-4">
            <span className="text-xs uppercase" style={{ color: "var(--text-muted)" }}>
              Result
            </span>
            <p className="font-mono-num mt-1 text-2xl font-bold" style={{ color: "var(--accent)" }}>
              {mathOut}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
