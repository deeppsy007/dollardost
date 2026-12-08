import test from "node:test";
import assert from "node:assert/strict";

import {
  assessPresumptiveIncome,
} from "./presumptive-assessment.ts";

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

function eligible44ada(overrides = {}) {
  return {
    period: oldPeriod,
    scheme: "old_44ada",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    professionId: "legal",
    grossReceiptsRupees: 1000000,
    cashLikeReceiptsRupees: 0,
    isSpecifiedProfession: "yes",
    ...overrides,
  };
}

function eligibleSection58(overrides = {}) {
  return {
    period: newPeriod,
    scheme: "new_section_58_profession",
    taxpayerEntity: "individual",
    residentialStatus: "resident",
    activity: "specified_profession",
    professionId: "legal",
    grossReceiptsRupees: 1000000,
    cashLikeReceiptsRupees: 0,
    isSpecifiedProfession: "yes",
    ...overrides,
  };
}

test("44ADA assessment resolves the registry rule but blocks unverified calculation", () => {
  const result = assessPresumptiveIncome(eligible44ada(), 600000);

  assert.equal(result.eligibilityStatus, "eligible");
  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
  assert.equal(result.rateRuleId, "india-ay-2026-27-old-44ada-profession");
  assert.equal(result.rateVerificationStatus, "needs_review");
  assert.match(result.issues.join(" "), /not verified/i);
});

test("Section 58 assessment resolves its own period-specific rule", () => {
  const result = assessPresumptiveIncome(eligibleSection58(), 600000);

  assert.equal(result.eligibilityStatus, "eligible");
  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
  assert.equal(
    result.rateRuleId,
    "india-ty-2026-27-section-58-profession"
  );
  assert.equal(result.rateVerificationStatus, "needs_review");
});

test("adapter does not accept a caller-injected verified rate rule", () => {
  const result = assessPresumptiveIncome({
    ...eligible44ada(),
    rateRule: {
      id: "caller-injected-rule",
      scheme: "old_44ada",
      period: oldPeriod,
      verificationStatus: "verified",
      source: {
        title: "Caller source",
        authority: "Caller",
        url: "https://example.com",
        checkedOn: "2026-11-30",
      },
      calculation: {
        method: "profession_percentage_or_actual_higher",
        ratePercent: 50,
      },
    },
  }, 600000);

  assert.equal(result.status, "requires_review");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
  assert.equal(
    result.rateRuleId,
    "india-ay-2026-27-old-44ada-profession"
  );
  assert.notEqual(result.rateRuleId, "caller-injected-rule");
  assert.equal(result.rateVerificationStatus, "needs_review");
});

test("cross-period scheme mismatch does not resolve a production rule", () => {
  const result = assessPresumptiveIncome({
    ...eligible44ada(),
    period: newPeriod,
  }, 600000);

  assert.equal(result.status, "ineligible");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
  assert.equal(result.rateRuleId, undefined);
});

test("ineligible inputs remain blocked even when a registry rule exists", () => {
  const result = assessPresumptiveIncome(
    eligible44ada({
      activity: "general_business",
    }),
    600000
  );

  assert.equal(result.status, "ineligible");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.presumptiveIncomeRupees, null);
});