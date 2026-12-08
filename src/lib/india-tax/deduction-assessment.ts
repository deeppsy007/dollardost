import type {
  IndiaTaxPeriod,
  IndiaTaxpayerProfile,
  RuleVerificationStatus,
  TaxDeductionInput,
  TaxRegime,
  TaxpayerEntity,
} from "./types";

import { validateIndiaTaxPeriod } from "./period.ts";
import type { IncomeAggregationResult } from "./income-aggregation.ts";

export type DeductionAssessmentStatus =
  | "eligible"
  | "ineligible"
  | "unknown"
  | "requires_review";

export interface DeductionAssessmentRule {
  id: string;
  provision: string;

  act: IndiaTaxPeriod["act"];
  periodKind: IndiaTaxPeriod["kind"];
  periodLabel: string;

  verificationStatus: RuleVerificationStatus;

  eligibleEntities: readonly TaxpayerEntity[];
  eligibleRegimes: readonly TaxRegime[];

  // These are explicit rule requirements, not inferred user facts.
  eligibilityRequirementIds: readonly string[];

  // A known absence of a per-claim ceiling is distinct from
  // an unknown ceiling. Neither establishes an aggregate limit.
  perClaimCeiling:
    | { kind: "limited"; amountRupees: number }
    | { kind: "unlimited" }
    | { kind: "unknown" };

  sources: readonly {
    title: string;
    authority: string;
    url: string;
    provision: string;
    checkedOn: string;
  }[];
}

export interface DeductionAssessmentClaim extends TaxDeductionInput {
  confirmedRequirementIds?: readonly string[];
  failedRequirementIds?: readonly string[];
}

export interface DeductionAssessmentIssue {
  code: string;
  message: string;
}

export interface DeductionAssessmentLine {
  deductionId: string;
  provision: string;
  requestedAmountRupees: number;

  status: DeductionAssessmentStatus;

  matchedRuleId?: string;
  ruleVerificationStatus?: RuleVerificationStatus;

  allowableAmountRupees: number | null;
  disallowedAmountRupees: number | null;

  missingRequirementIds: string[];
  issues: DeductionAssessmentIssue[];
}

export interface DeductionAssessmentResult {
  status:
    | "calculated"
    | "invalid"
    | "requires_information"
    | "requires_review";

  calculationPerformed: boolean;

  period?: IndiaTaxPeriod;

  requestedDeductionTotalRupees: number | null;
  assessedAllowableDeductionTotalRupees: number | null;

  // Deliberately not calculated by this module.
  taxableIncomeRupees: null;
  taxLiabilityRupees: null;

  lines: DeductionAssessmentLine[];
  issues: DeductionAssessmentIssue[];
  warnings: string[];
}

export interface AssessIndiaDeductionsInput {
  period: IndiaTaxPeriod;
  taxpayer: IndiaTaxpayerProfile;
  incomeAggregation: IncomeAggregationResult;
  deductions: readonly DeductionAssessmentClaim[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidAmount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function isDenseArray(value: unknown): value is unknown[] {
  if (!Array.isArray(value)) return false;
  for (let index = 0; index < value.length; index += 1) {
    if (!Object.prototype.hasOwnProperty.call(value, index)) return false;
  }
  return true;
}

// Code-owned catalogue. Intentionally empty until statutory rules have
// been independently verified and added in source control. Never accept
// a rule catalogue from assessment input.
const DEDUCTION_RULE_CATALOGUE: readonly DeductionAssessmentRule[] =
  Object.freeze([]);

const TAXPAYER_ENTITIES: readonly TaxpayerEntity[] = [
  "individual",
  "huf",
  "firm",
  "llp",
  "company",
  "aop",
  "boi",
  "artificial_juridical_person",
  "other",
];

const TAX_REGIMES: readonly TaxRegime[] = [
  "new",
  "old",
  "not_applicable",
  "undetermined",
];

function isValidRulePeriod(rule: DeductionAssessmentRule): boolean {
  const match = /^(\d{4})-(\d{2})$/.exec(rule.periodLabel);

  if (!match) return false;

  const startYear = Number(match[1]);
  const endLabel = match[2];

  if (endLabel !== String((startYear + 1) % 100).padStart(2, "0")) {
    return false;
  }

  if (
    rule.periodKind === "assessment_year" &&
    rule.act === "income_tax_act_1961"
  ) {
    const previousYear = `${startYear - 1}-${String(startYear % 100).padStart(2, "0")}`;

    return validateIndiaTaxPeriod({
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: rule.periodLabel,
      previousYear,
    }).valid;
  }

  if (
    rule.periodKind === "tax_year" &&
    rule.act === "income_tax_act_2025"
  ) {
    return validateIndiaTaxPeriod({
      kind: "tax_year",
      act: "income_tax_act_2025",
      taxYear: rule.periodLabel,
      financialYear: rule.periodLabel,
    }).valid;
  }

  return false;
}

function periodLabel(period: IndiaTaxPeriod): string {
  return period.kind === "assessment_year"
    ? period.assessmentYear
    : period.taxYear;
}

function samePeriod(
  rule: DeductionAssessmentRule,
  period: IndiaTaxPeriod
): boolean {
  return (
    rule.act === period.act &&
    rule.periodKind === period.kind &&
    rule.periodLabel === periodLabel(period)
  );
}

function baseResult(
  overrides: Partial<DeductionAssessmentResult> = {}
): DeductionAssessmentResult {
  return {
    status: "requires_information",
    calculationPerformed: false,
    requestedDeductionTotalRupees: null,
    assessedAllowableDeductionTotalRupees: null,
    taxableIncomeRupees: null,
    taxLiabilityRupees: null,
    lines: [],
    issues: [],
    warnings: [
      "Deduction assessment is separate from final tax computation.",
      "No taxable income or final tax liability is calculated.",
      "A per-claim ceiling does not establish an aggregate statutory ceiling.",
      "Eligibility depends on code-owned verified rules and confirmed requirements.",
    ],
    ...overrides,
  };
}

function blocked(
  status: DeductionAssessmentResult["status"],
  issues: DeductionAssessmentIssue[],
  overrides: Partial<DeductionAssessmentResult> = {}
): DeductionAssessmentResult {
  return baseResult({
    status,
    calculationPerformed: false,
    issues,
    ...overrides,
  });
}

function validRuleShape(rule: unknown): rule is DeductionAssessmentRule {
  if (!isRecord(rule)) return false;

  return (
    isNonEmptyString(rule.id) &&
    isNonEmptyString(rule.provision) &&
    isNonEmptyString(rule.act) &&
    isNonEmptyString(rule.periodKind) &&
    isNonEmptyString(rule.periodLabel) &&
    isNonEmptyString(rule.verificationStatus) &&
    Array.isArray(rule.eligibleEntities) &&
    Array.isArray(rule.eligibleRegimes) &&
    Array.isArray(rule.eligibilityRequirementIds) &&
    isRecord(rule.perClaimCeiling) &&
    (
      (
        rule.perClaimCeiling.kind === "limited" &&
        isValidAmount(rule.perClaimCeiling.amountRupees)
      ) ||
      (
        rule.perClaimCeiling.kind === "unlimited"
      ) ||
      (
        rule.perClaimCeiling.kind === "unknown"
      )
    ) &&
    isDenseArray(rule.sources) &&
    rule.sources.length > 0 &&
    rule.sources.every(
      (source) =>
        isRecord(source) &&
        isNonEmptyString(source.title) &&
        isNonEmptyString(source.authority) &&
        isNonEmptyString(source.url) &&
        isNonEmptyString(source.provision) &&
        isNonEmptyString(source.checkedOn)
    )
  );
}

function validateRuleCatalogue(
  rules: readonly DeductionAssessmentRule[]
): DeductionAssessmentIssue[] {
  const issues: DeductionAssessmentIssue[] = [];
  const seenIds = new Set<string>();
  const seenProvisions = new Set<string>();

  for (let index = 0; index < rules.length; index += 1) {
    const rule: unknown = rules[index];

    if (!validRuleShape(rule)) {
      issues.push({
        code: "INVALID_DEDUCTION_RULE",
        message: `Deduction rule at index ${index} has an invalid structure.`,
      });
      continue;
    }

    if (seenIds.has(rule.id)) {
      issues.push({
        code: "DUPLICATE_DEDUCTION_RULE_ID",
        message: `Deduction rule ID "${rule.id}" is duplicated.`,
      });
    }
    seenIds.add(rule.id);

    const provisionKey = rule.provision.trim().toLowerCase();

    if (seenProvisions.has(provisionKey)) {
      issues.push({
        code: "DUPLICATE_DEDUCTION_PROVISION",
        message: `More than one rule is registered for provision "${rule.provision}".`,
      });
    }
    seenProvisions.add(provisionKey);

    if (
      !["verified", "needs_review", "unverified", "superseded"].includes(
        rule.verificationStatus
      )
    ) {
      issues.push({
        code: "INVALID_RULE_VERIFICATION_STATUS",
        message: `Rule "${rule.id}" has an unsupported verification status.`,
      });
    }

    if (
      rule.eligibleEntities.length === 0 ||
      rule.eligibleRegimes.length === 0 ||
      rule.eligibleEntities.some(
        (entity) => !TAXPAYER_ENTITIES.includes(entity)
      ) ||
      rule.eligibleRegimes.some(
        (regime) => !TAX_REGIMES.includes(regime)
      ) ||
      new Set(rule.eligibleEntities).size !== rule.eligibleEntities.length ||
      new Set(rule.eligibleRegimes).size !== rule.eligibleRegimes.length
    ) {
      issues.push({
        code: "INCOMPLETE_OR_INVALID_RULE_SCOPE",
        message: `Rule "${rule.id}" has missing, unsupported, or duplicate entity/regime scope values.`,
      });
    }

    if (!isValidRulePeriod(rule)) {
      issues.push({
        code: "INVALID_DEDUCTION_RULE_PERIOD",
        message: `Rule "${rule.id}" has an invalid Act, period kind, or period label.`,
      });
    }

    if (
      rule.eligibilityRequirementIds.some(
        (id) => !isNonEmptyString(id)
      ) ||
      new Set(rule.eligibilityRequirementIds).size !==
        rule.eligibilityRequirementIds.length
    ) {
      issues.push({
        code: "INVALID_RULE_REQUIREMENTS",
        message: `Rule "${rule.id}" has invalid or duplicate requirement IDs.`,
      });
    }
  }

  return issues;
}

function assessClaim(
  claim: DeductionAssessmentClaim,
  taxpayer: IndiaTaxpayerProfile,
  period: IndiaTaxPeriod,
  rules: readonly DeductionAssessmentRule[]
): DeductionAssessmentLine {
  const issues: DeductionAssessmentIssue[] = [];

  const base: DeductionAssessmentLine = {
    deductionId: claim.id,
    provision: claim.provision,
    requestedAmountRupees: claim.amountRupees,
    status: "unknown",
    allowableAmountRupees: null,
    disallowedAmountRupees: null,
    missingRequirementIds: [],
    issues,
  };

  const rule = rules.find(
    (candidate) =>
      candidate.provision.trim().toLowerCase() ===
      claim.provision.trim().toLowerCase()
  );

  if (!rule) {
    issues.push({
      code: "NO_MATCHING_DEDUCTION_RULE",
      message: "No registered deduction rule matches this provision.",
    });
    return base;
  }

  base.matchedRuleId = rule.id;
  base.ruleVerificationStatus = rule.verificationStatus;

  if (!samePeriod(rule, period)) {
    base.status = "ineligible";
    issues.push({
      code: "DEDUCTION_RULE_PERIOD_MISMATCH",
      message: "The matched deduction rule does not apply to the selected period.",
    });
    return base;
  }

  if (!rule.eligibleEntities.includes(taxpayer.entity)) {
    base.status = "ineligible";
    issues.push({
      code: "TAXPAYER_ENTITY_NOT_SUPPORTED",
      message: "The taxpayer entity is outside the rule's declared scope.",
    });
    return base;
  }

  if (!rule.eligibleRegimes.includes(taxpayer.taxRegime)) {
    base.status = "ineligible";
    issues.push({
      code: "TAX_REGIME_NOT_SUPPORTED",
      message: "The selected tax regime is outside the rule's declared scope.",
    });
    return base;
  }

  if (rule.verificationStatus !== "verified") {
    base.status = "requires_review";
    issues.push({
      code: "DEDUCTION_RULE_NOT_VERIFIED",
      message: "The matched deduction rule is not verified. No allowable amount has been calculated.",
    });
    return base;
  }

  if (rule.perClaimCeiling.kind === "unknown") {
    base.status = "requires_review";
    issues.push({
      code: "DEDUCTION_CEILING_NOT_ESTABLISHED",
      message: "The rule's per-claim ceiling has not been established.",
    });
    return base;
  }

  if (claim.userConfirmed !== true) {
    base.status = "unknown";
    issues.push({
      code: "DEDUCTION_CLAIM_NOT_CONFIRMED",
      message: "The deduction claim has not been confirmed by the user.",
    });
    return base;
  }

  const confirmed = new Set(claim.confirmedRequirementIds ?? []);
  const failed = new Set(claim.failedRequirementIds ?? []);

  const failedRequirements = rule.eligibilityRequirementIds.filter(
    (id) => failed.has(id)
  );

  if (failedRequirements.length > 0) {
    base.status = "ineligible";
    issues.push({
      code: "ELIGIBILITY_REQUIREMENT_NOT_MET",
      message: `One or more declared eligibility requirements were not met: ${failedRequirements.join(", ")}.`,
    });
    return base;
  }

  const missing = rule.eligibilityRequirementIds.filter(
    (id) => !confirmed.has(id)
  );

  if (missing.length > 0) {
    base.status = "unknown";
    base.missingRequirementIds = missing;
    issues.push({
      code: "ELIGIBILITY_EVIDENCE_INCOMPLETE",
      message: "Required eligibility confirmations are missing.",
    });
    return base;
  }

  const allowable =
    rule.perClaimCeiling.kind === "unlimited"
      ? claim.amountRupees
      : Math.min(
          claim.amountRupees,
          rule.perClaimCeiling.amountRupees
        );

  base.status = "eligible";
  base.allowableAmountRupees = allowable;
  base.disallowedAmountRupees = claim.amountRupees - allowable;

  if (base.disallowedAmountRupees > 0) {
    issues.push({
      code: "PER_CLAIM_CEILING_APPLIED",
      message: "The requested amount exceeds the supplied per-claim ceiling.",
    });
  }

  return base;
}

export function assessIndiaDeductions(
  input: unknown
): DeductionAssessmentResult {
  if (!isRecord(input)) {
    return blocked("invalid", [{
      code: "INVALID_DEDUCTION_ASSESSMENT_INPUT",
      message: "Deduction assessment input must be an object.",
    }]);
  }

  const period = input.period as IndiaTaxPeriod;
  const taxpayer = input.taxpayer as IndiaTaxpayerProfile;
  const aggregation = input.incomeAggregation as IncomeAggregationResult;
  const deductions = input.deductions;

  if (Object.prototype.hasOwnProperty.call(input, "rules")) {
    return blocked("invalid", [{
      code: "CALLER_SUPPLIED_DEDUCTION_RULES_NOT_ALLOWED",
      message: "Deduction rules must come from the code-owned catalogue, not assessment input.",
    }]);
  }

  const rules = DEDUCTION_RULE_CATALOGUE;

  if (!period || !validateIndiaTaxPeriod(period).valid) {
    return blocked("invalid", [{
      code: "INVALID_TAX_PERIOD",
      message: "A valid tax period is required for deduction assessment.",
    }]);
  }

  if (!isRecord(taxpayer)) {
    return blocked("invalid", [{
      code: "INVALID_TAXPAYER_PROFILE",
      message: "A taxpayer profile is required.",
    }], { period });
  }

  if (
    typeof taxpayer.entity !== "string" ||
    !TAXPAYER_ENTITIES.includes(taxpayer.entity as TaxpayerEntity) ||
    typeof taxpayer.residentialStatus !== "string" ||
    !["resident", "resident_not_ordinarily_resident", "non_resident",
      "undetermined"].includes(taxpayer.residentialStatus) ||
    typeof taxpayer.taxRegime !== "string" ||
    !TAX_REGIMES.includes(taxpayer.taxRegime as TaxRegime)
  ) {
    return blocked("invalid", [{
      code: "INVALID_TAXPAYER_PROFILE",
      message: "The taxpayer profile contains unsupported values.",
    }], { period });
  }

  if (
    !isRecord(aggregation) ||
    aggregation.status !== "calculated" ||
    aggregation.calculationPerformed !== true ||
    !isValidAmount(aggregation.computedIncomeBeforeDeductionsRupees)
  ) {
    return blocked("requires_information", [{
      code: "INCOME_AGGREGATION_NOT_READY",
      message: "A successfully calculated income aggregation is required before assessing deductions.",
    }], { period });
  }

  if (
    !aggregation.period ||
    !validateIndiaTaxPeriod(aggregation.period).valid ||
    aggregation.period.act !== period.act ||
    aggregation.period.kind !== period.kind ||
    periodLabel(aggregation.period) !== periodLabel(period)
  ) {
    return blocked("invalid", [{
      code: "INCOME_AGGREGATION_PERIOD_MISMATCH",
      message: "Income aggregation and deduction assessment must use the same tax period.",
    }], { period });
  }

  if (!isDenseArray(deductions)) {
    return blocked("invalid", [{
      code: "INVALID_DEDUCTION_CLAIMS",
      message: "Deduction claims must be supplied as an array.",
    }], { period });
  }

  const catalogueIssues = validateRuleCatalogue(rules);
  if (catalogueIssues.length > 0) {
    return blocked("invalid", catalogueIssues, { period });
  }

  const claims = deductions as DeductionAssessmentClaim[];
  const seenIds = new Set<string>();
  const claimIssues: DeductionAssessmentIssue[] = [];

  for (let index = 0; index < claims.length; index += 1) {
    const claim: unknown = claims[index];

    if (
      !isRecord(claim) ||
      !isNonEmptyString(claim.id) ||
      !isNonEmptyString(claim.provision) ||
      !isNonEmptyString(claim.description) ||
      !isValidAmount(claim.amountRupees) ||
      typeof claim.userConfirmed !== "boolean" ||
      (
        claim.note !== undefined &&
        typeof claim.note !== "string"
      ) ||
      (
        claim.confirmedRequirementIds !== undefined &&
        (
          !isDenseArray(claim.confirmedRequirementIds) ||
          claim.confirmedRequirementIds.some(
            (id) => !isNonEmptyString(id)
          )
        )
      ) ||
      (
        claim.failedRequirementIds !== undefined &&
        (
          !isDenseArray(claim.failedRequirementIds) ||
          claim.failedRequirementIds.some(
            (id) => !isNonEmptyString(id)
          )
        )
      )
    ) {
      claimIssues.push({
        code: "INVALID_DEDUCTION_CLAIM",
        message: `Deduction claim at index ${index} has an invalid structure.`,
      });
      continue;
    }

    if (seenIds.has(claim.id)) {
      claimIssues.push({
        code: "DUPLICATE_DEDUCTION_CLAIM_ID",
        message: `Deduction claim ID "${claim.id}" is duplicated.`,
      });
    }
    seenIds.add(claim.id);

    const claimProvision = claim.provision;
    const confirmedIds: string[] =
      (claim.confirmedRequirementIds ?? []) as string[];
    const failedIds: string[] =
      (claim.failedRequirementIds ?? []) as string[];

    if (
      new Set(confirmedIds).size !== confirmedIds.length ||
      new Set(failedIds).size !== failedIds.length
    ) {
      claimIssues.push({
        code: "DUPLICATE_ELIGIBILITY_EVIDENCE",
        message: `Deduction claim "${claim.id}" contains duplicate eligibility evidence IDs.`,
      });
    }

    const confirmedSet = new Set(confirmedIds);
    const failedSet = new Set(failedIds);

    if (confirmedIds.some((id) => failedSet.has(id))) {
      claimIssues.push({
        code: "CONFLICTING_ELIGIBILITY_EVIDENCE",
        message: `Deduction claim "${claim.id}" reports the same requirement as both confirmed and failed.`,
      });
    }

    const matchingRule = (rules as DeductionAssessmentRule[]).find(
      (rule) =>
        rule.provision.trim().toLowerCase() ===
        claimProvision.trim().toLowerCase()
    );

    if (
      matchingRule &&
      [...confirmedIds, ...failedIds].some(
        (id) => !matchingRule.eligibilityRequirementIds.includes(id)
      )
    ) {
      claimIssues.push({
        code: "UNDECLARED_ELIGIBILITY_EVIDENCE",
        message: `Deduction claim "${claim.id}" contains evidence for a requirement not declared by its matched rule.`,
      });
    }
  }

  if (claimIssues.length > 0) {
    return blocked("invalid", claimIssues, { period });
  }

  const lines = claims.map((claim) =>
    assessClaim(
      claim,
      taxpayer as IndiaTaxpayerProfile,
      period,
      rules as DeductionAssessmentRule[]
    )
  );

  const requestedTotal = claims.reduce(
    (sum, claim) => sum + claim.amountRupees,
    0
  );

  if (!Number.isFinite(requestedTotal)) {
    return blocked("invalid", [{
      code: "DEDUCTION_TOTAL_OVERFLOW",
      message: "The requested deduction total exceeds the supported numeric range.",
    }], { period, lines });
  }

  const allEligible = lines.every(
    (line) => line.status === "eligible"
  );

  const anyReview = lines.some(
    (line) => line.status === "requires_review"
  );

  const anyUnknown = lines.some(
    (line) => line.status === "unknown"
  );

  const allowableTotal = allEligible
    ? lines.reduce(
        (sum, line) => sum + (line.allowableAmountRupees ?? 0),
        0
      )
    : null;

  if (allowableTotal !== null && !Number.isFinite(allowableTotal)) {
    return blocked("invalid", [{
      code: "ALLOWABLE_DEDUCTION_TOTAL_OVERFLOW",
      message: "The assessed allowable deduction total exceeds the supported numeric range.",
    }], { period, lines, requestedDeductionTotalRupees: requestedTotal });
  }

  const status: DeductionAssessmentResult["status"] =
    anyReview
      ? "requires_review"
      : anyUnknown
        ? "requires_information"
        : "calculated";

  return baseResult({
    status,
    calculationPerformed: true,
    period,
    requestedDeductionTotalRupees: requestedTotal,
    assessedAllowableDeductionTotalRupees: allowableTotal,
    lines,
  });
}
