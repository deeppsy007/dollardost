import test from "node:test";
import assert from "node:assert/strict";

import { validateTaxIncomeLines } from "./income-validation.ts";

const period = {
  kind: "tax_year",
  act: "income_tax_act_2025",
  taxYear: "2026-27",
  financialYear: "2026-27",
};

const validLine = {
  id: "salary-1",
  description: "Salary",
  head: "salary",
  grossAmountRupees: 100000,
  treatment: "normal_rates",
};

test("invalid non-object income entry does not abort validation of later entries", () => {
  const result = validateTaxIncomeLines(
    [null, validLine],
    period
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some(
      (item) =>
        item.index === 0 &&
        item.code === "INVALID_INCOME_LINE"
    )
  );
  assert.equal(
    result.errors.some((item) => item.index === 1),
    false
  );
  assert.ok(Array.isArray(result.errors));
});

test("multiple invalid income entries are all reported", () => {
  const result = validateTaxIncomeLines(
    [null, 42, validLine],
    period
  );

  assert.equal(result.valid, false);
  assert.deepEqual(
    result.errors
      .filter((item) => item.code === "INVALID_INCOME_LINE")
      .map((item) => item.index),
    [0, 1]
  );
});