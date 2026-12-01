import test from "node:test";
import assert from "node:assert/strict";

import {
  assessSpecialRateIncome,
} from "./special-rate-assessment.ts";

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

function line(overrides = {}) {
  return {
    id: "income-1",
    description: "Capital gains",
    head: "capital_gains",
    grossAmountRupees: 100000,
    treatment: "special_rate",
    specialRateId: "ay-2026-27-1961-111a",
    ...overrides,
  };
}

test("returns not_applicable when no special-rate income exists", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    taxpayer,
    [{
      id: "ordinary",
      description: "Business income",
      head: "business_profession",
      grossAmountRupees: 1000,
      treatment: "normal_rates",
    }]
  );

  assert.equal(result.status, "not_applicable");
  assert.equal(result.assessedLineCount, 0);
  assert.deepEqual(result.issues, []);
});

test("assesses matching catalogue entry as needs_review, not eligible", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    taxpayer,
    [line()]
  );

  assert.equal(result.status, "needs_review");
  assert.equal(result.lines[0].status, "needs_review");
  assert.equal(result.lines[0].provision, "Section 111A");
  assert.equal(result.lines[0].verificationStatus, "needs_review");
  assert.ok(result.issues.some(
    (issue) => issue.code === "SPECIAL_RATE_REQUIRES_STATUTORY_REVIEW"
  ));
});

test("rejects a missing special-rate identifier", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    taxpayer,
    [line({ specialRateId: undefined })]
  );

  assert.equal(result.status, "invalid");
  assert.ok(result.issues.some(
    (issue) => issue.code === "MISSING_SPECIAL_RATE_ID"
  ));
});

test("rejects an unknown special-rate identifier", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    taxpayer,
    [line({ specialRateId: "made-up-rate" })]
  );

  assert.equal(result.status, "invalid");
  assert.ok(result.issues.some(
    (issue) => issue.code === "UNKNOWN_SPECIAL_RATE_ID"
  ));
});

test("rejects a special-rate rule from a different tax period", () => {
  const result = assessSpecialRateIncome(
    newPeriod,
    taxpayer,
    [line()]
  );

  assert.equal(result.status, "invalid");
  assert.ok(result.issues.some(
    (issue) => issue.code === "SPECIAL_RATE_PERIOD_MISMATCH"
  ));
});

test("rejects an identifier when treatment is not special_rate", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    taxpayer,
    [line({ treatment: "normal_rates" })]
  );

  assert.equal(result.status, "invalid");
  assert.ok(result.issues.some(
    (issue) => issue.code === "SPECIAL_RATE_ID_WITHOUT_SPECIAL_TREATMENT"
  ));
});

test("requires information for an undetermined residential status", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    { ...taxpayer, residentialStatus: "undetermined" },
    [line()]
  );

  assert.equal(result.status, "requires_information");
  assert.ok(result.issues.some(
    (issue) => issue.code === "RESIDENTIAL_STATUS_UNDETERMINED"
  ));
});

test("requires information for an undetermined tax regime", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    { ...taxpayer, taxRegime: "undetermined" },
    [line()]
  );

  assert.equal(result.status, "requires_information");
  assert.ok(result.issues.some(
    (issue) => issue.code === "TAX_REGIME_UNDETERMINED"
  ));
});

test("blocks missing taxpayer profile", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    null,
    [line()]
  );

  assert.equal(result.status, "invalid");
  assert.equal(result.taxpayerProfileValid, false);
  assert.ok(result.issues.some(
    (issue) => issue.code === "MISSING_TAXPAYER_PROFILE"
  ));
});

test("rejects invalid period", () => {
  const result = assessSpecialRateIncome(
    {
      ...oldPeriod,
      previousYear: "2024-25",
    },
    taxpayer,
    [line()]
  );

  assert.equal(result.status, "invalid");
  assert.equal(result.periodValid, false);
  assert.ok(result.issues.some(
    (issue) => issue.code === "INVALID_TAX_PERIOD"
  ));
});

test("rejects non-array income", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    taxpayer,
    null
  );

  assert.equal(result.status, "invalid");
  assert.ok(result.issues.some(
    (issue) => issue.code === "INCOME_NOT_ARRAY"
  ));
});

test("does not claim legal applicability based on income head", () => {
  const result = assessSpecialRateIncome(
    oldPeriod,
    taxpayer,
    [line({ head: "other_sources" })]
  );

  assert.equal(result.status, "needs_review");
  assert.match(result.disclaimer, /does not establish statutory eligibility/i);
});