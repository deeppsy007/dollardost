import test from "node:test";
import assert from "node:assert/strict";

import {
  listIndiaTaxRuleSets,
  getIndiaTaxRuleSet,
  getIndiaTaxRuleSetForPeriod,
  canUseRuleSetForVerifiedCalculation,
} from "./rules.ts";

test("rejects an AY with an incorrect previous year during registry lookup", () => {
  const ruleSet = getIndiaTaxRuleSetForPeriod({
    kind: "assessment_year",
    act: "income_tax_act_1961",
    assessmentYear: "2026-27",
    previousYear: "2024-25",
  });

  assert.equal(ruleSet, undefined);
});

test("rejects a TY with an incorrect financial year during registry lookup", () => {
  const ruleSet = getIndiaTaxRuleSetForPeriod({
    kind: "tax_year",
    act: "income_tax_act_2025",
    taxYear: "2026-27",
    financialYear: "2025-26",
  });

  assert.equal(ruleSet, undefined);
});
test("registry contains separate old-Act and new-Act rule sets", () => {
  const ruleSets = listIndiaTaxRuleSets();

  assert.equal(ruleSets.length, 2);
  assert.ok(ruleSets.some((item) => item.id === "india-ay-2026-27-old-act"));
  assert.ok(ruleSets.some((item) => item.id === "india-ty-2026-27-new-act"));
});

test("AY 2026-27 resolves only to the 1961 Act rule set", () => {
  const ruleSet = getIndiaTaxRuleSetForPeriod({
    kind: "assessment_year",
    act: "income_tax_act_1961",
    assessmentYear: "2026-27",
    previousYear: "2025-26",
  });

  assert.equal(ruleSet?.id, "india-ay-2026-27-old-act");
});

test("TY 2026-27 resolves only to the 2025 Act rule set", () => {
  const ruleSet = getIndiaTaxRuleSetForPeriod({
    kind: "tax_year",
    act: "income_tax_act_2025",
    taxYear: "2026-27",
    financialYear: "2026-27",
  });

  assert.equal(ruleSet?.id, "india-ty-2026-27-new-act");
});

test("registry does not resolve unsupported periods", () => {
  const ruleSet = getIndiaTaxRuleSetForPeriod({
    kind: "tax_year",
    act: "income_tax_act_2025",
    taxYear: "2027-28",
    financialYear: "2027-28",
  });

  assert.equal(ruleSet, undefined);
});

test("unknown rule set IDs return undefined", () => {
  assert.equal(getIndiaTaxRuleSet("unknown-rule-set"), undefined);
});

test("both initial rule sets remain marked for review", () => {
  const ruleSets = listIndiaTaxRuleSets();

  assert.ok(ruleSets.every((item) => item.verificationStatus === "needs_review"));
});

test("only verified rule sets can be used for verified calculations", () => {
  assert.equal(canUseRuleSetForVerifiedCalculation("verified"), true);
  assert.equal(canUseRuleSetForVerifiedCalculation("needs_review"), false);
  assert.equal(canUseRuleSetForVerifiedCalculation("unverified"), false);
  assert.equal(canUseRuleSetForVerifiedCalculation("superseded"), false);
});

test("rule set lookup returns a defensive copy", () => {
  const ruleSet = getIndiaTaxRuleSet("india-ty-2026-27-new-act");

  assert.ok(ruleSet);

  ruleSet.notes.push("temporary mutation");

  const freshLookup = getIndiaTaxRuleSet("india-ty-2026-27-new-act");

  assert.ok(freshLookup);
  assert.equal(freshLookup.notes.includes("temporary mutation"), false);
});

test("each registered rule set has source provenance", () => {
  const ruleSets = listIndiaTaxRuleSets();

  for (const ruleSet of ruleSets) {
    assert.ok(ruleSet.sources.length > 0);

    for (const source of ruleSet.sources) {
      assert.ok(source.title.length > 0);
      assert.ok(source.authority.length > 0);
      assert.ok(source.url.startsWith("https://"));
      assert.ok(source.checkedOn.length > 0);
    }
  }
});