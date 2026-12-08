import test from "node:test";
import assert from "node:assert/strict";

import {
  assessIndiaHouseProperty,
  validateHousePropertyAssessmentInput,
} from "./house-property-assessment.ts";

const validPeriod = {
  kind: "assessment_year",
  act: "income_tax_act_1961",
  assessmentYear: "2026-27",
  previousYear: "2025-26",
};

test("rejects a non-object assessment input", () => {
  const result = validateHousePropertyAssessmentInput(null);

  assert.equal(result.valid, false);
  assert.equal(
    result.errors[0].code,
    "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID"
  );
});

test("rejects an invalid or mismatched tax period", () => {
  const result = validateHousePropertyAssessmentInput({
    period: {
      kind: "assessment_year",
      act: "income_tax_act_2025",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    ruleSetId: "india-ay-2026-27-old-act",
    incomeLineId: "hp-1",
    incomeLine: {},
    housePropertyDetails: {},
  });

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((entry) => entry.code === "INVALID_TAX_PERIOD")
  );
});

test("blocks an unknown rule set without producing monetary values", () => {
  const result = assessIndiaHouseProperty({
    period: validPeriod,
    ruleSetId: "unknown-rule-set",
    incomeLineId: "hp-1",
    incomeLine: {},
    housePropertyDetails: {},
  });

  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.ruleVerificationStatus, "unverified");
  assert.equal(result.computedHousePropertyIncomeRupees, null);
  assert.equal(result.grossAnnualValueTotalRupees, null);
  assert.ok(
    result.issues.some((entry) => entry.code === "RULE_SET_NOT_FOUND")
  );
});

test("rejects a rule set whose Act or period kind does not match", () => {
  const result = assessIndiaHouseProperty({
    period: {
      kind: "tax_year",
      act: "income_tax_act_2025",
      taxYear: "2026-27",
      financialYear: "2026-27",
    },
    ruleSetId: "india-ay-2026-27-old-act",
    incomeLineId: "hp-1",
    incomeLine: {},
    housePropertyDetails: {},
  });

  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);
  assert.ok(
    result.issues.some(
      (entry) => entry.code === "RULE_SET_PERIOD_MISMATCH"
    )
  );
});

test("resolves all house-property catalogue groups and withholds unverified rules", () => {
  const result = assessIndiaHouseProperty({
    period: validPeriod,
    ruleSetId: "india-ay-2026-27-old-act",
    incomeLineId: "hp-1",
    incomeLine: {},
    housePropertyDetails: {},
  });

  assert.equal(result.ruleVerificationStatus, "needs_review");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);

  assert.ok(
    result.issues.some(
      (entry) => entry.code === "RULE_SET_NOT_VERIFIED"
    )
  );

  const unverifiedRuleIssues = result.issues.filter(
    (entry) => entry.code === "REQUIRED_RULE_NOT_VERIFIED"
  );

  assert.equal(unverifiedRuleIssues.length, 11);

  assert.ok(
    unverifiedRuleIssues.every(
      (entry) =>
        typeof entry.ruleId === "string" &&
        typeof entry.ruleGroupId === "string" &&
        entry.severity === "blocking"
    )
  );

  assert.equal(result.appliedRuleReferences.length, 11);
  assert.equal(result.properties[0].appliedRuleReferences.length, 11);

  assert.ok(
    result.appliedRuleReferences.every(
      (reference) =>
        reference.verificationStatus === "needs_review" &&
        reference.sourceReferences.length > 0 &&
        reference.sourceReferences.every(
          (source) =>
            typeof source.sourceType === "string" &&
            typeof source.applicablePeriod === "string" &&
            typeof source.lawCheckedThrough === "string"
        )
    )
  );

  assert.equal(
    new Set(
      result.appliedRuleReferences.map((reference) => reference.ruleId)
    ).size,
    11
  );

  assert.equal(
    result.issues.some(
      (entry) =>
        entry.code === "REQUIRED_RULE_MISSING" ||
        entry.code === "REQUIRED_RULE_MISMATCH"
    ),
    false,
    "registered groups for the selected rule set must resolve"
  );

  assert.equal(
    result.properties[0].issues.some(
      (entry) =>
        entry.code === "REQUIRED_RULE_NOT_VERIFIED" ||
        entry.code === "REQUIRED_RULE_MISSING" ||
        entry.code === "REQUIRED_RULE_MISMATCH"
    ),
    false,
    "assessment-wide rule issues must not be copied into property issues"
  );
});
test("never substitutes zero for blocked calculation outputs", () => {
  const result = assessIndiaHouseProperty({
    period: validPeriod,
    ruleSetId: "india-ay-2026-27-old-act",
    incomeLineId: "hp-1",
    incomeLine: {},
    housePropertyDetails: {},
  });

  const monetaryFields = [
    "grossAnnualValueTotalRupees",
    "municipalTaxesAllowedTotalRupees",
    "netAnnualValueTotalRupees",
    "standardDeductionTotalRupees",
    "interestAllowedTotalRupees",
    "computedHousePropertyIncomeRupees",
  ];

  for (const field of monetaryFields) {
    assert.equal(result[field], null, `${field} must remain null`);
  }
});
const validHousePropertyDetails = {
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
};

const validHousePropertyIncomeLine = {
  id: "hp-1",
  description: "Residential property",
  head: "house_property",
  grossAmountRupees: 120000,
  treatment: "normal_rates",
  housePropertyDetails: validHousePropertyDetails,
};

const validHousePropertyAssessmentInput = {
  period: validPeriod,
  ruleSetId: "india-ay-2026-27-old-act",
  incomeLineId: "hp-1",
  incomeLine: validHousePropertyIncomeLine,
};

test("accepts embedded house-property details and builds the property result", () => {
  const validation = validateHousePropertyAssessmentInput(
    validHousePropertyAssessmentInput
  );

  assert.equal(validation.valid, true);

  const result = assessIndiaHouseProperty(
    validHousePropertyAssessmentInput
  );

  assert.equal(result.propertyCount, 1);
  assert.equal(result.properties[0].propertyId, "property-1");
  assert.equal(result.properties[0].incomeLineId, "hp-1");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);
});

test("accepts separate details when the income line has no embedded details", () => {
  const incomeLine = { ...validHousePropertyIncomeLine };
  delete incomeLine.housePropertyDetails;

  const input = {
    ...validHousePropertyAssessmentInput,
    incomeLine,
    housePropertyDetails: validHousePropertyDetails,
  };

  assert.equal(
    validateHousePropertyAssessmentInput(input).valid,
    true
  );

  const result = assessIndiaHouseProperty(input);

  assert.equal(result.propertyCount, 1);
  assert.equal(result.properties[0].propertyId, "property-1");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);
});

test("rejects conflicting embedded and separately supplied details", () => {
  const conflictingDetails = {
    ...validHousePropertyDetails,
    address: "Different property address",
  };

  const input = {
    ...validHousePropertyAssessmentInput,
    housePropertyDetails: conflictingDetails,
  };

  const result = assessIndiaHouseProperty(input);

  assert.equal(result.status, "invalid");
  assert.ok(
    result.issues.some(
      (entry) => entry.code === "HOUSE_PROPERTY_DETAILS_CONFLICT"
    )
  );
  assert.equal(result.computedHousePropertyIncomeRupees, null);
});

test("rejects an income-line identifier mismatch", () => {
  const input = {
    ...validHousePropertyAssessmentInput,
    incomeLineId: "different-id",
  };

  const result = assessIndiaHouseProperty(input);

  assert.equal(result.status, "invalid");
  assert.ok(
    result.issues.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_INCOME_LINE_ID_MISMATCH"
    )
  );
});

test("associates income validation issues with the property ID", () => {
  const input = {
    ...validHousePropertyAssessmentInput,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      grossAmountRupees: 121000,
    },
  };

  const result = assessIndiaHouseProperty(input);

  const mismatch = result.issues.find(
    (entry) => entry.code === "HOUSE_PROPERTY_GROSS_RECONCILIATION_MISMATCH"
  );

  assert.ok(mismatch, "expected a gross-value reconciliation issue");
  assert.equal(mismatch.propertyId, "property-1");
  assert.equal(
    result.status,
    "invalid",
    "failed shared income-line validation must invalidate the assessment"
  );

  const propertyIssue = result.properties[0].issues.find(
    (entry) => entry.code === "HOUSE_PROPERTY_GROSS_RECONCILIATION_MISMATCH"
  );

  assert.ok(propertyIssue);
  assert.equal(propertyIssue.propertyId, "property-1");
  assert.equal(result.properties[0].status, "invalid");
  assert.equal(result.computedHousePropertyIncomeRupees, null);
});
test("does not present malformed property facts as authoritative values", () => {
  const malformedDetails = {
    ...validHousePropertyDetails,
    propertyType: "not-a-property-type",
    ownership: {
      coOwners: [],
      ownershipFullyAllocated: false,
    },
    occupancyPeriods: "not-an-occupancy-period-list",
  };

  const input = {
    ...validHousePropertyAssessmentInput,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      housePropertyDetails: malformedDetails,
    },
  };

  const result = assessIndiaHouseProperty(input);
  const property = result.properties[0];

  assert.equal(property.propertyId, "property-1");
  assert.equal(property.propertyType, null);
  assert.equal(property.ownershipSharePercent, null);
  assert.equal(property.occupancySummary.periodCount, null);
  assert.deepEqual(property.occupancySummary.statuses, []);

  assert.equal(result.status, "invalid");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);
});
test("rejects separately supplied arrays of property details", () => {
  const input = {
    ...validHousePropertyAssessmentInput,
    housePropertyDetails: [
      validHousePropertyDetails,
      { ...validHousePropertyDetails, propertyId: "property-2" },
    ],
  };

  const validation = validateHousePropertyAssessmentInput(input);
  const result = assessIndiaHouseProperty(input);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID" &&
        entry.fieldPath === "housePropertyDetails"
    )
  );

  assert.equal(result.status, "invalid");
  assert.equal(result.propertyCount, 0);
  assert.deepEqual(result.properties, []);
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);
});

test("rejects embedded arrays of property details", () => {
  const input = {
    ...validHousePropertyAssessmentInput,
    housePropertyDetails: undefined,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      housePropertyDetails: [
        validHousePropertyDetails,
        { ...validHousePropertyDetails, propertyId: "property-2" },
      ],
    },
  };

  const validation = validateHousePropertyAssessmentInput(input);
  const result = assessIndiaHouseProperty(input);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID" &&
        entry.fieldPath === "incomeLine.housePropertyDetails"
    )
  );

  assert.equal(result.status, "invalid");
  assert.equal(result.propertyCount, 0);
  assert.deepEqual(result.properties, []);
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);
});
test("invalid assessment period returns no property or monetary results", () => {
  const result = assessIndiaHouseProperty({
    period: {
      kind: "assessment_year",
      act: "income_tax_act_2025",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    ruleSetId: "india-ay-2026-27-old-act",
    incomeLineId: "hp-1",
    incomeLine: validHousePropertyIncomeLine,
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.period, null);
  assert.equal(result.propertyCount, 0);
  assert.deepEqual(result.properties, []);
  assert.equal(result.calculationPerformed, false);

  for (const field of [
    "grossAnnualValueTotalRupees",
    "municipalTaxesAllowedTotalRupees",
    "netAnnualValueTotalRupees",
    "standardDeductionTotalRupees",
    "interestAllowedTotalRupees",
    "computedHousePropertyIncomeRupees",
  ]) {
    assert.equal(result[field], null, `${field} must remain null`);
  }

  assert.ok(
    result.issues.some((entry) => entry.code === "INVALID_TAX_PERIOD")
  );
});

test("mismatched parent rule set never attaches another set's catalogue rules", () => {
  const result = assessIndiaHouseProperty({
    period: {
      kind: "tax_year",
      act: "income_tax_act_2025",
      taxYear: "2026-27",
      financialYear: "2026-27",
    },
    ruleSetId: "india-ay-2026-27-old-act",
    incomeLineId: "hp-1",
    incomeLine: {},
    housePropertyDetails: {},
  });

  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);

  assert.ok(
    result.issues.some(
      (entry) => entry.code === "RULE_SET_PERIOD_MISMATCH"
    )
  );

  const mismatches = result.issues.filter(
    (entry) => entry.code === "REQUIRED_RULE_MISMATCH"
  );

  assert.equal(mismatches.length, 11);
  assert.ok(
    mismatches.every(
      (entry) =>
        entry.severity === "blocking" &&
        typeof entry.ruleId === "string" &&
        typeof entry.ruleGroupId === "string"
    )
  );

  assert.deepEqual(result.appliedRuleReferences, []);
  assert.deepEqual(result.properties[0].appliedRuleReferences, []);
});

test("malformed embedded details cannot be masked by separate valid details", () => {
  const input = {
    ...validHousePropertyAssessmentInput,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      housePropertyDetails: [
        validHousePropertyDetails,
      ],
    },
    housePropertyDetails: validHousePropertyDetails,
  };

  const validation = validateHousePropertyAssessmentInput(input);
  const result = assessIndiaHouseProperty(input);

  assert.equal(validation.valid, false);
  assert.ok(
    validation.errors.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID" &&
        entry.fieldPath === "incomeLine.housePropertyDetails"
    )
  );

  assert.equal(result.status, "invalid");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);
});


test("accepts a loan start date later than the completion or possession date", () => {
  const details = {
    ...validHousePropertyDetails,
    loans: validHousePropertyDetails.loans.map((loan) => ({
      ...loan,
      loanStartDate: "2025-02-01",
      completionOrPossessionDate: "2025-01-01",
    })),
  };

  const input = {
    ...validHousePropertyAssessmentInput,
    housePropertyDetails: details,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      housePropertyDetails: details,
    },
  };

  const result = assessIndiaHouseProperty(input);

  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);
  assert.equal(
    result.issues.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_FACT_INVALID" &&
        entry.fieldPath?.startsWith("loans.")
    ),
    false,
    "a later loan start date must not be rejected solely by chronology"
  );
});

test("rejects a missing property ID and attaches the factual issue to the property", () => {
  const details = {
    ...validHousePropertyDetails,
    propertyId: "",
  };

  const input = {
    ...validHousePropertyAssessmentInput,
    housePropertyDetails: details,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      housePropertyDetails: details,
    },
  };

  const result = assessIndiaHouseProperty(input);
  const property = result.properties[0];

  const missingIdIssue = result.issues.find(
    (entry) =>
      entry.code === "HOUSE_PROPERTY_FACT_INVALID" &&
      entry.fieldPath === "propertyId"
  );

  assert.ok(missingIdIssue, "expected an explicit property ID validation issue");
  assert.equal(missingIdIssue.propertyId, undefined);

  assert.equal(property.propertyId, null);
  assert.ok(
    property.issues.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_FACT_INVALID" &&
        entry.fieldPath === "propertyId"
    ),
    "the factual issue must remain visible on the property"
  );

  assert.equal(result.status, "invalid");
  assert.equal(property.status, "invalid");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.computedHousePropertyIncomeRupees, null);
});
// Regression: assessment must reject vacancy outside let-out occupancy.
test("rejects vacancy periods outside let-out occupancy", () => {
  const details = {
    ...validHousePropertyDetails,
    occupancyPeriods: [
      {
        id: "occupancy-self-occupied",
        status: "self_occupied",
        startDate: "2025-04-01",
        endDate: "2026-03-31",
      },
    ],
    rentalFacts: {
      ...validHousePropertyDetails.rentalFacts,
      vacancyPeriods: [
        {
          id: "vacancy-not-let-out",
          startDate: "2025-07-01",
          endDate: "2025-07-31",
          reason: "Property unoccupied",
        },
      ],
    },
  };

  const input = {
    ...validHousePropertyAssessmentInput,
    housePropertyDetails: details,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      housePropertyDetails: details,
    },
  };

  const result = assessIndiaHouseProperty(input);

  assert.equal(result.status, "invalid");
  assert.ok(
    result.issues.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_FACT_INVALID" &&
        entry.fieldPath === "rentalFacts.vacancyPeriods.0"
    )
  );
});

// Regression: vacancy wholly inside a let-out period remains valid.
test("accepts vacancy periods contained within let-out occupancy", () => {
  const details = {
    ...validHousePropertyDetails,
    occupancyPeriods: [
      {
        id: "occupancy-let-out",
        status: "let_out",
        startDate: "2025-04-01",
        endDate: "2026-03-31",
      },
    ],
    rentalFacts: {
      ...validHousePropertyDetails.rentalFacts,
      vacancyPeriods: [
        {
          id: "vacancy-contained",
          startDate: "2025-07-01",
          endDate: "2025-07-31",
          reason: "Tenant departure",
        },
      ],
    },
  };

  const input = {
    ...validHousePropertyAssessmentInput,
    housePropertyDetails: details,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      housePropertyDetails: details,
    },
  };

  const result = assessIndiaHouseProperty(input);

  assert.equal(
    result.issues.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_FACT_INVALID" &&
        entry.fieldPath === "rentalFacts.vacancyPeriods.0"
    ),
    false
  );
});

// Regression: the assessment validator must reject unexplained occupancy gaps.
test("assessment rejects unexplained occupancy timeline gaps", () => {
  const details = {
    ...validHousePropertyDetails,
    occupancyPeriods: [
      {
        id: "occupancy-before-gap",
        status: "let_out",
        startDate: "2025-04-01",
        endDate: "2025-06-30",
      },
      {
        id: "occupancy-after-gap",
        status: "vacant",
        startDate: "2025-07-02",
        endDate: "2026-03-31",
      },
    ],
  };

  const input = {
    ...validHousePropertyAssessmentInput,
    housePropertyDetails: details,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      housePropertyDetails: details,
    },
  };

  const result = assessIndiaHouseProperty(input);

  assert.equal(result.status, "invalid");
  assert.ok(
    result.issues.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_FACT_INVALID" &&
        entry.fieldPath === "occupancyPeriods" &&
        entry.message.includes("unexplained gap")
    )
  );
});

// Regression: consecutive occupancy periods must pass assessment-level gap validation.
test("assessment accepts adjacent occupancy periods without a timeline gap", () => {
  const details = {
    ...validHousePropertyDetails,
    occupancyPeriods: [
      {
        id: "occupancy-first",
        status: "let_out",
        startDate: "2025-04-01",
        endDate: "2025-06-30",
      },
      {
        id: "occupancy-second",
        status: "vacant",
        startDate: "2025-07-01",
        endDate: "2026-03-31",
      },
    ],
  };

  const input = {
    ...validHousePropertyAssessmentInput,
    housePropertyDetails: details,
    incomeLine: {
      ...validHousePropertyIncomeLine,
      housePropertyDetails: details,
    },
  };

  const result = assessIndiaHouseProperty(input);

  assert.equal(
    result.issues.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_FACT_INVALID" &&
        entry.fieldPath === "occupancyPeriods" &&
        entry.message.includes("unexplained gap")
    ),
    false
  );
});