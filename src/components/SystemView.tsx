import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  LONG_TERM_CAP_BYTES,
  SHORT_TERM_CAP_BYTES,
  estimateBytes,
  formatBytes,
} from "../lib/storage";
import type {
  AuditEvent,
  ConfirmRequest,
  HealthPayload,
  MemoryItem,
  ProfileField,
} from "../types";

interface SystemViewProps {
  memory: MemoryItem[];
  profile: ProfileField[];
  auditEvents: AuditEvent[];
  health: HealthPayload | null;
  onAddMemory: (text: string, tier: "short" | "long") => void;
  onDeleteMemory: (id: string) => void;
  onSetProfileField: (key: string, value: string) => void;
  onDeleteProfileField: (key: string) => void;
  onClearAudit: () => void;
  onRequestConfirm: (req: ConfirmRequest) => void;
}

export function SystemView({
  memory,
  profile,
  auditEvents,
  health,
  onAddMemory,
  onDeleteMemory,
  onSetProfileField,
  onDeleteProfileField,
  onClearAudit,
  onRequestConfirm,
}: SystemViewProps) {
  const [memText, setMemText] = useState("");
  const [memTier, setMemTier] = useState<"short" | "long">("short");
  const [profileKey, setProfileKey] = useState("");
  const [profileValue, setProfileValue] = useState("");
  const [auditFilter, setAuditFilter] = useState<string>("all");

  const shortItems = memory.filter((m) => m.tier === "short");
  const longItems = memory.filter((m) => m.tier === "long");
  const shortBytes = estimateBytes(shortItems);
  const longBytes = estimateBytes(longItems);
  const shortPct = Math.min(100, (shortBytes / SHORT_TERM_CAP_BYTES) * 100);
  const longPct = Math.min(100, (longBytes / LONG_TERM_CAP_BYTES) * 100);

  const filteredAudit =
    auditFilter === "all"
      ? auditEvents
      : auditEvents.filter((e) => e.category === auditFilter);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Memory Tiers */}
        <section className="panel space-y-4 rounded-2xl p-5">
          <h1 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            Memory Tiers
          </h1>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: "var(--text-secondary)" }}>
                  Short-Term Daily Memory (resets at IST midnight)
                </span>
                <span className="font-mono-num" style={{ color: "var(--text-primary)" }}>
                  {formatBytes(shortBytes)} / 1 GB
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/70">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(shortItems.length ? 2 : 0, shortPct)}%`,
                    backgroundColor: shortPct >= 90 ? "#f87171" : shortPct >= 80 ? "#f59e0b" : "var(--accent)",
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: "var(--text-secondary)" }}>
                  Long-Term Secured Memory (user-approved)
                </span>
                <span className="font-mono-num" style={{ color: "var(--text-primary)" }}>
                  {formatBytes(longBytes)} / 4 GB
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/70">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(longItems.length ? 2 : 0, longPct)}%`,
                    backgroundColor: longPct >= 90 ? "#f87171" : longPct >= 80 ? "#f59e0b" : "#34d399",
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Add memory item..."
              value={memText}
              onChange={(e) => setMemText(e.target.value)}
              className="min-w-[180px] flex-1 rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <select
              value={memTier}
              onChange={(e) => setMemTier(e.target.value as "short" | "long")}
              className="rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="short">Short-term</option>
              <option value="long">Long-term</option>
            </select>
            <button
              type="button"
              disabled={!memText.trim()}
              onClick={() => {
                const t = memText.trim();
                onRequestConfirm({
                  category: memTier === "long" ? "Long-Term Memory" : "Short-Term Memory",
                  title: "Store memory item",
                  summary: `Save "${t}" in ${memTier === "long" ? "Long-Term Secured Memory" : "today's Short-Term Memory"}.`,
                  actionLabel: "Approve & Save",
                  onConfirm: () => {
                    onAddMemory(t, memTier);
                    setMemText("");
                  },
                });
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Plus className="h-3.5 w-3.5" />
              Store
            </button>
          </div>

          <div className="max-h-56 space-y-2 overflow-y-auto">
            {memory.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                No saved memories yet.
              </p>
            ) : (
              memory.map((item) => (
                <div
                  key={item.id}
                  className="panel-muted flex items-start justify-between gap-2 rounded-xl px-3 py-2"
                >
                  <div className="min-w-0">
                    <span
                      className="text-[10px] font-semibold uppercase"
                      style={{ color: item.tier === "long" ? "#34d399" : "var(--accent)" }}
                    >
                      {item.tier === "long" ? "Long-term" : "Daily"}
                    </span>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-primary)" }}>
                      {item.text}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteMemory(item.id)}
                    className="cursor-pointer p-1 text-rose-400 hover:text-rose-300"
                    aria-label="Delete memory item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Personal Profile Pane */}
        <section className="panel space-y-4 rounded-2xl p-5">
          <div>
            <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              Personal Profile (Approval-Gated)
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
              Fields stored locally in this browser. Sensitive strings are redacted before model calls.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input
              type="text"
              placeholder="Field (e.g. City)"
              value={profileKey}
              onChange={(e) => setProfileKey(e.target.value)}
              className="rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <input
              type="text"
              placeholder="Value"
              value={profileValue}
              onChange={(e) => setProfileValue(e.target.value)}
              className="rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <button
              type="button"
              disabled={!profileKey.trim() || !profileValue.trim()}
              onClick={() => {
                const k = profileKey.trim();
                const v = profileValue.trim();
                onRequestConfirm({
                  category: "Personal Profile",
                  title: "Update profile field",
                  summary: `Save "${k}" = "${v}" in your local profile pane.`,
                  actionLabel: "Approve Update",
                  onConfirm: () => {
                    onSetProfileField(k, v);
                    setProfileKey("");
                    setProfileValue("");
                  },
                });
              }}
              className="cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              Save
            </button>
          </div>

          {profile.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              No profile fields added yet.
            </p>
          ) : (
            <div className="space-y-2">
              {profile.map((p) => (
                <div
                  key={p.key}
                  className="panel-muted flex items-center justify-between gap-2 rounded-xl px-3 py-2"
                >
                  <div className="min-w-0 text-xs">
                    <span className="font-semibold" style={{ color: "var(--accent)" }}>
                      {p.key}:{" "}
                    </span>
                    <span style={{ color: "var(--text-primary)" }}>{p.value}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteProfileField(p.key)}
                    className="cursor-pointer p-1 text-rose-400"
                    aria-label={`Remove profile field ${p.key}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Available Google Voice & AI Models */}
          {health && (
            <div className="border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
              <h3 className="text-xs font-semibold tracking-wider uppercase" style={{ color: "var(--text-muted)" }}>
                Connected Google Model Catalog
              </h3>
              <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                {[...health.models.chat, ...health.models.stt, ...health.models.tts, ...health.models.live].map((m) => (
                  <div key={m.id} className="panel-muted rounded-lg px-2.5 py-2">
                    <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                      {m.label}
                    </p>
                    <p className="font-mono-num text-[10px]" style={{ color: "var(--text-muted)" }}>
                      {m.id}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Redacted Audit Events */}
      <section className="panel space-y-3 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            Audit Log (Redacted)
          </h2>
          <div className="flex items-center gap-2">
            <select
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
              className="rounded-lg border px-2.5 py-1 text-xs outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">All categories</option>
              <option value="chat">Chat</option>
              <option value="voice">Voice</option>
              <option value="memory">Memory</option>
              <option value="notes">Notes</option>
              <option value="tasks">Tasks</option>
              <option value="security">Security</option>
              <option value="system">System</option>
            </select>
            <button
              type="button"
              onClick={onClearAudit}
              className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs"
              style={{
                borderColor: "var(--border-subtle)",
                color: "var(--text-muted)",
              }}
            >
              Clear
            </button>
          </div>
        </div>

        <div className="max-h-72 overflow-x-auto overflow-y-auto">
          {filteredAudit.length === 0 ? (
            <p className="py-4 text-xs" style={{ color: "var(--text-muted)" }}>
              No audit events recorded yet.
            </p>
          ) : (
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
                  <th className="py-2 pr-3 font-medium">Time (IST)</th>
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium">Action</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody>
                {filteredAudit.map((evt) => (
                  <tr
                    key={evt.id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <td className="font-mono-num py-2 pr-3 whitespace-nowrap" style={{ color: "var(--text-muted)" }}>
                      {evt.timestamp}
                    </td>
                    <td className="py-2 pr-3 capitalize" style={{ color: "var(--text-secondary)" }}>
                      {evt.category}
                    </td>
                    <td className="py-2 pr-3 font-medium" style={{ color: "var(--text-primary)" }}>
                      {evt.action}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className="font-medium capitalize"
                        style={{
                          color:
                            evt.status === "allowed"
                              ? "#34d399"
                              : evt.status === "denied"
                                ? "#f59e0b"
                                : "#f87171",
                        }}
                      >
                        {evt.status}
                      </span>
                    </td>
                    <td className="py-2" style={{ color: "var(--text-secondary)" }}>
                      {evt.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
