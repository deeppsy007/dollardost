import test from "node:test";
import assert from "node:assert/strict";

import {
  validateIndiaTaxCalculationInput,
} from "./calculation-input-validation.ts";

const oldPeriod = {
  kind: "assessment_year",
  act: "income_tax_act_1961",
  assessmentYear: "2026-27",
  previousYear: "2025-26",
};

const newPeriod = {
  kind: "tax_year",
  act: "income_tax_act_2025",
  taxYear: "2026-27",
  financialYear: "2026-27",
};

const taxpayer = {
  entity: "individual",
  residentialStatus: "resident",
  taxRegime: "new",
};

const income = [
  {
    id: "salary-1",
    description: "Salary",
    head: "salary",
    grossAmountRupees: 500000,
    salaryDetails: {
      employerName: "Example Employer",
      employmentType: "non_government",
      components: [
        {
          id: "salary-basic-1",
          category: "basic_pay",
          description: "Basic pay",
          amountRupees: 500000,
        },
      ],
      perquisites: [],
      retirementBenefits: [],
      exemptionClaims: [],
    },
    treatment: "normal_rates",
  },
];

const payments = {
  tdsRupees: 0,
  tcsRupees: 0,
  advanceTaxRupees: 0,
  selfAssessmentTaxRupees: 0,
};

function validInput(overrides = {}) {
  return {
    period: newPeriod,
    taxpayer,
    income,
    deductions: [],
    payments,
    ruleSetId: "india-ty-2026-27-new-act",
    ...overrides,
  };
}

test("accepts structurally valid new-act input but blocks unverified rules", () => {
  const result = validateIndiaTaxCalculationInput(validInput());

  assert.equal(result.valid, true);
  assert.equal(result.canCalculate, false);
  assert.equal(result.requiresProfessionalReview, true);
  assert.equal(result.ruleSetVerificationStatus, "needs_review");
  assert.ok(
    result.warnings.some((item) => item.code === "RULE_SET_NOT_VERIFIED")
  );
});

test("matches the old-act rule set to AY 2026-27", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      period: oldPeriod,
      ruleSetId: "india-ay-2026-27-old-act",
    })
  );

  assert.equal(result.valid, true);
  assert.equal(result.ruleSetVerificationStatus, "needs_review");
});

test("rejects an unknown rule set ID", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({ ruleSetId: "not-a-real-rule-set" })
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.ruleSetErrors.some(
      (item) => item.code === "UNKNOWN_RULE_SET"
    )
  );
});

test("rejects a rule set belonging to another period", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({ ruleSetId: "india-ay-2026-27-old-act" })
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.ruleSetErrors.some(
      (item) => item.code === "RULE_SET_PERIOD_MISMATCH"
    )
  );
});

test("rejects malformed period without throwing", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({ period: { kind: "assessment_year" } })
  );

  assert.equal(result.valid, false);
  assert.ok(result.errors.periodErrors.length > 0);
});

test("rejects a missing taxpayer profile", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({ taxpayer: undefined })
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.taxpayerErrors.some(
      (item) => item.code === "INVALID_TAXPAYER_PROFILE"
    )
  );
});

test("rejects an unsupported taxpayer entity", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({ taxpayer: { ...taxpayer, entity: "unknown_entity" } })
  );

  assert.ok(
    result.errors.taxpayerErrors.some(
      (item) => item.code === "INVALID_TAXPAYER_ENTITY"
    )
  );
});

test("rejects an unsupported residential status", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      taxpayer: { ...taxpayer, residentialStatus: "temporary" },
    })
  );

  assert.ok(
    result.errors.taxpayerErrors.some(
      (item) => item.code === "INVALID_RESIDENTIAL_STATUS"
    )
  );
});

test("rejects an unsupported tax regime", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({ taxpayer: { ...taxpayer, taxRegime: "special" } })
  );

  assert.ok(
    result.errors.taxpayerErrors.some(
      (item) => item.code === "INVALID_TAX_REGIME"
    )
  );
});

test("undetermined residential status is valid but requires information", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      taxpayer: { ...taxpayer, residentialStatus: "undetermined" },
    })
  );

  assert.equal(result.valid, true);
  assert.equal(result.requiresInformation, true);
  assert.equal(result.canCalculate, false);
});

test("undetermined tax regime is valid but requires information", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      taxpayer: { ...taxpayer, taxRegime: "undetermined" },
    })
  );

  assert.equal(result.valid, true);
  assert.equal(result.requiresInformation, true);
  assert.equal(result.canCalculate, false);
});

test("accepts not-applicable tax regime as an explicit value", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      taxpayer: { ...taxpayer, taxRegime: "not_applicable" },
    })
  );

  assert.equal(result.errors.taxpayerErrors.length, 0);
});

test("rejects negative taxpayer age", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      taxpayer: { ...taxpayer, ageAtPeriodEnd: -1 },
    })
  );

  assert.ok(
    result.errors.taxpayerErrors.some(
      (item) => item.code === "INVALID_TAXPAYER_AGE"
    )
  );
});

test("rejects fractional taxpayer age", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      taxpayer: { ...taxpayer, ageAtPeriodEnd: 25.5 },
    })
  );

  assert.ok(
    result.errors.taxpayerErrors.some(
      (item) => item.code === "INVALID_TAXPAYER_AGE"
    )
  );
});

test("rejects non-finite taxpayer age", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      taxpayer: { ...taxpayer, ageAtPeriodEnd: Number.POSITIVE_INFINITY },
    })
  );

  assert.ok(
    result.errors.taxpayerErrors.some(
      (item) => item.code === "INVALID_TAXPAYER_AGE"
    )
  );
});

test("preserves nested income validation errors", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      income: [{ ...income[0], grossAmountRupees: -1 }],
    })
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.incomeErrors.some(
      (item) => item.code === "INVALID_GROSS_AMOUNT"
    )
  );
});

test("preserves nested deduction validation errors", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      deductions: [{
        id: "deduction-1",
        provision: "80C",
        description: "Test deduction",
        amountRupees: -10,
        userConfirmed: true,
      }],
    })
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.deductionErrors.some(
      (item) => item.code === "INVALID_DEDUCTION_AMOUNT"
    )
  );
});

test("preserves nested payment validation errors", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      payments: { ...payments, tdsRupees: Number.NaN },
    })
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.paymentErrors.some(
      (item) =>
        item.field === "tdsRupees" &&
        item.code === "INVALID_PAYMENT_AMOUNT"
    )
  );
});

test("unconfirmed deductions require information but are not structurally invalid", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      deductions: [{
        id: "deduction-1",
        provision: "80C",
        description: "Unconfirmed deduction",
        amountRupees: 10000,
        userConfirmed: false,
      }],
    })
  );

  assert.equal(result.valid, true);
  assert.equal(result.requiresInformation, true);
  assert.equal(result.canCalculate, false);
});

test("income marked for review requires professional review", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      income: [{
        ...income[0],
        treatment: "requires_review",
      }],
    })
  );

  assert.equal(result.valid, true);
  assert.equal(result.requiresProfessionalReview, true);
  assert.equal(result.canCalculate, false);
});

test("rejects a non-object root input without throwing", () => {
  const result = validateIndiaTaxCalculationInput(null);

  assert.equal(result.valid, false);
  assert.equal(result.canCalculate, false);
  assert.ok(
    result.errors.inputErrors.some(
      (item) => item.code === "INVALID_CALCULATION_INPUT"
    )
  );
});
test("special-rate catalogue entries require professional review", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      period: oldPeriod,
      ruleSetId: "india-ay-2026-27-old-act",
      income: [{
        ...(({ salaryDetails, ...line }) => line)(income[0]),
        head: "capital_gains",
        treatment: "special_rate",
        specialRateId: "ay-2026-27-1961-111a",
      }],
    })
  );

  assert.equal(result.valid, true);
  assert.equal(result.requiresProfessionalReview, true);
  assert.equal(result.canCalculate, false);
  assert.ok(
    result.warnings.some(
      (item) => item.code === "SPECIAL_RATE_RULE_NOT_VERIFIED"
    )
  );
});

test("new-Act special-rate catalogue entries require professional review", () => {
  const result = validateIndiaTaxCalculationInput(
    validInput({
      income: [{
        ...(({ salaryDetails, ...line }) => line)(income[0]),
        head: "capital_gains",
        treatment: "special_rate",
        specialRateId: "ty-2026-27-2025-196",
      }],
    })
  );

  assert.equal(result.valid, true);
  assert.equal(result.requiresProfessionalReview, true);
  assert.equal(result.canCalculate, false);
  assert.ok(
    result.warnings.some(
      (item) => item.code === "SPECIAL_RATE_RULE_NOT_VERIFIED"
    )
  );
});