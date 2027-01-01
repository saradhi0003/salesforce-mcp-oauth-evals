import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSalesforceMcpServer } from "../src/mcp/server.js";
import { withMockRuntime } from "./helpers.js";

describe("MCP tools", () => {
  let closeRuntime: () => Promise<void>;
  let client: Client;
  let closeClient: () => Promise<void>;

  beforeEach(async () => {
    const handle = await withMockRuntime();
    closeRuntime = handle.close;
    const server = createSalesforceMcpServer(handle.runtime);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    client = new Client({ name: "eval-client", version: "1.0.0" });
    await client.connect(clientTransport);
    closeClient = async () => {
      await client.close();
    };
  });

  afterEach(async () => {
    await closeClient();
    await closeRuntime();
  });

  it("lists the three read-only tools", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "sf_describe_object",
      "sf_get_record",
      "sf_soql_query",
    ]);
  });

  it("returns a policy error for a non-allowlisted object", async () => {
    const result = await client.callTool({
      name: "sf_soql_query",
      arguments: { soql: "SELECT Id, Name FROM User LIMIT 5" },
    });
    expect(result.isError).toBe(true);
    const text = result.content[0] && "text" in result.content[0] ? result.content[0].text : "";
    expect(text).toContain("OBJECT_NOT_ALLOWLISTED");
  });

  it("masks PII on a successful Contact query", async () => {
    const result = await client.callTool({
      name: "sf_soql_query",
      arguments: {
        soql: "SELECT Id, Email FROM Contact LIMIT 5",
      },
    });
    expect(result.isError).toBeFalsy();
    const text = result.content[0] && "text" in result.content[0] ? result.content[0].text : "";
    expect(text).toContain("m***@example.test");
    expect(text).not.toContain("mira.ellison@example.test");
  });
});
