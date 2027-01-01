export interface SalesforceRecord {
  attributes: { type: string; url: string };
  [field: string]: unknown;
}

export interface FieldDescribe {
  name: string;
  label: string;
  type: string;
  nillable: boolean;
}

export interface ObjectDescribe {
  name: string;
  label: string;
  fields: FieldDescribe[];
}

const API = "/services/data/v59.0";

function rec(
  type: string,
  id: string,
  fields: Record<string, unknown>,
): SalesforceRecord {
  return {
    attributes: { type, url: `${API}/sobjects/${type}/${id}` },
    Id: id,
    ...fields,
  };
}

export const SYNTHETIC_ORG = {
  name: "Northline Botanicals",
  description:
    "Fictional wholesale botanicals company used only as synthetic CRM data.",
};

export const RECORDS: Record<string, SalesforceRecord[]> = {
  Account: [
    rec("Account", "001SYNTH0000001AAA", {
      Name: "Northline Botanicals",
      Industry: "Wholesale",
      Type: "Customer",
      BillingCity: "Portland",
      BillingCountry: "US",
      AnnualRevenue: 4200000,
      Website: "https://northline.example.test",
      Phone: "ACCT-PHONE-01",
      OwnerAlias: "hidden-owner",
    }),
    rec("Account", "001SYNTH0000002AAA", {
      Name: "Cedar & Quill Apothecary",
      Industry: "Retail",
      Type: "Customer",
      BillingCity: "Burlington",
      BillingCountry: "US",
      AnnualRevenue: 860000,
      Website: "https://cedar-quill.example.test",
      Phone: "ACCT-PHONE-02",
      OwnerAlias: "hidden-owner",
    }),
    rec("Account", "001SYNTH0000003AAA", {
      Name: "Harbor Lamp Supply",
      Industry: "Manufacturing",
      Type: "Prospect",
      BillingCity: "Duluth",
      BillingCountry: "US",
      AnnualRevenue: 1500000,
      Website: "https://harbor-lamp.example.test",
      Phone: "ACCT-PHONE-03",
      OwnerAlias: "hidden-owner",
    }),
  ],
  Contact: [
    rec("Contact", "003SYNTH0000001AAA", {
      FirstName: "Mira",
      LastName: "Ellison",
      Email: "mira.ellison@example.test",
      Phone: "CONTACT-PHONE-01",
      Title: "Buyer",
      AccountId: "001SYNTH0000001AAA",
      MailingCity: "Portland",
      Birthdate: "1991-04-12",
      MailingStreet: "100 Example Lane",
    }),
    rec("Contact", "003SYNTH0000002AAA", {
      FirstName: "Jonah",
      LastName: "Peck",
      Email: "jonah.peck@example.test",
      Phone: "CONTACT-PHONE-02",
      Title: "Owner",
      AccountId: "001SYNTH0000002AAA",
      MailingCity: "Burlington",
      Birthdate: "1984-11-02",
      MailingStreet: "22 Sample Road",
    }),
    rec("Contact", "003SYNTH0000003AAA", {
      FirstName: "Priya",
      LastName: "Sen",
      Email: "priya.sen@example.test",
      Phone: "CONTACT-PHONE-03",
      Title: "Procurement Lead",
      AccountId: "001SYNTH0000003AAA",
      MailingCity: "Duluth",
      Birthdate: "1988-07-19",
      MailingStreet: "8 Placeholder Ave",
    }),
  ],
  Opportunity: [
    rec("Opportunity", "006SYNTH0000001AAA", {
      Name: "Northline spring botanicals restock",
      StageName: "Proposal",
      Amount: 48000,
      CloseDate: "2027-03-15",
      AccountId: "001SYNTH0000001AAA",
    }),
    rec("Opportunity", "006SYNTH0000002AAA", {
      Name: "Cedar tasting room fixtures",
      StageName: "Closed Won",
      Amount: 12500,
      CloseDate: "2026-11-02",
      AccountId: "001SYNTH0000002AAA",
    }),
    rec("Opportunity", "006SYNTH0000003AAA", {
      Name: "Harbor Lamp wholesale pilot",
      StageName: "Qualification",
      Amount: 22000,
      CloseDate: "2027-05-01",
      AccountId: "001SYNTH0000003AAA",
    }),
  ],
  Case: [
    rec("Case", "500SYNTH0000001AAA", {
      CaseNumber: "00001001",
      Subject: "Damaged tin shipment",
      Status: "Working",
      Priority: "High",
      AccountId: "001SYNTH0000001AAA",
      ContactId: "003SYNTH0000001AAA",
      InternalNotes: "do-not-expose",
    }),
    rec("Case", "500SYNTH0000002AAA", {
      CaseNumber: "00001002",
      Subject: "Invoice copy request",
      Status: "New",
      Priority: "Low",
      AccountId: "001SYNTH0000002AAA",
      ContactId: "003SYNTH0000002AAA",
      InternalNotes: "do-not-expose",
    }),
  ],
  Lead: [
    rec("Lead", "00QSYNTH0000001AAA", {
      FirstName: "Alex",
      LastName: "Rowe",
      Company: "Unlisted Lead Co",
      Email: "alex.rowe@example.test",
    }),
  ],
  User: [
    rec("User", "005SYNTH0000001AAA", {
      Name: "Synthetic Admin",
      Email: "admin.user@example.test",
      Username: "admin.user@example.test",
    }),
  ],
};

function field(name: string, type: string, nillable = true): FieldDescribe {
  return { name, label: name, type, nillable };
}

export const DESCRIBES: Record<string, ObjectDescribe> = {
  Account: {
    name: "Account",
    label: "Account",
    fields: [
      field("Id", "id", false),
      field("Name", "string", false),
      field("Industry", "picklist"),
      field("Type", "picklist"),
      field("BillingCity", "string"),
      field("BillingCountry", "string"),
      field("AnnualRevenue", "currency"),
      field("Website", "url"),
      field("Phone", "phone"),
      field("OwnerAlias", "string"),
    ],
  },
  Contact: {
    name: "Contact",
    label: "Contact",
    fields: [
      field("Id", "id", false),
      field("FirstName", "string"),
      field("LastName", "string", false),
      field("Email", "email"),
      field("Phone", "phone"),
      field("Title", "string"),
      field("AccountId", "reference"),
      field("MailingCity", "string"),
      field("Birthdate", "date"),
      field("MailingStreet", "textarea"),
    ],
  },
  Opportunity: {
    name: "Opportunity",
    label: "Opportunity",
    fields: [
      field("Id", "id", false),
      field("Name", "string", false),
      field("StageName", "picklist", false),
      field("Amount", "currency"),
      field("CloseDate", "date", false),
      field("AccountId", "reference"),
    ],
  },
  Case: {
    name: "Case",
    label: "Case",
    fields: [
      field("Id", "id", false),
      field("CaseNumber", "string", false),
      field("Subject", "string"),
      field("Status", "picklist"),
      field("Priority", "picklist"),
      field("AccountId", "reference"),
      field("ContactId", "reference"),
      field("InternalNotes", "textarea"),
    ],
  },
  Lead: {
    name: "Lead",
    label: "Lead",
    fields: [
      field("Id", "id", false),
      field("FirstName", "string"),
      field("LastName", "string"),
      field("Company", "string"),
      field("Email", "email"),
    ],
  },
  User: {
    name: "User",
    label: "User",
    fields: [
      field("Id", "id", false),
      field("Name", "string"),
      field("Email", "email"),
      field("Username", "string"),
    ],
  },
};
