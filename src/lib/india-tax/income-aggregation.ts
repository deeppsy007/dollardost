import type {
  IndiaTaxPeriod,
  TaxIncomeLine,
} from "./types.ts";

import {
  validateTaxIncomeLines,
} from "./income-validation.ts";

import type {
  PresumptiveIncomeCalculationResult,
} from "./presumptive-income.ts";

export type IncomeAggregationStatus =
  | "calculated"
  | "invalid"
  | "requires_information"
  | "requires_review";

export interface PresumptiveIncomeLink {
  incomeLineId: string;
  result: PresumptiveIncomeCalculationResult;
}

export interface IncomeAggregationInput {
  period: unknown;
  incomeLines: unknown;
  presumptiveCalculations?: unknown;
  housePropertyAssessments?: unknown;
  ruleSetId?: unknown;
}

export interface IncomeAggregationIssue {
  code: string;
  severity: "blocking" | "warning";
  incomeLineId?: string;
  message: string;
}

export interface IncomeAggregationLineResult {
  incomeLineId: string;
  description: string;
  head: string;
  treatment: string;
  calculationMethod:
    | "gross_amount"
    | "actual_accounts"
    | "presumptive"
    | "house_property";
  grossAmountRupees: number;
  allowableExpensesRupees: number;
  computedIncomeRupees: number | null;
  classification:
    | "normal_rate"
    | "special_rate"
    | "exempt"
    | "requires_review";
  presumptiveScheme?: string;
  presumptiveCalculationStatus?: string;
}

export interface IncomeAggregationResult {
  status: IncomeAggregationStatus;
  calculationPerformed: boolean;
  period?: IndiaTaxPeriod;

  incomeLineCount: number;
  calculatedLineCount: number;

  grossIncomeAndReceiptsRupees: number | null;
  actualAccountingExpensesRupees: number | null;

  normalRateIncomeRupees: number | null;
  specialRateIncomeRupees: number | null;
  exemptIncomeRupees: number | null;

  // Subtotals from successfully calculated lines only.
  // These may be partial and must never be used as taxable-income totals.
  calculatedNormalRateIncomeRupees: number | null;
  calculatedSpecialRateIncomeRupees: number | null;
  calculatedExemptIncomeRupees: number | null;

  // Sum of income requiring normal or special tax treatment.
  // Exempt income is excluded.
  computedIncomeBeforeDeductionsRupees: number | null;

  // Not calculated by this module.
  deductionsRupees: null;
  taxableIncomeRupees: null;
  taxLiabilityRupees: null;

  lines: IncomeAggregationLineResult[];
  issues: IncomeAggregationIssue[];
  warnings: string[];
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isAmount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function samePeriod(
  a: unknown,
  b: unknown
): boolean {
  if (!isRecord(a) || !isRecord(b)) {
    return false;
  }

  if (a.kind !== b.kind || a.act !== b.act) {
    return false;
  }

  if (a.kind === "assessment_year") {
    return (
      b.kind === "assessment_year" &&
      a.assessmentYear === b.assessmentYear &&
      a.previousYear === b.previousYear
    );
  }

  if (a.kind === "tax_year") {
    return (
      b.kind === "tax_year" &&
      a.taxYear === b.taxYear &&
      a.financialYear === b.financialYear
    );
  }

  return false;
}

function makeIssue(
  code: string,
  message: string,
  severity: "blocking" | "warning" = "blocking",
  incomeLineId?: string
): IncomeAggregationIssue {
  return {
    code,
    severity,
    ...(incomeLineId ? { incomeLineId } : {}),
    message,
  };
}

function baseResult(
  overrides: Partial<IncomeAggregationResult> = {}
): IncomeAggregationResult {
  return {
    status: "requires_information",
    calculationPerformed: false,

    incomeLineCount: 0,
    calculatedLineCount: 0,

    grossIncomeAndReceiptsRupees: null,
    actualAccountingExpensesRupees: null,

    normalRateIncomeRupees: null,
    specialRateIncomeRupees: null,
    exemptIncomeRupees: null,

    calculatedNormalRateIncomeRupees: null,
    calculatedSpecialRateIncomeRupees: null,
    calculatedExemptIncomeRupees: null,

    computedIncomeBeforeDeductionsRupees: null,

    deductionsRupees: null,
    taxableIncomeRupees: null,
    taxLiabilityRupees: null,

    lines: [],
    issues: [],
    warnings: [
      "Income aggregation does not calculate deductions.",
      "Income aggregation does not calculate taxable income or final tax liability.",
      "Special-rate income is kept separate from normal-rate income.",
      "Exempt income is reported separately and excluded from computed income before deductions.",
    ],

    ...overrides,
  };
}

function blocked(
  status: IncomeAggregationStatus,
  issues: IncomeAggregationIssue[],
  overrides: Partial<IncomeAggregationResult> = {}
): IncomeAggregationResult {
  return baseResult({
    status,
    calculationPerformed: false,
    issues,
    ...overrides,
  });
}

function validatePresumptiveLink(
  line: Record<string, unknown>,
  link: unknown,
  period: unknown
): {
  valid: boolean;
  amount?: number;
  status?: string;
  issues: IncomeAggregationIssue[];
} {
  const lineId =
    typeof line.id === "string"
      ? line.id
      : undefined;

  const issues: IncomeAggregationIssue[] = [];

  if (!isRecord(link)) {
    return {
      valid: false,
      issues: [
        makeIssue(
          "MISSING_PRESUMPTIVE_RESULT",
          "A presumptive income line requires a linked presumptive calculation result.",
          "blocking",
          lineId
        ),
      ],
    };
  }

  if (link.status !== "calculated") {
    return {
      valid: false,
      status: typeof link.status === "string"
        ? link.status
        : "unknown",
      issues: [
        makeIssue(
          "PRESUMPTIVE_CALCULATION_NOT_COMPLETE",
          "The linked presumptive calculation did not produce a calculated result.",
          "blocking",
          lineId
        ),
      ],
    };
  }

  if (link.calculationPerformed !== true) {
    issues.push(
      makeIssue(
        "PRESUMPTIVE_RESULT_NOT_CALCULATED",
        "The presumptive result does not confirm that a calculation was performed.",
        "blocking",
        lineId
      )
    );
  }

  if (
    link.scheme !== line.presumptiveScheme
  ) {
    issues.push(
      makeIssue(
        "PRESUMPTIVE_SCHEME_MISMATCH",
        "The presumptive calculation scheme does not match the income line.",
        "blocking",
        lineId
      )
    );
  }

  if (!samePeriod(link.period, period)) {
    issues.push(
      makeIssue(
        "PRESUMPTIVE_PERIOD_MISMATCH",
        "The presumptive calculation period does not match the aggregation period.",
        "blocking",
        lineId
      )
    );
  }

  if (
    !isAmount(link.presumptiveIncomeRupees)
  ) {
    issues.push(
      makeIssue(
        "INVALID_PRESUMPTIVE_INCOME_AMOUNT",
        "The presumptive result must contain a finite, non-negative income amount.",
        "blocking",
        lineId
      )
    );
  }

  if (
    link.grossReceiptsRupees !== line.grossAmountRupees
  ) {
    issues.push(
      makeIssue(
        "PRESUMPTIVE_RECEIPTS_MISMATCH",
        "Presumptive calculation receipts must exactly match the income line gross amount.",
        "blocking",
        lineId
      )
    );
  }

  if (issues.length > 0) {
    return {
      valid: false,
      issues,
    };
  }

  return {
    valid: true,
    amount: link.presumptiveIncomeRupees as number,
    status: link.status,
    issues: [],
  };
}

function isSignedAmount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
}

function validateHousePropertyAssessment(
  line: Record<string, unknown>,
  assessment: unknown,
  period: unknown,
  expectedRuleSetId: unknown
): {
  valid: boolean;
  amount?: number;
  issues: IncomeAggregationIssue[];
} {
  const lineId =
    typeof line.id === "string" ? line.id : undefined;

  const fail = (
    code: string,
    message: string
  ) => ({
    valid: false,
    issues: [
      makeIssue(code, message, "blocking", lineId),
    ],
  });

  if (!isRecord(assessment)) {
    return fail(
      "MISSING_HOUSE_PROPERTY_ASSESSMENT",
      "A house-property income line requires a linked house-property assessment."
    );
  }

  if (
    typeof expectedRuleSetId !== "string" ||
    expectedRuleSetId.trim().length === 0
  ) {
    return fail(
      "HOUSE_PROPERTY_RULESET_ID_REQUIRED",
      "A house-property assessment can only be aggregated when the expected ruleset ID is supplied."
    );
  }

  const issues: IncomeAggregationIssue[] = [];

  if (assessment.status !== "calculated") {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_ASSESSMENT_NOT_CALCULATED",
        "The linked house-property assessment is not in calculated status.",
        "blocking",
        lineId
      )
    );
  }

  if (assessment.calculationPerformed !== true) {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_CALCULATION_NOT_PERFORMED",
        "The linked house-property assessment does not confirm that a calculation was performed.",
        "blocking",
        lineId
      )
    );
  }

  if (assessment.incomeLineId !== lineId) {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_INCOME_LINE_MISMATCH",
        "The house-property assessment income-line ID does not match the linked income line.",
        "blocking",
        lineId
      )
    );
  }

  if (!samePeriod(assessment.period, period)) {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_PERIOD_MISMATCH",
        "The house-property assessment period does not match the aggregation period.",
        "blocking",
        lineId
      )
    );
  }

  if (
    !isRecord(period) ||
    assessment.act !== period.act
  ) {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_ACT_MISMATCH",
        "The house-property assessment Act does not match the aggregation period Act.",
        "blocking",
        lineId
      )
    );
  }

  if (assessment.ruleSetId !== expectedRuleSetId) {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_RULESET_MISMATCH",
        "The house-property assessment ruleset does not match the ruleset selected for aggregation.",
        "blocking",
        lineId
      )
    );
  }

  if (assessment.ruleVerificationStatus !== "verified") {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_RULES_NOT_VERIFIED",
        "House-property assessment rules are not verified and cannot be used in aggregation.",
        "blocking",
        lineId
      )
    );
  }

  if (
    !Number.isInteger(assessment.propertyCount) ||
    (assessment.propertyCount as number) <= 0 ||
    !Array.isArray(assessment.properties) ||
    assessment.properties.length !== assessment.propertyCount ||
    assessment.calculatedPropertyCount !== assessment.propertyCount
  ) {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_PROPERTY_COUNT_MISMATCH",
        "The assessment property counts do not consistently describe all calculated properties.",
        "blocking",
        lineId
      )
    );
  }

  const validateRuleReferences = (
    references: unknown,
    scope: string
  ) => {
    if (!Array.isArray(references) || references.length === 0) {
      issues.push(
        makeIssue(
          "HOUSE_PROPERTY_RULE_REFERENCES_MISSING",
          `${scope} has no applied rule references.`,
          "blocking",
          lineId
        )
      );
      return;
    }

    for (const reference of references) {
      if (
        !isRecord(reference) ||
        typeof reference.ruleId !== "string" ||
        reference.ruleId.trim().length === 0 ||
        reference.ruleSetId !== expectedRuleSetId ||
        !isRecord(period) ||
        reference.act !== period.act ||
        !samePeriod(reference.applicablePeriod, period) ||
        reference.verificationStatus !== "verified" ||
        !Array.isArray(reference.sourceReferences) ||
        reference.sourceReferences.length === 0
      ) {
        issues.push(
          makeIssue(
            "HOUSE_PROPERTY_RULE_REFERENCE_INVALID",
            `${scope} contains a missing, mismatched, or unverified applied rule reference.`,
            "blocking",
            lineId
          )
        );
        return;
      }

      for (const source of reference.sourceReferences) {
        if (
          !isRecord(source) ||
          typeof source.title !== "string" ||
          source.title.trim().length === 0 ||
          typeof source.authority !== "string" ||
          source.authority.trim().length === 0 ||
          typeof source.url !== "string" ||
          !/^https:\/\/\S+$/i.test(source.url) ||
          typeof source.checkedOn !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(source.checkedOn) ||
          !Number.isFinite(Date.parse(source.checkedOn))
        ) {
          issues.push(
            makeIssue(
              "HOUSE_PROPERTY_RULE_SOURCE_INVALID",
              `${scope} contains a rule source without a valid title, authority, HTTPS URL, or checked-on date.`,
              "blocking",
              lineId
            )
          );
          return;
        }
      }
    }
  };

  validateRuleReferences(
    assessment.appliedRuleReferences,
    "The assessment"
  );

  let allocatedTotal = 0;
  const propertyIds = new Set<string>();

  if (Array.isArray(assessment.properties)) {
    for (const property of assessment.properties) {
      if (!isRecord(property)) {
        issues.push(
          makeIssue(
            "HOUSE_PROPERTY_RESULT_INVALID",
            "A house-property assessment contains an invalid property result.",
            "blocking",
            lineId
          )
        );
        continue;
      }

      if (
        typeof property.propertyId !== "string" ||
        property.propertyId.trim().length === 0 ||
        propertyIds.has(property.propertyId)
      ) {
        issues.push(
          makeIssue(
            "HOUSE_PROPERTY_PROPERTY_ID_INVALID",
            "Each calculated property must have a unique, non-empty property ID.",
            "blocking",
            lineId
          )
        );
      } else {
        propertyIds.add(property.propertyId);
      }

      if (
        property.status !== "calculated" ||
        property.incomeLineId !== lineId
      ) {
        issues.push(
          makeIssue(
            "HOUSE_PROPERTY_PROPERTY_RESULT_NOT_CALCULATED",
            "Every property result must be calculated and linked to the same income line.",
            "blocking",
            lineId
          )
        );
      }

      if (!isSignedAmount(property.computedPropertyIncomeRupees)) {
        issues.push(
          makeIssue(
            "HOUSE_PROPERTY_COMPUTED_AMOUNT_INVALID",
            "Every property result must contain a finite computed property-income amount.",
            "blocking",
            lineId
          )
        );
      }

      if (!isSignedAmount(property.allocationToTaxpayerRupees)) {
        issues.push(
          makeIssue(
            "HOUSE_PROPERTY_TAXPAYER_ALLOCATION_INVALID",
            "Every property result must contain a finite taxpayer-allocated amount.",
            "blocking",
            lineId
          )
        );
      } else {
        allocatedTotal += property.allocationToTaxpayerRupees;
      }

      validateRuleReferences(
        property.appliedRuleReferences,
        "A property result"
      );
    }
  }

  if (!isSignedAmount(assessment.computedHousePropertyIncomeRupees)) {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_TOTAL_INVALID",
        "The assessment must contain a finite computed house-property income total.",
        "blocking",
        lineId
      )
    );
  } else if (
    Math.abs(
      allocatedTotal - assessment.computedHousePropertyIncomeRupees
    ) > 0.01
  ) {
    issues.push(
      makeIssue(
        "HOUSE_PROPERTY_ALLOCATION_TOTAL_MISMATCH",
        "The assessment total does not equal the sum of taxpayer-allocated property amounts.",
        "blocking",
        lineId
      )
    );
  }

  if (issues.length > 0) {
    return {
      valid: false,
      issues,
    };
  }

  return {
    valid: true,
    amount: assessment.computedHousePropertyIncomeRupees as number,
    issues: [],
  };
}
export function aggregateIndiaIncome(
  input: unknown
): IncomeAggregationResult {
  if (!isRecord(input)) {
    return blocked("invalid", [
      makeIssue(
        "INVALID_AGGREGATION_INPUT",
        "Aggregation input must be an object."
      ),
    ]);
  }

  const validation = validateTaxIncomeLines(
    input.incomeLines,
    input.period
  );

  if (!validation.valid) {
    return blocked(
      "invalid",
      validation.errors.map((error) =>
        makeIssue(
          error.code,
          error.message,
          "blocking",
          error.lineId
        )
      )
    );
  }

  const incomeLines = input.incomeLines as TaxIncomeLine[];

  const linksInput =
    input.presumptiveCalculations === undefined
      ? []
      : input.presumptiveCalculations;

  if (!Array.isArray(linksInput)) {
    return blocked("invalid", [
      makeIssue(
        "PRESUMPTIVE_LINKS_NOT_ARRAY",
        "Presumptive calculation links must be an array."
      ),
    ]);
  }

  const linkMap = new Map<string, unknown>();
  const linkIssues: IncomeAggregationIssue[] = [];

  for (let index = 0; index < linksInput.length; index += 1) {
    const candidate = linksInput[index];

    if (!isRecord(candidate)) {
      linkIssues.push(
        makeIssue(
          "INVALID_PRESUMPTIVE_LINK",
          `Presumptive calculation link ${index + 1} must be an object.`
        )
      );
      continue;
    }

    if (
      typeof candidate.incomeLineId !== "string" ||
      candidate.incomeLineId.trim().length === 0
    ) {
      linkIssues.push(
        makeIssue(
          "INVALID_PRESUMPTIVE_LINK_ID",
          `Presumptive calculation link ${index + 1} requires an income-line ID.`
        )
      );
      continue;
    }

    if (linkMap.has(candidate.incomeLineId)) {
      linkIssues.push(
        makeIssue(
          "DUPLICATE_PRESUMPTIVE_LINK",
          "Only one presumptive calculation may be linked to an income line.",
          "blocking",
          candidate.incomeLineId
        )
      );
      continue;
    }

    linkMap.set(
      candidate.incomeLineId,
      candidate.result
    );
  }

  if (linkIssues.length > 0) {
    return blocked("invalid", linkIssues);
  }

  const lineIds = new Set(
    incomeLines.map((line) => line.id)
  );

  for (const linkId of linkMap.keys()) {
    if (!lineIds.has(linkId)) {
      linkIssues.push(
        makeIssue(
          "UNKNOWN_PRESUMPTIVE_INCOME_LINE",
          "A presumptive result references an income-line ID that does not exist.",
          "blocking",
          linkId
        )
      );
    }
  }

  for (const linkId of linkMap.keys()) {
    const linkedLine = incomeLines.find((line) => line.id === linkId);

    if (linkedLine && linkedLine.businessMethod !== "presumptive") {
      linkIssues.push(
        makeIssue(
          "UNEXPECTED_PRESUMPTIVE_RESULT",
          "A presumptive calculation is linked to an income line that is not marked presumptive.",
          "blocking",
          linkId
        )
      );
    }
  }
  if (linkIssues.length > 0) {
    return blocked("invalid", linkIssues);
  }

  const housePropertyLinksInput =
    input.housePropertyAssessments === undefined
      ? []
      : input.housePropertyAssessments;

  if (!Array.isArray(housePropertyLinksInput)) {
    return blocked("invalid", [
      makeIssue(
        "HOUSE_PROPERTY_LINKS_NOT_ARRAY",
        "House-property assessment links must be an array."
      ),
    ]);
  }

  const housePropertyLinkMap = new Map<string, unknown>();
  const housePropertyLinkIssues: IncomeAggregationIssue[] = [];

  for (
    let index = 0;
    index < housePropertyLinksInput.length;
    index += 1
  ) {
    const candidate = housePropertyLinksInput[index];

    if (!isRecord(candidate)) {
      housePropertyLinkIssues.push(
        makeIssue(
          "INVALID_HOUSE_PROPERTY_LINK",
          `House-property assessment link ${index + 1} must be an object.`
        )
      );
      continue;
    }

    if (
      typeof candidate.incomeLineId !== "string" ||
      candidate.incomeLineId.trim().length === 0
    ) {
      housePropertyLinkIssues.push(
        makeIssue(
          "INVALID_HOUSE_PROPERTY_LINK_ID",
          `House-property assessment link ${index + 1} requires an income-line ID.`
        )
      );
      continue;
    }

    if (housePropertyLinkMap.has(candidate.incomeLineId)) {
      housePropertyLinkIssues.push(
        makeIssue(
          "DUPLICATE_HOUSE_PROPERTY_LINK",
          "Only one house-property assessment may be linked to an income line.",
          "blocking",
          candidate.incomeLineId
        )
      );
      continue;
    }

    housePropertyLinkMap.set(
      candidate.incomeLineId,
      candidate.result
    );
  }

  const lineById = new Map(
    incomeLines.map((line) => [line.id, line])
  );

  for (const linkId of housePropertyLinkMap.keys()) {
    const linkedLine = lineById.get(linkId);

    if (!linkedLine) {
      housePropertyLinkIssues.push(
        makeIssue(
          "UNKNOWN_HOUSE_PROPERTY_INCOME_LINE",
          "A house-property assessment references an income-line ID that does not exist.",
          "blocking",
          linkId
        )
      );
    } else if (linkedLine.head !== "house_property") {
      housePropertyLinkIssues.push(
        makeIssue(
          "UNEXPECTED_HOUSE_PROPERTY_ASSESSMENT",
          "A house-property assessment is linked to an income line that is not classified under house property.",
          "blocking",
          linkId
        )
      );
    }
  }

  if (housePropertyLinkIssues.length > 0) {
    return blocked("invalid", housePropertyLinkIssues);
  }
  const lineResults: IncomeAggregationLineResult[] = [];
  const issues: IncomeAggregationIssue[] = [];

  let grossTotal = 0;
  let expensesTotal = 0;
  let normalTotal = 0;
  let specialTotal = 0;
  let exemptTotal = 0;
  let calculatedCount = 0;

  for (const line of incomeLines) {
    const gross = line.grossAmountRupees;
    const expenses =
      line.allowableExpensesRupees ?? 0;

    grossTotal += gross;

    let computed: number | null = null;
    let calculationMethod:
      IncomeAggregationLineResult["calculationMethod"] =
        "gross_amount";

    let presumptiveStatus: string | undefined;

    if (line.head === "house_property") {
      calculationMethod = "house_property";

      const linkedAssessment = housePropertyLinkMap.get(line.id);

      if (linkedAssessment === undefined) {
        issues.push(
          makeIssue(
            "MISSING_HOUSE_PROPERTY_ASSESSMENT",
            "A house-property income line requires a linked, verified, calculated house-property assessment.",
            "blocking",
            line.id
          )
        );
      } else {
        const assessmentCheck = validateHousePropertyAssessment(
          line as unknown as Record<string, unknown>,
          linkedAssessment,
          input.period,
          input.ruleSetId
        );

        if (!assessmentCheck.valid) {
          issues.push(...assessmentCheck.issues);
        } else {
          computed = assessmentCheck.amount ?? null;
        }
      }
    } else if (line.businessMethod === "actual_accounts") {
      calculationMethod = "actual_accounts";

      if (expenses > gross) {
        issues.push(
          makeIssue(
            "EXPENSES_EXCEED_GROSS_INCOME",
            "Actual-accounting expenses cannot exceed the gross amount for an income line.",
            "blocking",
            line.id
          )
        );
        computed = null;
      } else {
        computed = gross - expenses;
        expensesTotal += expenses;
      }
    } else if (line.businessMethod === "presumptive") {
      calculationMethod = "presumptive";

      const presumptiveCheck = validatePresumptiveLink(
        line as unknown as Record<string, unknown>,
        linkMap.get(line.id),
        input.period
      );

      if (!presumptiveCheck.valid) {
        issues.push(...presumptiveCheck.issues);
        computed = null;
      } else {
        computed = presumptiveCheck.amount!;
        presumptiveStatus = presumptiveCheck.status;
      }
    } else {
      calculationMethod = "gross_amount";
      computed = null;
      issues.push(
        makeIssue(
          "MISSING_HEAD_CALCULATION",
          "This income head requires a verified head-specific computation for the selected tax period. Gross amounts cannot be treated as taxable income by default.",
          "blocking",
          line.id
        )
      );
    }

    let classification:
      IncomeAggregationLineResult["classification"];

    if (line.treatment === "normal_rates") {
      classification = "normal_rate";
    } else if (line.treatment === "special_rate") {
      classification = "special_rate";
    } else if (line.treatment === "exempt") {
      classification = "exempt";
    } else {
      classification = "requires_review";
      issues.push(
        makeIssue(
          "INCOME_TREATMENT_REQUIRES_REVIEW",
          "This income line is marked as requiring review and cannot be included in a completed aggregation.",
          "blocking",
          line.id
        )
      );
    }

    if (
      line.head === "special_rate" &&
      line.treatment !== "special_rate"
    ) {
      issues.push(
        makeIssue(
          "SPECIAL_RATE_HEAD_TREATMENT_MISMATCH",
          "Income classified under the special-rate head must use special-rate treatment.",
          "blocking",
          line.id
        )
      );
    }

    if (computed !== null) {
      calculatedCount += 1;

      if (classification === "normal_rate") {
        normalTotal += computed;
      } else if (classification === "special_rate") {
        specialTotal += computed;
      } else if (classification === "exempt") {
        exemptTotal += computed;
      }
    }

    lineResults.push({
      incomeLineId: line.id,
      description: line.description,
      head: line.head,
      treatment: line.treatment,
      calculationMethod,
      grossAmountRupees: gross,
      allowableExpensesRupees: expenses,
      computedIncomeRupees: computed,
      classification,
      ...(line.presumptiveScheme
        ? { presumptiveScheme: line.presumptiveScheme }
        : {}),
      ...(presumptiveStatus
        ? { presumptiveCalculationStatus: presumptiveStatus }
        : {}),
    });
  }

  if (issues.length > 0) {
    const hasInformationIssue = issues.every(
      (issue) =>
        issue.code === "MISSING_PRESUMPTIVE_RESULT" ||
        issue.code === "MISSING_HEAD_CALCULATION" ||
        issue.code === "MISSING_HOUSE_PROPERTY_ASSESSMENT"
    );

    return blocked(
      hasInformationIssue
        ? "requires_information"
        : "requires_review",
      issues,
      {
        period: input.period as IndiaTaxPeriod,
        incomeLineCount: incomeLines.length,
        calculatedLineCount: calculatedCount,

        calculatedNormalRateIncomeRupees: normalTotal,
        calculatedSpecialRateIncomeRupees: specialTotal,
        calculatedExemptIncomeRupees: exemptTotal,

        lines: lineResults,
      }
    );
  }

  const computedBeforeDeductions =
    normalTotal + specialTotal;

  return baseResult({
    status: "calculated",
    calculationPerformed: true,
    period: input.period as IndiaTaxPeriod,

    incomeLineCount: incomeLines.length,
    calculatedLineCount: calculatedCount,

    grossIncomeAndReceiptsRupees: grossTotal,
    actualAccountingExpensesRupees: expensesTotal,

    normalRateIncomeRupees: normalTotal,
    specialRateIncomeRupees: specialTotal,
    exemptIncomeRupees: exemptTotal,

    calculatedNormalRateIncomeRupees: normalTotal,
    calculatedSpecialRateIncomeRupees: specialTotal,
    calculatedExemptIncomeRupees: exemptTotal,

    computedIncomeBeforeDeductionsRupees:
      computedBeforeDeductions,

    lines: lineResults,
    issues: [],
  });
}
