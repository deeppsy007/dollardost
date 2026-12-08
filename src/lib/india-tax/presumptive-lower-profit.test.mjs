import test from "node:test";
import assert from "node:assert/strict";
import { assessPresumptiveLowerProfit } from "./presumptive-lower-profit.ts";

const ay = {
  kind: "assessment_year",
  act: "income_tax_act_1961",
  assessmentYear: "2026-27",
  previousYear: "2025-26",
};

const ty = {
  kind: "tax_year",
  act: "income_tax_act_2025",
  taxYear: "2026-27",
  financialYear: "2026-27",
};

function input(overrides = {}) {
  return {
    period: ay,
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    taxRegime: "new",
    grossReceiptsRupees: 1000000,
    actualProfitRupees: 400000,
    totalIncomeRupees: 500000,
    eligibilityStatus: "eligible",
    professionId: "legal",
    ...overrides,
  };
}

test("triggers AY lower-profit audit above configured new-regime threshold", () => {
  const result = assessPresumptiveLowerProfit(input());
  assert.equal(result.status, "audit_triggered");
  assert.equal(result.thresholdRupees, 400000);
  assert.equal(result.auditStatus, "triggered_under_section_44ADA_4");
  assert.equal(result.professionClassification.specifiedProfessionAnswer, "yes");
});

test("does not trigger audit when total income equals threshold", () => {
  const result = assessPresumptiveLowerProfit(input({ totalIncomeRupees: 400000 }));
  assert.equal(result.status, "threshold_not_exceeded");
  assert.equal(result.auditStatus, "not_triggered");
});

test("uses old-regime general threshold", () => {
  const result = assessPresumptiveLowerProfit(input({
    taxRegime: "old",
    ageDuringPeriod: 45,
    totalIncomeRupees: 260000,
  }));
  assert.equal(result.thresholdRupees, 250000);
  assert.equal(result.status, "audit_triggered");
});

test("uses resident senior citizen threshold", () => {
  const result = assessPresumptiveLowerProfit(input({
    taxRegime: "old",
    ageDuringPeriod: 65,
    totalIncomeRupees: 310000,
  }));
  assert.equal(result.thresholdRupees, 300000);
});

test("uses resident super-senior threshold", () => {
  const result = assessPresumptiveLowerProfit(input({
    taxRegime: "old",
    ageDuringPeriod: 82,
    totalIncomeRupees: 510000,
  }));
  assert.equal(result.thresholdRupees, 500000);
});

test("does not apply senior thresholds to a non-resident", () => {
  const result = assessPresumptiveLowerProfit(input({
    taxRegime: "old",
    residentialStatus: "non_resident",
    ageDuringPeriod: 82,
    totalIncomeRupees: 260000,
  }));
  assert.equal(result.thresholdRupees, 250000);
});

test("uses TY 2026-27 section 202 threshold", () => {
  const result = assessPresumptiveLowerProfit(input({
    period: ty,
    totalIncomeRupees: 410000,
  }));
  assert.equal(result.thresholdRupees, 400000);
  assert.equal(result.auditStatus, "triggered_under_section_58_3");
  assert.equal(result.booksStatus, "required_under_section_62");
});

test("uses general TY threshold under old regime", () => {
  const result = assessPresumptiveLowerProfit(input({
    period: ty,
    taxRegime: "old",
    ageDuringPeriod: 40,
    totalIncomeRupees: 260000,
  }));
  assert.equal(result.thresholdRupees, 250000);
});

test("reports independent Section 62 books requirement when profit is not lower", () => {
  const result = assessPresumptiveLowerProfit(input({
    period: ty,
    actualProfitRupees: 600000,
  }));
  assert.equal(result.status, "not_applicable");
  assert.equal(result.booksStatus, "required_under_section_62");
  assert.equal(result.auditStatus, "not_triggered");
});

test("preserves Section 62 books requirement when Section 58 eligibility is ineligible", () => {
  const result = assessPresumptiveLowerProfit(input({
    period: ty,
    eligibilityStatus: "ineligible",
  }));
  assert.equal(result.status, "not_applicable");
  assert.equal(result.booksStatus, "required_under_section_62");
  assert.equal(result.auditStatus, "not_triggered");
});

test("preserves Section 62 books requirement when Section 58 eligibility needs review", () => {
  const result = assessPresumptiveLowerProfit(input({
    period: ty,
    eligibilityStatus: "requires_review",
  }));
  assert.equal(result.status, "requires_review");
  assert.equal(result.booksStatus, "required_under_section_62");
});

test("does not infer Section 62 books obligation for an unresolved creator category", () => {
  const result = assessPresumptiveLowerProfit(input({
    period: ty,
    professionId: "creator",
  }));
  assert.equal(result.status, "requires_review");
  assert.equal(result.booksStatus, "not_determined");
  assert.equal(result.professionClassification.specifiedProfessionAnswer, "unknown");
});

test("does not infer Section 62 books obligation for other unlisted professions", () => {
  const result = assessPresumptiveLowerProfit(input({
    period: ty,
    professionId: "general_consultant",
  }));
  assert.equal(result.booksStatus, "not_determined");
  assert.equal(result.status, "requires_review");
});

test("uses the old Act profession catalogue and keeps Section 44AA review separate", () => {
  const result = assessPresumptiveLowerProfit(input({
    professionId: "information_technology",
    actualProfitRupees: 600000,
  }));
  assert.equal(result.status, "not_applicable");
  assert.equal(result.booksStatus, "requires_separate_section_44AA_review");
  assert.equal(result.auditStatus, "not_triggered");
});

test("old Act creator classification remains unresolved", () => {
  const result = assessPresumptiveLowerProfit(input({
    professionId: "creator",
  }));
  assert.equal(result.status, "requires_review");
  assert.equal(result.booksStatus, "not_determined");
});

test("requires total income when lower-profit condition is met", () => {
  const result = assessPresumptiveLowerProfit(input({ totalIncomeRupees: undefined }));
  assert.equal(result.status, "needs_information");
  assert.equal(result.lowerProfitCondition, "yes");
});

test("requires age for old-regime resident threshold", () => {
  const result = assessPresumptiveLowerProfit(input({
    taxRegime: "old",
    ageDuringPeriod: undefined,
  }));
  assert.equal(result.status, "needs_information");
});

test("rejects unsupported tax periods through shared period validation", () => {
  const result = assessPresumptiveLowerProfit(input({
    period: { ...ay, assessmentYear: "2025-26" },
  }));
  assert.equal(result.status, "requires_review");
  assert.equal(result.lowerProfitCondition, "unknown");
});

test("rejects actual profit above gross receipts", () => {
  const result = assessPresumptiveLowerProfit(input({
    actualProfitRupees: 1100000,
  }));
  assert.equal(result.status, "needs_information");
});

test("rejects unknown profession IDs without treating them as specified", () => {
  const result = assessPresumptiveLowerProfit(input({
    professionId: "not_a_real_profession",
  }));
  assert.equal(result.status, "requires_review");
  assert.equal(result.booksStatus, "not_determined");
  assert.equal(result.professionClassification.specifiedProfessionAnswer, "unknown");
});