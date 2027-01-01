import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { isPolicyError } from "../policy/errors.js";
import { ToolRuntime } from "../tools/runtime.js";

export function createSalesforceMcpServer(runtime: ToolRuntime): McpServer {
  const server = new McpServer({
    name: "salesforce-mcp-oauth-evals",
    version: "1.0.0",
  });

  server.registerTool(
    "sf_soql_query",
    {
      description:
        "Run a read-only SOQL SELECT against an allowlisted Salesforce object. Fields must be allowlisted. Results are row-limited and PII is masked.",
      inputSchema: z.object({
        soql: z.string().describe("A single SELECT statement. Example: SELECT Id, Name FROM Account LIMIT 10"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ soql }) => wrap(() => runtime.soqlQuery(soql)),
  );

  server.registerTool(
    "sf_describe_object",
    {
      description:
        "Describe an allowlisted Salesforce object. Non-allowlisted fields are omitted from the response.",
      inputSchema: z.object({
        objectName: z.string().describe("Salesforce object API name, for example Contact"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ objectName }) => wrap(() => runtime.describeObject(objectName)),
  );

  server.registerTool(
    "sf_get_record",
    {
      description:
        "Fetch one record from an allowlisted object by Id. Optional fields must be allowlisted. PII is masked.",
      inputSchema: z.object({
        objectName: z.string(),
        id: z.string(),
        fields: z.array(z.string()).optional(),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    async ({ objectName, id, fields }) =>
      wrap(() => runtime.getRecord(objectName, id, fields)),
  );

  return server;
}

async function wrap(fn: () => Promise<unknown>) {
  try {
    const result = await fn();
    return {
      content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    };
  } catch (error) {
    const message = isPolicyError(error)
      ? `${error.code}: ${error.message}`
      : error instanceof Error
        ? error.message
        : "Unknown error";
    return {
      content: [{ type: "text" as const, text: message }],
      isError: true,
    };
  }
}
