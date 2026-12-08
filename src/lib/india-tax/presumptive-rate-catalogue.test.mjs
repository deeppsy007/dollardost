import test from "node:test";
import assert from "node:assert/strict";

import {
  listPresumptiveRateRules,
  listPresumptiveRateRulesForPeriod,
  getPresumptiveRateRuleForPeriod,
} from "./presumptive-rate-catalogue.ts";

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

test("registry contains only the two explicitly registered professional periods", () => {
  const rules = listPresumptiveRateRules();

  assert.equal(rules.length, 2);
  assert.deepEqual(
    rules.map((rule) => rule.id).sort(),
    [
      "india-ay-2026-27-old-44ada-profession",
      "india-ty-2026-27-section-58-profession",
    ].sort()
  );
});

test("old Act 44ADA rule resolves only for AY 2026-27", () => {
  const rule = getPresumptiveRateRuleForPeriod(
    "old_44ada",
    oldPeriod
  );

  assert.ok(rule);
  assert.equal(rule.provision, "Section 44ADA");
  assert.equal(rule.verificationStatus, "needs_review");
  assert.equal(rule.calculation.ratePercent, 50);
  assert.equal(
    rule.source.url,
    "https://www.incometaxindia.gov.in/hi/w/section-44ada-8"
  );
  assert.match(rule.source.provision, /44ADA\(1\).*44AA\(1\).*44AB/);
  assert.equal(rule.source.effectiveFrom, "2025-04-01");
  assert.equal(rule.source.effectiveTo, "2026-03-31");
  assert.equal(rule.source.checkedOn, "2026-12-04");
});

test("new Act professional rule resolves only for TY 2026-27", () => {
  const rule = getPresumptiveRateRuleForPeriod(
    "new_section_58_profession",
    newPeriod
  );

  assert.ok(rule);
  assert.equal(rule.provision, "Section 58(2), Table row 3");
  assert.equal(rule.verificationStatus, "needs_review");
  assert.equal(rule.calculation.ratePercent, 50);
  assert.equal(
    rule.source.url,
    "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf"
  );
  assert.match(rule.source.provision, /58\(2\).*62\(4\).*1\(3\)/);
  assert.equal(rule.source.effectiveFrom, "2026-04-01");
  assert.equal(rule.source.checkedOn, "2026-12-04");
});

test("rules do not cross-resolve between Acts or periods", () => {
  assert.equal(
    getPresumptiveRateRuleForPeriod("old_44ada", newPeriod),
    undefined
  );

  assert.equal(
    getPresumptiveRateRuleForPeriod(
      "new_section_58_profession",
      oldPeriod
    ),
    undefined
  );
});

test("unknown schemes and invalid periods do not resolve", () => {
  assert.equal(
    getPresumptiveRateRuleForPeriod("unknown_scheme", oldPeriod),
    undefined
  );

  assert.equal(
    getPresumptiveRateRuleForPeriod("old_44ada", {
      ...oldPeriod,
      previousYear: "2024-25",
    }),
    undefined
  );
});

test("period listing returns only matching Act and period entries", () => {
  assert.deepEqual(
    listPresumptiveRateRulesForPeriod(oldPeriod).map((rule) => rule.scheme),
    ["old_44ada"]
  );

  assert.deepEqual(
    listPresumptiveRateRulesForPeriod(newPeriod).map((rule) => rule.scheme),
    ["new_section_58_profession"]
  );
});

test("registry results are defensive copies", () => {
  const rule = getPresumptiveRateRuleForPeriod(
    "old_44ada",
    oldPeriod
  );

  assert.ok(rule);

  rule.notes.push("mutated");
  rule.source.title = "mutated";
  rule.calculation.ratePercent = 99;

  const fresh = getPresumptiveRateRuleForPeriod(
    "old_44ada",
    oldPeriod
  );

  assert.ok(fresh);
  assert.equal(fresh.notes.includes("mutated"), false);
  assert.notEqual(fresh.source.title, "mutated");
  assert.equal(fresh.calculation.ratePercent, 50);
});

test("period listing results are defensive copies", () => {
  const rules = listPresumptiveRateRules();
  rules[0].notes.push("mutated");

  const fresh = listPresumptiveRateRules();
  assert.equal(fresh[0].notes.includes("mutated"), false);
});