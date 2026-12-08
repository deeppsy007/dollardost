import test from "node:test";
import assert from "node:assert/strict";

import { calculateIndiaTax } from "./calculation-engine.ts";

const baseInput = () => ({
  period: {
    kind: "tax_year",
    act: "income_tax_act_2025",
    taxYear: "2026-27",
    financialYear: "2026-27",
  },
  taxpayer: {
    entity: "individual",
    residentialStatus: "resident",
    taxRegime: "new",
  },
  income: [],
  deductions: [],
  payments: {
    tdsRupees: 0,
    tcsRupees: 0,
    advanceTaxRupees: 0,
    selfAssessmentTaxRupees: 0,
  },
  ruleSetId: "india-ty-2026-27-new-act",
});

const qualifyingShortTermGain = () => ({
  id: "cg-1",
  provision: "section_196",
  gainRupees: 100000,
  assetCategory: "equity_share",
  holdingPeriod: "short_term",
  sttOnAcquisition: "yes",
  sttOnTransfer: "yes",
  ifscTransaction: "no",
});

test("engine invokes detailed special-rate capital-gain calculation when supplied", () => {
  const input = baseInput();
  input.specialRateCapitalGains = {
    lines: [qualifyingShortTermGain()],
  };

  const result = calculateIndiaTax(input);

  assert.ok(result.specialRateCapitalGainCalculation);
  assert.equal(
    result.specialRateCapitalGainCalculation.status,
    "needs_review",
  );
  assert.equal(
    result.specialRateCapitalGainCalculation.section196.qualifyingGainRupees,
    null,
  );
  assert.equal(
    result.specialRateCapitalGainCalculation.finalTaxLiabilityCalculated,
    false,
  );
  assert.equal(result.finalTaxLiabilityCalculated, false);
  assert.equal(result.finalTaxLiabilityRupees, null);
  assert.ok(
    result.warnings.some((warning) =>
      warning.includes("catalogue rules are not verified"),
    ),
  );
});

test("engine propagates unresolved capital-gain facts as an information blocker", () => {
  const input = baseInput();
  input.specialRateCapitalGains = {
    lines: [{
      ...qualifyingShortTermGain(),
      sttOnTransfer: "unknown",
    }],
  };

  const result = calculateIndiaTax(input);

  assert.equal(
    result.specialRateCapitalGainCalculation.status,
    "requires_information",
  );
  assert.equal(result.status, "requires_information");
  assert.equal(result.finalTaxLiabilityCalculated, false);
});

test("engine rejects a malformed special-rate capital-gain payload", () => {
  const input = baseInput();
  input.specialRateCapitalGains = {};

  const result = calculateIndiaTax(input);

  assert.equal(
    result.specialRateCapitalGainCalculation.status,
    "invalid_input",
  );
  assert.equal(result.status, "invalid_input");
  assert.equal(result.finalTaxLiabilityRupees, null);
});

test("engine leaves special-rate calculation absent when no detail payload is supplied", () => {
  const result = calculateIndiaTax(baseInput());

  assert.equal(result.specialRateCapitalGainCalculation, null);
});
