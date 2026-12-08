import test from "node:test";
import assert from "node:assert/strict";

import { buildComputedIncomePools } from "./income-pools.ts";
import { aggregateIndiaIncome } from "./income-aggregation.ts";

const period = {
  kind: "assessment_year",
  act: "income_tax_act_1961",
  assessmentYear: "2026-27",
  previousYear: "2025-26",
};

function line(overrides = {}) {
  return {
    incomeLineId: "line-1",
    description: "Business income",
    head: "business_profession",
    treatment: "normal_rates",
    calculationMethod: "actual_accounts",
    grossAmountRupees: 100000,
    allowableExpensesRupees: 25000,
    computedIncomeRupees: 75000,
    classification: "normal_rate",
    ...overrides,
  };
}

function aggregation(overrides = {}) {
  const lines = [line()];
  return {
    status: "calculated",
    calculationPerformed: true,
    period,
    incomeLineCount: lines.length,
    calculatedLineCount: lines.length,
    lines,
    ...overrides,
  };
}

test("maps a complete aggregation line into a provenance-labelled pool", () => {
  const result = buildComputedIncomePools(aggregation());

  assert.equal(result.status, "ready");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedIncomePools.length, 1);
  assert.deepEqual(result.computedIncomePools[0], {
    id: "income-pool:line-1",
    sourceCalculationId: "income-aggregation-line:line-1",
    head: "business_profession",
    treatment: "normal_rates",
    amountRupees: 75000,
  });
});

test("preserves a legal head when its treatment is exempt", () => {
  const result = buildComputedIncomePools(aggregation({
    lines: [line({
      head: "salary",
      treatment: "exempt",
      classification: "exempt",
    })],
  }));

  assert.equal(result.status, "ready");
  assert.equal(result.computedIncomePools[0].head, "salary");
  assert.equal(result.computedIncomePools[0].treatment, "exempt");
});

test("preserves special-rate treatment on a capital-gains head", () => {
  const result = buildComputedIncomePools(aggregation({
    lines: [line({
      head: "capital_gains",
      treatment: "special_rate",
      classification: "special_rate",
    })],
  }));

  assert.equal(result.status, "ready");
  assert.equal(result.computedIncomePools[0].head, "capital_gains");
  assert.equal(result.computedIncomePools[0].treatment, "special_rate");
});

test("preserves agricultural income as its own legal head", () => {
  const result = buildComputedIncomePools(aggregation({
    lines: [line({
      head: "agricultural",
      treatment: "exempt",
      classification: "exempt",
    })],
  }));

  assert.equal(result.status, "ready");
  assert.equal(result.computedIncomePools[0].head, "agricultural");
});

test("blocks incomplete aggregation and never returns partial pools", () => {
  const result = buildComputedIncomePools(aggregation({
    status: "requires_review",
    calculationPerformed: false,
  }));

  assert.equal(result.status, "blocked");
  assert.deepEqual(result.computedIncomePools, []);
  assert.ok(result.issues.some(
    (issue) => issue.code === "AGGREGATION_NOT_COMPLETE",
  ));
});

test("blocks mismatched aggregation line counts", () => {
  const result = buildComputedIncomePools(aggregation({
    calculatedLineCount: 0,
  }));

  assert.equal(result.status, "blocked");
  assert.deepEqual(result.computedIncomePools, []);
  assert.ok(result.issues.some(
    (issue) => issue.code === "AGGREGATION_LINE_COUNT_MISMATCH",
  ));
});

test("blocks duplicate income-line IDs without returning partial pools", () => {
  const result = buildComputedIncomePools(aggregation({
    lines: [line(), line()],
    incomeLineCount: 2,
    calculatedLineCount: 2,
  }));

  assert.equal(result.status, "blocked");
  assert.deepEqual(result.computedIncomePools, []);
  assert.ok(result.issues.some(
    (issue) => issue.code === "DUPLICATE_INCOME_LINE_ID",
  ));
});

test("blocks unresolved classifications and invalid amounts", () => {
  const result = buildComputedIncomePools(aggregation({
    lines: [
      line({
        incomeLineId: "unresolved",
        classification: "requires_review",
      }),
      line({
        incomeLineId: "invalid-amount",
        computedIncomeRupees: Number.NaN,
      }),
    ],
    incomeLineCount: 2,
    calculatedLineCount: 2,
  }));

  assert.equal(result.status, "blocked");
  assert.deepEqual(result.computedIncomePools, []);
  assert.ok(result.issues.some(
    (issue) => issue.code === "UNRESOLVED_INCOME_CLASSIFICATION",
  ));
  assert.ok(result.issues.some(
    (issue) => issue.code === "INVALID_COMPUTED_INCOME",
  ));
});

test("blocks classification and treatment mismatches", () => {
  const result = buildComputedIncomePools(aggregation({
    lines: [line({
      treatment: "normal_rates",
      classification: "exempt",
    })],
  }));

  assert.equal(result.status, "blocked");
  assert.deepEqual(result.computedIncomePools, []);
  assert.ok(result.issues.some(
    (issue) => issue.code === "INCOME_CLASSIFICATION_TREATMENT_MISMATCH",
  ));
});

test("connects to the real income aggregation result, not a fabricated subtotal", () => {
  const aggregated = aggregateIndiaIncome({
    period,
    incomeLines: [{
      id: "actual-business",
      description: "Business income using actual accounts",
      head: "business_profession",
      grossAmountRupees: 100000,
      businessMethod: "actual_accounts",
      allowableExpensesRupees: 25000,
      treatment: "normal_rates",
    }],
  });

  assert.equal(aggregated.status, "calculated");
  assert.equal(aggregated.calculationPerformed, true);
  assert.equal(aggregated.lines[0].computedIncomeRupees, 75000);

  const adapted = buildComputedIncomePools(aggregated);

  assert.equal(adapted.status, "ready");
  assert.equal(adapted.computedIncomePools.length, 1);
  assert.equal(adapted.computedIncomePools[0].amountRupees, 75000);
  assert.equal(
    adapted.computedIncomePools[0].sourceCalculationId,
    "income-aggregation-line:actual-business",
  );
});

test("accepts a fully calculated empty aggregation without inventing pools", () => {
  const aggregated = aggregateIndiaIncome({
    period,
    incomeLines: [],
  });

  assert.equal(aggregated.status, "calculated");

  const result = buildComputedIncomePools(aggregated);

  assert.equal(result.status, "ready");
  assert.deepEqual(result.computedIncomePools, []);
});