import test from "node:test";
import assert from "node:assert/strict";

import {
  calculateSpecialRateCapitalGains,
} from "./special-rate-calculation.ts";

const period = {
  kind: "tax_year",
  act: "income_tax_act_2025",
  taxYear: "2026-27",
  financialYear: "2026-27",
};

const taxpayer = {
  entity: "individual",
  residentialStatus: "resident",
};

function line(overrides = {}) {
  return {
    id: "gain-1",
    provision: "section_196",
    gainRupees: 100000,
    assetCategory: "equity_share",
    holdingPeriod: "short_term",
    sttOnAcquisition: "yes",
    sttOnTransfer: "yes",
    ifscTransaction: "no",
    ...overrides,
  };
}

function calculate(lines) {
  return calculateSpecialRateCapitalGains({
    period,
    taxpayer,
    lines,
  });
}

test("Section 196 withholds amounts while rule verification is pending despite qualifying facts", () => {
  const result = calculate([line()]);

  assert.equal(result.status, "needs_review");
  assert.equal(result.section196.qualifyingGainRupees, null);
  assert.equal(result.section196.taxableGainRupees, null);
  assert.equal(result.section196.estimatedTaxRupees, null);
  assert.equal(result.totalEstimatedSpecialRateTaxRupees, null);
});

test("Section 198 withholds threshold and tax amounts while its rule is unverified", () => {
  const result = calculate([
    line({
      provision: "section_198",
      holdingPeriod: "long_term",
      gainRupees: 125000,
    }),
  ]);

  assert.equal(result.section198.qualifyingAggregateGainRupees, null);
  assert.equal(result.section198.thresholdAppliedRupees, null);
  assert.equal(result.section198.taxableAggregateGainRupees, null);
  assert.equal(result.section198.estimatedTaxRupees, null);
});

test("Section 198 withholds aggregate and per-line amounts while its rule is unverified", () => {
  const result = calculate([
    line({
      id: "ltcg-1",
      provision: "section_198",
      holdingPeriod: "long_term",
      gainRupees: 100000,
    }),
    line({
      id: "ltcg-2",
      provision: "section_198",
      holdingPeriod: "long_term",
      gainRupees: 50000,
      assetCategory: "equity_oriented_fund_unit",
      sttOnAcquisition: "no",
    }),
  ]);

  assert.equal(result.section198.qualifyingAggregateGainRupees, null);
  assert.equal(result.section198.thresholdAppliedRupees, null);
  assert.equal(result.section198.taxableAggregateGainRupees, null);
  assert.equal(result.section198.estimatedTaxRupees, null);

  assert.equal(result.lines[0].thresholdAllocatedRupees, null);
  assert.equal(result.lines[0].taxableGainRupees, null);
  assert.equal(result.lines[0].estimatedTaxRupees, null);
  assert.equal(result.lines[1].thresholdAllocatedRupees, null);
  assert.equal(result.lines[1].taxableGainRupees, null);
  assert.equal(result.lines[1].estimatedTaxRupees, null);
});

test("Section 198 equity shares require STT on acquisition and transfer", () => {
  const result = calculate([
    line({
      provision: "section_198",
      holdingPeriod: "long_term",
      sttOnAcquisition: "no",
    }),
  ]);

  assert.equal(result.lines[0].status, "not_qualifying");
  assert.equal(result.section198.qualifyingAggregateGainRupees, null);
  assert.equal(result.section198.estimatedTaxRupees, null);
});

test("Section 198 fund units do not require acquisition STT", () => {
  const result = calculate([
    line({
      provision: "section_198",
      holdingPeriod: "long_term",
      assetCategory: "equity_oriented_fund_unit",
      sttOnAcquisition: "no",
    }),
  ]);

  assert.equal(result.lines[0].status, "qualifying");
  assert.equal(result.section198.qualifyingAggregateGainRupees, null);
  assert.equal(result.section198.estimatedTaxRupees, null);
});

test("Unknown transfer STT requires information and is not included", () => {
  const result = calculate([
    line({ sttOnTransfer: "unknown" }),
  ]);

  assert.equal(result.status, "requires_information");
  assert.equal(result.lines[0].status, "requires_information");
  assert.equal(result.section196.qualifyingGainRupees, null);
  assert.equal(result.section196.estimatedTaxRupees, null);
});

test("Section 196 requires short-term classification", () => {
  const result = calculate([
    line({ holdingPeriod: "long_term" }),
  ]);

  assert.equal(result.lines[0].status, "not_qualifying");
  assert.equal(result.section196.estimatedTaxRupees, null);
});

test("Section 198 requires long-term classification", () => {
  const result = calculate([
    line({
      provision: "section_198",
      holdingPeriod: "short_term",
    }),
  ]);

  assert.equal(result.lines[0].status, "not_qualifying");
  assert.equal(result.section198.estimatedTaxRupees, null);
});

test("Section 196 equity-oriented fund and business trust lines can qualify", () => {
  const result = calculate([
    line({
      id: "fund",
      assetCategory: "equity_oriented_fund_unit",
      sttOnAcquisition: "no",
    }),
    line({
      id: "trust",
      assetCategory: "business_trust_unit",
      sttOnAcquisition: "unknown",
    }),
  ]);

  assert.equal(result.lines[0].status, "qualifying");
  assert.equal(result.lines[1].status, "qualifying");
  assert.equal(result.section196.qualifyingGainRupees, null);
  assert.equal(result.section196.estimatedTaxRupees, null);
});

test("IFSC transactions are marked unsupported rather than calculated", () => {
  const result = calculate([
    line({ ifscTransaction: "yes" }),
  ]);

  assert.equal(result.lines[0].status, "unsupported");
  assert.equal(result.section196.qualifyingGainRupees, null);
});
test("Unknown IFSC status requires information and is not included", () => {
  const result = calculate([
    line({ ifscTransaction: "unknown" }),
  ]);

  assert.equal(result.status, "requires_information");
  assert.equal(result.lines[0].status, "requires_information");
  assert.equal(result.section196.qualifyingGainRupees, null);
  assert.equal(result.section196.estimatedTaxRupees, null);
});

test("Missing IFSC status is invalid rather than assumed to be no", () => {
  const missingFact = line();
  delete missingFact.ifscTransaction;

  const result = calculate([missingFact]);

  assert.equal(result.status, "invalid_input");
  assert.equal(result.lines[0].status, "invalid");
  assert.equal(result.section196.qualifyingGainRupees, null);
});

test("Section 198 aggregate result is independent of input line order", () => {
  const first = line({
    id: "ltcg-share",
    provision: "section_198",
    holdingPeriod: "long_term",
    gainRupees: 100000,
  });

  const second = line({
    id: "ltcg-fund",
    provision: "section_198",
    holdingPeriod: "long_term",
    gainRupees: 50000,
    assetCategory: "equity_oriented_fund_unit",
    sttOnAcquisition: "no",
  });

  const forward = calculate([first, second]);
  const reversed = calculate([second, first]);

  assert.equal(forward.section198.qualifyingAggregateGainRupees, null);
  assert.equal(reversed.section198.qualifyingAggregateGainRupees, null);

  assert.equal(forward.section198.thresholdAppliedRupees, null);
  assert.equal(reversed.section198.thresholdAppliedRupees, null);

  assert.equal(forward.section198.taxableAggregateGainRupees, null);
  assert.equal(reversed.section198.taxableAggregateGainRupees, null);

  assert.equal(forward.section198.estimatedTaxRupees, null);
  assert.equal(reversed.section198.estimatedTaxRupees, null);

  for (const result of [forward, reversed]) {
    for (const assessedLine of result.lines) {
      assert.equal(assessedLine.thresholdAllocatedRupees, null);
      assert.equal(assessedLine.taxableGainRupees, null);
      assert.equal(assessedLine.estimatedTaxRupees, null);
    }
  }
});

test("Negative, non-finite, and duplicate line values are invalid", () => {
  const negative = calculate([line({ gainRupees: -1 })]);
  assert.equal(negative.status, "invalid_input");

  const infinite = calculate([line({ gainRupees: Infinity })]);
  assert.equal(infinite.status, "invalid_input");

  const duplicate = calculate([
    line({ id: "duplicate" }),
    line({ id: "duplicate", provision: "section_198", holdingPeriod: "long_term" }),
  ]);
  assert.equal(duplicate.status, "invalid_input");
});

test("Only TY 2026-27 under the 2025 Act is supported", () => {
  const wrongYear = calculateSpecialRateCapitalGains({
    period: {
      ...period,
      taxYear: "2027-28",
      financialYear: "2027-28",
    },
    taxpayer,
    lines: [line()],
  });

  assert.equal(wrongYear.status, "invalid_input");
  assert.equal(wrongYear.periodValid, true);

  const oldAct = calculateSpecialRateCapitalGains({
    period: {
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    taxpayer,
    lines: [line()],
  });

  assert.equal(oldAct.status, "invalid_input");
});

test("Final liability is never represented as calculated", () => {
  const result = calculate([line()]);

  assert.equal(result.finalTaxLiabilityCalculated, false);
  assert.equal(result.finalTaxLiabilityRupees, null);
  assert.ok(result.warnings.some((warning) => warning.includes("final tax liability")));
  assert.ok(result.warnings.some((warning) => warning.includes("Basic-exemption")));
});
