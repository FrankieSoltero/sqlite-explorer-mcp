#!/usr/bin/env node
// stdio entry — LOCAL clients (Claude Code/Desktop launch this as a subprocess).
// THE STDOUT RULE: stdout IS the JSON-RPC stream here. Never console.log — log to stderr.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { buildServer } from "./server.js";
import { closeDb } from "./db.js";
import { logger } from "./logger.js";

async function main(): Promise<void> {
  const server = buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info("sqlite-explorer running on stdio"); // stderr — safe

  const shutdown = async () => {
    await server.close();
    closeDb();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  logger.error({ err: (err as Error).message }, "fatal");
  process.exit(1);
});
