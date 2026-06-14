// Zod-validated environment. Fails fast at startup with a clear message — no hardcoded
// secrets or paths. Errors go to stderr so they never corrupt a stdio JSON-RPC stream.
import { z } from "zod";

const Env = z.object({
  // Path to the SQLite database file (opened read-only).
  SQLITE_PATH: z.string().min(1).default("data.db"),
  // HTTP transport only:
  PORT: z.coerce.number().int().positive().default(8080),
  BIND_HOST: z.string().default("127.0.0.1"),
  // Comma-separated Host allowlist for DNS-rebinding protection when binding to a non-localhost
  // interface (e.g. 0.0.0.0 behind a TLS proxy). Required if BIND_HOST is not localhost.
  ALLOWED_HOSTS: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(",").map((h) => h.trim()).filter(Boolean) : undefined)),
  // 32+ chars. Generate: openssl rand -hex 32
  MCP_BEARER_TOKEN: z.string().min(32, "MCP_BEARER_TOKEN must be 32+ chars (openssl rand -hex 32)").optional(),
  // Hard caps that bound cost/output regardless of the SQL sent.
  MAX_ROWS: z.coerce.number().int().positive().max(10_000).default(1_000),
  QUERY_TIMEOUT_MS: z.coerce.number().int().positive().default(5_000),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) {
  console.error(
    "Invalid environment:\n" +
      parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n"),
  );
  process.exit(1);
}

export const env = parsed.data;

/** The HTTP transport requires a bearer token; the stdio transport does not. */
export function requireBearerToken(): string {
  if (!env.MCP_BEARER_TOKEN) {
    console.error("MCP_BEARER_TOKEN is required to start the HTTP transport. Generate one with: openssl rand -hex 32");
    process.exit(1);
  }
  return env.MCP_BEARER_TOKEN;
}
