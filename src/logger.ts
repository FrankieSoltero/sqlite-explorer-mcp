// Structured logger that writes JSON lines to STDERR. stderr is safe on both transports;
// stdout is the stdio JSON-RPC channel and must stay clean. Never log full result rows —
// they may contain PII; log counts and timings instead.
import { env } from "./env.js";

type Fields = Record<string, unknown>;
const levels = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof levels;

const threshold = levels[env.LOG_LEVEL];

function emit(level: Level, a: Fields | string, b?: string): void {
  if (levels[level] < threshold) return;
  const msg = typeof a === "string" ? a : b ?? "";
  const fields = typeof a === "string" ? {} : a;
  process.stderr.write(JSON.stringify({ level, msg, ...fields, t: new Date().toISOString() }) + "\n");
}

export const logger = {
  debug: (a: Fields | string, b?: string) => emit("debug", a, b),
  info: (a: Fields | string, b?: string) => emit("info", a, b),
  warn: (a: Fields | string, b?: string) => emit("warn", a, b),
  error: (a: Fields | string, b?: string) => emit("error", a, b),
};
