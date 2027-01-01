import { startMockSalesforce } from "./mock-server.js";

const mock = await startMockSalesforce(8788);
console.error(`Mock Salesforce listening on ${mock.baseUrl}`);
