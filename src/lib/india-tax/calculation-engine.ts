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

import {
  calculateSpecialRateCapitalGains,
} from "./special-rate-calculation.ts";

import {
  assessPresumptiveLowerProfit,
} from "./presumptive-lower-profit.ts";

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

  // Optional detailed capital-gain calculation. This remains a provisional
  // estimate and never contributes to final tax liability.
  specialRateCapitalGainCalculation: ReturnType<
    typeof calculateSpecialRateCapitalGains
  > | null;

  normalRateTaxableIncomeCandidateRupees: number | null;

  slabEstimate: ReturnType<
    typeof calculateIndiaSlabTaxSafe
  > | null;

  warnings: string[];
  presumptiveLowerProfitAssessments: ReturnType<
    typeof assessPresumptiveLowerProfit
  >[];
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
  specialRateCapitalGains: ReturnType<typeof calculateSpecialRateCapitalGains> | null,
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

  if (specialRateCapitalGains) {
    warnings.push(...specialRateCapitalGains.warnings);
    if (specialRateCapitalGains.status === "requires_information") {
      warnings.push("Special-rate capital gains are incomplete; confirm the unresolved transaction facts.");
    }
    if (specialRateCapitalGains.status === "needs_review") {
      warnings.push("Special-rate capital-gain amounts are provisional only because the catalogue rules are not verified.");
    }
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
    ruleSetId,
    incomeLines: inputRecord?.income,
    presumptiveCalculations:
      inputRecord?.presumptiveCalculations,
    housePropertyAssessments:
      inputRecord?.housePropertyAssessments,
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

  const lowerProfitInputs = Array.isArray(
    inputRecord?.presumptiveLowerProfitAssessments,
  )
    ? inputRecord.presumptiveLowerProfitAssessments
    : [];

  // These are independent legal-condition assessments. They are deliberately
  // not passed into income aggregation or used to derive taxable income.
  const presumptiveLowerProfitAssessments =
    lowerProfitInputs.map(assessPresumptiveLowerProfit);

  const specialRateCapitalGainInput = inputRecord?.specialRateCapitalGains;
  const specialRateCapitalGainCalculation =
    isRecord(specialRateCapitalGainInput)
      ? calculateSpecialRateCapitalGains({
          period: period as Parameters<typeof calculateSpecialRateCapitalGains>[0]["period"],
          taxpayer: taxpayer as Parameters<typeof calculateSpecialRateCapitalGains>[0]["taxpayer"],
          lines: specialRateCapitalGainInput.lines as Parameters<typeof calculateSpecialRateCapitalGains>[0]["lines"],
        })
      : null;

  let taxableIncomeCandidate: number | null = null;
  let slabEstimate: ReturnType<
    typeof calculateIndiaSlabTax
  > | null = null;

  const normalRateIncome = incomeAggregation.normalRateIncomeRupees;
  const allowableDeductions =
    deductionAssessment.assessedAllowableDeductionTotalRupees;

  if (
    validation.valid &&
    incomeAggregation.status === "calculated" &&
    deductionAssessment.status === "calculated" &&
    typeof normalRateIncome === "number" &&
    Number.isFinite(normalRateIncome) &&
    typeof allowableDeductions === "number" &&
    Number.isFinite(allowableDeductions)
  ) {
    taxableIncomeCandidate = Math.max(
      0,
      normalRateIncome - allowableDeductions,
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
    specialRateCapitalGainCalculation,
    slabEstimate,
    ruleSet?.verificationStatus,
  );

  for (const assessment of presumptiveLowerProfitAssessments) {
    warnings.push(...assessment.reasons.map(
      (reason) => `Presumptive lower-profit assessment: ${reason}`,
    ));

    warnings.push(
      `Presumptive lower-profit source: ${assessment.source.provision}. ` +
      `Threshold basis: ${assessment.source.thresholdBasis}. ` +
      "This assessment is provisional; verify the applicable legislation, " +
      "thresholds, and all statutory conditions before relying on it.",
    );

    if (
      assessment.booksStatus === "required_under_section_62" ||
      assessment.booksStatus === "requires_separate_section_44AA_review"
    ) {
      warnings.push(
        `Independent books obligation: ${assessment.booksStatus}. ` +
        "This is separate from the lower-profit audit trigger.",
      );
    }
  }

  let status: IndiaTaxEngineStatus;

  if (
    !validation.valid ||
    incomeAggregation.status === "invalid" ||
    deductionAssessment.status === "invalid" ||
    specialRateAssessment.status === "invalid" ||
    specialRateCapitalGainCalculation?.status === "invalid_input"
  ) {
    status = "invalid_input";
  } else if (
    validation.requiresInformation ||
    incomeAggregation.status === "requires_information" ||
    presumptiveLowerProfitAssessments.some(
      (assessment) => assessment.status === "needs_information",
    ) ||
    deductionAssessment.status === "requires_information" ||
    specialRateAssessment.status === "requires_information" ||
    specialRateCapitalGainCalculation?.status === "requires_information"
  ) {
    status = "requires_information";
  } else if (
    validation.requiresProfessionalReview ||
    incomeAggregation.status === "requires_review" ||
    presumptiveLowerProfitAssessments.some(
      (assessment) =>
        assessment.status === "requires_review" ||
        assessment.status === "audit_triggered" ||
        assessment.status === "threshold_not_exceeded",
    ) ||
    deductionAssessment.status === "requires_review" ||
    specialRateAssessment.status === "needs_review" ||
    specialRateCapitalGainCalculation?.status === "needs_review" ||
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
    specialRateCapitalGainCalculation,

    normalRateTaxableIncomeCandidateRupees:
      taxableIncomeCandidate,

    slabEstimate,

    presumptiveLowerProfitAssessments,

    warnings,
  };
}
