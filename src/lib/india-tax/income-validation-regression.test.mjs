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
  salaryDetails: {
    employerName: "Example Employer",
    employmentType: "non_government",
    components: [
      {
        id: "salary-basic-1",
        category: "basic_pay",
        description: "Basic pay",
        amountRupees: 100000,
      },
    ],
    perquisites: [],
    retirementBenefits: [],
    exemptionClaims: [],
  },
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

test("rejects salary income without structured salary details", () => {
  const { salaryDetails, ...incompleteLine } = validLine;

  const result = validateTaxIncomeLines(
    [incompleteLine],
    period
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((item) => item.code === "MISSING_SALARY_DETAILS")
  );
});

test("rejects salary details that do not reconcile to gross salary", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validLine,
        salaryDetails: {
          ...validLine.salaryDetails,
          components: [
            {
              ...validLine.salaryDetails.components[0],
              amountRupees: 90000,
            },
          ],
        },
      },
    ],
    period
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some(
      (item) => item.code === "SALARY_GROSS_RECONCILIATION_MISMATCH"
    )
  );
});

test("rejects salary exemption claims linked to unknown source items", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validLine,
        salaryDetails: {
          ...validLine.salaryDetails,
          exemptionClaims: [
            {
              id: "claim-1",
              sourceItemId: "missing-source",
              provision: "user-supplied-provision",
              amountRupees: 10000,
              userConfirmed: true,
            },
          ],
        },
      },
    ],
    period
  );

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some(
      (item) => item.code === "UNKNOWN_SALARY_EXEMPTION_SOURCE"
    )
  );
});

test("accepts reconciled salary details without exemption claims", () => {
  const result = validateTaxIncomeLines([validLine], period);

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

const validHousePropertyLine = {
  id: "property-income-1",
  description: "Residential property",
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
        startDate: "2026-04-01",
        endDate: "2027-03-31",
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
};

test("accepts complete structured house-property source facts", () => {
  const result = validateTaxIncomeLines(
    [validHousePropertyLine],
    period
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("requires structured house-property details", () => {
  const { housePropertyDetails, ...incompleteLine } = validHousePropertyLine;

  const result = validateTaxIncomeLines(
    [incompleteLine],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "MISSING_HOUSE_PROPERTY_DETAILS"
    )
  );
});

test("rejects house-property details attached to another income head", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        head: "other_sources",
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) =>
        item.code === "HOUSE_PROPERTY_DETAILS_ON_NON_HOUSE_PROPERTY_INCOME"
    )
  );
});

test("rejects ownership shares exceeding 100 percent", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          ownership: {
            taxpayerSharePercent: 70,
            coOwners: [
              {
                id: "co-owner-1",
                name: "Example co-owner",
                relationship: "Co-owner",
                ownershipSharePercent: 40,
              },
            ],
            ownershipFullyAllocated: false,
          },
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "PROPERTY_OWNERSHIP_EXCEEDS_100"
    )
  );
});

test("requires fully allocated ownership to total exactly 100 percent", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          ownership: {
            taxpayerSharePercent: 40,
            coOwners: [],
            ownershipFullyAllocated: true,
          },
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "PROPERTY_OWNERSHIP_NOT_FULLY_ALLOCATED"
    )
  );
});

test("rejects overlapping occupancy periods", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          occupancyPeriods: [
            {
              id: "occupancy-1",
              status: "let_out",
              startDate: "2026-04-01",
              endDate: "2026-10-31",
            },
            {
              id: "occupancy-2",
              status: "vacant",
              startDate: "2026-10-01",
              endDate: "2027-03-31",
            },
          ],
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "OVERLAPPING_OCCUPANCY_PERIODS"
    )
  );
});

test("rejects occupancy dates outside the selected tax period", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          occupancyPeriods: [
            {
              id: "occupancy-outside-period",
              status: "let_out",
              startDate: "2026-04-01",
              endDate: "2027-04-01",
            },
          ],
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "OCCUPANCY_OUTSIDE_TAX_PERIOD"
    )
  );
});

test("rejects vacancy dates outside the selected tax period", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          rentalFacts: {
            ...validHousePropertyLine.housePropertyDetails.rentalFacts,
            vacancyPeriods: [
              {
                id: "vacancy-outside-period",
                startDate: "2027-03-31",
                endDate: "2027-04-01",
                reason: "Tenant departure",
              },
            ],
          },
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "VACANCY_OUTSIDE_TAX_PERIOD"
    )
  );
});

test("requires vacancy periods to be contained in a let-out occupancy period", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          rentalFacts: {
            ...validHousePropertyLine.housePropertyDetails.rentalFacts,
            vacancyPeriods: [
              {
                id: "vacancy-outside-let-out",
                startDate: "2026-03-01",
                endDate: "2026-03-15",
                reason: "Property unoccupied",
              },
            ],
          },
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "VACANCY_NOT_WITHIN_LET_OUT_PERIOD"
    )
  );
});

test("rejects overlapping vacancy periods", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          rentalFacts: {
            ...validHousePropertyLine.housePropertyDetails.rentalFacts,
            vacancyPeriods: [
              {
                id: "vacancy-1",
                startDate: "2026-05-01",
                endDate: "2026-05-20",
                reason: "First vacancy",
              },
              {
                id: "vacancy-2",
                startDate: "2026-05-15",
                endDate: "2026-05-30",
                reason: "Second vacancy",
              },
            ],
          },
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "OVERLAPPING_VACANCY_PERIODS"
    )
  );
});

test("rejects invalid rental amounts", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          rentalFacts: {
            ...validHousePropertyLine.housePropertyDetails.rentalFacts,
            unrealisedRentRupees: -1,
          },
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "INVALID_PROPERTY_RENTAL_AMOUNT"
    )
  );
});

test("rejects invalid municipal tax amounts", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          municipalTaxes: {
            amountAssessedRupees: 10000,
            amountPaidByOwnerRupees: -1,
          },
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "INVALID_MUNICIPAL_TAX_PAID"
    )
  );
});

test("rejects invalid property loan interest amounts", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          loans: [
            {
              ...validHousePropertyLine.housePropertyDetails.loans[0],
              interestPaidRupees: -1,
            },
          ],
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "INVALID_PROPERTY_LOAN_INTEREST"
    )
  );
});

test("requires gross annual value to reconcile to the income line", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          grossAnnualValue: {
            amountRupees: 100000,
            basis: "user_entered",
          },
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) =>
        item.code === "HOUSE_PROPERTY_GROSS_RECONCILIATION_MISMATCH"
    )
  );
});

test("rejects invalid calendar dates in occupancy periods", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          occupancyPeriods: [
            {
              id: "occupancy-1",
              status: "let_out",
              startDate: "2026-02-30",
              endDate: "2027-03-31",
            },
          ],
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "INVALID_OCCUPANCY_DATES"
    )
  );
});
// Regression: unexplained gaps in occupancy timelines must be rejected.
test("rejects unexplained gaps between occupancy periods", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          occupancyPeriods: [
            {
              id: "occupancy-before-gap",
              status: "let_out",
              startDate: "2026-04-01",
              endDate: "2026-06-30",
            },
            {
              id: "occupancy-after-gap",
              status: "vacant",
              startDate: "2026-07-02",
              endDate: "2027-03-31",
            },
          ],
        },
      },
    ],
    period
  );

  assert.ok(
    result.errors.some(
      (item) => item.code === "OCCUPANCY_TIMELINE_GAP"
    )
  );
});

// Regression: consecutive occupancy periods must not be treated as a gap.
test("accepts adjacent occupancy periods without a timeline gap", () => {
  const result = validateTaxIncomeLines(
    [
      {
        ...validHousePropertyLine,
        housePropertyDetails: {
          ...validHousePropertyLine.housePropertyDetails,
          occupancyPeriods: [
            {
              id: "occupancy-first",
              status: "let_out",
              startDate: "2026-04-01",
              endDate: "2026-06-30",
            },
            {
              id: "occupancy-second",
              status: "vacant",
              startDate: "2026-07-01",
              endDate: "2027-03-31",
            },
          ],
        },
      },
    ],
    period
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});
