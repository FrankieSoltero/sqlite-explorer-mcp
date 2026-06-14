// Unit + in-memory integration tests. Requires a seeded DB: `npm run seed` first (CI does this).
// The integration test connects a real MCP Client over an in-memory transport — it proves
// registration + wire shapes, not just the helper functions.
import { describe, it, expect, afterAll } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildServer } from "./server.js";
import { runQuery, listTables, describeTable, closeDb } from "./db.js";

afterAll(() => closeDb());

describe("db layer (read-only boundary + gates)", () => {
  it("lists the seeded tables", () => {
    expect(listTables()).toEqual(["customers", "orders"]);
  });

  it("describes a table's columns", () => {
    expect(describeTable("customers").map((c) => c.name)).toContain("name");
  });

  it("runs a valid SELECT and caps rows", () => {
    const r = runQuery("SELECT id, name FROM customers ORDER BY id");
    expect(r.columns).toEqual(["id", "name"]);
    expect(r.rowCount).toBe(3);
    expect(r.truncated).toBe(false);
  });

  it.each([
    ["DELETE FROM customers", /read-only/i],
    ["DROP TABLE customers", /read-only/i],
    ["UPDATE customers SET name='x'", /read-only/i],
    ["SELECT 1; DELETE FROM customers", /single statement/i],
    ["PRAGMA writable_schema = ON", /read-only/i],
  ])("rejects non-read statement: %s", (sql, pattern) => {
    expect(() => runQuery(sql)).toThrow(pattern);
  });

  it("rejects an unknown table in describeTable", () => {
    expect(() => describeTable("no_such_table")).toThrow(/unknown table/i);
  });
});

describe("MCP server (in-memory integration)", () => {
  async function connect() {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test", version: "1.0.0" });
    const server = buildServer();
    await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);
    return { client, server };
  }

  it("exposes the query + list_tables tools and the schema resources", async () => {
    const { client, server } = await connect();
    const tools = (await client.listTools()).tools.map((t) => t.name);
    expect(tools).toEqual(expect.arrayContaining(["query", "list_tables"]));
    const resources = (await client.listResources()).resources.map((r) => r.uri);
    expect(resources).toContain("schema://tables");
    await server.close();
  });

  it("query tool returns rows for a valid SELECT", async () => {
    const { client, server } = await connect();
    const res = await client.callTool({ name: "query", arguments: { sql: "SELECT count(*) AS n FROM orders" } });
    expect(res.isError).toBeFalsy();
    const payload = JSON.parse((res.content as { text: string }[])[0]!.text);
    expect(payload.rows[0][0]).toBe(4);
    await server.close();
  });

  it("query tool returns isError (not a throw) for a write", async () => {
    const { client, server } = await connect();
    const res = await client.callTool({ name: "query", arguments: { sql: "DELETE FROM customers" } });
    expect(res.isError).toBe(true);
    await server.close();
  });

  it("reads the schema://tables resource", async () => {
    const { client, server } = await connect();
    const res = await client.readResource({ uri: "schema://tables" });
    expect(JSON.parse(res.contents[0]!.text as string)).toEqual(["customers", "orders"]);
    await server.close();
  });
});
