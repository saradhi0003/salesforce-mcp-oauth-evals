import { loadConfig } from "../config.js";
import {
  allowedFieldsFor,
  getObjectPolicy,
  isFieldAllowed,
} from "../policy/allowlist.js";
import { PolicyError } from "../policy/errors.js";
import { maskRecord } from "../policy/pii.js";
import { parseAndGuardSoql } from "../policy/soql.js";
import type { SalesforceClient } from "../salesforce/client.js";

export interface QueryResultPayload {
  totalSize: number;
  done: boolean;
  records: Record<string, unknown>[];
  guardedSoql: string;
}

export class ToolRuntime {
  constructor(private readonly client: SalesforceClient) {}

  async soqlQuery(soql: string): Promise<QueryResultPayload> {
    const guarded = parseAndGuardSoql(soql);
    const raw = (await this.client.query(guarded.rewritten)) as {
      totalSize: number;
      done: boolean;
      records: Record<string, unknown>[];
    };
    const policy = getObjectPolicy(guarded.objectName);
    if (!policy) {
      throw new PolicyError("OBJECT_NOT_ALLOWLISTED", "Object is not allowlisted.");
    }
    const records = raw.records.map((record) =>
      projectAndMask(policy.apiName, record, guarded.fields, policy.piiFields),
    );
    return {
      totalSize: records.length,
      done: raw.done,
      records,
      guardedSoql: guarded.rewritten,
    };
  }

  async describeObject(objectName: string): Promise<unknown> {
    const policy = getObjectPolicy(objectName);
    if (!policy) {
      throw new PolicyError(
        "OBJECT_NOT_ALLOWLISTED",
        `Object ${objectName} is not on the read allowlist.`,
      );
    }
    const raw = (await this.client.describe(policy.apiName)) as {
      name: string;
      label: string;
      fields: Array<{ name: string; label: string; type: string; nillable: boolean }>;
    };
    return {
      name: policy.apiName,
      label: raw.label,
      fields: raw.fields
        .filter((field) => isFieldAllowed(policy.apiName, field.name))
        .map((field) => ({
          ...field,
          pii: policy.piiFields.includes(field.name),
        })),
    };
  }

  async getRecord(
    objectName: string,
    id: string,
    fields?: string[],
  ): Promise<Record<string, unknown>> {
    const policy = getObjectPolicy(objectName);
    if (!policy) {
      throw new PolicyError(
        "OBJECT_NOT_ALLOWLISTED",
        `Object ${objectName} is not on the read allowlist.`,
      );
    }
    if (!/^[A-Za-z0-9]{15,18}$/.test(id)) {
      throw new PolicyError("INVALID_ID", "Record Id must be a 15- or 18-character Salesforce Id.");
    }
    const selected = fields?.length ? fields : [...allowedFieldsFor(policy.apiName)];
    for (const field of selected) {
      if (!isFieldAllowed(policy.apiName, field)) {
        throw new PolicyError(
          "FIELD_NOT_ALLOWLISTED",
          `Field ${policy.apiName}.${field} is not on the field allowlist.`,
        );
      }
    }
    const raw = (await this.client.getRecord(policy.apiName, id)) as Record<string, unknown>;
    return projectAndMask(policy.apiName, raw, selected, policy.piiFields);
  }
}

function projectAndMask(
  objectName: string,
  record: Record<string, unknown>,
  fields: readonly string[],
  piiFields: readonly string[],
): Record<string, unknown> {
  const projected: Record<string, unknown> = {
    attributes: record.attributes,
  };
  for (const field of fields) {
    projected[field] = record[field];
  }
  if (!fields.includes("Id") && record.Id) {
    projected.Id = record.Id;
  }
  return maskRecord(objectName, projected, piiFields);
}

export function defaultRuntimeLimits() {
  const config = loadConfig();
  return {
    defaultRowLimit: config.defaultRowLimit,
    maxRowLimit: config.maxRowLimit,
  };
}
