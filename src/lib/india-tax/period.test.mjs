import test from "node:test";
import assert from "node:assert/strict";

import { validateIndiaTaxPeriod } from "./period.ts";

test("rejects an assessment year with the 2025 Act", () => {
  const result = validateIndiaTaxPeriod({
    kind: "assessment_year",
    act: "income_tax_act_2025",
    assessmentYear: "2026-27",
    previousYear: "2025-26",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("must use the Income-tax Act, 1961")));
});

test("rejects a tax year with the 1961 Act", () => {
  const result = validateIndiaTaxPeriod({
    kind: "tax_year",
    act: "income_tax_act_1961",
    taxYear: "2026-27",
    financialYear: "2026-27",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("must use the Income-tax Act, 2025")));
});
test("accepts AY 2026-27 under the 1961 Act", () => {
  const result = validateIndiaTaxPeriod({
    kind: "assessment_year",
    act: "income_tax_act_1961",
    assessmentYear: "2026-27",
    previousYear: "2025-26",
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("rejects an assessment year with a mismatched previous year", () => {
  const result = validateIndiaTaxPeriod({
    kind: "assessment_year",
    act: "income_tax_act_1961",
    assessmentYear: "2026-27",
    previousYear: "2024-25",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("immediately follow")));
});

test("rejects an invalid year-label suffix", () => {
  const result = validateIndiaTaxPeriod({
    kind: "assessment_year",
    act: "income_tax_act_1961",
    assessmentYear: "2026-28",
    previousYear: "2025-26",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("valid YYYY-YY")));
});

test("rejects an assessment year after the 1961 Act transition", () => {
  const result = validateIndiaTaxPeriod({
    kind: "assessment_year",
    act: "income_tax_act_1961",
    assessmentYear: "2027-28",
    previousYear: "2026-27",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("after AY 2026-27")));
});

test("accepts TY 2026-27 under the 2025 Act", () => {
  const result = validateIndiaTaxPeriod({
    kind: "tax_year",
    act: "income_tax_act_2025",
    taxYear: "2026-27",
    financialYear: "2026-27",
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("rejects mismatched tax year and financial year", () => {
  const result = validateIndiaTaxPeriod({
    kind: "tax_year",
    act: "income_tax_act_2025",
    taxYear: "2026-27",
    financialYear: "2025-26",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("must match")));
});

test("rejects a tax year before TY 2026-27 under the 2025 Act", () => {
  const result = validateIndiaTaxPeriod({
    kind: "tax_year",
    act: "income_tax_act_2025",
    taxYear: "2025-26",
    financialYear: "2025-26",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("before TY 2026-27")));
});