import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createSalesforceMcpServer } from "./mcp/server.js";
import { createRuntimeFromEnv } from "./session.js";

const handle = await createRuntimeFromEnv();

void serveStdio(() => createSalesforceMcpServer(handle.runtime));
console.error("salesforce-mcp-oauth-evals MCP server running on stdio");

const shutdown = async () => {
  await handle.close();
  process.exit(0);
};

process.on("SIGINT", () => {
  void shutdown();
});
process.on("SIGTERM", () => {
  void shutdown();
});
