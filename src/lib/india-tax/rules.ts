import type {
  IndiaTaxPeriod,
  IndiaTaxRuleSet,
  RuleVerificationStatus,
} from "./types";

import { validateIndiaTaxPeriod } from "./period.ts";

const CHECKED_ON = "2026-11-30";

const INDIA_TAX_RULE_SETS: readonly IndiaTaxRuleSet[] = [
  {
    id: "india-ay-2026-27-old-act",
    label: "India AY 2026-27 - Income-tax Act, 1961",
    act: "income_tax_act_1961",
    periodKind: "assessment_year",
    effectiveFrom: "2025-04-01",
    effectiveTo: "2026-03-31",
    verificationStatus: "needs_review",
    sources: [
      {
        title: "Income-tax Act, 1961 - official legislation portal",
        authority: "Income Tax Department, Government of India",
        url: "https://incometaxindia.gov.in/pages/acts/income-tax-act.aspx",
        provision: "Act applicable to FY 2025-26 / AY 2026-27",
        effectiveFrom: "2025-04-01",
        effectiveTo: "2026-03-31",
        checkedOn: CHECKED_ON,
      },
      {
        title: "Objective and scope of the New Act - official FAQ",
        authority: "Income Tax Department, Government of India",
        url: "https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/objective-and-scope-new-act-faq",
        provision: "Transition and continuation of the 1961 Act for earlier tax periods",
        checkedOn: CHECKED_ON,
      },
    ],
    notes: [
      "This rule set is limited to AY 2026-27 and its corresponding previous year FY 2025-26.",
      "The 1961 Act continues to govern this period despite its repeal from 1 April 2026.",
      "Rates, deductions, rebates, surcharge, cess, and special-rate provisions require separate verification.",
      "This rule set is not approved for verified tax calculations.",
    ],
  },
  {
    id: "india-ty-2026-27-new-act",
    label: "India TY 2026-27 - Income-tax Act, 2025",
    act: "income_tax_act_2025",
    periodKind: "tax_year",
    effectiveFrom: "2026-04-01",
    verificationStatus: "needs_review",
    sources: [
      {
        title: "Income-tax Act, 2025 - official transition guidance",
        authority: "Income Tax Department, Government of India",
        url: "https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/objective-and-scope-new-act-faq",
        provision: "Tax Year 2026-27 and transition from the 1961 Act",
        effectiveFrom: "2026-04-01",
        checkedOn: CHECKED_ON,
      },
      {
        title: "Income-tax Rules, 2026 - notified rules",
        authority: "Central Board of Direct Taxes, Government of India",
        url: "https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-03/En-Notified-IT-Rules-2026-20-03-2026.pdf",
        provision: "Rules made under section 533; effective 1 April 2026",
        effectiveFrom: "2026-04-01",
        checkedOn: CHECKED_ON,
      },
      {
        title: "Objective and scope of the New Act - presumptive taxation FAQ",
        authority: "Income Tax Department, Government of India",
        url: "https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/objective-and-scope-new-act",
        provision: "Section 58 consolidation of presumptive taxation schemes",
        effectiveFrom: "2026-04-01",
        checkedOn: CHECKED_ON,
      },
    ],
    notes: [
      "This rule set is for Tax Year 2026-27 beginning 1 April 2026.",
      "Section 58 consolidates presumptive taxation schemes previously addressed under sections 44AD, 44ADA, and 44AE.",
      "The original Act text must be reconciled with subsequent amendments and notifications.",
      "Rates, deductions, rebates, surcharge, cess, and special-rate provisions require separate verification.",
      "This rule set is not approved for verified tax calculations.",
    ],
  },
];

export function listIndiaTaxRuleSets(): IndiaTaxRuleSet[] {
  return INDIA_TAX_RULE_SETS.map((ruleSet) => ({
    ...ruleSet,
    sources: ruleSet.sources.map((source) => ({ ...source })),
    notes: [...ruleSet.notes],
  }));
}

export function getIndiaTaxRuleSet(
  ruleSetId: string
): IndiaTaxRuleSet | undefined {
  const ruleSet = INDIA_TAX_RULE_SETS.find(
    (candidate) => candidate.id === ruleSetId
  );

  if (!ruleSet) {
    return undefined;
  }

  return {
    ...ruleSet,
    sources: ruleSet.sources.map((source) => ({ ...source })),
    notes: [...ruleSet.notes],
  };
}

export function getIndiaTaxRuleSetForPeriod(
  period: IndiaTaxPeriod
): IndiaTaxRuleSet | undefined {
  const validation = validateIndiaTaxPeriod(period);

  if (!validation.valid) {
    return undefined;
  }

  const periodLabel =
    period.kind === "assessment_year"
      ? period.assessmentYear
      : period.taxYear;

  if (periodLabel !== "2026-27") {
    return undefined;
  }

  return INDIA_TAX_RULE_SETS.find(
    (ruleSet) =>
      ruleSet.act === period.act &&
      ruleSet.periodKind === period.kind
  );
}
export function canUseRuleSetForVerifiedCalculation(
  verificationStatus: RuleVerificationStatus
): boolean {
  return verificationStatus === "verified";
}