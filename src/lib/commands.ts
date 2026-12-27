import type { ClockFormat } from "../types";

export function formatIstClock(date: Date, clockFormat: ClockFormat): {
  time: string;
  date: string;
  day: string;
  month: string;
} {
  const time = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: clockFormat === "12h",
  }).format(date);

  const dateStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);

  const day = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
  }).format(date);

  const month = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "long",
  }).format(date);

  return { time: `${time} IST`, date: dateStr, day, month };
}

export function detectVoiceIntent(input: string): {
  wantsVoiceReply: boolean;
  isRepeat: boolean;
  isReadAloud: boolean;
} {
  const lower = input.toLowerCase();
  const wantsVoiceReply =
    /\b(in voice|with voice|speak it|say it out loud|voice reply|answer in audio)\b/.test(lower);
  const isRepeat =
    /\b(repeat that|say that again|repeat last|read that again|what did you say)\b/.test(lower);
  const isReadAloud =
    /\b(read aloud|read this aloud|read the last message)\b/.test(lower);
  return { wantsVoiceReply, isRepeat, isReadAloud };
}

export function detectIstQuestion(input: string, clockFormat: ClockFormat): string | null {
  const lower = input.toLowerCase().trim();
  const now = formatIstClock(new Date(), clockFormat);

  if (lower === "/time" || /^(what('s| is) the time|current time|time now|time in ist)\??$/.test(lower)) {
    return `The current time is ${now.time}.`;
  }
  if (lower === "/date" || /^(what('s| is) the date|today'?s date|current date)\??$/.test(lower)) {
    return `Today's date is ${now.date}.`;
  }
  if (lower === "/day" || /^(what day is it|what day is today|today'?s day)\??$/.test(lower)) {
    return `Today is ${now.day}.`;
  }
  if (lower === "/month" || /^(what month is it|current month)\??$/.test(lower)) {
    return `The current month is ${now.month}.`;
  }
  return null;
}

// Safe recursive-descent arithmetic evaluator (no eval / Function)
export function evaluateSafeMath(expr: string): number | null {
  const cleaned = expr.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/");
  if (!cleaned || cleaned.length > 100 || !/^[0-9+\-*/().%^]+$/.test(cleaned)) {
    return null;
  }

  let pos = 0;

  const peek = () => cleaned[pos];
  const consume = () => cleaned[pos++];

  function parseExpression(): number {
    let left = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const right = parsePower();
      if (op === "*") left *= right;
      else if (op === "/") {
        if (right === 0) throw new Error("Cannot divide by zero.");
        left /= right;
      } else {
        if (right === 0) throw new Error("Cannot take modulo by zero.");
        left %= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek() === "^") {
      consume();
      const exp = parsePower();
      if (Math.abs(exp) > 1000) throw new Error("Exponent out of safe range.");
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === "+") {
      consume();
      return parseUnary();
    }
    if (peek() === "-") {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === "(") {
      consume();
      const value = parseExpression();
      if (consume() !== ")") throw new Error("Unmatched parenthesis.");
      return value;
    }
    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) pos++;
    if (start === pos) throw new Error("Invalid number.");
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error("Number is not finite.");
    return num;
  }

  const result = parseExpression();
  if (pos !== cleaned.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

export type ParsedSlashCommand =
  | { type: "create-note"; title: string; content: string }
  | { type: "read-note"; title: string }
  | { type: "briefing" }
  | { type: "remember"; text: string; tier: "short" | "long" }
  | { type: "recall-memory" }
  | { type: "summarize-file"; path: string }
  | { type: "clear" }
  | { type: "clock"; field: "time" | "date" | "day" | "month" }
  | { type: "help" }
  | { type: "none" };

export function parseSlashCommand(input: string): ParsedSlashCommand {
  const trimmed = input.trim();
  if (!trimmed.startsWith("/")) return { type: "none" };

  if (trimmed === "/briefing") return { type: "briefing" };
  if (trimmed === "/recall-memory") return { type: "recall-memory" };
  if (trimmed === "/clear") return { type: "clear" };
  if (trimmed === "/help") return { type: "help" };
  if (trimmed === "/time") return { type: "clock", field: "time" };
  if (trimmed === "/date") return { type: "clock", field: "date" };
  if (trimmed === "/day") return { type: "clock", field: "day" };
  if (trimmed === "/month") return { type: "clock", field: "month" };

  if (trimmed.startsWith("/create-note ")) {
    const rest = trimmed.slice("/create-note ".length);
    const sepIndex = rest.indexOf("|");
    if (sepIndex === -1) {
      return { type: "create-note", title: rest.trim() || "Untitled Note", content: "" };
    }
    return {
      type: "create-note",
      title: rest.slice(0, sepIndex).trim() || "Untitled Note",
      content: rest.slice(sepIndex + 1).trim(),
    };
  }

  if (trimmed.startsWith("/read-note ")) {
    return { type: "read-note", title: trimmed.slice("/read-note ".length).trim() };
  }

  if (trimmed.startsWith("/remember-long ")) {
    return { type: "remember", text: trimmed.slice("/remember-long ".length).trim(), tier: "long" };
  }

  if (trimmed.startsWith("/remember ")) {
    return { type: "remember", text: trimmed.slice("/remember ".length).trim(), tier: "short" };
  }

  if (trimmed.startsWith("/summarize-file ")) {
    return { type: "summarize-file", path: trimmed.slice("/summarize-file ".length).trim() };
  }

  return { type: "none" };
}
