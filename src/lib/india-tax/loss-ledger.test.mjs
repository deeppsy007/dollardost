import test from "node:test";
import assert from "node:assert/strict";
import { prepareIndiaLossLedger } from "./loss-ledger.ts";

const oldPeriod = {
  kind: "assessment_year", act: "income_tax_act_1961",
  assessmentYear: "2026-27", previousYear: "2025-26",
};
const newPeriod = {
  kind: "tax_year", act: "income_tax_act_2025",
  taxYear: "2026-27", financialYear: "2026-27",
};
function loss(overrides = {}) {
  return {
    id: "loss-1", kind: "current_year", category: "ordinary_business",
    sourceDescription: "Computed business loss", sourceCalculationId: "calc-1",
    originPeriod: oldPeriod, originalLossRupees: 80000,
    previouslySetOffRupees: 20000,
    returnFiledWithinApplicableTimeLimit: "yes",
    lossDeterminedUnderApplicableLaw: "yes",
    ...overrides,
  };
}

test("validates provenance and calculates remaining ledger balance only", () => {
  const r = prepareIndiaLossLedger({
    period: oldPeriod, computedIncomePools: [], lossRecords: [loss()],
  });
  assert.equal(r.status, "validated_for_review");
  assert.equal(r.totalRecordedLossRupees, 80000);
  assert.equal(r.totalRemainingLossRupees, 60000);
  assert.equal(r.setOffPerformed, false);
  assert.equal(r.carryForwardEligibilityDetermined, false);
});
test("rejects invalid periods", () => {
  const r = prepareIndiaLossLedger({
    period: { ...newPeriod, taxYear: "2025-26", financialYear: "2025-26" },
    computedIncomePools: [], lossRecords: [],
  });
  assert.ok(r.issues.some(x => x.code === "INVALID_PERIOD"));
});
test("requires current-year loss to match selected period", () => {
  const r = prepareIndiaLossLedger({
    period: oldPeriod, computedIncomePools: [],
    lossRecords: [loss({ originPeriod: {
      ...oldPeriod, assessmentYear: "2025-26", previousYear: "2024-25",
    } })],
  });
  assert.ok(r.issues.some(x => x.code === "CURRENT_YEAR_PERIOD_MISMATCH"));
});
test("requires a prior schedule for brought-forward losses", () => {
  const r = prepareIndiaLossLedger({
    period: oldPeriod, computedIncomePools: [],
    lossRecords: [loss({ kind: "brought_forward", originPeriod: {
      ...oldPeriod, assessmentYear: "2025-26", previousYear: "2024-25",
    } })],
  });
  assert.ok(r.issues.some(x => x.code === "MISSING_CARRY_FORWARD_SCHEDULE"));
});
test("requires transition evidence for old-Act loss in new-Act period", () => {
  const r = prepareIndiaLossLedger({
    period: newPeriod, computedIncomePools: [],
    lossRecords: [loss({
      kind: "brought_forward",
      priorCarryForwardScheduleReference: "Schedule CFL",
    })],
  });
  assert.ok(r.issues.some(x => x.code === "MISSING_TRANSITION_EVIDENCE"));
});
test("preserves old-Act origin when transition evidence is supplied", () => {
  const r = prepareIndiaLossLedger({
    period: newPeriod, computedIncomePools: [],
    lossRecords: [loss({
      kind: "brought_forward",
      priorCarryForwardScheduleReference: "Schedule CFL",
      transitionEvidenceReference: "Transition statement",
    })],
  });
  assert.equal(r.status, "validated_for_review");
  assert.equal(r.lossRecords[0].originPeriod.act, "income_tax_act_1961");
});
test("blocks negative, non-finite and over-adjusted balances", () => {
  for (const fields of [
    { originalLossRupees: -1 },
    { originalLossRupees: NaN },
    { originalLossRupees: 10, previouslySetOffRupees: 11 },
  ]) {
    const r = prepareIndiaLossLedger({
      period: oldPeriod, computedIncomePools: [], lossRecords: [loss(fields)],
    });
    assert.ok(r.issues.some(x => x.code === "INVALID_LOSS_RECORD"));
  }
});
test("unknown evidence remains unresolved", () => {
  const r = prepareIndiaLossLedger({
    period: oldPeriod, computedIncomePools: [],
    lossRecords: [loss({ returnFiledWithinApplicableTimeLimit: "unknown" })],
  });
  assert.ok(r.issues.some(x => x.code === "LOSS_ELIGIBILITY_EVIDENCE_INCOMPLETE"));
  assert.equal(r.carryForwardEligibilityDetermined, false);
});
test("blocks unclassified losses", () => {
  const r = prepareIndiaLossLedger({
    period: oldPeriod, computedIncomePools: [],
    lossRecords: [loss({ category: "unclassified" })],
  });
  assert.ok(r.issues.some(x => x.code === "UNCLASSIFIED_LOSS_BLOCKED"));
});
test("rejects duplicate loss IDs", () => {
  const r = prepareIndiaLossLedger({
    period: oldPeriod, computedIncomePools: [],
    lossRecords: [loss(), loss({ sourceCalculationId: "calc-2" })],
  });
  assert.ok(r.issues.some(x => x.code === "DUPLICATE_LOSS_RECORD_ID"));
});
test("blocks inconsistent income-pool classification", () => {
  const r = prepareIndiaLossLedger({
    period: oldPeriod,
    computedIncomePools: [{
      id: "pool", sourceCalculationId: "calc",
      head: "special_rate", treatment: "normal_rates", amountRupees: 500,
    }],
    lossRecords: [],
  });
  assert.ok(r.issues.some(x => x.code === "INCOME_POOL_CLASSIFICATION_MISMATCH"));
});
test("rejects new-Act loss in old-Act period", () => {
  const r = prepareIndiaLossLedger({
    period: oldPeriod, computedIncomePools: [],
    lossRecords: [loss({
      kind: "brought_forward", originPeriod: newPeriod,
      priorCarryForwardScheduleReference: "Schedule",
    })],
  });
  assert.ok(r.issues.some(x => x.code === "FUTURE_ACT_LOSS_IN_OLD_ACT_PERIOD"));
});
test("empty ledger is valid but performs no calculation", () => {
  const r = prepareIndiaLossLedger({
    period: oldPeriod, computedIncomePools: [], lossRecords: [],
  });
  assert.equal(r.status, "validated_for_review");
  assert.equal(r.totalRemainingLossRupees, 0);
  assert.equal(r.setOffPerformed, false);
});