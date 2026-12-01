import test from "node:test";
import assert from "node:assert/strict";

import { validateTaxIncomeLines } from "./income-validation.ts";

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

function line(overrides = {}) {
  return {
    id: "income-1",
    description: "Freelance income",
    head: "business_profession",
    grossAmountRupees: 100000,
    businessMethod: "actual_accounts",
    treatment: "normal_rates",
    ...overrides,
  };
}

test("accepts a valid actual-accounting business income line", () => {
  const result = validateTaxIncomeLines(
    [line({ allowableExpensesRupees: 20000 })],
    oldPeriod
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("accepts a valid old-Act presumptive scheme selection", () => {
  const result = validateTaxIncomeLines(
    [
      line({
        businessMethod: "presumptive",
        presumptiveScheme: "old_44ada",
      }),
    ],
    oldPeriod
  );

  assert.equal(result.valid, true);
});

test("accepts a valid new-Act Section 58 scheme selection", () => {
  const result = validateTaxIncomeLines(
    [
      line({
        businessMethod: "presumptive",
        presumptiveScheme: "new_section_58_profession",
      }),
    ],
    newPeriod
  );

  assert.equal(result.valid, true);
});

test("rejects a non-array income input", () => {
  const result = validateTaxIncomeLines(null, oldPeriod);

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.code === "INCOME_NOT_ARRAY"));
});

test("rejects duplicate income IDs", () => {
  const result = validateTaxIncomeLines(
    [line(), line({ description: "Second income" })],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "DUPLICATE_INCOME_ID"));
});

test("rejects an empty income ID", () => {
  const result = validateTaxIncomeLines(
    [line({ id: "  " })],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "INVALID_INCOME_ID"));
});

test("rejects an invalid income head", () => {
  const result = validateTaxIncomeLines(
    [line({ head: "unknown" })],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "INVALID_INCOME_HEAD"));
});

test("rejects negative gross income", () => {
  const result = validateTaxIncomeLines(
    [line({ grossAmountRupees: -1 })],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "INVALID_GROSS_AMOUNT"));
});

test("rejects non-finite gross income", () => {
  const result = validateTaxIncomeLines(
    [line({ grossAmountRupees: Infinity })],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "INVALID_GROSS_AMOUNT"));
});

test("rejects negative allowable expenses", () => {
  const result = validateTaxIncomeLines(
    [line({ allowableExpensesRupees: -1 })],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "INVALID_ALLOWABLE_EXPENSES"));
});

test("rejects presumptive income without a scheme", () => {
  const result = validateTaxIncomeLines(
    [line({ businessMethod: "presumptive" })],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "MISSING_PRESUMPTIVE_SCHEME"));
});

test("rejects a scheme attached to actual-accounting income", () => {
  const result = validateTaxIncomeLines(
    [line({ presumptiveScheme: "old_44ada" })],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "SCHEME_WITHOUT_PRESUMPTIVE_METHOD"));
});

test("rejects non-zero actual expenses on presumptive income", () => {
  const result = validateTaxIncomeLines(
    [
      line({
        businessMethod: "presumptive",
        presumptiveScheme: "old_44ada",
        allowableExpensesRupees: 1000,
      }),
    ],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "EXPENSES_ON_PRESUMPTIVE_INCOME"));
});

test("allows zero expenses on presumptive income", () => {
  const result = validateTaxIncomeLines(
    [
      line({
        businessMethod: "presumptive",
        presumptiveScheme: "old_44ada",
        allowableExpensesRupees: 0,
      }),
    ],
    oldPeriod
  );

  assert.equal(result.valid, true);
});

test("rejects an old-Act scheme in a new-Act tax year", () => {
  const result = validateTaxIncomeLines(
    [
      line({
        businessMethod: "presumptive",
        presumptiveScheme: "old_44ada",
      }),
    ],
    newPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "OLD_SCHEME_IN_NEW_ACT_PERIOD"));
});

test("rejects a Section 58 scheme in an old-Act assessment year", () => {
  const result = validateTaxIncomeLines(
    [
      line({
        businessMethod: "presumptive",
        presumptiveScheme: "new_section_58_profession",
      }),
    ],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "NEW_SCHEME_IN_OLD_ACT_PERIOD"));
});

test("requires a special-rate identifier", () => {
  const result = validateTaxIncomeLines(
    [line({ treatment: "special_rate" })],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "MISSING_SPECIAL_RATE_ID"));
});

test("accepts a registered special-rate identifier for its period", () => {
  const result = validateTaxIncomeLines(
    [line({
      treatment: "special_rate",
      specialRateId: "ay-2026-27-1961-111a"
    })],
    oldPeriod
  );

  assert.equal(result.valid, true);
});

test("rejects an unknown special-rate identifier", () => {
  const result = validateTaxIncomeLines(
    [line({
      treatment: "special_rate",
      specialRateId: "user-supplied-rate"
    })],
    oldPeriod
  );

  assert.ok(result.errors.some(
    (item) => item.code === "UNKNOWN_SPECIAL_RATE_ID"
  ));
});

test("rejects a registered special-rate identifier from another period", () => {
  const newPeriod = {
    kind: "tax_year",
    act: "income_tax_act_2025",
    taxYear: "2026-27",
    financialYear: "2026-27"
  };

  const result = validateTaxIncomeLines(
    [line({
      treatment: "special_rate",
      specialRateId: "ay-2026-27-1961-111a"
    })],
    newPeriod
  );

  assert.ok(result.errors.some(
    (item) => item.code === "SPECIAL_RATE_PERIOD_MISMATCH"
  ));
});

test("rejects business fields on salary income", () => {
  const result = validateTaxIncomeLines(
    [
      line({
        head: "salary",
        businessMethod: "actual_accounts",
      }),
    ],
    oldPeriod
  );

  assert.ok(result.errors.some((item) => item.code === "BUSINESS_FIELDS_ON_NON_BUSINESS_INCOME"));
});

test("rejects an invalid tax period before validating income", () => {
  const result = validateTaxIncomeLines(
    [line()],
    {
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: "2026-27",
      previousYear: "2024-25",
    }
  );

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.code === "INVALID_TAX_PERIOD"));
});

test("allows an empty income array", () => {
  const result = validateTaxIncomeLines([], oldPeriod);

  assert.equal(result.valid, true);
});

test("rejects a null tax period without throwing", () => {
  const result = validateTaxIncomeLines([line()], null);

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.code === "INVALID_TAX_PERIOD"));
});

test("rejects an unsupported tax period kind", () => {
  const result = validateTaxIncomeLines(
    [line()],
    {
      kind: "unsupported_period",
      act: "income_tax_act_2025",
      taxYear: "2026-27",
      financialYear: "2026-27",
    }
  );

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.code === "INVALID_TAX_PERIOD"));
});

test("rejects sparse income arrays instead of skipping missing entries", () => {
  const income = [];
  income.length = 1;

  const result = validateTaxIncomeLines(income, oldPeriod);

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((item) => item.code === "MISSING_INCOME_LINE"));
});