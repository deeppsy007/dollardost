import test from "node:test";
import assert from "node:assert/strict";

import {
  assessIndiaTaxCalculationReadiness,
} from "./calculation-readiness.ts";

test("malformed input returns invalid readiness", () => {
  const result = assessIndiaTaxCalculationReadiness(null);

  assert.equal(result.status, "invalid");
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.taxLiabilityCalculated, false);
});

test("empty object cannot become calculation-ready", () => {
  const result = assessIndiaTaxCalculationReadiness({});

  assert.notEqual(
    result.status,
    "ready_for_supported_calculation",
  );
  assert.equal(result.calculationPerformed, false);
  assert.equal(result.taxLiabilityCalculated, false);
});

test("readiness output does not contain calculated tax amounts", () => {
  const result = assessIndiaTaxCalculationReadiness({});

  assert.equal(
    Object.hasOwn(result, "totalTaxLiabilityRupees"),
    false,
  );
  assert.equal(
    Object.hasOwn(result, "taxableIncomeRupees"),
    false,
  );
  assert.equal(
    Object.hasOwn(result, "estimatedBalanceTaxRupees"),
    false,
  );
});

test("invalid period does not resolve a rule set", () => {
  const result = assessIndiaTaxCalculationReadiness({
    period: {
      kind: "invalid",
      act: "unknown",
    },
  });

  assert.equal(result.status, "invalid");
  assert.equal(result.ruleSet.found, false);
  assert.equal(result.calculationPerformed, false);
});

test("disclaimer explicitly limits the module to readiness assessment", () => {
  const result = assessIndiaTaxCalculationReadiness({});

  assert.match(
    result.disclaimer,
    /readiness assessment only/i,
  );
  assert.match(
    result.disclaimer,
    /No taxable income/i,
  );
});

test("presumptive scheme alone never establishes eligibility", () => {
  const result = assessIndiaTaxCalculationReadiness({
    income: [
      {
        id: "business-1",
        description: "Business income",
        head: "business_profession",
        grossAmountRupees: 100000,
        businessMethod: "presumptive",
        presumptiveScheme: "old_44ad",
        treatment: "normal_rates",
      },
    ],
  });

  assert.equal(result.presumptiveAssessments.length, 1);
  assert.equal(
    result.presumptiveAssessments[0].status,
    "requires_information",
  );
  assert.equal(
    result.presumptiveAssessments[0].calculationPerformed,
    false,
  );
  assert.notEqual(
    result.status,
    "ready_for_supported_calculation",
  );
});

test("readiness is not equivalent to a tax calculation", () => {
  const result = assessIndiaTaxCalculationReadiness({
    period: {
      kind: "tax_year",
      act: "income_tax_act_2025",
      taxYear: "2026-27",
      financialYear: "2026-27",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "new",
      ageAtPeriodEnd: 35,
    },
    income: [],
    deductions: [],
    payments: {},
    ruleSetId: "india-ty-2026-27-new-act",
  });

  assert.equal(result.calculationPerformed, false);
  assert.equal(result.taxLiabilityCalculated, false);
  assert.notEqual(
    result.status,
    "ready_for_supported_calculation",
  );
});

test("readiness assessment never throws for malformed nested input", () => {
  const malformedInputs = [
    null,
    undefined,
    42,
    "invalid",
    [],
    {
      period: null,
      taxpayer: [],
      income: [null, 42, "invalid"],
    },
    {
      period: "invalid",
      taxpayer: "invalid",
      income: {},
    },
    {
      period: {
        kind: "invalid",
        act: "unknown",
      },
      taxpayer: {
        entity: "unsupported",
        residentialStatus: "unknown",
        taxRegime: "unknown",
      },
      income: [
        {},
        {
          id: null,
          head: "invalid",
          grossAmountRupees: "not-a-number",
          businessMethod: "presumptive",
          presumptiveScheme: 42,
        },
      ],
      deductions: null,
      payments: [],
    },
  ];

  for (const input of malformedInputs) {
    assert.doesNotThrow(
      () => assessIndiaTaxCalculationReadiness(input),
      "Readiness must not throw for malformed input",
    );

    const result = assessIndiaTaxCalculationReadiness(input);

    assert.equal(result.calculationPerformed, false);
    assert.equal(result.taxLiabilityCalculated, false);

    assert.notEqual(
      result.status,
      "ready_for_supported_calculation",
    );
  }
});

test("readiness assessment safely handles sparse income arrays", () => {
  const sparseIncome = new Array(3);
  sparseIncome[1] = null;

  const result = assessIndiaTaxCalculationReadiness({
    income: sparseIncome,
  });

  assert.equal(result.calculationPerformed, false);
  assert.equal(result.taxLiabilityCalculated, false);
  assert.notEqual(
    result.status,
    "ready_for_supported_calculation",
  );
});


test("presumptive eligibility is checked using explicit supplied inputs", () => {
  const result = assessIndiaTaxCalculationReadiness({
    period: {
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "old",
      ageAtPeriodEnd: 35,
    },
    income: [
      {
        id: "business-eligible",
        description: "Eligible business",
        head: "business_profession",
        grossAmountRupees: 1000000,
        businessMethod: "presumptive",
        presumptiveScheme: "old_44ad",
        presumptiveEligibility: {
          activity: "general_business",
          grossReceiptsRupees: 1000000,
          isSpecifiedProfession: "no",
          commissionOrBrokerageIncome: "no",
          agencyBusiness: "no",
          claimsRelevantRestrictedDeduction: "no",
          presumptiveLockoutApplies: "no",
        },
        treatment: "normal_rates",
      },
    ],
    deductions: [],
    payments: {},
    ruleSetId: "india-ay-2026-27-old-act",
  });

  const assessment = result.presumptiveAssessments[0];

  assert.equal(assessment.status, "eligible");
  assert.equal(assessment.assessmentResult.eligibilityStatus, "eligible");
  assert.equal(assessment.assessmentResult.status, "requires_information");
  assert.equal(assessment.calculationStatus, "requires_information");
  assert.equal(assessment.calculationPerformed, false);
  assert.equal(assessment.presumptiveIncomeRupees, null);
  assert.match(assessment.message, /explicit rate rule/i);

  assert.equal(result.calculationPerformed, false);
  assert.equal(result.taxLiabilityCalculated, false);
  assert.notEqual(
    result.status,
    "ready_for_supported_calculation",
  );
});

test("presumptive eligibility reports ineligible taxpayer facts", () => {
  const result = assessIndiaTaxCalculationReadiness({
    period: {
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "non_resident",
      taxRegime: "old",
    },
    income: [
      {
        id: "business-ineligible",
        description: "Business income",
        head: "business_profession",
        grossAmountRupees: 1000000,
        businessMethod: "presumptive",
        presumptiveScheme: "old_44ad",
        presumptiveEligibility: {
          activity: "general_business",
          grossReceiptsRupees: 1000000,
          isSpecifiedProfession: "no",
          commissionOrBrokerageIncome: "no",
          agencyBusiness: "no",
          claimsRelevantRestrictedDeduction: "no",
          presumptiveLockoutApplies: "no",
        },
        treatment: "normal_rates",
      },
    ],
    deductions: [],
    payments: {},
    ruleSetId: "india-ay-2026-27-old-act",
  });

  const assessment = result.presumptiveAssessments[0];

  assert.equal(assessment.status, "ineligible");
  assert.ok(
    assessment.reasons.some((reason) =>
      /resident in India/i.test(reason),
    ),
  );
  assert.equal(assessment.calculationPerformed, false);
});

test("incomplete presumptive answers remain under review", () => {
  const result = assessIndiaTaxCalculationReadiness({
    period: {
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "old",
    },
    income: [
      {
        id: "business-review",
        description: "Business income",
        head: "business_profession",
        grossAmountRupees: 1000000,
        businessMethod: "presumptive",
        presumptiveScheme: "old_44ad",
        presumptiveEligibility: {
          activity: "general_business",
          grossReceiptsRupees: 1000000,
          isSpecifiedProfession: "unknown",
          commissionOrBrokerageIncome: "no",
          agencyBusiness: "no",
          claimsRelevantRestrictedDeduction: "no",
          presumptiveLockoutApplies: "no",
        },
        treatment: "normal_rates",
      },
    ],
    deductions: [],
    payments: {},
    ruleSetId: "india-ay-2026-27-old-act",
  });

  const assessment = result.presumptiveAssessments[0];

  assert.equal(assessment.status, "requires_review");
  assert.ok(assessment.reasons.length > 0);
  assert.equal(assessment.calculationPerformed, false);
});

test("presumptive gross receipts are never silently inferred", () => {
  const result = assessIndiaTaxCalculationReadiness({
    period: {
      kind: "assessment_year",
      act: "income_tax_act_1961",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    taxpayer: {
      entity: "individual",
      residentialStatus: "resident",
      taxRegime: "old",
    },
    income: [
      {
        id: "business-no-turnover",
        description: "Business income",
        head: "business_profession",
        grossAmountRupees: 1000000,
        businessMethod: "presumptive",
        presumptiveScheme: "old_44ad",
        presumptiveEligibility: {
          activity: "general_business",
          isSpecifiedProfession: "no",
          commissionOrBrokerageIncome: "no",
          agencyBusiness: "no",
          claimsRelevantRestrictedDeduction: "no",
          presumptiveLockoutApplies: "no",
        },
        treatment: "normal_rates",
      },
    ],
    deductions: [],
    payments: {},
    ruleSetId: "india-ay-2026-27-old-act",
  });

  const assessment = result.presumptiveAssessments[0];

  assert.equal(assessment.status, "requires_review");
  assert.ok(
    assessment.reasons.some((reason) =>
      /gross turnover or gross receipts/i.test(reason),
    ),
  );
});
