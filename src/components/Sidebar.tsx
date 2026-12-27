import {
  Activity,
  AudioLines,
  Home,
  Settings,
  Zap,
} from "lucide-react";
import type { AssistantState, NavTab } from "../types";
import { ReactorCore } from "./ReactorCore";

interface SidebarProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  assistantState: AssistantState;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof Home;
}> = [
  { id: "core", label: "Core", icon: Home },
  { id: "voice", label: "Voice", icon: AudioLines },
  { id: "actions", label: "Actions", icon: Zap },
  { id: "system", label: "System", icon: Activity },
];

export function Sidebar({ activeTab, onSelect, assistantState }: SidebarProps) {
  return (
    <aside
      className="flex w-20 shrink-0 flex-col items-center justify-between border-r py-4 md:w-24"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-subtle)",
      }}
      aria-label="Primary navigation"
    >
      <div className="flex w-full flex-col items-center gap-5">
        {/* Clean brand mark — never overlaps wordmark */}
        <button
          type="button"
          onClick={() => onSelect("core")}
          title="JARVIS Home"
          className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl border transition hover:brightness-110"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--accent-border)",
          }}
        >
          <ReactorCore state={assistantState} size="sm" />
        </button>

        <nav className="flex w-full flex-col items-center gap-2 px-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2.5 text-center transition"
                style={{
                  backgroundColor: active ? "var(--accent-soft)" : "transparent",
                  borderColor: active ? "var(--accent-border)" : "transparent",
                  color: active ? "var(--accent)" : "var(--text-muted)",
                }}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="text-[11px] font-semibold tracking-wide whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="w-full px-2">
        <button
          type="button"
          onClick={() => onSelect("config")}
          className="flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2.5 transition"
          style={{
            backgroundColor: activeTab === "config" ? "var(--accent-soft)" : "transparent",
            borderColor: activeTab === "config" ? "var(--accent-border)" : "transparent",
            color: activeTab === "config" ? "var(--accent)" : "var(--text-muted)",
          }}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span className="text-[11px] font-semibold tracking-wide whitespace-nowrap">
            Config
          </span>
        </button>
      </div>
    </aside>
  );
}
