import test from "node:test";
import assert from "node:assert/strict";

import {
  aggregateIndiaIncome,
} from "./income-aggregation.ts";

const period = {
  kind: "assessment_year",
  act: "income_tax_act_1961",
  assessmentYear: "2026-27",
  previousYear: "2025-26",
};

function incomeLine(overrides = {}) {
  return {
    id: "income-1",
    description: "Income",
    head: "other_sources",
    grossAmountRupees: 100000,
    treatment: "normal_rates",
    ...overrides,
  };
}

function presumptiveResult(overrides = {}) {
  return {
    status: "calculated",
    calculationPerformed: true,
    scheme: "old_44ad",
    period,
    grossReceiptsRupees: 200000,
    presumptiveIncomeRupees: 120000,
    taxableIncomeRupees: null,
    taxLiabilityRupees: null,
    ...overrides,
  };
}

function presumptiveLine(overrides = {}) {
  return incomeLine({
    id: "business-1",
    description: "Business receipts",
    head: "business_profession",
    grossAmountRupees: 200000,
    businessMethod: "presumptive",
    presumptiveScheme: "old_44ad",
    treatment: "normal_rates",
    ...overrides,
  });
}

test("blocks ordinary income until a head-specific calculation exists", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      incomeLine({ grossAmountRupees: 100000 }),
      incomeLine({
        id: "income-2",
        grossAmountRupees: 25000,
      }),
    ],
  });

  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.normalRateIncomeRupees, null);
  assert.equal(result.specialRateIncomeRupees, null);
  assert.equal(result.exemptIncomeRupees, null);
  assert.equal(result.computedIncomeBeforeDeductionsRupees, null);
  assert.ok(
    result.issues.some((issue) => issue.code === "MISSING_HEAD_CALCULATION")
  );
});

test("retains calculated subtotals while complete aggregation is blocked", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      incomeLine({
        id: "business-known",
        description: "Calculated business income",
        head: "business_profession",
        grossAmountRupees: 75000,
        businessMethod: "actual_accounts",
        allowableExpensesRupees: 0,
        treatment: "normal_rates",
      }),
      incomeLine({
        id: "capital-gains-uncomputed",
        description: "Capital gains requiring a head-specific calculation",
        head: "capital_gains",
        grossAmountRupees: 100000,
        treatment: "special_rate",
        specialRateId: "ay-2026-27-1961-111a",
      }),
    ],
  });

  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.incomeLineCount, 2);
  assert.equal(result.calculatedLineCount, 1);

  // Partial subtotals include only successfully calculated income lines.
  assert.equal(result.calculatedNormalRateIncomeRupees, 75000);
  assert.equal(result.calculatedSpecialRateIncomeRupees, 0);
  assert.equal(result.calculatedExemptIncomeRupees, 0);

  // Partial subtotals must never be exposed as complete income totals.
  assert.equal(result.normalRateIncomeRupees, null);
  assert.equal(result.specialRateIncomeRupees, null);
  assert.equal(result.exemptIncomeRupees, null);
  assert.equal(result.computedIncomeBeforeDeductionsRupees, null);

  assert.ok(
    result.issues.some(
      (issue) =>
        issue.code === "MISSING_HEAD_CALCULATION" &&
        issue.incomeLineId === "capital-gains-uncomputed"
    )
  );
});

test("actual-accounting income deducts explicit allowable expenses once", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      incomeLine({
        head: "business_profession",
        businessMethod: "actual_accounts",
        grossAmountRupees: 100000,
        allowableExpensesRupees: 25000,
      }),
    ],
  });

  assert.equal(result.status, "calculated");
  assert.equal(result.grossIncomeAndReceiptsRupees, 100000);
  assert.equal(result.actualAccountingExpensesRupees, 25000);
  assert.equal(result.normalRateIncomeRupees, 75000);
});

test("rejects actual expenses greater than gross income", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      incomeLine({
        head: "business_profession",
        businessMethod: "actual_accounts",
        grossAmountRupees: 10000,
        allowableExpensesRupees: 15000,
      }),
    ],
  });

  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.code === "EXPENSES_EXCEED_GROSS_INCOME"
    )
  );
});

test("presumptive income uses the linked engine result, not gross receipts", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [presumptiveLine()],
    presumptiveCalculations: [
      {
        incomeLineId: "business-1",
        result: presumptiveResult(),
      },
    ],
  });

  assert.equal(result.status, "calculated");
  assert.equal(result.grossIncomeAndReceiptsRupees, 200000);
  assert.equal(result.normalRateIncomeRupees, 120000);
  assert.equal(
    result.computedIncomeBeforeDeductionsRupees,
    120000
  );
  assert.equal(
    result.lines[0].computedIncomeRupees,
    120000
  );
});

test("requires a linked presumptive calculation", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [presumptiveLine()],
  });

  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, false);
  assert.ok(
    result.issues.some(
      (issue) => issue.code === "MISSING_PRESUMPTIVE_RESULT"
    )
  );
});

test("blocks failed presumptive results", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [presumptiveLine()],
    presumptiveCalculations: [
      {
        incomeLineId: "business-1",
        result: presumptiveResult({
          status: "requires_review",
          calculationPerformed: false,
          presumptiveIncomeRupees: null,
        }),
      },
    ],
  });

  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
});

test("rejects a presumptive result for a different scheme", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [presumptiveLine()],
    presumptiveCalculations: [
      {
        incomeLineId: "business-1",
        result: presumptiveResult({
          scheme: "old_44ada",
        }),
      },
    ],
  });

  assert.equal(result.status, "requires_review");
  assert.ok(
    result.issues.some(
      (issue) => issue.code === "PRESUMPTIVE_SCHEME_MISMATCH"
    )
  );
});

test("rejects a presumptive result from a different period", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [presumptiveLine()],
    presumptiveCalculations: [
      {
        incomeLineId: "business-1",
        result: presumptiveResult({
          period: {
            kind: "assessment_year",
            act: "income_tax_act_1961",
            assessmentYear: "2025-26",
            previousYear: "2024-25",
          },
        }),
      },
    ],
  });

  assert.equal(result.status, "requires_review");
  assert.ok(
    result.issues.some(
      (issue) => issue.code === "PRESUMPTIVE_PERIOD_MISMATCH"
    )
  );
});

test("rejects mismatched presumptive receipts", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      presumptiveLine({ grossAmountRupees: 210000 }),
    ],
    presumptiveCalculations: [
      {
        incomeLineId: "business-1",
        result: presumptiveResult(),
      },
    ],
  });

  assert.equal(result.status, "requires_review");
  assert.ok(
    result.issues.some(
      (issue) => issue.code === "PRESUMPTIVE_RECEIPTS_MISMATCH"
    )
  );
});

test("blocks special-rate income pending a verified head-specific calculation", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      incomeLine({
        id: "ordinary",
        grossAmountRupees: 100000,
      }),
      incomeLine({
        id: "special",
        head: "special_rate",
        treatment: "special_rate",
        specialRateId: "ay-2026-27-1961-115bbh",
        grossAmountRupees: 50000,
      }),
    ],
  });

  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.normalRateIncomeRupees, null);
  assert.equal(result.specialRateIncomeRupees, null);
  assert.equal(result.exemptIncomeRupees, null);
  assert.equal(result.computedIncomeBeforeDeductionsRupees, null);
  assert.ok(
    result.issues.some((issue) => issue.code === "MISSING_HEAD_CALCULATION")
  );
});

test("blocks exempt income pending verified head-specific classification", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      incomeLine({
        id: "normal",
        grossAmountRupees: 100000,
      }),
      incomeLine({
        id: "exempt",
        grossAmountRupees: 50000,
        treatment: "exempt",
      }),
    ],
  });

  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.normalRateIncomeRupees, null);
  assert.equal(result.specialRateIncomeRupees, null);
  assert.equal(result.exemptIncomeRupees, null);
  assert.equal(result.computedIncomeBeforeDeductionsRupees, null);
  assert.ok(
    result.issues.some((issue) => issue.code === "MISSING_HEAD_CALCULATION")
  );
});

test("blocks income marked requires_review", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      incomeLine({
        treatment: "requires_review",
      }),
    ],
  });

  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
});

test("rejects special-rate head with normal-rate treatment", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      incomeLine({
        head: "special_rate",
        treatment: "normal_rates",
      }),
    ],
  });

  assert.equal(result.status, "requires_review");
  assert.ok(
    result.issues.some(
      (issue) =>
        issue.code === "SPECIAL_RATE_HEAD_TREATMENT_MISMATCH"
    )
  );
});

test("rejects duplicate presumptive links", () => {
  const link = {
    incomeLineId: "business-1",
    result: presumptiveResult(),
  };

  const result = aggregateIndiaIncome({
    period,
    incomeLines: [presumptiveLine()],
    presumptiveCalculations: [link, link],
  });

  assert.equal(result.status, "invalid");
  assert.ok(
    result.issues.some(
      (issue) => issue.code === "DUPLICATE_PRESUMPTIVE_LINK"
    )
  );
});

test("rejects presumptive links to unknown income IDs", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [incomeLine()],
    presumptiveCalculations: [
      {
        incomeLineId: "missing-line",
        result: presumptiveResult(),
      },
    ],
  });

  assert.equal(result.status, "invalid");
  assert.ok(
    result.issues.some(
      (issue) => issue.code === "UNKNOWN_PRESUMPTIVE_INCOME_LINE"
    )
  );
});

test("rejects presumptive calculations linked to non-presumptive income", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [incomeLine()],
    presumptiveCalculations: [
      {
        incomeLineId: "income-1",
        result: presumptiveResult(),
      },
    ],
  });

  assert.equal(result.status, "invalid");
  assert.ok(
    result.issues.some(
      (issue) => issue.code === "UNEXPECTED_PRESUMPTIVE_RESULT"
    )
  );
});

test("rejects invalid income input using shared validation", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      incomeLine({ grossAmountRupees: -1 }),
    ],
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.calculationPerformed, false);
});

test("does not calculate deductions or final tax liability", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [incomeLine()],
  });

  assert.equal(result.deductionsRupees, null);
  assert.equal(result.taxableIncomeRupees, null);
  assert.equal(result.taxLiabilityRupees, null);
});

test("empty income array produces zero income totals", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [],
  });

  assert.equal(result.status, "calculated");
  assert.equal(result.incomeLineCount, 0);
  assert.equal(result.normalRateIncomeRupees, 0);
  assert.equal(result.specialRateIncomeRupees, 0);
  assert.equal(result.exemptIncomeRupees, 0);
  assert.equal(
    result.computedIncomeBeforeDeductionsRupees,
    0
  );
});

test("malformed input does not throw", () => {
  assert.doesNotThrow(() => aggregateIndiaIncome(null));
  assert.doesNotThrow(() => aggregateIndiaIncome({}));
});

test("house-property gross annual value cannot enter special-rate aggregation", () => {
  const result = aggregateIndiaIncome({
    period,
    incomeLines: [
      {
        id: "property-income-special-rate",
        description: "Residential property",
        head: "house_property",
        grossAmountRupees: 120000,
        treatment: "special_rate",
        specialRateId: "ay-2026-27-1961-111a",
        housePropertyDetails: {
          propertyId: "property-1",
          propertyType: "residential",
          address: "Example property address",
          ownership: {
            taxpayerSharePercent: 50,
            coOwners: [
              {
                id: "co-owner-1",
                name: "Example co-owner",
                relationship: "Co-owner",
                ownershipSharePercent: 50,
              },
            ],
            ownershipFullyAllocated: true,
          },
          occupancyPeriods: [
            {
              id: "occupancy-1",
              status: "let_out",
              startDate: "2025-04-01",
              endDate: "2026-03-31",
            },
          ],
          rentalFacts: {
            expectedAnnualRentRupees: 150000,
            actualRentReceivedRupees: 120000,
            actualRentReceivableRupees: 120000,
            unrealisedRentRupees: 0,
            arrearsRecoveredRupees: 0,
            vacancyPeriods: [],
          },
          municipalTaxes: {
            amountAssessedRupees: 10000,
            amountPaidByOwnerRupees: 10000,
            paymentReference: "municipal-receipt-1",
          },
          loans: [
            {
              id: "loan-1",
              lenderName: "Example Bank",
              loanReference: "loan-reference-1",
              purpose: "acquisition",
              interestPaidRupees: 30000,
              interestAccruedRupees: 30000,
              preConstructionInterestRupees: 0,
              loanStartDate: "2024-01-01",
              completionOrPossessionDate: "2025-01-01",
              sourceReference: "interest-certificate-1",
            },
          ],
          grossAnnualValue: {
            amountRupees: 120000,
            basis: "source_document",
            sourceReference: "rental-statement-1",
          },
        },
      },
    ],
  });

  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.incomeLineCount, 1);
  assert.equal(result.calculatedLineCount, 0);

  assert.equal(result.normalRateIncomeRupees, null);
  assert.equal(result.specialRateIncomeRupees, null);
  assert.equal(result.computedIncomeBeforeDeductionsRupees, null);
  assert.equal(result.taxableIncomeRupees, null);
  assert.equal(result.taxLiabilityRupees, null);

  assert.equal(result.lines[0].grossAmountRupees, 120000);
  assert.equal(result.lines[0].computedIncomeRupees, null);

  assert.ok(
    result.issues.some(
      (issue) =>
        issue.code === "MISSING_HOUSE_PROPERTY_ASSESSMENT" &&
        issue.incomeLineId === "property-income-special-rate",
    ),
  );
});


test("rejects house-property assessments with malformed rule source metadata", () => {
  const ruleSetId = "india-ay-2026-27-old-act";
  const ruleReference = {
    ruleId: "house-property-rule-1",
    ruleSetId,
    act: period.act,
    applicablePeriod: period,
    verificationStatus: "verified",
    sourceReferences: [
      {
        title: "",
        authority: "Example authority",
        url: "https://example.gov.in/rule",
        checkedOn: "2026-11-27",
      },
    ],
  };

  const assessment = {
    status: "calculated",
    calculationPerformed: true,
    incomeLineId: "property-income-1",
    period,
    act: period.act,
    ruleSetId,
    ruleVerificationStatus: "verified",
    propertyCount: 1,
    calculatedPropertyCount: 1,
    appliedRuleReferences: [ruleReference],
    computedHousePropertyIncomeRupees: 1000,
    properties: [
      {
        propertyId: "property-1",
        incomeLineId: "property-income-1",
        status: "calculated",
        computedPropertyIncomeRupees: 1000,
        allocationToTaxpayerRupees: 1000,
        appliedRuleReferences: [ruleReference],
      },
    ],
  };

  const result = aggregateIndiaIncome({
    period,
    ruleSetId,
    incomeLines: [
      incomeLine({
        id: "property-income-1",
        head: "house_property",
        grossAmountRupees: 120000,
        treatment: "normal_rates",
          housePropertyDetails: {
  propertyId: "property-1",
  propertyType: "residential",
  address: "Example property address",
  ownership: {
    taxpayerSharePercent: 50,
    coOwners: [
      {
        id: "co-owner-1",
        name: "Example co-owner",
        relationship: "Co-owner",
        ownershipSharePercent: 50,
      },
    ],
    ownershipFullyAllocated: true,
  },
  occupancyPeriods: [
    {
      id: "occupancy-1",
      status: "let_out",
      startDate: "2025-04-01",
      endDate: "2026-03-31",
    },
  ],
  rentalFacts: {
    expectedAnnualRentRupees: 150000,
    actualRentReceivedRupees: 120000,
    actualRentReceivableRupees: 120000,
    unrealisedRentRupees: 0,
    arrearsRecoveredRupees: 0,
    vacancyPeriods: [],
  },
  municipalTaxes: {
    amountAssessedRupees: 10000,
    amountPaidByOwnerRupees: 10000,
    paymentReference: "municipal-receipt-1",
  },
  loans: [
    {
      id: "loan-1",
      lenderName: "Example Bank",
      loanReference: "loan-reference-1",
      purpose: "acquisition",
      interestPaidRupees: 30000,
      interestAccruedRupees: 30000,
      preConstructionInterestRupees: 0,
      loanStartDate: "2024-01-01",
      completionOrPossessionDate: "2025-01-01",
      sourceReference: "interest-certificate-1",
    },
  ],
  grossAnnualValue: {
    amountRupees: 120000,
    basis: "source_document",
    sourceReference: "rental-statement-1",
  },
},
      }),
    ],
    housePropertyAssessments: [
      {
        incomeLineId: "property-income-1",
        result: assessment,
      },
    ],
  });

  assert.notEqual(result.status, "calculated");
  assert.equal(result.calculationPerformed, false);
  assert.ok(
    result.issues.some(
      (issue) =>
        issue.code === "HOUSE_PROPERTY_RULE_SOURCE_INVALID" &&
        issue.incomeLineId === "property-income-1",
    ),
  );
});