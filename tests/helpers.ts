import { completeMockAuthorization } from "../src/oauth/flow.js";
import { SalesforceClient } from "../src/salesforce/client.js";
import { startMockSalesforce, type MockSalesforce } from "../src/salesforce/mock-server.js";
import { ToolRuntime } from "../src/tools/runtime.js";

export async function withMockRuntime(): Promise<{
  mock: MockSalesforce;
  runtime: ToolRuntime;
  close: () => Promise<void>;
}> {
  process.env.SALESFORCE_MODE = "mock";
  const mock = await startMockSalesforce();
  const tokens = await completeMockAuthorization(mock.baseUrl);
  const client = new SalesforceClient({
    accessToken: tokens.accessToken,
    instanceUrl: tokens.instanceUrl,
  });
  return {
    mock,
    runtime: new ToolRuntime(client),
    close: () => mock.close(),
  };
}
