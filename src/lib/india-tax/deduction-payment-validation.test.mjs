import test from "node:test";
import assert from "node:assert/strict";

import {
  validateTaxDeductionsAndPayments,
} from "./deduction-payment-validation.ts";

function deduction(overrides = {}) {
  return {
    id: "deduction-1",
    provision: "Section 80C",
    description: "Eligible investment",
    amountRupees: 50000,
    userConfirmed: true,
    ...overrides,
  };
}

function payments(overrides = {}) {
  return {
    tdsRupees: 10000,
    tcsRupees: 0,
    advanceTaxRupees: 5000,
    selfAssessmentTaxRupees: 0,
    ...overrides,
  };
}

test("accepts valid deductions and payment credits", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction()],
    payments()
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.deductionErrors, []);
  assert.deepEqual(result.paymentErrors, []);
});

test("accepts an empty deductions array", () => {
  const result = validateTaxDeductionsAndPayments([], payments());

  assert.equal(result.valid, true);
});

test("accepts zero-valued payment credits", () => {
  const result = validateTaxDeductionsAndPayments(
    [],
    payments({
      tdsRupees: 0,
      tcsRupees: 0,
      advanceTaxRupees: 0,
      selfAssessmentTaxRupees: 0,
    })
  );

  assert.equal(result.valid, true);
});

test("rejects a non-array deductions input", () => {
  const result = validateTaxDeductionsAndPayments(null, payments());

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "DEDUCTIONS_NOT_ARRAY"
    )
  );
});

test("rejects null deduction entries without throwing", () => {
  const result = validateTaxDeductionsAndPayments(
    [null],
    payments()
  );

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "INVALID_DEDUCTION_ENTRY"
    )
  );
});

test("rejects sparse deduction arrays", () => {
  const entries = [];
  entries.length = 2;
  entries[1] = deduction();

  const result = validateTaxDeductionsAndPayments(entries, payments());

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "MISSING_DEDUCTION_ENTRY"
    )
  );
});

test("rejects duplicate deduction IDs", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction(), deduction({ description: "Second deduction" })],
    payments()
  );

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "DUPLICATE_DEDUCTION_ID"
    )
  );
});

test("rejects an empty deduction ID", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction({ id: "  " })],
    payments()
  );

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "INVALID_DEDUCTION_ID"
    )
  );
});

test("rejects an empty deduction provision", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction({ provision: " " })],
    payments()
  );

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "INVALID_DEDUCTION_PROVISION"
    )
  );
});

test("rejects an empty deduction description", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction({ description: "" })],
    payments()
  );

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "INVALID_DEDUCTION_DESCRIPTION"
    )
  );
});

test("rejects negative deduction amounts", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction({ amountRupees: -1 })],
    payments()
  );

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "INVALID_DEDUCTION_AMOUNT"
    )
  );
});

test("rejects non-finite deduction amounts", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction({ amountRupees: Number.NaN })],
    payments()
  );

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "INVALID_DEDUCTION_AMOUNT"
    )
  );
});

test("rejects a non-boolean user confirmation", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction({ userConfirmed: "yes" })],
    payments()
  );

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "INVALID_DEDUCTION_CONFIRMATION"
    )
  );
});

test("accepts an explicitly unconfirmed deduction", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction({ userConfirmed: false })],
    payments()
  );

  assert.equal(result.valid, true);
});

test("rejects a non-string optional note", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction({ note: 123 })],
    payments()
  );

  assert.ok(
    result.deductionErrors.some(
      (item) => item.code === "INVALID_DEDUCTION_NOTE"
    )
  );
});

test("rejects a non-object payment input", () => {
  const result = validateTaxDeductionsAndPayments([], null);

  assert.ok(
    result.paymentErrors.some(
      (item) => item.code === "INVALID_PAYMENT_CREDITS"
    )
  );
});

test("rejects missing payment credit fields", () => {
  const result = validateTaxDeductionsAndPayments(
    [],
    { tdsRupees: 0 }
  );

  assert.equal(
    result.paymentErrors.filter(
      (item) => item.code === "MISSING_PAYMENT_AMOUNT"
    ).length,
    3
  );
});

test("rejects a missing payment field even if undefined is present", () => {
  const result = validateTaxDeductionsAndPayments(
    [],
    payments({ tcsRupees: undefined })
  );

  assert.ok(
    result.paymentErrors.some(
      (item) =>
        item.field === "tcsRupees" &&
        item.code === "INVALID_PAYMENT_AMOUNT"
    )
  );
});

test("rejects negative TDS credits", () => {
  const result = validateTaxDeductionsAndPayments(
    [],
    payments({ tdsRupees: -1 })
  );

  assert.ok(
    result.paymentErrors.some(
      (item) =>
        item.field === "tdsRupees" &&
        item.code === "INVALID_PAYMENT_AMOUNT"
    )
  );
});

test("rejects non-finite TCS credits", () => {
  const result = validateTaxDeductionsAndPayments(
    [],
    payments({ tcsRupees: Number.POSITIVE_INFINITY })
  );

  assert.ok(
    result.paymentErrors.some(
      (item) =>
        item.field === "tcsRupees" &&
        item.code === "INVALID_PAYMENT_AMOUNT"
    )
  );
});

test("validates deductions and payments independently", () => {
  const result = validateTaxDeductionsAndPayments(
    [deduction({ amountRupees: -10 })],
    payments({ advanceTaxRupees: -5 })
  );

  assert.equal(result.valid, false);
  assert.ok(result.deductionErrors.length > 0);
  assert.ok(result.paymentErrors.length > 0);
});