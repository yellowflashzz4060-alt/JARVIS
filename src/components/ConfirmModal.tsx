import { ShieldAlert } from "lucide-react";
import type { ConfirmRequest } from "../types";

interface ConfirmModalProps {
  request: ConfirmRequest | null;
  onApprove: () => void;
  onDeny: () => void;
}

export function ConfirmModal({ request, onApprove, onDeny }: ConfirmModalProps) {
  if (!request) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="panel w-full max-w-md rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
          >
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p
              className="text-xs font-medium tracking-wider uppercase"
              style={{ color: "var(--accent)" }}
            >
              Approval required · {request.category}
            </p>
            <h2
              id="confirm-modal-title"
              className="font-display mt-1 text-lg font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              {request.title}
            </h2>
          </div>
        </div>

        <p
          className="mt-4 rounded-xl p-3.5 text-sm leading-relaxed whitespace-pre-wrap"
          style={{
            backgroundColor: "var(--bg-input)",
            border: "1px solid var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          {request.summary}
        </p>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onDeny}
            className="cursor-pointer rounded-xl px-4 py-2 text-sm font-medium whitespace-nowrap transition hover:opacity-90"
            style={{
              backgroundColor: "var(--bg-input)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            Deny
          </button>
          <button
            type="button"
            onClick={onApprove}
            className="cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap text-slate-950 transition hover:brightness-110"
            style={{ backgroundColor: "var(--accent)" }}
          >
            {request.actionLabel || "Approve"}
          </button>
        </div>
      </div>
    </div>
  );
}
