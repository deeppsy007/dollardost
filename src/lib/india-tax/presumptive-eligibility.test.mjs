import test from "node:test";
import assert from "node:assert/strict";

import {
  checkPresumptiveEligibility,
} from "./presumptive-eligibility.ts";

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

function old44ad(overrides = {}) {
  return {
    period: oldPeriod,
    scheme: "old_44ad",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "general_business",
    grossReceiptsRupees: 10000000,
    commissionOrBrokerageIncome: "no",
    agencyBusiness: "no",
    claimsRelevantRestrictedDeduction: "no",
    isSpecifiedProfession: "no",
    presumptiveLockoutApplies: "no",
    ...overrides,
  };
}

function newBusiness(overrides = {}) {
  return {
    period: newPeriod,
    scheme: "new_section_58_business",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "general_business",
    grossReceiptsRupees: 10000000,
    commissionOrBrokerageIncome: "no",
    agencyBusiness: "no",
    claimsRelevantRestrictedDeduction: "no",
    isSpecifiedProfession: "no",
    presumptiveLockoutApplies: "no",
    ...overrides,
  };
}

test("accepts a fully qualified old 44AD input", () => {
  assert.equal(
    checkPresumptiveEligibility(old44ad()).status,
    "eligible"
  );
});

test("rejects an old Act scheme in a tax-year period", () => {
  const result = checkPresumptiveEligibility(
    old44ad({ period: newPeriod })
  );

  assert.equal(result.status, "ineligible");
});

test("rejects an LLP under old 44AD", () => {
  const result = checkPresumptiveEligibility(
    old44ad({ taxpayerEntity: "llp" })
  );

  assert.equal(result.status, "ineligible");
});

test("rejects a non-resident under old 44AD", () => {
  const result = checkPresumptiveEligibility(
    old44ad({ residentialStatus: "non_resident" })
  );

  assert.equal(result.status, "ineligible");
});

test("rejects commission income under old 44AD", () => {
  const result = checkPresumptiveEligibility(
    old44ad({ commissionOrBrokerageIncome: "yes" })
  );

  assert.equal(result.status, "ineligible");
});

test("rejects agency business under old 44AD", () => {
  const result = checkPresumptiveEligibility(
    old44ad({ agencyBusiness: "yes" })
  );

  assert.equal(result.status, "ineligible");
});

test("accepts 44AD turnover above two crore when cash is at most five percent", () => {
  const result = checkPresumptiveEligibility(
    old44ad({
      grossReceiptsRupees: 25000000,
      cashLikeReceiptsRupees: 1000000,
    })
  );

  assert.equal(result.status, "eligible");
});

test("rejects 44AD higher threshold when cash exceeds five percent", () => {
  const result = checkPresumptiveEligibility(
    old44ad({
      grossReceiptsRupees: 25000000,
      cashLikeReceiptsRupees: 1250001,
    })
  );

  assert.equal(result.status, "ineligible");
});

test("requires cash receipt information above the standard 44AD threshold", () => {
  const result = checkPresumptiveEligibility(
    old44ad({ grossReceiptsRupees: 25000000 })
  );

  assert.equal(result.status, "requires_review");
});

test("rejects the 44AD five-year lockout when applicable", () => {
  const result = checkPresumptiveEligibility(
    old44ad({ presumptiveLockoutApplies: "yes" })
  );

  assert.equal(result.status, "ineligible");
});

test("accepts a qualified new Act general-business input", () => {
  assert.equal(
    checkPresumptiveEligibility(newBusiness()).status,
    "eligible"
  );
});

test("rejects a Chapter VIII-C deduction claim under Section 58 general business", () => {
  const result = checkPresumptiveEligibility(
    newBusiness({ claimsRelevantRestrictedDeduction: "yes" })
  );

  assert.equal(result.status, "ineligible");
});

test("does not apply the removed section 144 exclusion to Section 58", () => {
  const result = checkPresumptiveEligibility(newBusiness());

  assert.equal(result.status, "eligible");
});

test("requires review when a Section 58 exclusion question is unanswered", () => {
  const result = checkPresumptiveEligibility(
    newBusiness({ agencyBusiness: "unknown" })
  );

  assert.equal(result.status, "requires_review");
});

test("rejects a HUF under Section 58 specified-profession route", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "huf",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 2000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "ineligible");
});

test("accepts a qualified Section 58 specified profession", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 2000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "eligible");
});

test("requires review when specified-profession status is unknown", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 2000000,
    isSpecifiedProfession: "unknown",
  });

  assert.equal(result.status, "requires_review");
});

test("rejects Section 58 profession receipts above the higher threshold", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 8000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "ineligible");
});

test("rejects LLP under new Section 58 specified-profession route", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "llp",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 2000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "ineligible");
});

test("rejects non-resident under new Section 58 specified-profession route", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "individual",
    residentialStatus: "non_resident",
    activity: "specified_profession",
    grossReceiptsRupees: 2000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "ineligible");
});

test("rejects Section 58 profession higher threshold when cash receipts exceed five percent", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 6000000,
    cashLikeReceiptsRupees: 300001,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "ineligible");
});
test("accepts Section 58 profession receipts within the higher threshold and cash limit", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 7000000,
    cashLikeReceiptsRupees: 300000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "eligible");
});

test("accepts a goods-carriage business owning ten vehicles", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_goods_carriage",
    taxpayerEntity: "company",
    residentialStatus: "resident",
    activity: "goods_carriage",
    carriesOnGoodsCarriageBusiness: "yes",
    goodsCarriagesOwnedAtAnyTime: 10,
  });

  assert.equal(result.status, "eligible");
});

test("rejects a goods-carriage business owning eleven vehicles", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_goods_carriage",
    taxpayerEntity: "company",
    residentialStatus: "resident",
    activity: "goods_carriage",
    carriesOnGoodsCarriageBusiness: "yes",
    goodsCarriagesOwnedAtAnyTime: 11,
  });

  assert.equal(result.status, "ineligible");
});

test("requires review when goods-carriage ownership is missing", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_goods_carriage",
    taxpayerEntity: "company",
    residentialStatus: "resident",
    activity: "goods_carriage",
    carriesOnGoodsCarriageBusiness: "yes",
  });

  assert.equal(result.status, "requires_review");
});

test("accepts RNOR as resident for old 44AD", () => {
  const result = checkPresumptiveEligibility(
    old44ad({ residentialStatus: "resident_not_ordinarily_resident" })
  );

  assert.equal(result.status, "eligible");
});

test("does not impose a residency restriction on the new goods-carriage route", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_goods_carriage",
    taxpayerEntity: "company",
    residentialStatus: "non_resident",
    activity: "goods_carriage",
    carriesOnGoodsCarriageBusiness: "yes",
    goodsCarriagesOwnedAtAnyTime: 2,
  });

  assert.equal(result.status, "eligible");
});

test("still rejects a non-resident under Section 58 general business", () => {
  const result = checkPresumptiveEligibility(
    newBusiness({ residentialStatus: "non_resident" })
  );

  assert.equal(result.status, "ineligible");
});

test("requires review for an invalid activity value instead of declaring ineligibility", () => {
  const result = checkPresumptiveEligibility(
    old44ad({ activity: "not_a_valid_activity" })
  );

  assert.equal(result.status, "requires_review");
});
test("accepts a qualified old Section 44ADA professional", () => {
  const result = checkPresumptiveEligibility({
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 3000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "eligible");
});

test("rejects HUF under old Section 44ADA", () => {
  const result = checkPresumptiveEligibility({
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "huf",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 3000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "ineligible");
});

test("rejects non-resident under old Section 44ADA", () => {
  const result = checkPresumptiveEligibility({
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "individual",
    residentialStatus: "non_resident",
    activity: "specified_profession",
    grossReceiptsRupees: 3000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "ineligible");
});

test("rejects an activity that is not a specified profession under old Section 44ADA", () => {
  const result = checkPresumptiveEligibility({
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "general_business",
    grossReceiptsRupees: 3000000,
    isSpecifiedProfession: "no",
  });

  assert.equal(result.status, "ineligible");
});

test("accepts old Section 44ADA receipts above fifty lakh when cash is at most five percent", () => {
  const result = checkPresumptiveEligibility({
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 7000000,
    cashLikeReceiptsRupees: 300000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "eligible");
});

test("rejects old Section 44ADA receipts above seventy-five lakh", () => {
  const result = checkPresumptiveEligibility({
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 8000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "ineligible");
});

test("requires review when cash receipts are missing above the old Section 44ADA standard limit", () => {
  const result = checkPresumptiveEligibility({
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 7000000,
    isSpecifiedProfession: "yes",
  });

  assert.equal(result.status, "requires_review");
});

test("does not require entity or residency classification for old Section 44AE", () => {
  const result = checkPresumptiveEligibility({
    period: oldPeriod,
    scheme: "old_44ae",
    activity: "goods_carriage",
    carriesOnGoodsCarriageBusiness: "yes",
    goodsCarriagesOwnedAtAnyTime: 10,
    residentialStatus: "non_resident",
  });

  assert.equal(result.status, "eligible");
});
test("does not perform an income calculation", () => {
  const result = checkPresumptiveEligibility(old44ad());

  assert.equal(result.calculationPerformed, false);
});

test("does not claim eligibility when the input is missing", () => {
  const result = checkPresumptiveEligibility(null);

  assert.equal(result.status, "requires_review");
});

test("requires review for an invalid period", () => {
  const result = checkPresumptiveEligibility(
    old44ad({
      period: {
        kind: "assessment_year",
        act: "income_tax_act_1961",
        assessmentYear: "2026-27",
        previousYear: "2024-25",
      },
    })
  );

  assert.equal(result.status, "requires_review");
});

test("catalogue profession overrides a manual negative for old 44AD", () => {
  const result = checkPresumptiveEligibility(
    old44ad({
      professionId: "legal",
      isSpecifiedProfession: "no",
    })
  );

  assert.equal(result.status, "ineligible");
});

test("unlisted profession requires review for old 44AD", () => {
  const result = checkPresumptiveEligibility(
    old44ad({
      professionId: "creator",
      isSpecifiedProfession: "no",
    })
  );

  assert.equal(result.status, "requires_review");
});

test("catalogue profession allows a listed old 44ADA profession", () => {
  const result = checkPresumptiveEligibility({
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 3000000,
    professionId: "legal",
    isSpecifiedProfession: "no",
  });

  assert.equal(result.status, "eligible");
});

test("catalogue profession overrides a manual negative for Section 58 business", () => {
  const result = checkPresumptiveEligibility(
    newBusiness({
      professionId: "information_technology",
      isSpecifiedProfession: "no",
    })
  );

  assert.equal(result.status, "ineligible");
});

test("catalogue profession allows a listed Section 58 profession", () => {
  const result = checkPresumptiveEligibility({
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    grossReceiptsRupees: 2000000,
    professionId: "information_technology",
    isSpecifiedProfession: "no",
  });

  assert.equal(result.status, "eligible");
});

test("invalid catalogue profession requires review even if manual answer says no", () => {
  const result = checkPresumptiveEligibility(
    old44ad({
      professionId: "not_a_real_profession",
      isSpecifiedProfession: "no",
    })
  );

  assert.equal(result.status, "requires_review");
});
