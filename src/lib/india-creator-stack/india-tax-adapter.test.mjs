import test from "node:test";
import assert from "node:assert/strict";

import {
  assessIndiaCreatorTaxReadiness,
  resolveIndiaCreatorTaxRuleSetId,
} from "./india-tax-adapter.ts";

const validTaxYearInput = () => ({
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
    ageAtPeriodEnd: 35,
  },
  income: [],
  deductions: [],
  payments: {
    tdsRupees: 0,
    tcsRupees: 0,
    advanceTaxRupees: 0,
    selfAssessmentTaxRupees: 0,
  },
});

test("resolves the registered rule set from the selected tax year", () => {
  assert.equal(
    resolveIndiaCreatorTaxRuleSetId(validTaxYearInput().period),
    "india-ty-2026-27-new-act",
  );
});

test("resolves the registered rule set from the selected assessment year", () => {
  assert.equal(
    resolveIndiaCreatorTaxRuleSetId({
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    }),
    "india-ay-2026-27-old-act",
  );
});

test("returns readiness only and preserves unverified rule-set status", () => {
  const result = assessIndiaCreatorTaxReadiness(validTaxYearInput());

  assert.equal(result.ruleSet.found, true);
  assert.equal(result.ruleSet.id, "india-ty-2026-27-new-act");
  assert.equal(result.ruleSet.verificationStatus, "needs_review");

  assert.equal(result.calculationPerformed, false);
  assert.equal(result.taxLiabilityCalculated, false);

  assert.equal(
    Object.hasOwn(result, "totalTaxLiabilityRupees"),
    false,
  );
  assert.equal(
    Object.hasOwn(result, "estimatedBalanceTaxRupees"),
    false,
  );

  assert.notEqual(result.status, "ready_for_supported_calculation");
});

test("does not silently supply missing payment-credit amounts", () => {
  const input = validTaxYearInput();
  delete input.payments.tcsRupees;

  const result = assessIndiaCreatorTaxReadiness(input);

  assert.equal(result.calculationPerformed, false);
  assert.equal(result.taxLiabilityCalculated, false);
  assert.ok(
    result.inputValidation.errors.paymentErrors.some(
      (issue) =>
        issue.field === "tcsRupees" &&
        issue.code === "MISSING_PAYMENT_AMOUNT",
    ),
  );
});

test("preserves an unconfirmed deduction as a readiness blocker", () => {
  const input = validTaxYearInput();

  input.deductions.push({
    id: "deduction-1",
    provision: "80C",
    description: "User-entered deduction",
    amountRupees: 10000,
    userConfirmed: false,
  });

  const result = assessIndiaCreatorTaxReadiness(input);

  assert.equal(result.calculationPerformed, false);
  assert.equal(result.taxLiabilityCalculated, false);
  assert.ok(
    result.inputValidation.warnings.some(
      (issue) => issue.code === "DEDUCTIONS_NOT_CONFIRMED",
    ),
  );
});

test("an unsupported period does not receive a guessed rule set", () => {
  const input = validTaxYearInput();

  input.period = {
    kind: "tax_year",
    act: "income_tax_act_2025",
    taxYear: "2027-28",
    financialYear: "2027-28",
  };

  const result = assessIndiaCreatorTaxReadiness(input);

  assert.equal(result.ruleSet.found, false);
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.taxLiabilityCalculated, false);
});