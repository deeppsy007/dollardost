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
