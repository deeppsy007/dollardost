import test from "node:test";
import assert from "node:assert/strict";

import {
  calculatePresumptiveIncome,
} from "./presumptive-income.ts";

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

const source = {
  title: "Verified rule source",
  authority: "Test authority",
  url: "https://example.com/rule",
  checkedOn: "2026-11-30",
};

function eligible44ad(overrides = {}) {
  return {
    period: oldPeriod,
    scheme: "old_44ad",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "general_business",
    grossReceiptsRupees: 1000000,
    commissionOrBrokerageIncome: "no",
    agencyBusiness: "no",
    claimsRelevantRestrictedDeduction: "no",
    isSpecifiedProfession: "no",
    presumptiveLockoutApplies: "no",
    ...overrides,
  };
}

function percentageRule(overrides = {}) {
  return {
    id: "test-percentage-rule",
    scheme: "old_44ad",
    period: oldPeriod,
    verificationStatus: "verified",
    source,
    calculation: {
      method: "percentage_of_receipts",
      ratePercent: 8,
    },
    ...overrides,
  };
}

function engineInput(overrides = {}) {
  return {
    eligibilityInput: eligible44ad(),
    rateRule: percentageRule(),
    ...overrides,
  };
}

test("calculates percentage presumptive income with a verified rule", () => {
  const result = calculatePresumptiveIncome(engineInput());

  assert.equal(result.status, "calculated");
  assert.equal(result.calculationPerformed, true);
  assert.equal(result.presumptiveIncomeRupees, 80000);
  assert.equal(result.grossReceiptsRupees, 1000000);
  assert.equal(result.taxableIncomeRupees, null);
  assert.equal(result.taxLiabilityRupees, null);
});

test("does not calculate when eligibility is ineligible", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      eligibilityInput: eligible44ad({
        agencyBusiness: "yes",
      }),
    })
  );

  assert.equal(result.status, "ineligible");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
});

test("does not calculate when eligibility requires review", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      eligibilityInput: eligible44ad({
        agencyBusiness: "unknown",
      }),
    })
  );

  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
});

test("blocks unverified rate rules", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      rateRule: percentageRule({
        verificationStatus: "needs_review",
      }),
    })
  );

  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
});

test("blocks a rate rule for a different scheme", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      rateRule: percentageRule({
        scheme: "old_44ada",
      }),
    })
  );

  assert.equal(result.status, "requires_review");
});

test("blocks a rate rule for a different tax period", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      rateRule: percentageRule({
        period: {
          ...oldPeriod,
          assessmentYear: "2025-26",
          previousYear: "2024-25",
        },
      }),
    })
  );

  assert.equal(result.status, "requires_review");
});

test("requires source metadata for verified rules", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      rateRule: percentageRule({
        source: null,
      }),
    })
  );

  assert.equal(result.status, "requires_information");
});

test("rejects percentage rates outside zero to one hundred", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      rateRule: percentageRule({
        calculation: {
          method: "percentage_of_receipts",
          ratePercent: 101,
        },
      }),
    })
  );

  assert.equal(result.status, "requires_information");
});

test("rejects negative gross receipts", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      eligibilityInput: eligible44ad({
        grossReceiptsRupees: -1,
      }),
    })
  );

  assert.notEqual(result.status, "calculated");
  assert.equal(result.presumptiveIncomeRupees, null);
});

test("calculates separate non-cash and cash-like receipt rates", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      eligibilityInput: eligible44ad({
        grossReceiptsRupees: 1000000,
        cashLikeReceiptsRupees: 100000,
      }),
      rateRule: percentageRule({
        calculation: {
          method: "percentage_of_receipts",
          ratePercent: 6,
          cashLikeRatePercent: 8,
        },
      }),
    })
  );

  assert.equal(result.status, "calculated");
  assert.equal(result.presumptiveIncomeRupees, 62000);
});

test("requires cash-like receipts for split percentage rates", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      rateRule: percentageRule({
        calculation: {
          method: "percentage_of_receipts",
          ratePercent: 6,
          cashLikeRatePercent: 8,
        },
      }),
    })
  );

  assert.equal(result.status, "requires_information");
});

test("rejects cash-like receipts exceeding gross receipts", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      eligibilityInput: eligible44ad({
        grossReceiptsRupees: 1000000,
        cashLikeReceiptsRupees: 1000001,
      }),
      rateRule: percentageRule({
        calculation: {
          method: "percentage_of_receipts",
          ratePercent: 6,
          cashLikeRatePercent: 8,
        },
      }),
    })
  );

  assert.equal(result.status, "requires_review");
});

test("does not infer gross receipts from another field", () => {
  const result = calculatePresumptiveIncome({
    eligibilityInput: eligible44ad({
      grossReceiptsRupees: undefined,
    }),
    rateRule: percentageRule(),
  });

  assert.notEqual(result.status, "calculated");
});

test("blocks goods-carriage scheme from percentage method", () => {
  const eligibilityInput = {
    period: newPeriod,
    scheme: "new_section_58_goods_carriage",
    activity: "goods_carriage",
    carriesOnGoodsCarriageBusiness: "yes",
    goodsCarriagesOwnedAtAnyTime: 2,
  };

  const result = calculatePresumptiveIncome({
    eligibilityInput,
    rateRule: {
      id: "wrong-method",
      scheme: "new_section_58_goods_carriage",
      period: newPeriod,
      verificationStatus: "verified",
      source,
      calculation: {
        method: "percentage_of_receipts",
        ratePercent: 10,
      },
    },
  });

  assert.equal(result.status, "requires_review");
});

test("calculates vehicle-month income from supplied verified rates", () => {
  const eligibilityInput = {
    period: newPeriod,
    scheme: "new_section_58_goods_carriage",
    activity: "goods_carriage",
    carriesOnGoodsCarriageBusiness: "yes",
    goodsCarriagesOwnedAtAnyTime: 2,
  };

  const result = calculatePresumptiveIncome({
    eligibilityInput,
    rateRule: {
      id: "verified-vehicle-rate",
      scheme: "new_section_58_goods_carriage",
      period: newPeriod,
      verificationStatus: "verified",
      source,
      calculation: {
        method: "vehicle_month",
        vehicleRates: [
          {
            vehicleCategory: "category-a",
            rupeesPerVehicleMonth: 10000,
          },
        ],
      },
    },
    vehicleMonthInputs: [
      {
        vehicleCategory: "category-a",
        vehicleCount: 2,
        monthsOwnedOrOperated: 12,
      },
    ],
  });

  assert.equal(result.status, "calculated");
  assert.equal(result.presumptiveIncomeRupees, 240000);
  assert.equal(result.taxableIncomeRupees, null);
  assert.equal(result.taxLiabilityRupees, null);
});

test("requires vehicle-month inputs", () => {
  const result = calculatePresumptiveIncome({
    eligibilityInput: {
      period: newPeriod,
      scheme: "new_section_58_goods_carriage",
      activity: "goods_carriage",
      carriesOnGoodsCarriageBusiness: "yes",
      goodsCarriagesOwnedAtAnyTime: 1,
    },
    rateRule: {
      id: "verified-vehicle-rate",
      scheme: "new_section_58_goods_carriage",
      period: newPeriod,
      verificationStatus: "verified",
      source,
      calculation: {
        method: "vehicle_month",
        vehicleRates: [
          {
            vehicleCategory: "category-a",
            rupeesPerVehicleMonth: 10000,
          },
        ],
      },
    },
  });

  assert.equal(result.status, "requires_information");
});

test("rejects unknown vehicle rate categories", () => {
  const result = calculatePresumptiveIncome({
    eligibilityInput: {
      period: newPeriod,
      scheme: "new_section_58_goods_carriage",
      activity: "goods_carriage",
      carriesOnGoodsCarriageBusiness: "yes",
      goodsCarriagesOwnedAtAnyTime: 1,
    },
    rateRule: {
      id: "verified-vehicle-rate",
      scheme: "new_section_58_goods_carriage",
      period: newPeriod,
      verificationStatus: "verified",
      source,
      calculation: {
        method: "vehicle_month",
        vehicleRates: [
          {
            vehicleCategory: "category-a",
            rupeesPerVehicleMonth: 10000,
          },
        ],
      },
    },
    vehicleMonthInputs: [
      {
        vehicleCategory: "category-b",
        vehicleCount: 1,
        monthsOwnedOrOperated: 12,
      },
    ],
  });

  assert.equal(result.status, "requires_information");
});

test("rejects duplicate vehicle categories", () => {
  const result = calculatePresumptiveIncome({
    eligibilityInput: {
      period: newPeriod,
      scheme: "new_section_58_goods_carriage",
      activity: "goods_carriage",
      carriesOnGoodsCarriageBusiness: "yes",
      goodsCarriagesOwnedAtAnyTime: 2,
    },
    rateRule: {
      id: "verified-vehicle-rate",
      scheme: "new_section_58_goods_carriage",
      period: newPeriod,
      verificationStatus: "verified",
      source,
      calculation: {
        method: "vehicle_month",
        vehicleRates: [
          {
            vehicleCategory: "category-a",
            rupeesPerVehicleMonth: 10000,
          },
        ],
      },
    },
    vehicleMonthInputs: [
      {
        vehicleCategory: "category-a",
        vehicleCount: 1,
        monthsOwnedOrOperated: 12,
      },
      {
        vehicleCategory: "category-a",
        vehicleCount: 1,
        monthsOwnedOrOperated: 12,
      },
    ],
  });

  assert.equal(result.status, "requires_review");
});

test("rounds percentage calculation to whole rupees", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      eligibilityInput: eligible44ad({
        grossReceiptsRupees: 100001,
      }),
      rateRule: percentageRule({
        calculation: {
          method: "percentage_of_receipts",
          ratePercent: 7.5,
        },
      }),
    })
  );

  assert.equal(result.presumptiveIncomeRupees, 7500);
});

test("malformed input is safely rejected", () => {
  assert.equal(
    calculatePresumptiveIncome(null).status,
    "requires_information"
  );

  assert.equal(
    calculatePresumptiveIncome({}).status,
    "requires_review"
  );
});

// 44ADA professional-income calculation tests.
// These tests specify the required engine behaviour before implementation.

function eligible44ada(overrides = {}) {
  return {
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 1000000,
    isSpecifiedProfession: "yes",
    ...overrides,
  };
}

function professional44adaInput(overrides = {}) {
  return {
    eligibilityInput: eligible44ada(),
    actualProfitRupees: 400000,
    rateRule: {
      id: "verified-44ada-professional-rule",
      scheme: "old_44ada",
      period: oldPeriod,
      verificationStatus: "verified",
      source,
      calculation: {
        method: "profession_percentage_or_actual_higher",
        ratePercent: 50,
      },
    },
    ...overrides,
  };
}

test("44ADA uses 50 percent of receipts when actual profit is lower", () => {
  const result = calculatePresumptiveIncome(
    professional44adaInput({
      actualProfitRupees: 400000,
    })
  );

  assert.equal(result.status, "calculated");
  assert.equal(result.calculationPerformed, true);
  assert.equal(result.calculationMethod, "profession_percentage_or_actual_higher");
  assert.equal(result.appliedRatePercent, 50);
  assert.equal(result.grossReceiptsRupees, 1000000);
  assert.equal(result.presumptiveIncomeRupees, 500000);
});

test("44ADA uses actual profit when it exceeds 50 percent of receipts", () => {
  const result = calculatePresumptiveIncome(
    professional44adaInput({
      actualProfitRupees: 700000,
    })
  );

  assert.equal(result.status, "calculated");
  assert.equal(result.presumptiveIncomeRupees, 700000);
});

test("44ADA requires an explicit actual-profit input", () => {
  const input = professional44adaInput();
  delete input.actualProfitRupees;

  const result = calculatePresumptiveIncome(input);

  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
});

test("44ADA rejects negative or greater-than-gross actual profit", () => {
  const negative = calculatePresumptiveIncome(
    professional44adaInput({
      actualProfitRupees: -1,
    })
  );

  const aboveGross = calculatePresumptiveIncome(
    professional44adaInput({
      actualProfitRupees: 1000001,
    })
  );

  assert.equal(negative.status, "requires_information");
  assert.equal(negative.presumptiveIncomeRupees, null);

  assert.equal(aboveGross.status, "requires_information");
  assert.equal(aboveGross.presumptiveIncomeRupees, null);
});

test("professional 44ADA calculation method is not accepted for 44AD", () => {
  const result = calculatePresumptiveIncome(
    engineInput({
      rateRule: percentageRule({
        calculation: {
          method: "profession_percentage_or_actual_higher",
          ratePercent: 50,
        },
      }),
    })
  );

  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
});
// Section 58(2) specified-profession calculation tests.
function eligibleSection58Profession(overrides = {}) {
  return {
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 2000000,
    isSpecifiedProfession: "yes",
    ...overrides,
  };
}

function professionalSection58Input(overrides = {}) {
  return {
    eligibilityInput: eligibleSection58Profession(),
    actualProfitRupees: 400000,
    rateRule: {
      id: "verified-section-58-professional-rule",
      scheme: "new_section_58_profession",
      period: newPeriod,
      verificationStatus: "verified",
      source,
      calculation: {
        method: "profession_percentage_or_actual_higher",
        ratePercent: 50,
      },
    },
    ...overrides,
  };
}

test("Section 58 profession calculation uses the 50 percent receipts floor", () => {
  const result = calculatePresumptiveIncome(
    professionalSection58Input({
      actualProfitRupees: 400000,
      eligibilityInput: eligibleSection58Profession({
        cashLikeReceiptsRupees: 300000,
      }),
    })
  );

  assert.equal(result.status, "calculated");
  assert.equal(result.calculationPerformed, true);
  assert.equal(result.calculationMethod, "profession_percentage_or_actual_higher");
  assert.equal(result.appliedRatePercent, 50);
  assert.equal(result.grossReceiptsRupees, 2000000);
  assert.equal(result.presumptiveIncomeRupees, 1000000);
});

test("Section 58 profession calculation uses actual profit above the 50 percent floor", () => {
  const result = calculatePresumptiveIncome(
    professionalSection58Input({
      actualProfitRupees: 1400000,
    })
  );

  assert.equal(result.status, "calculated");
  assert.equal(result.calculationPerformed, true);
  assert.equal(result.presumptiveIncomeRupees, 1400000);
});

test("Section 58 profession calculation requires explicit actual profit", () => {
  const input = professionalSection58Input();
  delete input.actualProfitRupees;

  const result = calculatePresumptiveIncome(input);

  assert.equal(result.status, "requires_information");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
});

test("Section 58 profession calculation rejects a rate rule for another scheme", () => {
  const input = professionalSection58Input({
    rateRule: {
      id: "wrong-scheme-professional-rule",
      scheme: "old_44ada",
      period: oldPeriod,
      verificationStatus: "verified",
      source,
      calculation: {
        method: "profession_percentage_or_actual_higher",
        ratePercent: 50,
      },
    },
  });

  const result = calculatePresumptiveIncome(input);

  assert.notEqual(result.status, "calculated");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
});
