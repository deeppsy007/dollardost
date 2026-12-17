export type BangladeshWorkspace =
  | "income-tax"
  | "platform"
  | "export"
  | "vat";

export type ReadinessStatus =
  | "incomplete"
  | "needs_review"
  | "ready_for_review";

type FieldDefinition = {
  key: string;
  label: string;
};

const fields: Record<BangladeshWorkspace, FieldDefinition[]> = {
  "income-tax": [
    { key: "taxYear", label: "Tax year" },
    { key: "taxpayerType", label: "Taxpayer type" },
    { key: "residency", label: "Tax residency" },
    { key: "eTin", label: "e-TIN status" },
    { key: "incomeRecords", label: "Income-source records" },
    { key: "bankEvidence", label: "Banking-channel evidence" },
    { key: "platformStatements", label: "Platform statements" },
    { key: "contractsInvoices", label: "Contracts and invoices" },
    { key: "expenseRecords", label: "Expense records" },
    { key: "withholdingEvidence", label: "Tax deduction evidence" },
    { key: "returnStatus", label: "Income tax return status" },
    { key: "exemptionReview", label: "Applicable exemption and conditions reviewed" },
  ],
  platform: [
    { key: "platformRecords", label: "Platform earnings statements" },
    { key: "incomeTypes", label: "Income types classified" },
    { key: "grossRevenue", label: "Gross revenue recorded" },
    { key: "platformDeductions", label: "Platform deductions recorded" },
    { key: "taxDeductions", label: "Tax deductions identified" },
    { key: "payoutStatements", label: "Payout statements retained" },
    { key: "bankCredits", label: "Bank credits retained" },
    { key: "reconciliation", label: "Statements reconciled to bank credits" },
  ],
  export: [
    { key: "service", label: "Exported service category" },
    { key: "clientCountry", label: "Client country recorded" },
    { key: "contract", label: "Client contract or work order" },
    { key: "invoices", label: "Invoices and delivery evidence" },
    { key: "platformStatements", label: "Platform or intermediary statements" },
    { key: "remittanceEvidence", label: "Inward remittance evidence" },
    { key: "formC", label: "Form-C requirement checked with bank" },
    { key: "opgsp", label: "OPGSP transaction route checked" },
    { key: "purposeCode", label: "Bank purpose or service code confirmed" },
    { key: "account", label: "Receiving bank account arrangement" },
    { key: "erq", label: "ERQ eligibility and account terms reviewed" },
    { key: "taxEvidence", label: "Applicable tax deduction evidence" },
  ],
  vat: [
    { key: "service", label: "Actual service supplied" },
    { key: "serviceDescription", label: "Detailed service description" },
    { key: "recipient", label: "Customer or recipient location" },
    { key: "incomeType", label: "Income and transaction type" },
    { key: "classification", label: "NBR service classification checked" },
    { key: "sroEvidence", label: "Applicable VAT Act, schedule or SRO reviewed" },
    { key: "binStatus", label: "BIN status checked" },
    { key: "registrationReview", label: "Registration requirements reviewed" },
    { key: "invoiceRecords", label: "Invoice and transaction records" },
    { key: "returnStatus", label: "Applicable VAT return status reviewed" },
  ],
};

const uncertainValues = new Set([
  "unsure",
  "unknown",
  "not checked",
  "needs review",
  "pending",
  "not confirmed",
  "bank confirmation needed",
  "classification unclear",
  "not applicable",
  "not_applicable",
]);

const negativeValues = new Set([
  "no",
  "not registered",
  "not retained",
  "missing",
  "incomplete",
  "not filed",
  "not reconciled",
  "not reviewed",
  "not available",
  "not confirmed",
]);

export interface BangladeshReadinessResult {
  workspace: BangladeshWorkspace;
  status: ReadinessStatus;
  confirmed: number;
  outstanding: number;
  requiringReview: number;
  missing: string[];
  details: Array<{
    label: string;
    value: string;
    state: "confirmed" | "outstanding" | "review" | "provided";
  }>;
  selectedIncomeTypes: string[];
  notes: string[];
}

export function assessBangladeshWorkspace(
  workspace: BangladeshWorkspace,
  answers: Record<string, string>,
  selectedIncomeTypes: string[] = [],
): BangladeshReadinessResult {
  const definitions = fields[workspace];

  if (!definitions) {
    throw new Error("Unknown Bangladesh assessment workspace.");
  }

  const missing = definitions
    .filter(({ key }) => !answers[key]?.trim())
    .map(({ label }) => label);

  if (workspace === "platform" && selectedIncomeTypes.length === 0) {
    missing.push("At least one creator income type");
  }

  let confirmed = 0;
  let outstanding = 0;
  let requiringReview = 0;

  const details = definitions.map(({ key, label }) => {
    const value = answers[key]?.trim() ?? "";
    const normalized = value.toLowerCase();

    let state: "confirmed" | "outstanding" | "review" | "provided";

    if (!value) {
      state = "review";
    } else if (negativeValues.has(normalized)) {
      state = "outstanding";
      outstanding++;
    } else if (uncertainValues.has(normalized)) {
      state = "review";
      requiringReview++;
    } else if (normalized === "yes") {
      state = "confirmed";
      confirmed++;
    } else {
      state = "provided";
    }

    return { label, value, state };
  });

  const notes: string[] = [];

  if (workspace === "income-tax") {
    notes.push(
      "Finance Act 2026 amended Sixth Schedule item 21(t) to include freelancing and content creation. Confirm the applicable tax-year wording, conditions, receipt channel and scope against the current law before relying on an exemption.",
    );
    notes.push(
      "Do not assume sponsorships, affiliate commissions, digital-product sales or every creator receipt receive the same treatment as qualifying freelancing or content-creation income.",
    );
    notes.push(
      "This assessment does not calculate taxable income, tax payable, refund, exemption eligibility or filing obligation.",
    );
  }

  if (workspace === "platform") {
    notes.push(
      "Keep gross platform earnings, platform deductions, tax deductions and net bank receipts as separate records.",
    );
    notes.push(
      "Classify sponsorships, affiliate commissions and direct client payments separately. A platform-related payment label alone does not establish its tax treatment.",
    );
    notes.push(
      "Verify any withholding and exemption treatment against the current NBR law, applicable schedule and evidence for the relevant tax year.",
    );
  }

  if (workspace === "export") {
    notes.push(
      "Bangladesh Bank FE Circular No. 22 dated 22 July 2026 describes electronic evidence for non-physical service exports, including contracts, invoices, platform statements and inward-remittance messages.",
    );
    notes.push(
      "The circular describes a USD 20,000 equivalent Form-C threshold and an OPGSP limit of USD 10,000 per transaction. These are transaction-level provisions, not annual income thresholds. Confirm the current bank procedure for your payment route.",
    );
    notes.push(
      "The circular describes ERQ retention limits of up to 50% for qualifying ICT-related services and up to 30% for other eligible services. Do not assume either percentage applies without confirming service classification and eligibility with the authorised dealer bank.",
    );
    notes.push(
      "This assessment does not determine export eligibility, permitted retention, tax exemption or the amount that must be converted to BDT.",
    );
  }

  if (workspace === "vat") {
    notes.push(
      "VAT treatment depends on the actual service, transaction, recipient, place-of-supply facts and the current VAT Act, schedules and SROs. A creator or freelancer label alone does not establish exemption.",
    );
    notes.push(
      "Confirm the exact applicable NBR service classification and SRO text. This assessment does not determine VAT exemption, registration obligation, taxable value or VAT payable.",
    );
  }

  const status: ReadinessStatus =
    missing.length > 0
      ? "incomplete"
      : outstanding > 0 || requiringReview > 0
        ? "needs_review"
        : "ready_for_review";

  return {
    workspace,
    status,
    confirmed,
    outstanding,
    requiringReview,
    missing,
    details,
    selectedIncomeTypes: [...selectedIncomeTypes],
    notes,
  };
}