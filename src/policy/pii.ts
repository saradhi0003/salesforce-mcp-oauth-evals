const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export function maskEmail(value: string): string {
  const at = value.indexOf("@");
  if (at <= 0) return "[masked-email]";
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  const visible = local.slice(0, 1);
  return `${visible}***@${domain}`;
}

export function maskPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 2) return "[masked-phone]";
  return `***-***-${digits.slice(-2)}`;
}

export function maskPiiValue(fieldName: string, value: unknown): unknown {
  if (value == null) return value;
  const text = String(value);
  const lower = fieldName.toLowerCase();
  if (lower.includes("email")) return maskEmail(text);
  if (lower.includes("phone") || lower.includes("mobile") || lower.includes("fax")) {
    return maskPhone(text);
  }
  return text.replace(EMAIL_PATTERN, (match) => maskEmail(match));
}

export function maskRecord(
  objectName: string,
  record: Record<string, unknown>,
  piiFields: readonly string[],
): Record<string, unknown> {
  const masked: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (key === "attributes") {
      masked[key] = value;
      continue;
    }
    const isPii = piiFields.some((field) => field.toLowerCase() === key.toLowerCase());
    masked[key] = isPii ? maskPiiValue(key, value) : maskLoosePii(value);
  }
  void objectName;
  return masked;
}

function maskLoosePii(value: unknown): unknown {
  if (typeof value !== "string") return value;
  return value.replace(EMAIL_PATTERN, (match) => maskEmail(match));
}

export function containsUnmaskedEmail(value: unknown, originalEmail: string): boolean {
  return JSON.stringify(value).includes(originalEmail);
}
