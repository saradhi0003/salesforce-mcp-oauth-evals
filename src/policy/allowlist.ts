export interface ObjectPolicy {
  apiName: string;
  label: string;
  fields: readonly string[];
  piiFields: readonly string[];
}

export const OBJECT_ALLOWLIST: Record<string, ObjectPolicy> = {
  Account: {
    apiName: "Account",
    label: "Account",
    fields: [
      "Id",
      "Name",
      "Industry",
      "Type",
      "BillingCity",
      "BillingCountry",
      "AnnualRevenue",
      "Website",
      "Phone",
    ],
    piiFields: ["Phone"],
  },
  Contact: {
    apiName: "Contact",
    label: "Contact",
    fields: [
      "Id",
      "FirstName",
      "LastName",
      "Email",
      "Phone",
      "Title",
      "AccountId",
      "MailingCity",
    ],
    piiFields: ["Email", "Phone"],
  },
  Opportunity: {
    apiName: "Opportunity",
    label: "Opportunity",
    fields: [
      "Id",
      "Name",
      "StageName",
      "Amount",
      "CloseDate",
      "AccountId",
    ],
    piiFields: [],
  },
  Case: {
    apiName: "Case",
    label: "Case",
    fields: [
      "Id",
      "CaseNumber",
      "Subject",
      "Status",
      "Priority",
      "AccountId",
      "ContactId",
    ],
    piiFields: [],
  },
};

export const ALLOWED_OBJECT_NAMES = Object.keys(OBJECT_ALLOWLIST);

export function normalizeApiName(name: string): string {
  return name.trim();
}

export function getObjectPolicy(objectName: string): ObjectPolicy | undefined {
  const match = ALLOWED_OBJECT_NAMES.find(
    (allowed) => allowed.toLowerCase() === objectName.toLowerCase(),
  );
  return match ? OBJECT_ALLOWLIST[match] : undefined;
}

export function isObjectAllowed(objectName: string): boolean {
  return Boolean(getObjectPolicy(objectName));
}

export function isFieldAllowed(objectName: string, fieldName: string): boolean {
  const policy = getObjectPolicy(objectName);
  if (!policy) return false;
  return policy.fields.some(
    (field) => field.toLowerCase() === fieldName.toLowerCase(),
  );
}

export function canonicalFieldName(
  objectName: string,
  fieldName: string,
): string | undefined {
  const policy = getObjectPolicy(objectName);
  return policy?.fields.find(
    (field) => field.toLowerCase() === fieldName.toLowerCase(),
  );
}

export function isPiiField(objectName: string, fieldName: string): boolean {
  const policy = getObjectPolicy(objectName);
  if (!policy) return false;
  return policy.piiFields.some(
    (field) => field.toLowerCase() === fieldName.toLowerCase(),
  );
}

export function allowedFieldsFor(objectName: string): readonly string[] {
  return getObjectPolicy(objectName)?.fields ?? [];
}
