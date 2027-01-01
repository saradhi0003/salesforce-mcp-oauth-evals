import { loadConfig } from "../config.js";

export interface SalesforceSession {
  accessToken: string;
  instanceUrl: string;
}

export class SalesforceClient {
  constructor(private readonly session: SalesforceSession) {}

  async query(soql: string): Promise<unknown> {
    const config = loadConfig();
    const url = `${this.session.instanceUrl}/services/data/${config.apiVersion}/query?q=${encodeURIComponent(soql)}`;
    return this.get(url);
  }

  async describe(objectName: string): Promise<unknown> {
    const config = loadConfig();
    const url = `${this.session.instanceUrl}/services/data/${config.apiVersion}/sobjects/${encodeURIComponent(objectName)}/describe`;
    return this.get(url);
  }

  async getRecord(objectName: string, id: string): Promise<unknown> {
    const config = loadConfig();
    const url = `${this.session.instanceUrl}/services/data/${config.apiVersion}/sobjects/${encodeURIComponent(objectName)}/${encodeURIComponent(id)}`;
    return this.get(url);
  }

  private async get(url: string): Promise<unknown> {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.session.accessToken}`,
        Accept: "application/json",
      },
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(`Salesforce API error ${response.status}: ${JSON.stringify(payload)}`);
    }
    return payload;
  }
}
