import type { AssistantState } from "../types";

interface ReactorCoreProps {
  state: AssistantState;
  size?: "sm" | "md" | "lg";
  audioLevel?: number;
}

const STATE_PALETTE: Record<
  AssistantState,
  { core: string; ring: string; glow: string; orbit: string }
> = {
  ready: {
    core: "#38d9f5",
    ring: "#0ea5e9",
    glow: "rgba(56, 217, 245, 0.28)",
    orbit: "#7dd3fc",
  },
  listening: {
    core: "#34d399",
    ring: "#10b981",
    glow: "rgba(52, 211, 153, 0.36)",
    orbit: "#6ee7b7",
  },
  thinking: {
    core: "#f59e0b",
    ring: "#d97706",
    glow: "rgba(245, 158, 11, 0.34)",
    orbit: "#fcd34d",
  },
  speaking: {
    core: "#38bdf8",
    ring: "#6366f1",
    glow: "rgba(99, 102, 241, 0.38)",
    orbit: "#a5b4fc",
  },
  error: {
    core: "#f87171",
    ring: "#dc2626",
    glow: "rgba(248, 113, 113, 0.32)",
    orbit: "#fca5a5",
  },
};

const SIZE_MAP = {
  sm: 34,
  md: 112,
  lg: 156,
};

export function ReactorCore({ state, size = "lg", audioLevel = 0 }: ReactorCoreProps) {
  const px = SIZE_MAP[size];
  const colors = STATE_PALETTE[state];
  const scaleBoost = 1 + Math.min(0.14, audioLevel * 0.14);
  const spinClassOuter =
    state === "thinking" || state === "speaking" ? "reactor-spin-fast" : "reactor-spin-slow";

  return (
    <div
      className="relative flex shrink-0 items-center justify-center select-none"
      style={{ width: px, height: px }}
      aria-label={`Assistant core status: ${state}`}
    >
      <div
        className="pointer-events-none absolute inset-0 rounded-full transition-all duration-300"
        style={{
          background: `radial-gradient(circle, ${colors.glow} 0%, transparent 70%)`,
          transform: `scale(${scaleBoost})`,
        }}
      />
      <svg
        viewBox="0 0 180 180"
        width={px}
        height={px}
        className="relative z-10 overflow-visible"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`core-grad-${size}`} cx="40%" cy="38%" r="60%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="35%" stopColor={colors.core} stopOpacity="0.92" />
            <stop offset="100%" stopColor={colors.ring} stopOpacity="0.55" />
          </radialGradient>
        </defs>

        {/* Outer technical frame ring */}
        <circle
          cx="90"
          cy="90"
          r="80"
          fill="none"
          stroke={colors.ring}
          strokeOpacity="0.28"
          strokeWidth="1.25"
        />

        {/* Rotating segmented outer arc */}
        <g className={spinClassOuter}>
          <circle
            cx="90"
            cy="90"
            r="72"
            fill="none"
            stroke={colors.orbit}
            strokeOpacity="0.65"
            strokeWidth="2"
            strokeDasharray="28 16 8 18"
            strokeLinecap="round"
          />
        </g>

        {/* Counter-rotating inner precision ring */}
        <g className="reactor-spin-mid">
          <circle
            cx="90"
            cy="90"
            r="56"
            fill="none"
            stroke={colors.core}
            strokeOpacity="0.55"
            strokeWidth="1.5"
            strokeDasharray="10 10"
          />
          <circle cx="90" cy="34" r="3" fill={colors.orbit} />
          <circle cx="90" cy="146" r="2.2" fill={colors.core} />
        </g>

        {/* Clean tilted orbital ellipses */}
        <ellipse
          cx="90"
          cy="90"
          rx="66"
          ry="24"
          fill="none"
          stroke={colors.orbit}
          strokeOpacity="0.34"
          strokeWidth="1.15"
          transform="rotate(-24 90 90)"
        />
        <ellipse
          cx="90"
          cy="90"
          rx="62"
          ry="22"
          fill="none"
          stroke={colors.core}
          strokeOpacity="0.28"
          strokeWidth="1.1"
          transform="rotate(30 90 90)"
        />

        {/* Center glowing sphere */}
        <g className={state === "ready" ? "" : "reactor-pulse"}>
          <circle
            cx="90"
            cy="90"
            r={24 + Math.min(8, audioLevel * 9)}
            fill={colors.ring}
            fillOpacity="0.2"
          />
          <circle
            cx="90"
            cy="90"
            r={17 + Math.min(5, audioLevel * 5)}
            fill={`url(#core-grad-${size})`}
          />
        </g>
      </svg>
    </div>
  );
}
