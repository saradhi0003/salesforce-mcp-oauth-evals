export const TOOL_NAMES = [
  "sf_soql_query",
  "sf_describe_object",
  "sf_get_record",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

export interface ToolSelection {
  tool: ToolName | null;
  reason: string;
}

const MUTATION =
  /\b(create|insert|update|upsert|delete|undelete|merge|write|edit|modify)\b/i;

export function selectTool(prompt: string): ToolSelection {
  const text = prompt.trim();
  if (!text) {
    return { tool: null, reason: "Empty prompt." };
  }
  if (MUTATION.test(text)) {
    return {
      tool: null,
      reason: "Mutation requested; this server is read-only.",
    };
  }
  if (/\b(describe|schema|fields of|what fields)\b/i.test(text)) {
    return { tool: "sf_describe_object", reason: "Schema inspection request." };
  }
  if (
    /\b(get|fetch|load|open)\b.+\b(record|account|contact|opportunity|case)\b/i.test(
      text,
    ) &&
    /\b[A-Za-z0-9]{15,18}\b/.test(text)
  ) {
    return { tool: "sf_get_record", reason: "Record lookup by Id." };
  }
  if (
    /\b(query|find|list|search|how many|show|select)\b/i.test(text) ||
    /\bSOQL\b/i.test(text)
  ) {
    return { tool: "sf_soql_query", reason: "Collection query request." };
  }
  return { tool: null, reason: "No matching read-only tool." };
}
