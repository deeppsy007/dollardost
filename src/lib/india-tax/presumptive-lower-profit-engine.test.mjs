import test from "node:test";
import assert from "node:assert/strict";

import { calculateIndiaTax } from "./calculation-engine.ts";

test("central engine exposes lower-profit assessments from raw inputs", () => {
  const result = calculateIndiaTax({
    presumptiveLowerProfitAssessments: [{}],
  });

  assert.equal(result.presumptiveLowerProfitAssessments.length, 1);
  assert.equal(
    result.presumptiveLowerProfitAssessments[0].status,
    "requires_review",
  );
});

test("lower-profit assessment does not alter income aggregation", () => {
  const baseline = calculateIndiaTax({});
  const withLowerProfit = calculateIndiaTax({
    presumptiveLowerProfitAssessments: [{}],
  });

  assert.deepEqual(
    withLowerProfit.incomeAggregation,
    baseline.incomeAggregation,
  );
});

test("lower-profit assessment does not alter taxable income candidate", () => {
  const baseline = calculateIndiaTax({});
  const withLowerProfit = calculateIndiaTax({
    presumptiveLowerProfitAssessments: [{}],
  });

  assert.equal(
    withLowerProfit.normalRateTaxableIncomeCandidateRupees,
    baseline.normalRateTaxableIncomeCandidateRupees,
  );
});

test("lower-profit assessment warnings are propagated by the engine", () => {
  const result = calculateIndiaTax({
    presumptiveLowerProfitAssessments: [{}],
  });

  assert.ok(
    result.warnings.some((warning) =>
      warning.includes("Presumptive lower-profit assessment:"),
    ),
  );
  assert.ok(
    result.warnings.some((warning) =>
      warning.includes("verify the applicable legislation"),
    ),
  );
});