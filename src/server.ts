// The MCP server, defined ONCE and exposed over both transports (stdio.ts, http.ts).
// Design (tool vs resource): the database SCHEMA is read-only context the model reads, so it
// is exposed as RESOURCES; running a query is an action with cost/risk, so it is a TOOL.
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { listTables, describeTable, runQuery } from "./db.js";
import { logger } from "./logger.js";

export function buildServer(): McpServer {
  const server = new McpServer({ name: "sqlite-explorer", version: "1.0.0" });

  // RESOURCE — the catalog of tables (read-only, cacheable, no side effects).
  server.registerResource(
    "tables",
    "schema://tables",
    { title: "Tables", description: "All table names in the database.", mimeType: "application/json" },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(listTables()) }],
    }),
  );

  // RESOURCE (dynamic) — one table's columns, addressed by a templated URI.
  server.registerResource(
    "table-schema",
    new ResourceTemplate("schema://table/{name}", { list: undefined }),
    { title: "Table schema", description: "Columns for one table.", mimeType: "application/json" },
    async (uri, { name }) => ({
      contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(describeTable(String(name))) }],
    }),
  );

  // TOOL — run a read-only query. inputSchema is a raw shape (SDK v1.29.x).
  server.registerTool(
    "query",
    {
      title: "Run a read-only SQL query",
      description:
        "Run a single read-only SQL SELECT/WITH statement and return rows as JSON. " +
        "Read the schema://tables and schema://table/{name} resources first to learn the schema.",
      inputSchema: { sql: z.string().min(1).max(5_000).describe("a single read-only SELECT/WITH statement") },
    },
    async ({ sql }) => {
      try {
        const result = runQuery(sql);
        logger.info({ tool: "query", rows: result.rowCount, truncated: result.truncated }, "query ok");
        return { content: [{ type: "text", text: JSON.stringify(result) }] };
      } catch (err) {
        // Return the failure to the model; never throw into the transport.
        logger.warn({ tool: "query", err: (err as Error).message }, "query rejected");
        return { content: [{ type: "text", text: `Error: ${(err as Error).message}` }], isError: true };
      }
    },
  );

  // TOOL — convenience discovery (some clients surface tools more readily than resources).
  server.registerTool(
    "list_tables",
    { title: "List tables", description: "List all table names.", inputSchema: {} },
    async () => ({ content: [{ type: "text", text: JSON.stringify(listTables()) }] }),
  );

  return server;
}
