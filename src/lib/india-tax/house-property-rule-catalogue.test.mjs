import test from "node:test";
import assert from "node:assert/strict";

import {
  HOUSE_PROPERTY_RULE_GROUPS,
  listHousePropertyRules,
  listHousePropertyRulesForPeriod,
  getHousePropertyRule,
  getHousePropertyRuleForPeriod,
  resolveHousePropertyRulesForPeriod,
} from "./house-property-rule-catalogue.ts";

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

test("catalogue contains exactly 22 period-specific rules", () => {
  const rules = listHousePropertyRules();
  assert.equal(rules.length, 22);
  assert.equal(new Set(rules.map((rule) => rule.id)).size, 22);
});

test("each supported period contains all 11 rule groups exactly once", () => {
  for (const period of [oldPeriod, newPeriod]) {
    const rules = listHousePropertyRulesForPeriod(period);
    assert.equal(rules.length, 11);
    assert.deepEqual(
      rules.map((rule) => rule.groupId).sort(),
      [...HOUSE_PROPERTY_RULE_GROUPS].sort(),
    );
  }
});

test("old and new Acts have separate rule identifiers and provisions", () => {
  const oldRules = listHousePropertyRulesForPeriod(oldPeriod);
  const newRules = listHousePropertyRulesForPeriod(newPeriod);

  assert.ok(oldRules.every((rule) => rule.act === "income_tax_act_1961"));
  assert.ok(newRules.every((rule) => rule.act === "income_tax_act_2025"));
  assert.ok(oldRules.every((rule) => rule.periodKind === "assessment_year"));
  assert.ok(newRules.every((rule) => rule.periodKind === "tax_year"));

  assert.ok(
    oldRules.some((rule) => rule.provisions.includes("Section 71B")),
  );
  assert.ok(
    newRules.some((rule) => rule.provisions.includes("Section 110")),
  );
});

test("every rule remains needs_review and has no calculation rate or amount", () => {
  for (const rule of listHousePropertyRules()) {
    assert.equal(rule.verificationStatus, "needs_review");
    assert.equal("ratePercent" in rule, false);
    assert.equal("amountRupees" in rule, false);
    assert.equal("formula" in rule, false);
  }
});

test("every rule has source provenance and a calculation contract", () => {
  for (const rule of listHousePropertyRules()) {
    assert.ok(rule.sources.length > 0);
    assert.ok(rule.provisions.length > 0);
    assert.ok(rule.calculationContract.inputFacts.length > 0);
    assert.ok(rule.calculationContract.outputFacts.length > 0);
    assert.ok(rule.calculationContract.exclusions.length > 0);
    assert.ok(rule.calculationContract.unresolvedQuestions.length > 0);

    for (const source of rule.sources) {
      assert.ok(source.title.length > 0);
      assert.ok(source.authority.length > 0);
      assert.ok(source.url.startsWith("https://"));
      assert.equal(source.checkedOn, "2026-12-05");
    }
  }
});

test("new Act annual-value contract records Finance Act amendment review", () => {
  const rules = listHousePropertyRulesForPeriod(newPeriod);
  const annualValue = rules.find(
    (rule) => rule.groupId === "gross_annual_value",
  );

  assert.ok(annualValue);
  assert.ok(annualValue.provisions.includes("Section 21(5)"));
  assert.ok(
    annualValue.calculationContract.unresolvedQuestions.some(
      (question) => /Finance Act 2026/i.test(question),
    ),
  );
  assert.ok(
    annualValue.sources.some(
      (source) => source.sourceType === "amending_legislation",
    ),
  );
});

test("new Act pre-construction interest contract records five-installment review", () => {
  const rule = listHousePropertyRulesForPeriod(newPeriod).find(
    (item) => item.groupId === "pre_construction_interest",
  );

  assert.ok(rule);
  assert.ok(rule.provisions.includes("Section 22(1)(c)"));
  assert.ok(
    rule.calculationContract.unresolvedQuestions.some(
      (question) => /five-installment/i.test(question),
    ),
  );
});

test("invalid and cross-Act periods return no catalogue entries", () => {
  assert.deepEqual(listHousePropertyRulesForPeriod({
    ...oldPeriod,
    previousYear: "2024-25",
  }), []);

  assert.deepEqual(listHousePropertyRulesForPeriod({
    ...newPeriod,
    act: "income_tax_act_1961",
  }), []);

  assert.deepEqual(listHousePropertyRulesForPeriod([]), []);
  assert.deepEqual(listHousePropertyRulesForPeriod(null), []);
});

test("known rule lookup works", () => {
  const rule = getHousePropertyRule(
    "ay-2026-27-1961-occupancy_classification",
  );

  assert.ok(rule);
  assert.equal(rule.groupId, "occupancy_classification");
});

test("unknown rule lookup returns undefined", () => {
  assert.equal(getHousePropertyRule("unknown-rule"), undefined);
});

test("period-specific lookup rejects cross-period and cross-Act entries", () => {
  assert.equal(
    getHousePropertyRuleForPeriod(
      "ay-2026-27-1961-occupancy_classification",
      newPeriod,
    ),
    undefined,
  );

  assert.equal(
    getHousePropertyRuleForPeriod(
      "ty-2026-27-2025-occupancy_classification",
      oldPeriod,
    ),
    undefined,
  );
});

test("period-specific lookup rejects malformed periods", () => {
  assert.equal(
    getHousePropertyRuleForPeriod(
      "ay-2026-27-1961-occupancy_classification",
      { ...oldPeriod, previousYear: "2024-25" },
    ),
    undefined,
  );
});

test("parent rule-set resolver returns exactly 11 matching entries", () => {
  const oldRules = resolveHousePropertyRulesForPeriod(
    "india-ay-2026-27-old-act",
    oldPeriod,
  );
  const newRules = resolveHousePropertyRulesForPeriod(
    "india-ty-2026-27-new-act",
    newPeriod,
  );

  assert.equal(oldRules.length, 11);
  assert.equal(newRules.length, 11);
  assert.ok(oldRules.every(
    (rule) => rule.ruleSetId === "india-ay-2026-27-old-act",
  ));
  assert.ok(newRules.every(
    (rule) => rule.ruleSetId === "india-ty-2026-27-new-act",
  ));
});

test("parent rule-set resolver rejects cross-Act and mismatched IDs", () => {
  assert.deepEqual(
    resolveHousePropertyRulesForPeriod(
      "india-ay-2026-27-old-act",
      newPeriod,
    ),
    [],
  );

  assert.deepEqual(
    resolveHousePropertyRulesForPeriod(
      "india-ty-2026-27-new-act",
      oldPeriod,
    ),
    [],
  );

  assert.deepEqual(
    resolveHousePropertyRulesForPeriod("unknown-rule-set", oldPeriod),
    [],
  );
});

test("parent rule-set resolver rejects invalid periods", () => {
  assert.deepEqual(
    resolveHousePropertyRulesForPeriod(
      "india-ay-2026-27-old-act",
      { ...oldPeriod, previousYear: "2024-25" },
    ),
    [],
  );
});

test("rule lookup returns defensive copies including nested contract arrays", () => {
  const first = getHousePropertyRule(
    "ty-2026-27-2025-gross_annual_value",
  );

  assert.ok(first);
  first.provisions.push("Injected provision");
  first.sources[0].title = "Injected source";
  first.calculationContract.inputFacts.push("Injected fact");
  first.calculationContract.unresolvedQuestions.push("Injected question");
  first.notes.push("Injected note");

  const second = getHousePropertyRule(
    "ty-2026-27-2025-gross_annual_value",
  );

  assert.ok(second);
  assert.equal(second.provisions.includes("Injected provision"), false);
  assert.notEqual(second.sources[0].title, "Injected source");
  assert.equal(
    second.calculationContract.inputFacts.includes("Injected fact"),
    false,
  );
  assert.equal(
    second.calculationContract.unresolvedQuestions.includes("Injected question"),
    false,
  );
  assert.equal(second.notes.includes("Injected note"), false);
});

test("period list and resolver return defensive copies", () => {
  const first = resolveHousePropertyRulesForPeriod(
    "india-ay-2026-27-old-act",
    oldPeriod,
  );

  first[0].provisions.push("Injected");
  first[0].calculationContract.dependencies.push("property_loss_treatment");

  const second = resolveHousePropertyRulesForPeriod(
    "india-ay-2026-27-old-act",
    oldPeriod,
  );

  assert.equal(second[0].provisions.includes("Injected"), false);
  assert.equal(
    second[0].calculationContract.dependencies.includes("property_loss_treatment"),
    false,
  );
});


test("stage 2 house-property contract regression tests", () => {
  const oldRules = listHousePropertyRulesForPeriod(oldPeriod);
  const newRules = listHousePropertyRulesForPeriod(newPeriod);

  const findRule = (rules, groupId) => {
    const rule = rules.find((item) => item.groupId === groupId);
    assert.ok(rule, `Missing rule group: ${groupId}`);
    return rule;
  };

  // Co-ownership allocation feeds property aggregation.
  for (const rules of [oldRules, newRules]) {
    const ownership = findRule(rules, "co_ownership_allocation");
    const aggregation = findRule(rules, "property_aggregation");

    assert.equal(
      ownership.calculationContract.dependencies.includes("property_aggregation"),
      false,
    );
    assert.ok(
      aggregation.calculationContract.dependencies.includes("co_ownership_allocation"),
    );
  }

  // Old Act: Section 23(5) stock-in-trade vacancy contract.
  const oldAnnualValue = findRule(oldRules, "gross_annual_value");
  assert.ok(oldAnnualValue.provisions.includes("Section 23(5)"));

  for (const fact of [
    "stock-in-trade status",
    "competent-authority completion-certificate date",
    "date on which the property was first let",
  ]) {
    assert.ok(oldAnnualValue.calculationContract.inputFacts.includes(fact));
  }

  assert.ok(
    oldAnnualValue.calculationContract.unresolvedQuestions.some(
      (question) => /Section 23\(5\)/.test(question),
    ),
  );

  // New Act: Section 21(5) amended vacancy wording.
  const newAnnualValue = findRule(newRules, "gross_annual_value");

  for (const fact of [
    "stock-in-trade status",
    "competent-authority completion-certificate date",
    "date on which the property was first let",
  ]) {
    assert.ok(newAnnualValue.calculationContract.inputFacts.includes(fact));
  }

  assert.ok(
    newAnnualValue.calculationContract.unresolvedQuestions.some(
      (question) => /up to two years/i.test(question),
    ),
  );

  assert.ok(
    newAnnualValue.sources.some(
      (source) => source.sourceType === "amending_legislation",
    ),
  );

  // New Act: prior-period interest must be considered.
  const newInterest = findRule(newRules, "borrowed_capital_interest");
  assert.ok(newInterest.provisions.includes("Section 22(2)"));
  assert.ok(
    newInterest.calculationContract.inputFacts.includes(
      "prior-period interest claimed or allowable",
    ),
  );
  assert.equal(
    newInterest.calculationContract.unresolvedQuestions.some(
      (question) => /prior-period interest/i.test(question),
    ),
    false,
  );
  assert.ok(
    newInterest.calculationContract.unresolvedQuestions.some(
      (question) => /Rs\. 2,00,000.*Rs\. 30,000.*Section 22\(5\)/i.test(question),
    ),
  );

  const newPreConstruction = findRule(newRules, "pre_construction_interest");
  assert.ok(newPreConstruction.provisions.includes("Section 22(2)"));
  assert.equal(
    newPreConstruction.calculationContract.unresolvedQuestions.some(
      (question) => /aggregate deduction ceiling.*Section 22\(1\)\(b\) and \(c\)/i.test(question),
    ),
    false,
  );

  assert.ok(
    newInterest.calculationContract.unresolvedQuestions.some(
      (question) =>
        /Section 202\(2\)\(a\)\(v\).*Section 22\(1\)\(b\).*Section 21\(6\)/i.test(question),
    ),
  );

  assert.ok(
    newPreConstruction.calculationContract.unresolvedQuestions.some(
      (question) =>
        /Section 202\(2\)\(a\)\(v\).*Section 22\(1\)\(b\).*Section 22\(1\)\(c\)/i.test(question),
    ),
  );

  // Old Act: distinguish intra-head, inter-head and carry-forward provisions.
  const oldLoss = findRule(oldRules, "property_loss_treatment");

  for (const provision of [
    "Section 70",
    "Section 71(3A)",
    "Section 71B",
  ]) {
    assert.ok(oldLoss.provisions.includes(provision));
  }

  assert.ok(
    oldLoss.calculationContract.inputFacts.includes(
      "brought-forward loss amount and originating assessment year",
    ),
  );

  // New Act: preserve the origin Act and loss vintage.
  const newLoss = findRule(newRules, "property_loss_treatment");

  for (const provision of [
    "Section 108",
    "Section 109(1)(b)",
    "Section 110",
    "Section 536(2)(m)",
  ]) {
    assert.ok(newLoss.provisions.includes(provision));
  }

  assert.ok(
    newLoss.calculationContract.inputFacts.includes(
      "originating Act and tax year for each brought-forward loss",
    ),
  );

  assert.ok(
    newLoss.calculationContract.inputFacts.includes(
      "whether a loss arose under Section 71B of the repealed Act",
    ),
  );

  assert.ok(
    newLoss.calculationContract.unresolvedQuestions.some(
      (question) =>
        /Section 536\(2\)/.test(question) &&
        /Section 71B/.test(question),
    ),
  );

  // No entry is promoted to verified.
  for (const rule of [...oldRules, ...newRules]) {
    assert.equal(rule.verificationStatus, "needs_review");
  }
});
// FULL_HOUSE_PROPERTY_MATRIX_AUDIT_20261205

const requiredMatrixCoverage = {
  old: {
    occupancy_classification: {
      provisions: ["Section 22", "Section 23(2)", "Section 23(3)", "Section 23(4)"],
      facts: ["property portions occupied by the owner for the owner's business or profession", "whether profits from that business or profession are chargeable to income-tax"],
    },
    rental_and_vacancy_treatment: {
      provisions: ["Section 25A"],
      facts: ["arrears of rent received during the previous year", "unrealised rent recovered during the previous year", "receipt or recovery date"],
    },
    gross_annual_value: {
      provisions: ["Section 23(1)(a)", "Section 23(1)(b)", "Section 23(1)(c)", "Section 23(5)"],
      facts: ["municipal valuation evidence", "fair-rent evidence", "standard-rent applicability and evidence", "competent-authority completion-certificate date"],
    },
    municipal_tax_eligibility: {
      provisions: ["Section 23(1), first proviso"],
      facts: ["amount actually paid", "whether the owner bore the tax"],
    },
    net_annual_value: {
      provisions: ["Section 23(1)"],
      facts: ["gross annual value determination", "eligible municipal-tax facts"],
    },
    standard_deduction: {
      provisions: ["Section 24(a)"],
      facts: ["net annual value"],
    },
    borrowed_capital_interest: {
      provisions: ["Section 24(b)", "Section 115BAC"],
      facts: ["purpose of borrowing", "tax regime and option exercised", "lender interest certificate"],
    },
    pre_construction_interest: {
      provisions: ["Section 24(b), Explanation"],
      facts: ["five-installment history", "prior-year instalments claimed or allowed"],
    },
    co_ownership_allocation: {
      provisions: ["Section 26", "Section 27"],
      facts: ["whether shares are definite and ascertainable", "deemed-owner facts"],
    },
    property_aggregation: {
      provisions: ["Sections 22 to 27"],
      facts: ["property-level gross annual value", "co-ownership and deemed-owner allocation facts"],
    },
    property_loss_treatment: {
      provisions: ["Section 70", "Section 71(1)", "Section 71(3A)", "Section 71B", "Section 115BAC"],
      facts: ["brought-forward loss amount and originating assessment year", "tax regime and option exercised"],
    },
  },
  new: {
    occupancy_classification: {
      provisions: ["Section 20(2)", "Section 21(6)", "Section 21(7)"],
      facts: ["property portions occupied by the owner for the owner's business or profession", "whether profits from that business or profession are chargeable to income-tax"],
    },
    rental_and_vacancy_treatment: {
      provisions: ["Section 21(2)", "Section 21(4)", "Section 23(1)", "Section 23(2)", "Section 23(3)"],
      facts: ["arrears of rent received during the tax year", "unrealised rent realised subsequently"],
    },
    gross_annual_value: {
      provisions: ["Section 21(1)", "Section 21(2)", "Section 21(4)", "Section 21(5)"],
      facts: ["municipal valuation evidence", "fair-rent evidence", "standard-rent applicability and evidence", "competent-authority completion-certificate date"],
    },
    municipal_tax_eligibility: {
      provisions: ["Section 21(3)"],
      facts: ["local-authority taxes including service taxes", "amount actually paid", "whether the owner made the payment"],
    },
    net_annual_value: {
      provisions: ["Section 21(1)", "Section 21(2)", "Section 21(3)"],
      facts: ["annual value determined under Section 21(1) and (2)", "eligible local-authority taxes actually paid by the owner"],
    },
    standard_deduction: {
      provisions: ["Section 22(1)(a)"],
      facts: ["annual value determined under Section 21 after its local-authority tax reduction"],
    },
    borrowed_capital_interest: {
      provisions: ["Section 22(1)(b)", "Section 22(2)", "Section 22(4)", "Section 22(5)", "Section 22(6)", "Section 202(2)(a)(v)"],
      facts: ["certificate details for interest on replacement or refinancing loans", "interest payable outside India", "whether tax was paid or deducted under Chapter XIX-B", "whether an agent in India exists under Section 306"],
    },
    pre_construction_interest: {
      provisions: ["Section 22(1)(c)", "Section 22(3)", "Section 22(4)", "Section 22(6)", "Section 202(2)(a)(v)"],
      facts: ["amount already allowed under another provision", "five-installment history"],
    },
    co_ownership_allocation: {
      provisions: ["Section 24", "Section 25"],
      facts: ["whether co-owner shares are definite and ascertainable", "long-term lease or other property-right facts"],
    },
    property_aggregation: {
      provisions: ["Sections 20 to 25"],
      facts: ["property-level annual value", "co-ownership and deemed-owner allocation facts"],
    },
    property_loss_treatment: {
      provisions: ["Section 108", "Section 109(1)(b)", "Section 110", "Section 202(2)(a)(v)", "Section 202(2)(b)(ii)", "Section 536(2)(m)"],
      facts: ["originating Act and tax year for each brought-forward loss", "whether a loss arose under Section 71B of the repealed Act"],
    },
  },
};

test("full matrix audit: all 22 rules contain the required statutory provisions and input facts", () => {
  const periods = [
    { name: "old", period: oldPeriod },
    { name: "new", period: newPeriod },
  ];

  for (const { name, period } of periods) {
    const rules = listHousePropertyRulesForPeriod(period);
    const expected = requiredMatrixCoverage[name];

    assert.equal(rules.length, 11);

    for (const [groupId, requirement] of Object.entries(expected)) {
      const rule = rules.find((item) => item.groupId === groupId);
      assert.ok(rule, `Missing ${name} rule: ${groupId}`);

      for (const provision of requirement.provisions) {
        assert.ok(
          rule.provisions.includes(provision),
          `${name}/${groupId} missing provision ${provision}`,
        );
      }

      for (const fact of requirement.facts) {
        assert.ok(
          rule.calculationContract.inputFacts.includes(fact),
          `${name}/${groupId} missing input fact: ${fact}`,
        );
      }

      const contract = rule.calculationContract;

      for (const [field, values] of Object.entries(contract)) {
        assert.ok(Array.isArray(values), `${name}/${groupId}/${field} must be an array`);
        if (field !== "dependencies") {
          assert.ok(values.length > 0, `${name}/${groupId}/${field} must not be empty`);
        }
        assert.ok(
          values.every((value) => typeof value === "string" && value.trim().length > 0),
          `${name}/${groupId}/${field} contains an empty or invalid entry`,
        );
        assert.equal(
          new Set(values).size,
          values.length,
          `${name}/${groupId}/${field} contains duplicate entries`,
        );
      }
    }
  }
});

test("full matrix audit: dependencies are valid, unique, non-self-referencing and acyclic", () => {
  for (const period of [oldPeriod, newPeriod]) {
    const rules = listHousePropertyRulesForPeriod(period);
    const groups = new Set(rules.map((rule) => rule.groupId));
    const byGroup = new Map(rules.map((rule) => [rule.groupId, rule]));

    for (const rule of rules) {
      const dependencies = rule.calculationContract.dependencies;

      assert.equal(new Set(dependencies).size, dependencies.length);
      assert.equal(dependencies.includes(rule.groupId), false);

      for (const dependency of dependencies) {
        assert.ok(
          groups.has(dependency),
          `${rule.groupId} has unknown dependency ${dependency}`,
        );
      }
    }

    const visiting = new Set();
    const visited = new Set();

    function visit(groupId) {
      if (visiting.has(groupId)) {
        assert.fail(`Dependency cycle detected at ${groupId}`);
      }

      if (visited.has(groupId)) return;

      visiting.add(groupId);

      const rule = byGroup.get(groupId);
      for (const dependency of rule.calculationContract.dependencies) {
        visit(dependency);
      }

      visiting.delete(groupId);
      visited.add(groupId);
    }

    for (const groupId of groups) visit(groupId);
    assert.equal(visited.size, 11);
  }
});

test("full matrix audit: source applicability matches the correct income period", () => {
  const cases = [
    {
      period: oldPeriod,
      label: "AY 2026-27 (previous year 2025-26)",
      start: "2025-04-01",
      end: "2026-03-31",
      lawCheckedThrough: "2026-03-31",
    },
    {
      period: newPeriod,
      label: "TY 2026-27 (tax year 2026-27)",
      start: "2026-04-01",
      end: "2027-03-31",
      lawCheckedThrough: "2026-12-05",
    },
  ];

  for (const item of cases) {
    for (const rule of listHousePropertyRulesForPeriod(item.period)) {
      assert.ok(rule.sources.length > 0);

      for (const source of rule.sources) {
        assert.equal(source.applicablePeriod, item.label);
        assert.equal(source.incomePeriodStart, item.start);
        assert.equal(source.incomePeriodEnd, item.end);
        assert.equal(source.lawCheckedThrough, item.lawCheckedThrough);
        assert.equal(source.checkedOn, "2026-12-05");
        assert.ok(source.applicabilityNote.trim().length > 0);
      }
    }
  }
});

test("old Act source provenance includes the period-specific official Section 23 text", () => {
  const rules = listHousePropertyRulesForPeriod(oldPeriod);
  const sources = rules.flatMap((rule) => rule.sources);

  assert.ok(
    sources.some((source) =>
      source.url === "https://wmstatic-prd.incometaxindia.gov.in/web/guest/w/section-23-64" &&
      source.sourceType === "primary_legislation" &&
      /Year 2025|2025 text/i.test(source.title),
    ),
  );

  assert.ok(
    sources.every((source) =>
      source.applicabilityNote.includes("1 April 2026") ||
      source.applicabilityNote.includes("previous year 2025-26"),
    ),
  );
});

test("new Act loss contract identifies the exact Section 536(2)(m) transition", () => {
  const rule = listHousePropertyRulesForPeriod(newPeriod).find(
    (item) => item.groupId === "property_loss_treatment",
  );

  assert.ok(rule);
  assert.ok(rule.provisions.includes("Section 536(2)(m)"));
  assert.ok(
    rule.calculationContract.inputFacts.includes(
      "whether a loss arose under Section 71B of the repealed Act",
    ),
  );
  assert.ok(
    rule.calculationContract.unresolvedQuestions.some(
      (question) =>
        /Section 536\(2\)\(m\)/.test(question) &&
        /Section 71B/.test(question),
    ),
  );
});

test("full matrix audit: all 22 rules remain needs_review and calculation-free", () => {
  const rules = listHousePropertyRules();

  assert.equal(rules.length, 22);

  for (const rule of rules) {
    assert.equal(rule.verificationStatus, "needs_review");
    assert.equal("ratePercent" in rule, false);
    assert.equal("amountRupees" in rule, false);
    assert.equal("formula" in rule, false);
    assert.ok(
      rule.notes.some((note) => /does not authorize a statutory calculation/i.test(note)),
    );
  }
});