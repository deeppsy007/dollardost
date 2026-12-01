import type { IndiaTaxPeriod } from "./types";
import { validateIndiaTaxPeriod } from "./period.ts";

export type SpecialRateVerificationStatus = "needs_review";

export interface SpecialRateRuleSource {
  title: string;
  authority: string;
  url: string;
  sourceType: "primary_legislation" | "official_guidance" | "official_return_schema";
  checkedOn: string;
}

export interface SpecialRateRule {
  id: string;
  act: IndiaTaxPeriod["act"];
  periodKind: IndiaTaxPeriod["kind"];
  periodLabel: string;
  provision: string;
  label: string;
  verificationStatus: SpecialRateVerificationStatus;
  sources: SpecialRateRuleSource[];
  notes: string[];
}

const OLD_ACT_SOURCE: SpecialRateRuleSource = {
  title: "Income-tax Act, 1961 — AY 2026-27",
  authority: "Income Tax Department, Government of India",
  url: "https://www.incometax.gov.in/iec/foportal/",
  sourceType: "official_guidance",
  checkedOn: "2026-11-30",
};

const OLD_ACT_SCHEDULE_SOURCE: SpecialRateRuleSource = {
  title: "CBDT Notification No. 48/2026 — ITR-5 Schedule SI, AY 2026-27",
  authority: "CBDT, Government of India",
  url: "https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-04/Notification%20No.48_2026.pdf",
  sourceType: "official_return_schema",
  checkedOn: "2026-11-30",
};

const OLD_ACT_ITR3_SOURCE: SpecialRateRuleSource = {
  title: "CBDT Notification G.S.R. 228(E) - ITR-3, AY 2026-27",
  authority: "CBDT, Government of India",
  url: "https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-04/Notification_No_47_2026.pdf",
  sourceType: "official_return_schema",
  checkedOn: "2026-11-30",
};
const OLD_ACT_ITR7_SOURCE: SpecialRateRuleSource = {
  title: "CBDT Notification G.S.R. 231(E) — ITR-7, AY 2026-27",
  authority: "CBDT, Government of India",
  url: "https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-04/Notification%20No.50_2026.pdf",
  sourceType: "official_return_schema",
  checkedOn: "2026-11-30",
};

const NEW_ACT_PRIMARY_SOURCE: SpecialRateRuleSource = {
  title: "Income-tax Act, 2025, as amended by Finance Act, 2026",
  authority: "Government of India",
  url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf",
  sourceType: "primary_legislation",
  checkedOn: "2026-11-30",
};

const NEW_ACT_FINANCE_SOURCE: SpecialRateRuleSource = {
  title: "Finance Act, 2026",
  authority: "Government of India",
  url: "https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1",
  sourceType: "primary_legislation",
  checkedOn: "2026-11-30",
};

const NEW_ACT_SOURCE: SpecialRateRuleSource = {
  title: "Determination of tax in certain special cases — Income-tax Act, 2025 as amended by Finance Act, 2026",
  authority: "Income Tax Department, Government of India",
  url: "https://wm.incometaxindia.gov.in/w/determination-of-tax-in-certain-special-cases",
  sourceType: "official_guidance",
  checkedOn: "2026-11-30",
};

function makeRule(
  id: string,
  act: IndiaTaxPeriod["act"],
  periodKind: IndiaTaxPeriod["kind"],
  periodLabel: string,
  provision: string,
  label: string,
  sources: SpecialRateRuleSource[],
  notes: string[] = []
): SpecialRateRule {
  return {
    id,
    act,
    periodKind,
    periodLabel,
    provision,
    label,
    verificationStatus: "needs_review",
    sources: sources.map((source) => ({ ...source })),
    notes: [
      "Registry entry only. Do not calculate tax from this entry until its full statutory conditions and rate treatment are verified.",
      ...notes,
    ],
  };
}

const oldSources = [OLD_ACT_SOURCE, OLD_ACT_SCHEDULE_SOURCE];
const newSources = [NEW_ACT_SOURCE, NEW_ACT_PRIMARY_SOURCE, NEW_ACT_FINANCE_SOURCE];

const RULES: SpecialRateRule[] = [
  // Income-tax Act, 1961 — AY 2026-27
  ...[
    ["111a", "Section 111A", "Specified short-term capital gains"],
    ["112", "Section 112", "Long-term capital gains"],
    ["112a", "Section 112A", "Specified long-term capital gains"],
    ["115ab", "Section 115AB", "Specified income of an offshore fund"],
    ["115ac", "Section 115AC", "Specified income from bonds or GDRs"],
    ["115aca", "Section 115ACA", "Specified dividends from GDRs and long-term capital gains on GDRs for employees of specified companies"],
    ["115ad", "Section 115AD", "Specified income of foreign institutional investors"],
    ["115b", "Section 115B", "Profits and gains of life insurance business"],
    ["115a", "Section 115A", "Specified income of non-residents"],
    ["115e", "Section 115E", "Specified investment income and capital gains of non-residents"],
    ["115bba", "Section 115BBA", "Income of non-resident sportsmen and non-resident sports associations from specified activities"],
    ["115bb", "Section 115BB", "Specified winnings and game income"],
    ["115bbc", "Section 115BBC", "Anonymous donations taxable in specified cases"],
    ["115bbi", "Section 115BBI", "Specified income of certain charitable or religious institutions"],
    ["115bbe", "Section 115BBE", "Income covered by sections 68 to 69D"],
    ["115bbf", "Section 115BBF", "Income from patent royalties"],
    ["115bbg", "Section 115BBG", "Income from transfer of carbon credits"],
    ["115bbh", "Section 115BBH", "Income from transfer of virtual digital assets"],
    ["115bbj", "Section 115BBJ", "Net winnings from online games"],
  ].map(([suffix, provision, label]) => {
    const ruleSources =
      suffix === "115aca" || suffix === "115bba"
        ? [...oldSources, OLD_ACT_ITR3_SOURCE]
        : suffix === "115bbc" || suffix === "115bbi"
          ? [...oldSources, OLD_ACT_ITR7_SOURCE]
          : oldSources;

    return makeRule(
      `ay-2026-27-1961-${suffix}`,
      "income_tax_act_1961",
      "assessment_year",
      "AY 2026-27",
      provision,
      label,
      ruleSources
    );
  }),

  // Income-tax Act, 2025 — TY 2026-27
  ...[
    ["192", "Section 192", "Tax on undisclosed income in block assessment"],
    ["193", "Section 193", "Specified income and capital gains from GDRs for eligible resident employees"],
    ["194", "Section 194", "Specified income categories subject to special tax treatment under its table"],
    ["195", "Section 195", "Tax on income referred to in Sections 102 to 106"],
    ["196", "Section 196", "Short-term capital gains in specified cases"],
    ["198", "Section 198", "Long-term capital gains in specified cases"],
    ["207", "Section 207", "Dividends, interest, royalty and fees for technical services of non-residents and foreign companies"],
    ["208", "Section 208", "Income and capital gains of an overseas financial organisation (offshore fund) from specified units"],
    ["209", "Section 209", "Specified income and capital gains of non-residents from foreign-currency bonds and GDRs"],
    ["210", "Section 210", "Specified income of foreign institutional investors and specified funds from securities"],
    ["211", "Section 211", "Income of non-resident sportsmen, sports associations and entertainers"],
    ["214", "Section 214", "Investment income and long-term capital gains of non-resident Indians"],
    ["334", "Section 334", "Tax on specified income of registered non-profit organisations"],
  ].map(([section, provision, label]) =>
    makeRule(
      `ty-2026-27-2025-${section}`,
      "income_tax_act_2025",
      "tax_year",
      "TY 2026-27",
      provision,
      label,
      newSources
    )
  ),
];

function cloneRule(rule: SpecialRateRule): SpecialRateRule {
  return {
    ...rule,
    sources: rule.sources.map((source) => ({ ...source })),
    notes: [...rule.notes],
  };
}

function resolveValidPeriod(
  periodInput: unknown
): IndiaTaxPeriod | undefined {
  if (
    typeof periodInput !== "object" ||
    periodInput === null ||
    Array.isArray(periodInput)
  ) {
    return undefined;
  }

  const candidate = periodInput as Record<string, unknown>;

  if (
    candidate.kind === "assessment_year" &&
    candidate.act === "income_tax_act_1961" &&
    typeof candidate.assessmentYear === "string" &&
    typeof candidate.previousYear === "string"
  ) {
    const period = periodInput as IndiaTaxPeriod;
    return validateIndiaTaxPeriod(period).valid ? period : undefined;
  }

  if (
    candidate.kind === "tax_year" &&
    candidate.act === "income_tax_act_2025" &&
    typeof candidate.taxYear === "string" &&
    typeof candidate.financialYear === "string"
  ) {
    const period = periodInput as IndiaTaxPeriod;
    return validateIndiaTaxPeriod(period).valid ? period : undefined;
  }

  return undefined;
}

function periodLabel(period: IndiaTaxPeriod): string {
  return period.kind === "assessment_year"
    ? `AY ${period.assessmentYear}`
    : `TY ${period.taxYear}`;
}

export function listSpecialRateRules(): SpecialRateRule[] {
  return RULES.map(cloneRule);
}

export function listSpecialRateRulesForPeriod(
  periodInput: unknown
): SpecialRateRule[] {
  const period = resolveValidPeriod(periodInput);
  if (!period) return [];

  return RULES
    .filter((rule) =>
      rule.act === period.act &&
      rule.periodKind === period.kind &&
      rule.periodLabel === periodLabel(period)
    )
    .map(cloneRule);
}

export function getSpecialRateRule(
  ruleId: string
): SpecialRateRule | undefined {
  const rule = RULES.find((item) => item.id === ruleId);
  return rule ? cloneRule(rule) : undefined;
}

export function getSpecialRateRuleForPeriod(
  ruleId: string,
  periodInput: unknown
): SpecialRateRule | undefined {
  const period = resolveValidPeriod(periodInput);
  if (!period) return undefined;

  const rule = RULES.find((item) => item.id === ruleId);
  if (!rule) return undefined;

  if (
    rule.act !== period.act ||
    rule.periodKind !== period.kind ||
    rule.periodLabel !== periodLabel(period)
  ) {
    return undefined;
  }

  return cloneRule(rule);
}