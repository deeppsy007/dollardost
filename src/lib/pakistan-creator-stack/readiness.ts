export type PakistanWorkspace =
  | "fbr"
  | "platform"
  | "export"
  | "provincial";

export type ReadinessStatus =
  | "incomplete"
  | "needs_review"
  | "ready_for_review";

type FieldDefinition = {
  key: string;
  label: string;
};

const fields: Record<PakistanWorkspace, FieldDefinition[]> = {
  fbr: [
    { key: "taxYear", label: "Tax year" },
    { key: "taxpayerType", label: "Legal taxpayer type" },
    { key: "taxResidency", label: "Tax residency" },
    { key: "ntn", label: "NTN / registration" },
    { key: "iris", label: "IRIS access" },
    { key: "atl", label: "ATL status" },
    { key: "incomeRecords", label: "Income records" },
    { key: "expenses", label: "Business expense evidence" },
    { key: "return", label: "Income tax return" },
    { key: "wealthStatement", label: "Wealth statement" },
    { key: "withholding", label: "Withholding certificates and credits" },
  ],
  platform: [
    { key: "residency", label: "Tax residency" },
    { key: "atl", label: "ATL status" },
    { key: "platformRecords", label: "Platform revenue records" },
    { key: "bankWithholding", label: "Bank / intermediary withholding" },
    { key: "certificate", label: "Withholding certificate" },
    { key: "reconciliation", label: "Bank and platform reconciliation" },
  ],
  export: [
    { key: "service", label: "Exported service" },
    { key: "pseb", label: "PSEB registration" },
    { key: "contract", label: "Foreign-client contract" },
    { key: "invoices", label: "Invoices and service evidence" },
    { key: "account", label: "Bank account arrangement" },
    { key: "declaration", label: "SBP / bank service declaration" },
    { key: "purposeCode", label: "Bank-assigned purpose / service code" },
    { key: "remittance", label: "Remittance evidence" },
    { key: "taxEvidence", label: "Section 154A tax evidence" },
  ],
  provincial: [
    { key: "province", label: "Province / territory" },
    { key: "service", label: "Main service supplied" },
    { key: "classification", label: "Service tax classification" },
    { key: "location", label: "Place of business and service delivery" },
    { key: "registration", label: "Provincial registration" },
    { key: "returns", label: "Provincial returns and payment records" },
    { key: "invoices", label: "Invoices and client records" },
    { key: "withholding", label: "Provincial withholding evidence" },
  ],
};

const uncertainValues = new Set([
  "unsure",
  "multiple / unsure",
  "not checked",
  "needs review",
  "needs authority / professional review",
  "bank confirmation needed",
  "tax treatment needs review",
  "filing status unknown",
  "applicability needs review",
  "not applicable",
  "not_applicable",
]);

const negativeValues = new Set([
  "no",
  "not registered",
  "no access",
  "not on atl",
  "some income is missing",
  "records are incomplete",
  "not filed",
  "not prepared",
  "evidence missing",
  "not obtained",
  "not arranged",
  "not completed",
  "not confirmed",
  "not documented",
  "not checked",
  "outstanding / missing",
]);

export interface PakistanReadinessResult {
  workspace: PakistanWorkspace;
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
  jurisdictionNote?: string;
}

export function assessPakistanWorkspace(
  workspace: PakistanWorkspace,
  answers: Record<string, string>,
  selectedIncomeTypes: string[] = [],
): PakistanReadinessResult {
  const isITExport =
    workspace === "export" &&
    /software|IT services|IT-enabled/i.test(answers.service ?? "");

  const isUncertainExport =
    workspace === "export" &&
    /mixed|unsure/i.test(answers.service ?? "");

  const definitions =
    workspace === "export" &&
    answers.service &&
    !isITExport &&
    !isUncertainExport
      ? fields.export.filter(
          ({ key }) => key !== "pseb" && key !== "taxEvidence",
        )
      : fields[workspace];

  if (!definitions) {
    throw new Error("Unknown Pakistan assessment workspace.");
  }

  const missing = definitions
    .filter(({ key }) => !answers[key]?.trim())
    .map(({ label }) => label);

  if (workspace === "platform" && selectedIncomeTypes.length === 0) {
    missing.push("At least one income stream");
  }

  let confirmed = 0;
  let outstanding = 0;
  let requiringReview = 0;

  const details = definitions.map(({ key, label }) => {
    const value = answers[key]?.trim() ?? "";

    let state: "confirmed" | "outstanding" | "review" | "provided";

    if (!value) {
      state = "review";
    } else if (negativeValues.has(value.toLowerCase())) {
      state = "outstanding";
      outstanding++;
    } else if (uncertainValues.has(value.toLowerCase())) {
      state = "review";
      requiringReview++;
    } else if (value.toLowerCase() === "yes") {
      state = "confirmed";
      confirmed++;
    } else {
      state = "provided";
    }

    return { label, value, state };
  });

  if (workspace === "platform" && selectedIncomeTypes.length > 0) {
    // Categories are recorded separately. Sponsorship and affiliate receipts
    // are not automatically classified as Section 154B platform revenue.
  }

  const notes: string[] = [];

  if (workspace === "platform") {
    if (selectedIncomeTypes.includes("Sponsorships")) {
      notes.push(
        "Sponsorship and brand-deal receipts need separate payer, contract and payment-channel classification; selecting them does not automatically make them Section 154B revenue.",
      );
    }
    if (selectedIncomeTypes.includes("Affiliate")) {
      notes.push(
        "Affiliate commissions need separate payer and payment-channel review; they are not automatically classified as Section 154B platform revenue.",
      );
    }
    notes.push(
      "Confirm the applicable Section 154B treatment and rate against the current FBR law and rate card for your taxpayer circumstances.",
    );
  }

  if (workspace === "export") {
    if (isITExport || isUncertainExport) {
      notes.push(
        "For IT / IT-enabled or mixed services, verify PSEB status and Section 154A eligibility against the current law and the exporters actual facts. This assessment does not confirm eligibility.",
      );
      notes.push(
        "Section 154A eligibility depends on the service, exporter and applicable statutory conditions. A foreign-client payment alone does not establish eligibility.",
      );
    } else {
      notes.push(
        "Section 154A eligibility still requires a separate legal review where relevant. PSEB and Section 154A evidence fields are not mandatory for this non-IT service selection; confirm the applicable export-income provision and tax treatment separately.",
      );
    }
    notes.push(
      "Check the bank's current service declaration, purpose-code and remittance-document requirements. Form R is not assumed to be required for every individual receipt.",
    );
  }

  if (workspace === "fbr") {
    notes.push(
      "This review does not determine taxable income, tax payable, refund, filing obligation or wealth-statement applicability.",
    );
  }

  let jurisdictionNote: string | undefined;

  if (workspace === "provincial") {
    const authority: Record<string, string> = {
      Punjab: "Punjab Revenue Authority (PRA)",
      Sindh: "Sindh Revenue Board (SRB)",
      "Khyber Pakhtunkhwa": "Khyber Pakhtunkhwa Revenue Authority (KPRA)",
      Balochistan: "Balochistan Revenue Authority (BRA)",
      "Islamabad Capital Territory":
        "Federal Board of Revenue (ICT services tax framework)",
    };

    jurisdictionNote =
      authority[answers.province] ??
      "Confirm the competent authority and applicable rules for this jurisdiction and service.";
    notes.push(
      "Service classification, place of supply, registration and filing requirements require jurisdiction-specific verification. No rate or threshold has been assumed.",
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
    ...(jurisdictionNote ? { jurisdictionNote } : {}),
  };
}
