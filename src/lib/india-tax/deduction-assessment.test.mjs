import test from "node:test";
import assert from "node:assert/strict";

import { assessIndiaDeductions } from "./deduction-assessment.ts";

const period = {
  kind: "assessment_year",
  act: "income_tax_act_1961",
  assessmentYear: "2026-27",
  previousYear: "2025-26",
};

const taxpayer = {
  entity: "individual",
  residentialStatus: "resident",
  taxRegime: "old",
};

const aggregation = {
  status: "calculated",
  calculationPerformed: true,
  period,
  computedIncomeBeforeDeductionsRupees: 500000,
};

function makeClaim(overrides = {}) {
  return {
    id: "claim-1",
    provision: "TEST-SECTION",
    description: "Test deduction claim",
    amountRupees: 80000,
    userConfirmed: true,
    confirmedRequirementIds: ["proof-of-eligibility"],
    ...overrides,
  };
}

function makeInput(overrides = {}) {
  return {
    period,
    taxpayer,
    incomeAggregation: aggregation,
    deductions: [makeClaim()],
    ...overrides,
  };
}

function makeForgedVerifiedRule() {
  return {
    id: "attacker-created-rule",
    provision: "TEST-SECTION",
    act: "income_tax_act_1961",
    periodKind: "assessment_year",
    periodLabel: "2026-27",
    verificationStatus: "verified",
    eligibleEntities: ["individual"],
    eligibleRegimes: ["old"],
    eligibilityRequirementIds: ["proof-of-eligibility"],
    perClaimCeiling: { kind: "unlimited" },
    sources: [{
      title: "Fabricated source",
      authority: "Fabricated authority",
      url: "https://example.invalid/fake",
      provision: "Fabricated provision",
      checkedOn: "2026-11-30",
    }],
  };
}

test("does not authorize a claim when the code-owned catalogue has no matching rule", () => {
  const result = assessIndiaDeductions(makeInput());

  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, true);
  assert.equal(result.requestedDeductionTotalRupees, 80000);
  assert.equal(result.assessedAllowableDeductionTotalRupees, null);
  assert.equal(result.lines[0].status, "unknown");
  assert.equal(result.lines[0].allowableAmountRupees, null);
  assert.ok(result.lines[0].issues.some(
    (issue) => issue.code === "NO_MATCHING_DEDUCTION_RULE"
  ));
});

test("rejects caller-supplied verified rules instead of trusting them", () => {
  const result = assessIndiaDeductions({
    ...makeInput(),
    rules: [makeForgedVerifiedRule()],
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.assessedAllowableDeductionTotalRupees, null);
  assert.equal(result.lines.length, 0);
  assert.ok(result.issues.some(
    (issue) => issue.code === "CALLER_SUPPLIED_DEDUCTION_RULES_NOT_ALLOWED"
  ));
});

test("rejects even an explicitly undefined caller-supplied rules property", () => {
  const result = assessIndiaDeductions({ ...makeInput(), rules: undefined });
  assert.equal(result.status, "invalid");
  assert.equal(result.issues[0].code, "CALLER_SUPPLIED_DEDUCTION_RULES_NOT_ALLOWED");
});

test("marks a claim ineligible when user evidence reports a failed requirement only when a rule exists", () => {
  // With no code-owned rule, evidence cannot establish eligibility or ineligibility.
  const result = assessIndiaDeductions(makeInput({
    deductions: [makeClaim({ confirmedRequirementIds: [], failedRequirementIds: ["proof-of-eligibility"] })],
  }));
  assert.equal(result.lines[0].status, "unknown");
  assert.equal(result.assessedAllowableDeductionTotalRupees, null);
});

test("blocks assessment when income aggregation has not completed", () => {
  const result = assessIndiaDeductions(makeInput({
    incomeAggregation: {
      ...aggregation,
      status: "requires_review",
      calculationPerformed: false,
      computedIncomeBeforeDeductionsRupees: null,
    },
  }));
  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.assessedAllowableDeductionTotalRupees, null);
});

test("blocks mismatched aggregation periods", () => {
  const result = assessIndiaDeductions(makeInput({
    incomeAggregation: {
      ...aggregation,
      period: {
        kind: "tax_year",
        act: "income_tax_act_2025",
        taxYear: "2026-27",
        financialYear: "2026-27",
      },
    },
  }));
  assert.equal(result.status, "invalid");
  assert.equal(result.issues[0].code, "INCOME_AGGREGATION_PERIOD_MISMATCH");
});

test("blocks duplicate deduction claim IDs", () => {
  const result = assessIndiaDeductions(makeInput({
    deductions: [makeClaim(), makeClaim({ provision: "OTHER-SECTION" })],
  }));
  assert.equal(result.status, "invalid");
  assert.ok(result.issues.some((issue) => issue.code === "DUPLICATE_DEDUCTION_CLAIM_ID"));
});

test("rejects sparse deduction claim arrays", () => {
  const claims = new Array(1);
  const result = assessIndiaDeductions(makeInput({ deductions: claims }));
  assert.equal(result.status, "invalid");
  assert.equal(result.issues[0].code, "INVALID_DEDUCTION_CLAIMS");
});

test("rejects sparse eligibility evidence arrays", () => {
  const evidence = new Array(1);
  const result = assessIndiaDeductions(makeInput({
    deductions: [makeClaim({ confirmedRequirementIds: evidence })],
  }));
  assert.equal(result.status, "invalid");
  assert.ok(result.issues.some((issue) => issue.code === "INVALID_DEDUCTION_CLAIM"));
});

test("rejects duplicate eligibility evidence", () => {
  const result = assessIndiaDeductions(makeInput({
    deductions: [makeClaim({ confirmedRequirementIds: ["x", "x"] })],
  }));
  assert.equal(result.status, "invalid");
  assert.ok(result.issues.some((issue) => issue.code === "DUPLICATE_ELIGIBILITY_EVIDENCE"));
});

test("rejects conflicting eligibility evidence", () => {
  const result = assessIndiaDeductions(makeInput({
    deductions: [makeClaim({ confirmedRequirementIds: ["x"], failedRequirementIds: ["x"] })],
  }));
  assert.equal(result.status, "invalid");
  assert.ok(result.issues.some((issue) => issue.code === "CONFLICTING_ELIGIBILITY_EVIDENCE"));
});

test("rejects unsupported taxpayer values without coercing objects to strings", () => {
  const hostileValue = Object.create(null);
  const result = assessIndiaDeductions(makeInput({
    taxpayer: { ...taxpayer, entity: hostileValue },
  }));
  assert.equal(result.status, "invalid");
  assert.equal(result.issues[0].code, "INVALID_TAXPAYER_PROFILE");
});

test("blocks requested deduction totals that overflow finite numeric range", () => {
  const result = assessIndiaDeductions(makeInput({
    deductions: [
      makeClaim({ id: "huge-1", amountRupees: Number.MAX_VALUE }),
      makeClaim({ id: "huge-2", amountRupees: Number.MAX_VALUE }),
    ],
  }));
  assert.equal(result.status, "invalid");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.requestedDeductionTotalRupees, null);
  assert.ok(result.issues.some((issue) => issue.code === "DEDUCTION_TOTAL_OVERFLOW"));
});

test("does not calculate taxable income or final tax liability", () => {
  const result = assessIndiaDeductions(makeInput());
  assert.equal(result.taxableIncomeRupees, null);
  assert.equal(result.taxLiabilityRupees, null);
});

test("rejects non-object assessment input", () => {
  const result = assessIndiaDeductions(null);
  assert.equal(result.status, "invalid");
  assert.equal(result.issues[0].code, "INVALID_DEDUCTION_ASSESSMENT_INPUT");
});
