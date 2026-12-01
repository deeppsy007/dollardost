import test from "node:test";
import assert from "node:assert/strict";

import {
  listSpecialRateRules,
  listSpecialRateRulesForPeriod,
  getSpecialRateRule,
  getSpecialRateRuleForPeriod,
} from "./special-rate-catalogue.ts";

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

test("old and new Acts have separate period-specific catalogue entries", () => {
  const oldRules = listSpecialRateRulesForPeriod(oldPeriod);
  const newRules = listSpecialRateRulesForPeriod(newPeriod);

  assert.ok(oldRules.length > 0);
  assert.ok(newRules.length > 0);
  assert.ok(oldRules.every((rule) => rule.act === "income_tax_act_1961"));
  assert.ok(newRules.every((rule) => rule.act === "income_tax_act_2025"));
});

test("all identifiers are unique", () => {
  const ids = listSpecialRateRules().map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("all entries require review and contain no assumed rate", () => {
  for (const rule of listSpecialRateRules()) {
    assert.equal(rule.verificationStatus, "needs_review");
    assert.equal("ratePercent" in rule, false);
  }
});

test("new Act catalogue excludes section 197 as a special-rate entry", () => {
  const newRules = listSpecialRateRulesForPeriod(newPeriod);
  assert.equal(newRules.some((rule) => rule.provision === "Section 197"), false);
});

test("AY 2026-27 catalogue includes Sections 115ACA and 115BBA", () => {
  const oldRules = listSpecialRateRulesForPeriod(oldPeriod);
  const byId = new Map(oldRules.map((rule) => [rule.id, rule]));

  const section115aca = byId.get("ay-2026-27-1961-115aca");
  const section115bba = byId.get("ay-2026-27-1961-115bba");

  assert.ok(section115aca);
  assert.ok(section115bba);
  assert.equal(section115aca.provision, "Section 115ACA");
  assert.equal(section115bba.provision, "Section 115BBA");
  assert.match(section115aca.label, /employees of specified companies/i);
  assert.match(section115bba.label, /non-resident sportsmen/i);
  assert.equal(section115aca.verificationStatus, "needs_review");
  assert.equal(section115bba.verificationStatus, "needs_review");
});

test("official AY 2026-27 ITR-3 source is attached only to relevant catalogue entries", () => {
  const oldRules = listSpecialRateRulesForPeriod(oldPeriod);
  const byId = new Map(oldRules.map((rule) => [rule.id, rule]));
  const expectedUrl = "https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-04/Notification_No_47_2026.pdf";

  const hasItr3Source = (rule) =>
    rule.sources.some(
      (source) =>
        source.title.includes("G.S.R. 228(E)") &&
        source.url === expectedUrl
    );

  assert.ok(hasItr3Source(byId.get("ay-2026-27-1961-115aca")));
  assert.ok(hasItr3Source(byId.get("ay-2026-27-1961-115bba")));
  assert.equal(hasItr3Source(byId.get("ay-2026-27-1961-111a")), false);
});
test("AY 2026-27 catalogue includes audited old-Act provisions", () => {
  const oldRules = listSpecialRateRulesForPeriod(oldPeriod);
  const byId = new Map(oldRules.map((rule) => [rule.id, rule]));

  for (const suffix of ["115b", "115bbc", "115bbi"]) {
    const rule = byId.get(`ay-2026-27-1961-${suffix}`);
    assert.ok(rule, `Missing old-Act provision ${suffix}`);
    assert.equal(rule.verificationStatus, "needs_review");
  }

  assert.match(byId.get("ay-2026-27-1961-115b").label, /life insurance/i);
  assert.match(byId.get("ay-2026-27-1961-115bbc").label, /anonymous donations/i);
  assert.match(byId.get("ay-2026-27-1961-115bbi").label, /institutions/i);
});

test("ITR-7 provenance is attached only to Sections 115BBC and 115BBI", () => {
  const oldRules = listSpecialRateRulesForPeriod(oldPeriod);
  const byId = new Map(oldRules.map((rule) => [rule.id, rule]));

  const hasItr7 = (rule) =>
    rule.sources.some((source) =>
      source.title.includes("ITR-7") &&
      source.url.includes("Notification%20No.50_2026.pdf")
    );

  assert.ok(hasItr7(byId.get("ay-2026-27-1961-115bbc")));
  assert.ok(hasItr7(byId.get("ay-2026-27-1961-115bbi")));
  assert.equal(hasItr7(byId.get("ay-2026-27-1961-111a")), false);
});

test("TY 2026-27 catalogue includes Sections 192-195", () => {
  const newRules = listSpecialRateRulesForPeriod(newPeriod);
  const byId = new Map(newRules.map((rule) => [rule.id, rule]));

  for (const section of ["192", "193", "194", "195"]) {
    assert.ok(
      byId.has(`ty-2026-27-2025-${section}`),
      `Missing Section ${section}`
    );
  }

  assert.match(byId.get("ty-2026-27-2025-195").label, /102 to 106/i);
});

test("TY 2026-27 catalogue includes Sections 211, 214 and 334", () => {
  const newRules = listSpecialRateRulesForPeriod(newPeriod);
  const byId = new Map(newRules.map((rule) => [rule.id, rule]));

  for (const section of ["211", "214", "334"]) {
    assert.ok(
      byId.has(`ty-2026-27-2025-${section}`),
      `Missing Section ${section}`
    );
  }

  assert.match(byId.get("ty-2026-27-2025-211").label, /sportsmen/i);
  assert.match(byId.get("ty-2026-27-2025-214").label, /non-resident Indians/i);
  assert.match(byId.get("ty-2026-27-2025-334").label, /non-profit/i);
});

test("Section 218 is not registered as an independent special-rate rule", () => {
  const newRules = listSpecialRateRulesForPeriod(newPeriod);

  assert.equal(
    newRules.some((rule) => rule.provision === "Section 218"),
    false
  );
});

test("New Act catalogue entries have primary-legislation sources", () => {
  const newRules = listSpecialRateRulesForPeriod(newPeriod);

  for (const rule of newRules) {
    assert.ok(
      rule.sources.some((source) => source.sourceType === "primary_legislation"),
      `Missing primary-legislation source: ${rule.provision}`
    );
  }
});

test("known rule lookup works", () => {
  assert.equal(
    getSpecialRateRule("ay-2026-27-1961-111a")?.provision,
    "Section 111A"
  );
});

test("matching period lookup works", () => {
  assert.ok(getSpecialRateRuleForPeriod("ty-2026-27-2025-196", newPeriod));
});

test("cross-period lookup fails", () => {
  assert.equal(
    getSpecialRateRuleForPeriod("ay-2026-27-1961-111a", newPeriod),
    undefined
  );
});

test("unknown identifier lookup fails", () => {
  assert.equal(getSpecialRateRule("not-registered"), undefined);
});

test("invalid period returns an empty list", () => {
  assert.deepEqual(listSpecialRateRulesForPeriod({ kind: "invalid" }), []);
});

test("lookup returns defensive copies", () => {
  const first = getSpecialRateRule("ay-2026-27-1961-111a");
  assert.ok(first);
  first.notes.push("changed");
  first.sources[0].title = "changed";

  const second = getSpecialRateRule("ay-2026-27-1961-111a");
  assert.ok(second);
  assert.equal(second.notes.includes("changed"), false);
  assert.notEqual(second.sources[0].title, "changed");
});