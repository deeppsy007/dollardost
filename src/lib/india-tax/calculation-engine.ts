import {
  validateIndiaTaxCalculationInput,
} from "./calculation-input-validation.ts";

import {
  aggregateIndiaIncome,
} from "./income-aggregation.ts";

import {
  assessIndiaDeductions,
} from "./deduction-assessment.ts";

import {
  calculateIndiaSlabTax,
} from "./slab-calculation.ts";

import {
  getIndiaTaxRuleSet,
} from "./rules.ts";

import {
  assessSpecialRateIncome,
} from "./special-rate-assessment.ts";

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export type IndiaTaxEngineStatus =
  | "invalid_input"
  | "requires_information"
  | "needs_review"
  | "provisional_estimate";

export interface IndiaTaxCalculationEngineResult {
  status: IndiaTaxEngineStatus;

  calculationPerformed: boolean;

  // This engine deliberately does not calculate final liability.
  finalTaxLiabilityCalculated: false;
  finalTaxLiabilityRupees: null;
  rebateRupees: null;
  surchargeRupees: null;
  cessRupees: null;
  taxCreditsAppliedRupees: null;
  balanceTaxPayableRupees: null;

  period?: unknown;
  ruleSetId?: string;

  inputValidation: ReturnType<
    typeof validateIndiaTaxCalculationInput
  >;

  incomeAggregation: ReturnType<
    typeof aggregateIndiaTaxIncomeSafe
  >;

  deductionAssessment: ReturnType<
    typeof assessIndiaTaxDeductionsSafe
  >;

  specialRateAssessment: ReturnType<
    typeof assessSpecialRateIncome
  >;

  normalRateTaxableIncomeCandidateRupees: number | null;

  slabEstimate: ReturnType<
    typeof calculateIndiaSlabTaxSafe
  > | null;

  warnings: string[];
}

function aggregateIndiaTaxIncomeSafe(
  input: unknown,
) {
  return aggregateIndiaIncome(input);
}

function assessIndiaTaxDeductionsSafe(
  input: unknown,
) {
  return assessIndiaDeductions(input);
}

function calculateIndiaSlabTaxSafe(
  period: unknown,
  taxpayer: unknown,
  taxableIncome: unknown,
) {
  return calculateIndiaSlabTax(
    period,
    taxpayer,
    taxableIncome,
  );
}

function getWarnings(
  validation: ReturnType<
    typeof validateIndiaTaxCalculationInput
  >,
  income: ReturnType<typeof aggregateIndiaIncome>,
  deductions: ReturnType<typeof assessIndiaDeductions>,
  specialRates: ReturnType<typeof assessSpecialRateIncome>,
  slab: ReturnType<typeof calculateIndiaSlabTax> | null,
  ruleVerificationStatus?: string,
): string[] {
  const warnings: string[] = [];

  for (const issue of validation.warnings) {
    warnings.push(issue.message);
  }

  for (const warning of income.warnings) {
    warnings.push(warning);
  }

  for (const warning of deductions.warnings) {
    warnings.push(warning);
  }

  for (const issue of specialRates.issues) {
    warnings.push(issue.message);
  }

  if (slab) {
    for (const warning of slab.warnings) {
      warnings.push(warning);
    }

    if (slab.message) {
      warnings.push(slab.message);
    }
  }

  if (ruleVerificationStatus !== "verified") {
    warnings.push(
      "The selected tax rule set is not verified. " +
      "Any slab result is preliminary and must not be treated as final tax liability.",
    );
  }

  warnings.push(
    "Final tax liability is not calculated. Rebate, surcharge, " +
    "cess, special-rate tax integration, rounding, and tax credits " +
    "have not been completed or verified.",
  );

  return [...new Set(warnings)];
}

/**
 * Coordinates the existing India-tax validation, income,
 * deduction, and slab modules.
 *
 * This is intentionally NOT a final tax-liability calculator.
 * It may expose a preliminary normal-rate slab estimate only
 * when income and deductions have both been successfully assessed.
 */
export function calculateIndiaTax(
  input: unknown,
): IndiaTaxCalculationEngineResult {
  const validation =
    validateIndiaTaxCalculationInput(input);

  const inputRecord = isRecord(input)
    ? input
    : undefined;

  const period = inputRecord?.period;
  const taxpayer = inputRecord?.taxpayer;

  const ruleSetId =
    typeof inputRecord?.ruleSetId === "string"
      ? inputRecord.ruleSetId
      : undefined;

  const ruleSet = ruleSetId
    ? getIndiaTaxRuleSet(ruleSetId)
    : undefined;

  const incomeAggregation = aggregateIndiaIncome({
    period,
    incomeLines: inputRecord?.income,
    presumptiveCalculations:
      inputRecord?.presumptiveCalculations,
  });

  const deductionAssessment = assessIndiaDeductions({
    period,
    taxpayer,
    incomeAggregation,
    deductions: inputRecord?.deductions,
  });

  const specialRateAssessment = assessSpecialRateIncome(
    period ?? {},
    taxpayer,
    inputRecord?.income,
  );

  let taxableIncomeCandidate: number | null = null;
  let slabEstimate: ReturnType<
    typeof calculateIndiaSlabTax
  > | null = null;

  const incomeReady =
    incomeAggregation.status === "calculated" &&
    typeof incomeAggregation.normalRateIncomeRupees === "number" &&
    Number.isFinite(incomeAggregation.normalRateIncomeRupees);

  const deductionsReady =
    deductionAssessment.status === "calculated" &&
    typeof deductionAssessment.assessedAllowableDeductionTotalRupees === "number" &&
    Number.isFinite(
      deductionAssessment.assessedAllowableDeductionTotalRupees,
    );

  if (
    validation.valid &&
    incomeReady &&
    deductionsReady
  ) {
    taxableIncomeCandidate = Math.max(
      0,
      incomeAggregation.normalRateIncomeRupees -
        deductionAssessment.assessedAllowableDeductionTotalRupees,
    );

    slabEstimate = calculateIndiaSlabTax(
      period,
      taxpayer,
      taxableIncomeCandidate,
    );
  }

  const warnings = getWarnings(
    validation,
    incomeAggregation,
    deductionAssessment,
    specialRateAssessment,
    slabEstimate,
    ruleSet?.verificationStatus,
  );

  let status: IndiaTaxEngineStatus;

  if (
    !validation.valid ||
    incomeAggregation.status === "invalid" ||
    deductionAssessment.status === "invalid" ||
    specialRateAssessment.status === "invalid"
  ) {
    status = "invalid_input";
  } else if (
    validation.requiresInformation ||
    incomeAggregation.status === "requires_information" ||
    deductionAssessment.status === "requires_information" ||
    specialRateAssessment.status === "requires_information"
  ) {
    status = "requires_information";
  } else if (
    validation.requiresProfessionalReview ||
    incomeAggregation.status === "requires_review" ||
    deductionAssessment.status === "requires_review" ||
    specialRateAssessment.status === "needs_review" ||
    slabEstimate?.status === "requires_professional_review" ||
    ruleSet?.verificationStatus !== "verified"
  ) {
    status = "needs_review";
  } else if (
    slabEstimate?.status === "calculated" &&
    taxableIncomeCandidate !== null
  ) {
    status = "provisional_estimate";
  } else {
    status = "needs_review";
  }

  return {
    status,

    calculationPerformed:
      slabEstimate?.slabTaxRupees !== undefined,

    finalTaxLiabilityCalculated: false,
    finalTaxLiabilityRupees: null,
    rebateRupees: null,
    surchargeRupees: null,
    cessRupees: null,
    taxCreditsAppliedRupees: null,
    balanceTaxPayableRupees: null,

    ...(period !== undefined ? { period } : {}),
    ...(ruleSetId ? { ruleSetId } : {}),

    inputValidation: validation,
    incomeAggregation,
    deductionAssessment,
    specialRateAssessment,

    normalRateTaxableIncomeCandidateRupees:
      taxableIncomeCandidate,

    slabEstimate,

    warnings,
  };
}
