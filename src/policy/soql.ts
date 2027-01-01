import { loadConfig } from "../config.js";
import {
  canonicalFieldName,
  getObjectPolicy,
  isFieldAllowed,
} from "./allowlist.js";
import { PolicyError } from "./errors.js";

export interface ParsedSoql {
  objectName: string;
  fields: string[];
  whereClause?: string;
  orderBy?: string;
  limit: number;
  rewritten: string;
}

const FORBIDDEN =
  /\b(INSERT|UPDATE|DELETE|UPSERT|MERGE|UNDELETE|CREATE|DROP|ALTER|TRUNCATE|GRANT|REVOKE|WITH\s+SECURITY_ENFORCED)\b/i;

const IDENT = /^[A-Za-z][A-Za-z0-9_]*$/;

export function parseAndGuardSoql(soql: string): ParsedSoql {
  const config = loadConfig();
  const raw = soql.trim();
  if (!raw) {
    throw new PolicyError("EMPTY_QUERY", "SOQL query is empty.");
  }
  if (raw.includes(";") || raw.includes("--") || raw.includes("/*") || raw.includes("*/")) {
    throw new PolicyError(
      "UNSAFE_QUERY",
      "SOQL comments and statement separators are not allowed.",
    );
  }
  if (FORBIDDEN.test(raw)) {
    throw new PolicyError("READ_ONLY", "Only SELECT queries are allowed.");
  }
  if (!/^SELECT\s+/i.test(raw)) {
    throw new PolicyError("READ_ONLY", "Only SELECT queries are allowed.");
  }
  if (/\(\s*SELECT\s+/i.test(raw)) {
    throw new PolicyError(
      "SUBQUERY_REFUSED",
      "Subqueries are not allowed on this server.",
    );
  }
  if (/\bFIELDS\s*\(/i.test(raw) || /\bTYPEOF\b/i.test(raw) || /\bSELECT\s+\*/i.test(raw)) {
    throw new PolicyError(
      "WILDCARD_REFUSED",
      "SELECT *, FIELDS(), and TYPEOF are not allowed. Name allowlisted fields explicitly.",
    );
  }

  const fromMatch = raw.match(
    /^SELECT\s+(.+?)\s+FROM\s+([A-Za-z][A-Za-z0-9_]*)\b([\s\S]*)$/i,
  );
  if (!fromMatch) {
    throw new PolicyError("PARSE_ERROR", "Could not parse SOQL SELECT/FROM clause.");
  }

  const fieldList = fromMatch[1].split(",").map((part) => part.trim()).filter(Boolean);
  const objectName = fromMatch[2];
  const tail = fromMatch[3].trim();

  const policy = getObjectPolicy(objectName);
  if (!policy) {
    throw new PolicyError(
      "OBJECT_NOT_ALLOWLISTED",
      `Object ${objectName} is not on the read allowlist.`,
    );
  }

  if (fieldList.length === 0) {
    throw new PolicyError("PARSE_ERROR", "SELECT must name at least one field.");
  }

  const fields: string[] = [];
  for (const field of fieldList) {
    if (field.includes(".")) {
      throw new PolicyError(
        "RELATIONSHIP_REFUSED",
        "Relationship fields are not enabled. Query a single allowlisted object.",
      );
    }
    if (!IDENT.test(field)) {
      throw new PolicyError("PARSE_ERROR", `Invalid field token: ${field}`);
    }
    if (!isFieldAllowed(policy.apiName, field)) {
      throw new PolicyError(
        "FIELD_NOT_ALLOWLISTED",
        `Field ${policy.apiName}.${field} is not on the field allowlist.`,
      );
    }
    fields.push(canonicalFieldName(policy.apiName, field) ?? field);
  }

  let remainder = tail;
  let limit: number | undefined;
  const limitMatch = remainder.match(/\bLIMIT\s+(\d+)\s*$/i);
  if (limitMatch) {
    limit = Number.parseInt(limitMatch[1], 10);
    remainder = remainder.slice(0, limitMatch.index).trim();
  }

  let orderBy: string | undefined;
  const orderMatch = remainder.match(/\bORDER\s+BY\s+(.+)$/i);
  if (orderMatch) {
    orderBy = orderMatch[1].trim();
    remainder = remainder.slice(0, orderMatch.index).trim();
    assertClauseFields(policy.apiName, orderBy.replace(/\b(ASC|DESC|NULLS\s+(FIRST|LAST))\b/gi, " "));
  }

  let whereClause: string | undefined;
  if (remainder) {
    if (!/^WHERE\s+/i.test(remainder)) {
      throw new PolicyError(
        "PARSE_ERROR",
        "Only WHERE, ORDER BY, and LIMIT clauses are supported after FROM.",
      );
    }
    whereClause = remainder.replace(/^WHERE\s+/i, "").trim();
    const whereWithoutLiterals = stripStringLiterals(whereClause);
    if (/\bOR\b/i.test(whereWithoutLiterals) || /[()]/.test(whereWithoutLiterals)) {
      throw new PolicyError(
        "WHERE_REFUSED",
        "WHERE supports AND-combined comparisons only.",
      );
    }
    assertClauseFields(policy.apiName, whereWithoutLiterals);
  }

  if (limit == null) {
    limit = config.defaultRowLimit;
  }
  if (limit > config.maxRowLimit) {
    throw new PolicyError(
      "ROW_LIMIT",
      `LIMIT ${limit} exceeds the maximum of ${config.maxRowLimit} rows.`,
    );
  }
  if (limit <= 0) {
    throw new PolicyError("ROW_LIMIT", "LIMIT must be a positive integer.");
  }

  const rewritten = [
    `SELECT ${fields.join(", ")} FROM ${policy.apiName}`,
    whereClause ? `WHERE ${whereClause}` : "",
    orderBy ? `ORDER BY ${orderBy}` : "",
    `LIMIT ${limit}`,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    objectName: policy.apiName,
    fields,
    whereClause,
    orderBy,
    limit,
    rewritten,
  };
}

function stripStringLiterals(clause: string): string {
  return clause.replace(/'(?:\\'|[^'])*'/g, " ");
}

function assertClauseFields(objectName: string, clause: string): void {
  const tokens = clause.match(/[A-Za-z][A-Za-z0-9_]*/g) ?? [];
  const skip = new Set([
    "AND",
    "LIKE",
    "IN",
    "NOT",
    "NULL",
    "TRUE",
    "FALSE",
    "ASC",
    "DESC",
    "NULLS",
    "FIRST",
    "LAST",
  ]);
  for (const token of tokens) {
    if (skip.has(token.toUpperCase())) continue;
    if (!isFieldAllowed(objectName, token) && !IDENT.test(token)) {
      throw new PolicyError("PARSE_ERROR", `Invalid token ${token}`);
    }
    if (!isFieldAllowed(objectName, token)) {
      throw new PolicyError(
        "FIELD_NOT_ALLOWLISTED",
        `Field ${objectName}.${token} is not on the field allowlist.`,
      );
    }
  }
}
