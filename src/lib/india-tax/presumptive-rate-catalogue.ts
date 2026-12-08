import type {
  IndiaTaxPeriod,
  PresumptiveScheme,
  RuleVerificationStatus,
  TaxRuleSource,
} from "./types";

import { validateIndiaTaxPeriod } from "./period.ts";

export interface PresumptiveRateRule {
  id: string;
  scheme: PresumptiveScheme;
  act: IndiaTaxPeriod["act"];
  periodKind: IndiaTaxPeriod["kind"];
  periodLabel: string;
  provision: string;
  verificationStatus: RuleVerificationStatus;
  source: TaxRuleSource;
  calculation: {
    method: "profession_percentage_or_actual_higher";
    ratePercent: number;
  };
  notes: string[];
}

const CHECKED_ON = "2026-12-04";

/**
 * These entries are registry records, not approved calculation rules.
 *
 * Their verification status intentionally remains needs_review until
 * the exact statutory text, amendments, effective dates and applicable
 * conditions have been independently reconciled.
 */
const RULES: readonly PresumptiveRateRule[] = [
  {
    id: "india-ay-2026-27-old-44ada-profession",
    scheme: "old_44ada",
    act: "income_tax_act_1961",
    periodKind: "assessment_year",
    periodLabel: "AY 2026-27",
    provision: "Section 44ADA",
    verificationStatus: "needs_review",
    source: {
      title: "Income-tax Act, 1961 - Section 44ADA, official consolidated provision",
      authority: "Income Tax Department, Government of India",
      url: "https://www.incometaxindia.gov.in/hi/w/section-44ada-8",
      provision: "Section 44ADA(1) and (4), including Finance Act 2023 provisos; read with Section 44AA(1) and Section 44AB",
      effectiveFrom: "2025-04-01",
      effectiveTo: "2026-03-31",
      checkedOn: CHECKED_ON,
    },
    calculation: {
      method: "profession_percentage_or_actual_higher",
      ratePercent: 50,
    },
    notes: [
      "Official Section 44ADA text records 50% of gross professional receipts or a higher amount claimed as actually earned.",
      "The 50 lakh standard ceiling and 75 lakh ceiling subject to cash receipts not exceeding 5% are eligibility limits, not alternative computation rates.",
      "The non-account-payee cheque or bank draft deeming rule is part of the cash-receipt test.",
      "Section 44ADA(4) links lower-profit claims and total income above the non-chargeable maximum to books and audit obligations.",
      "The eligible assessee and specified-profession conditions must be reconciled against the engine before production verification.",
      "The engine must not calculate while this rule remains needs_review.",
      "This rule does not determine taxable income or final tax liability.",
    ],
  },
  {
    id: "india-ty-2026-27-section-58-profession",
    scheme: "new_section_58_profession",
    act: "income_tax_act_2025",
    periodKind: "tax_year",
    periodLabel: "TY 2026-27",
    provision: "Section 58(2), Table row 3",
    verificationStatus: "needs_review",
    source: {
      title: "Income-tax Act, 2025, as amended by Finance Act 2026 - official consolidated Act",
      authority: "Income Tax Department, Government of India",
      url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf",
      provision: "Section 58(2), Table serial 3, read with Section 62(4); commencement under Section 1(3)",
      effectiveFrom: "2026-04-01",
      checkedOn: CHECKED_ON,
    },
    calculation: {
      method: "profession_percentage_or_actual_higher",
      ratePercent: 50,
    },
    notes: [
      "Official consolidated Income-tax Act, 2025, as amended by Finance Act 2026, records the professional rule at Section 58(2), Table serial 3.",
      "The table specifies 50% of gross receipts or profit claimed to have been actually earned, whichever is higher.",
      "The 50 lakh standard ceiling and 75 lakh ceiling subject to cash receipts not exceeding 5% are eligibility limits, not alternative computation rates.",
      "The specified-profession definition is cross-referenced to Section 62(4); the eligible assessee definition and all linked conditions must be reconciled against the engine.",
      "The Act commencement date is 2026-04-01 under Section 1(3).",
      "The engine must not calculate while this rule remains needs_review.",
      "This rule does not determine taxable income or final tax liability.",
    ],
  },
];

function cloneRule(rule: PresumptiveRateRule): PresumptiveRateRule {
  return {
    ...rule,
    source: { ...rule.source },
    calculation: { ...rule.calculation },
    notes: [...rule.notes],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function resolveValidPeriod(
  periodInput: unknown
): IndiaTaxPeriod | undefined {
  if (!isRecord(periodInput)) return undefined;

  try {
    const period = periodInput as unknown as IndiaTaxPeriod;
    return validateIndiaTaxPeriod(period).valid
      ? period
      : undefined;
  } catch {
    return undefined;
  }
}

function getPeriodLabel(period: IndiaTaxPeriod): string {
  return period.kind === "assessment_year"
    ? `AY ${period.assessmentYear}`
    : `TY ${period.taxYear}`;
}

export function listPresumptiveRateRules(): PresumptiveRateRule[] {
  return RULES.map(cloneRule);
}

export function listPresumptiveRateRulesForPeriod(
  periodInput: unknown
): PresumptiveRateRule[] {
  const period = resolveValidPeriod(periodInput);
  if (!period) return [];

  const label = getPeriodLabel(period);

  return RULES
    .filter((rule) =>
      rule.act === period.act &&
      rule.periodKind === period.kind &&
      rule.periodLabel === label
    )
    .map(cloneRule);
}

export function getPresumptiveRateRuleForPeriod(
  schemeInput: unknown,
  periodInput: unknown
): PresumptiveRateRule | undefined {
  if (typeof schemeInput !== "string") return undefined;

  const period = resolveValidPeriod(periodInput);
  if (!period) return undefined;

  const label = getPeriodLabel(period);

  const rule = RULES.find((candidate) =>
    candidate.scheme === schemeInput &&
    candidate.act === period.act &&
    candidate.periodKind === period.kind &&
    candidate.periodLabel === label
  );

  return rule ? cloneRule(rule) : undefined;
}