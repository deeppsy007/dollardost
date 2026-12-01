import test from "node:test";
import assert from "node:assert/strict";

import {
  calculateIndiaTax,
} from "./calculation-engine.ts";

test("invalid input is rejected without calculating tax", () => {
  const result = calculateIndiaTax(null);

  assert.equal(result.status, "invalid_input");
  assert.equal(result.calculationPerformed, false);

  assert.equal(
    result.finalTaxLiabilityCalculated,
    false,
  );

  assert.equal(
    result.finalTaxLiabilityRupees,
    null,
  );

  assert.equal(result.slabEstimate, null);
  assert.equal(
    result.normalRateTaxableIncomeCandidateRupees,
    null,
  );
});

test("empty object does not produce a tax estimate", () => {
  const result = calculateIndiaTax({});

  assert.equal(result.status, "invalid_input");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.slabEstimate, null);
  assert.equal(result.finalTaxLiabilityRupees, null);
});

test("final-liability fields remain unavailable in every result", () => {
  const result = calculateIndiaTax({
    period: {},
    taxpayer: {},
    income: [],
    deductions: [],
    payments: {},
    ruleSetId: "invalid-rule-set",
  });

  assert.equal(
    result.finalTaxLiabilityCalculated,
    false,
  );

  assert.equal(
    result.finalTaxLiabilityRupees,
    null,
  );

  assert.equal(result.rebateRupees, null);
  assert.equal(result.surchargeRupees, null);
  assert.equal(result.cessRupees, null);
  assert.equal(result.taxCreditsAppliedRupees, null);
  assert.equal(result.balanceTaxPayableRupees, null);
});


test("valid input completes the provisional orchestration path", () => {
  const result = calculateIndiaTax({
    period: {
      kind: "tax_year",
      act: "income_tax_act_2025",
      taxYear: "2026-27",
      financialYear: "2026-27",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "new",
    },
    income: [],
    deductions: [],
    payments: {
      tdsRupees: 0,
      tcsRupees: 0,
      advanceTaxRupees: 0,
      selfAssessmentTaxRupees: 0,
    },
    ruleSetId: "india-ty-2026-27-new-act",
  });

  assert.equal(result.inputValidation.valid, true);

  assert.equal(
    result.incomeAggregation.status,
    "calculated",
  );

  assert.equal(
    result.incomeAggregation.normalRateIncomeRupees,
    0,
  );

  assert.equal(
    result.deductionAssessment.status,
    "calculated",
  );

  assert.equal(
    result.deductionAssessment.assessedAllowableDeductionTotalRupees,
    0,
  );

  assert.equal(
    result.normalRateTaxableIncomeCandidateRupees,
    0,
  );

  assert.ok(result.slabEstimate);

  assert.equal(
    typeof result.slabEstimate.slabTaxRupees,
    "number",
  );

  assert.equal(result.calculationPerformed, true);

  // Rules are still unverified: this must not become a final calculation.
  assert.equal(result.status, "needs_review");

  assert.equal(
    result.finalTaxLiabilityCalculated,
    false,
  );

  assert.equal(
    result.finalTaxLiabilityRupees,
    null,
  );

  assert.equal(result.rebateRupees, null);
  assert.equal(result.surchargeRupees, null);
  assert.equal(result.cessRupees, null);
  assert.equal(result.taxCreditsAppliedRupees, null);
  assert.equal(result.balanceTaxPayableRupees, null);
});

test("actual-accounting business income flows through the provisional engine", () => {
  const result = calculateIndiaTax({
    period: {
      kind: "tax_year",
      act: "income_tax_act_2025",
      taxYear: "2026-27",
      financialYear: "2026-27",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "new",
    },
    income: [
      {
        id: "business-income-1",
        description: "Freelance business income",
        head: "business_profession",
        grossAmountRupees: 100000,
        treatment: "normal_rates",
        businessMethod: "actual_accounts",
        allowableExpensesRupees: 25000,
      },
    ],
    deductions: [],
    payments: {
      tdsRupees: 0,
      tcsRupees: 0,
      advanceTaxRupees: 0,
      selfAssessmentTaxRupees: 0,
    },
    ruleSetId: "india-ty-2026-27-new-act",
  });

  assert.equal(result.inputValidation.valid, true);
  assert.equal(result.incomeAggregation.status, "calculated");

  assert.equal(
    result.incomeAggregation.grossIncomeAndReceiptsRupees,
    100000,
  );

  assert.equal(
    result.incomeAggregation.actualAccountingExpensesRupees,
    25000,
  );

  assert.equal(
    result.incomeAggregation.normalRateIncomeRupees,
    75000,
  );

  assert.equal(result.deductionAssessment.status, "calculated");

  assert.equal(
    result.deductionAssessment.assessedAllowableDeductionTotalRupees,
    0,
  );

  assert.equal(
    result.normalRateTaxableIncomeCandidateRupees,
    75000,
  );

  assert.ok(result.slabEstimate);

  assert.equal(
    typeof result.slabEstimate.slabTaxRupees,
    "number",
  );

  assert.equal(result.calculationPerformed, true);
  assert.equal(result.status, "needs_review");

  // This is only a provisional slab estimate, never a final liability.
  assert.equal(result.finalTaxLiabilityCalculated, false);
  assert.equal(result.finalTaxLiabilityRupees, null);
  assert.equal(result.rebateRupees, null);
  assert.equal(result.surchargeRupees, null);
  assert.equal(result.cessRupees, null);
  assert.equal(result.taxCreditsAppliedRupees, null);
  assert.equal(result.balanceTaxPayableRupees, null);
});
test("unsupported deduction claims are excluded from the tax estimate", () => {
  const result = calculateIndiaTax({
    period: {
      kind: "tax_year",
      act: "income_tax_act_2025",
      taxYear: "2026-27",
      financialYear: "2026-27",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "new",
    },
    income: [
      {
        id: "business-income-1",
        description: "Freelance business income",
        head: "business_profession",
        grossAmountRupees: 100000,
        treatment: "normal_rates",
        businessMethod: "actual_accounts",
        allowableExpensesRupees: 25000,
      },
    ],
    deductions: [
      {
        id: "claim-1",
        provision: "TEST-SECTION",
        description: "Unsupported deduction claim",
        amountRupees: 80000,
        userConfirmed: true,
        confirmedRequirementIds: ["proof-of-eligibility"],
      },
    ],
    payments: {
      tdsRupees: 0,
      tcsRupees: 0,
      advanceTaxRupees: 0,
      selfAssessmentTaxRupees: 0,
    },
    ruleSetId: "india-ty-2026-27-new-act",
  });

  assert.equal(result.inputValidation.valid, true);

  assert.equal(
    result.incomeAggregation.normalRateIncomeRupees,
    75000,
  );

  assert.equal(
    result.deductionAssessment.status,
    "requires_information",
  );

  assert.equal(
    result.deductionAssessment.requestedDeductionTotalRupees,
    80000,
  );

  assert.equal(
    result.deductionAssessment.assessedAllowableDeductionTotalRupees,
    null,
  );

  assert.equal(
    result.deductionAssessment.lines[0].status,
    "unknown",
  );

  assert.equal(
    result.deductionAssessment.lines[0].allowableAmountRupees,
    null,
  );

  assert.ok(
    result.deductionAssessment.lines[0].issues.some(
      (issue) => issue.code === "NO_MATCHING_DEDUCTION_RULE",
    ),
  );

  // An unverified claim must not reduce the income candidate.
  assert.equal(
    result.normalRateTaxableIncomeCandidateRupees,
    null,
  );

  // Slab calculation is blocked when deduction assessment is unresolved.
  assert.equal(result.slabEstimate, null);
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.status, "requires_information");

  // Final liability and related components remain unavailable.
  assert.equal(result.finalTaxLiabilityCalculated, false);
  assert.equal(result.finalTaxLiabilityRupees, null);
  assert.equal(result.rebateRupees, null);
  assert.equal(result.surchargeRupees, null);
  assert.equal(result.cessRupees, null);
  assert.equal(result.taxCreditsAppliedRupees, null);
  assert.equal(result.balanceTaxPayableRupees, null);
});


test("engine assesses registered special-rate income separately", () => {
  const result = calculateIndiaTax({
    period: {
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "new",
    },
    income: [
      {
        id: "ordinary-income-1",
        description: "Ordinary business income",
        head: "business_profession",
        grossAmountRupees: 75000,
        treatment: "normal_rates",
        businessMethod: "actual_accounts",
        allowableExpensesRupees: 0,
      },
      {
        id: "special-income-1",
        description: "Special-rate income",
        head: "capital_gains",
        grossAmountRupees: 100000,
        treatment: "special_rate",
        specialRateId: "ay-2026-27-1961-111a",
      },
    ],
    deductions: [],
    payments: {
      tdsRupees: 0,
      tcsRupees: 0,
      advanceTaxRupees: 0,
      selfAssessmentTaxRupees: 0,
    },
    ruleSetId: "india-ay-2026-27-old-act",
  });

  assert.equal(result.inputValidation.valid, true);

  assert.equal(
    result.specialRateAssessment.status,
    "needs_review",
  );

  assert.equal(
    result.specialRateAssessment.assessedLineCount,
    1,
  );

  assert.equal(
    result.specialRateAssessment.lines[0].lineId,
    "special-income-1",
  );

  assert.equal(
    result.specialRateAssessment.lines[0].specialRateId,
    "ay-2026-27-1961-111a",
  );

  assert.ok(
    result.specialRateAssessment.issues.some(
      (issue) =>
        issue.code === "SPECIAL_RATE_REQUIRES_STATUTORY_REVIEW",
    ),
  );

  // Special-rate income must remain separate from normal-rate income.
  assert.equal(
    result.incomeAggregation.normalRateIncomeRupees,
    75000,
  );

  assert.equal(
    result.incomeAggregation.specialRateIncomeRupees,
    100000,
  );

  assert.equal(
    result.normalRateTaxableIncomeCandidateRupees,
    75000,
  );

  assert.ok(result.slabEstimate);

  // The overall engine remains review-only.
  assert.equal(result.status, "needs_review");
  assert.equal(result.finalTaxLiabilityCalculated, false);
  assert.equal(result.finalTaxLiabilityRupees, null);
  assert.equal(result.rebateRupees, null);
  assert.equal(result.surchargeRupees, null);
  assert.equal(result.cessRupees, null);
  assert.equal(result.taxCreditsAppliedRupees, null);
  assert.equal(result.balanceTaxPayableRupees, null);
});

test("unknown special-rate provision is surfaced as invalid", () => {
  const result = calculateIndiaTax({
    period: {
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "new",
    },
    income: [
      {
        id: "unknown-special-income",
        description: "Unregistered special-rate income",
        head: "capital_gains",
        grossAmountRupees: 100000,
        treatment: "special_rate",
        specialRateId: "UNKNOWN-SPECIAL-RATE",
      },
    ],
    deductions: [],
    payments: {
      tdsRupees: 0,
      tcsRupees: 0,
      advanceTaxRupees: 0,
      selfAssessmentTaxRupees: 0,
    },
    ruleSetId: "india-ay-2026-27-old-act",
  });

  assert.equal(
    result.specialRateAssessment.status,
    "invalid",
  );

  assert.ok(
    result.specialRateAssessment.issues.some(
      (issue) => issue.code === "UNKNOWN_SPECIAL_RATE_ID",
    ),
  );

  assert.equal(result.status, "invalid_input");

  assert.ok(
    result.warnings.some(
      (warning) =>
        warning.includes("not registered in the catalogue"),
    ),
  );

  // Final liability is never calculated.
  assert.equal(result.finalTaxLiabilityCalculated, false);
  assert.equal(result.finalTaxLiabilityRupees, null);
  assert.equal(result.rebateRupees, null);
  assert.equal(result.surchargeRupees, null);
  assert.equal(result.cessRupees, null);
  assert.equal(result.taxCreditsAppliedRupees, null);
  assert.equal(result.balanceTaxPayableRupees, null);
});

test("invalid presumptive links produce invalid_input through the public engine", () => {
  const result = calculateIndiaTax({
    period: {
      kind: "tax_year",
      act: "income_tax_act_2025",
      taxYear: "2026-27",
      financialYear: "2026-27",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "new",
    },
    income: [],
    presumptiveCalculations: "invalid-links",
    deductions: [],
    payments: {
      tdsRupees: 0,
      tcsRupees: 0,
      advanceTaxRupees: 0,
      selfAssessmentTaxRupees: 0,
    },
    ruleSetId: "india-ty-2026-27-new-act",
  });

  assert.equal(result.inputValidation.valid, true);
  assert.equal(result.incomeAggregation.status, "invalid");
  assert.equal(result.status, "invalid_input");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.slabEstimate, null);
  assert.equal(result.normalRateTaxableIncomeCandidateRupees, null);
});

test("deduction total overflow produces invalid_input through the public engine", () => {
  const result = calculateIndiaTax({
    period: {
      kind: "tax_year",
      act: "income_tax_act_2025",
      taxYear: "2026-27",
      financialYear: "2026-27",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "new",
    },
    income: [],
    deductions: [
      {
        id: "overflow-deduction-1",
        provision: "Unknown provision",
        description: "Overflow test claim one",
        amountRupees: Number.MAX_VALUE,
        userConfirmed: false,
      },
      {
        id: "overflow-deduction-2",
        provision: "Unknown provision",
        description: "Overflow test claim two",
        amountRupees: Number.MAX_VALUE,
        userConfirmed: false,
      },
    ],
    payments: {
      tdsRupees: 0,
      tcsRupees: 0,
      advanceTaxRupees: 0,
      selfAssessmentTaxRupees: 0,
    },
    ruleSetId: "india-ty-2026-27-new-act",
  });

  assert.equal(result.inputValidation.valid, true);
  assert.equal(result.incomeAggregation.status, "calculated");
  assert.equal(result.deductionAssessment.status, "invalid");
  assert.ok(
    result.deductionAssessment.issues.some(
      (issue) => issue.code === "DEDUCTION_TOTAL_OVERFLOW",
    ),
    "Expected deduction aggregate overflow to be detected",
  );

  assert.equal(result.status, "invalid_input");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.slabEstimate, null);
  assert.equal(result.normalRateTaxableIncomeCandidateRupees, null);
});
