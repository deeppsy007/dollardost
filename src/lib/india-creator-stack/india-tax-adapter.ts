import type {
  IndiaTaxCalculationInput,
  IndiaTaxPeriod,
} from "../india-tax/types";

import {
  getIndiaTaxRuleSetForPeriod,
} from "../india-tax/rules.ts";

import {
  assessIndiaTaxCalculationReadiness,
} from "../india-tax/calculation-readiness.ts";

/**
 * India Creator Stack tax boundary.
 *
 * Accepts explicit tax inputs but does not accept a caller-selected rule set.
 * The rule set is resolved from the selected tax period.
 *
 * This adapter performs readiness assessment only. It does not calculate
 * taxable income, tax liability, refund, or balance payable.
 */
export type IndiaCreatorTaxReadinessInput =
  Omit<IndiaTaxCalculationInput, "ruleSetId">;

export type IndiaCreatorTaxReadinessResult =
  ReturnType<typeof assessIndiaTaxCalculationReadiness>;

export function resolveIndiaCreatorTaxRuleSetId(
  period: IndiaTaxPeriod,
): string {
  return getIndiaTaxRuleSetForPeriod(period)?.id ?? "";
}

export function assessIndiaCreatorTaxReadiness(
  input: IndiaCreatorTaxReadinessInput,
): IndiaCreatorTaxReadinessResult {
  const ruleSetId = resolveIndiaCreatorTaxRuleSetId(input.period);

  return assessIndiaTaxCalculationReadiness({
    ...input,
    ruleSetId,
  });
}