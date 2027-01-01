import { RECORDS, type SalesforceRecord } from "./seed.js";

export interface QueryResult {
  totalSize: number;
  done: boolean;
  records: SalesforceRecord[];
}

export function runMockQuery(soql: string): QueryResult {
  const match = soql.match(
    /^SELECT\s+(.+?)\s+FROM\s+([A-Za-z][A-Za-z0-9_]*)\b([\s\S]*)$/i,
  );
  if (!match) {
    throw new Error("Mock query engine could not parse SOQL.");
  }
  const fields = match[1].split(",").map((field) => field.trim());
  const objectName = Object.keys(RECORDS).find(
    (name) => name.toLowerCase() === match[2].toLowerCase(),
  );
  if (!objectName) {
    const error = new Error(`sObject type '${match[2]}' is not supported.`);
    (error as Error & { status: number }).status = 400;
    throw error;
  }

  let rows = [...RECORDS[objectName]];
  let tail = match[3].trim();

  let limit = rows.length;
  const limitMatch = tail.match(/\bLIMIT\s+(\d+)\s*$/i);
  if (limitMatch) {
    limit = Number.parseInt(limitMatch[1], 10);
    tail = tail.slice(0, limitMatch.index).trim();
  }

  const orderMatch = tail.match(/\bORDER\s+BY\s+(.+)$/i);
  if (orderMatch) {
    const [field, direction] = orderMatch[1].trim().split(/\s+/);
    const desc = (direction ?? "ASC").toUpperCase() === "DESC";
    rows.sort((a, b) => {
      const left = String(a[field] ?? "");
      const right = String(b[field] ?? "");
      return desc ? right.localeCompare(left) : left.localeCompare(right);
    });
    tail = tail.slice(0, orderMatch.index).trim();
  }

  if (tail) {
    const where = tail.replace(/^WHERE\s+/i, "");
    rows = rows.filter((row) => matchesWhere(row, where));
  }

  const sliced = rows.slice(0, limit).map((row) => project(row, fields));
  return { totalSize: sliced.length, done: true, records: sliced };
}

function project(row: SalesforceRecord, fields: string[]): SalesforceRecord {
  const projected: SalesforceRecord = {
    attributes: row.attributes,
    Id: row.Id,
  };
  for (const field of fields) {
    projected[field] = row[field];
  }
  return projected;
}

function matchesWhere(row: SalesforceRecord, where: string): boolean {
  const parts = where.split(/\s+AND\s+/i);
  return parts.every((part) => matchComparison(row, part.trim()));
}

function matchComparison(row: SalesforceRecord, expression: string): boolean {
  const match = expression.match(
    /^([A-Za-z][A-Za-z0-9_]*)\s*(=|!=|<=|>=|<|>|LIKE)\s*(.+)$/i,
  );
  if (!match) return false;
  const [, field, operator, rawValue] = match;
  const actual = row[field];
  const expected = parseLiteral(rawValue.trim());
  switch (operator.toUpperCase()) {
    case "=":
      return String(actual) === String(expected);
    case "!=":
      return String(actual) !== String(expected);
    case "<":
      return Number(actual) < Number(expected);
    case ">":
      return Number(actual) > Number(expected);
    case "<=":
      return Number(actual) <= Number(expected);
    case ">=":
      return Number(actual) >= Number(expected);
    case "LIKE": {
      const pattern = String(expected).replace(/%/g, ".*");
      return new RegExp(`^${pattern}$`, "i").test(String(actual ?? ""));
    }
    default:
      return false;
  }
}

function parseLiteral(raw: string): string | number | boolean | null {
  if (raw.toUpperCase() === "NULL") return null;
  if (raw.toUpperCase() === "TRUE") return true;
  if (raw.toUpperCase() === "FALSE") return false;
  if (/^'.*'$/.test(raw)) return raw.slice(1, -1);
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  return raw;
}
