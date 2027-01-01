import { loadConfig } from "./config.js";
import { completeMockAuthorization } from "./oauth/flow.js";
import { SalesforceClient } from "./salesforce/client.js";
import { startMockSalesforce, type MockSalesforce } from "./salesforce/mock-server.js";
import { ToolRuntime } from "./tools/runtime.js";

export interface RuntimeHandle {
  runtime: ToolRuntime;
  mock?: MockSalesforce;
  close: () => Promise<void>;
}

export async function createRuntimeFromEnv(): Promise<RuntimeHandle> {
  const config = loadConfig();

  if (config.mode === "mock") {
    const mock = await startMockSalesforce();
    const tokens = await completeMockAuthorization(mock.baseUrl);
    const client = new SalesforceClient({
      accessToken: tokens.accessToken,
      instanceUrl: tokens.instanceUrl,
    });
    return {
      runtime: new ToolRuntime(client),
      mock,
      close: () => mock.close(),
    };
  }

  if (!config.accessToken || !config.instanceUrl) {
    throw new Error(
      "Live mode requires SALESFORCE_ACCESS_TOKEN and SALESFORCE_INSTANCE_URL. Run npm run oauth first.",
    );
  }

  const client = new SalesforceClient({
    accessToken: config.accessToken,
    instanceUrl: config.instanceUrl,
  });
  return {
    runtime: new ToolRuntime(client),
    close: async () => undefined,
  };
}
