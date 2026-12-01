import test from "node:test";
import assert from "node:assert/strict";

import { calculateIndiaSlabTax } from "./slab-calculation.ts";
import { resolveIndiaTaxSlabSchedule } from "./slab-rates.ts";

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

function taxpayer(overrides = {}) {
  return {
    entity: "individual",
    residentialStatus: "resident",
    taxRegime: "new",
    ageAtPeriodEnd: 35,
    ...overrides,
  };
}

test("calculates new-regime tax across multiple bands", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 1000000);

  assert.equal(result.status, "requires_professional_review");
  assert.equal(result.taxableIncomeRupees, 1000000);
  assert.equal(result.slabTaxRupees, 40000);
  assert.deepEqual(
    result.bandBreakdown.map((band) => band.taxInBandRupees),
    [0, 20000, 20000],
  );
});

test("calculates new-regime tax above the highest threshold", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 2500000);

  assert.equal(result.slabTaxRupees, 330000);
});

test("calculates old-regime general individual slabs", () => {
  const result = calculateIndiaSlabTax(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 35 }),
    1200000,
  );

  assert.equal(result.slabTaxRupees, 172500);
});

test("calculates old-regime resident senior individual slabs", () => {
  const result = calculateIndiaSlabTax(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 65 }),
    1200000,
  );

  assert.equal(result.slabTaxRupees, 170000);
});

test("calculates old-regime resident super-senior individual slabs", () => {
  const result = calculateIndiaSlabTax(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 85 }),
    1200000,
  );

  assert.equal(result.slabTaxRupees, 160000);
});

test("tax at an exact new-regime slab boundary is correct", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 800000);

  assert.equal(result.slabTaxRupees, 20000);
  assert.equal(result.bandBreakdown.at(-1).taxableAmountInBandRupees, 400000);
});

test("income just below a new-regime boundary is calculated correctly", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 799999);

  assert.equal(result.slabTaxRupees, 19999.95);
});

test("zero taxable income produces zero tax and no occupied bands", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 0);

  assert.equal(result.slabTaxRupees, 0);
  assert.deepEqual(result.bandBreakdown, []);
});

test("non-resident old-regime individual uses general slabs", () => {
  const result = calculateIndiaSlabTax(
    ay,
    taxpayer({
      taxRegime: "old",
      residentialStatus: "non_resident",
      ageAtPeriodEnd: 90,
    }),
    1200000,
  );

  assert.equal(result.slabTaxRupees, 172500);
});

test("RNOR old-regime individual uses resident age-based slabs", () => {
  const result = calculateIndiaSlabTax(
    ty,
    taxpayer({
      taxRegime: "old",
      residentialStatus: "resident_not_ordinarily_resident",
      ageAtPeriodEnd: 65,
    }),
    1200000,
  );

  assert.equal(result.slabTaxRupees, 170000);
});

test("HUF receives the general old-regime schedule", () => {
  const result = calculateIndiaSlabTax(
    ty,
    taxpayer({
      entity: "huf",
      taxRegime: "old",
      ageAtPeriodEnd: undefined,
    }),
    1200000,
  );

  assert.equal(result.slabTaxRupees, 172500);
});

test("returns requires_information when old-regime resident age is missing", () => {
  const result = calculateIndiaSlabTax(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: undefined }),
    1200000,
  );

  assert.equal(result.status, "requires_information");
  assert.equal(result.code, "AGE_REQUIRED_FOR_OLD_REGIME");
  assert.equal(result.slabTaxRupees, undefined);
});

test("returns unsupported for an entity without an implemented schedule", () => {
  const result = calculateIndiaSlabTax(
    ty,
    taxpayer({ entity: "company" }),
    1200000,
  );

  assert.equal(result.status, "unsupported");
  assert.equal(result.code, "ENTITY_RATE_SCHEDULE_NOT_IMPLEMENTED");
});

test("rejects negative taxable income", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), -1);

  assert.equal(result.status, "invalid_input");
  assert.equal(result.code, "INVALID_SLAB_CALCULATION_INPUT");
});

test("rejects NaN taxable income", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), Number.NaN);

  assert.equal(result.status, "invalid_input");
});

test("rejects infinite taxable income", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), Infinity);

  assert.equal(result.status, "invalid_input");
});

test("rejects numeric strings instead of silently coercing them", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), "1000000");

  assert.equal(result.status, "invalid_input");
});

test("does not calculate when the tax period is invalid", () => {
  const result = calculateIndiaSlabTax(
    {
      kind: "assessment_year",
      act: "income_tax_act_2025",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    taxpayer(),
    1000000,
  );

  assert.equal(result.status, "invalid_input");
  assert.equal(result.slabTaxRupees, undefined);
});

test("does not silently apply unsupported tax regimes", () => {
  const result = calculateIndiaSlabTax(
    ty,
    taxpayer({ taxRegime: "undetermined" }),
    1000000,
  );

  assert.equal(result.status, "requires_information");
  assert.equal(result.code, "TAX_REGIME_REQUIRED");
});

test("reports provisional status while slab schedules need review", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 1000000);

  assert.equal(result.status, "requires_professional_review");
  assert.equal(result.schedule.verificationStatus, "needs_review");
  assert.ok(result.warnings.some((warning) => warning.includes("not verified")));
});

test("does not apply cess, rebate or surcharge", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 1000000);

  assert.equal(result.slabTaxRupees, 40000);
  assert.ok(result.warnings.some((warning) => warning.includes("rebate")));
  assert.ok(result.warnings.some((warning) => warning.includes("cess")));
});

test("band breakdown contains only bands with positive taxable amounts", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 500000);

  assert.equal(result.bandBreakdown.length, 2);
  assert.deepEqual(
    result.bandBreakdown.map((band) => band.taxableAmountInBandRupees),
    [400000, 100000],
  );
});

test("band tax amounts sum to the reported slab tax", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 1850000);

  const sum = result.bandBreakdown.reduce(
    (total, band) => total + band.taxInBandRupees,
    0,
  );

  assert.equal(sum, result.slabTaxRupees);
});

test("does not mutate the resolved slab schedule", () => {
  const before = resolveIndiaTaxSlabSchedule(ty, taxpayer());
  const result = calculateIndiaSlabTax(ty, taxpayer(), 1000000);
  const after = resolveIndiaTaxSlabSchedule(ty, taxpayer());

  assert.equal(result.status, "requires_professional_review");
  assert.deepEqual(after.schedule.bands, before.schedule.bands);
});

test("does not return a final-tax-payable claim", () => {
  const result = calculateIndiaSlabTax(ty, taxpayer(), 1000000);

  assert.equal("totalTaxLiabilityRupees" in result, false);
  assert.equal("estimatedBalanceTaxRupees" in result, false);
});
