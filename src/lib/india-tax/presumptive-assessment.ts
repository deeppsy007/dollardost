import {
  calculatePresumptiveIncome,
  type PresumptiveIncomeCalculationResult,
} from "./presumptive-income.ts";

import {
  getPresumptiveRateRuleForPeriod,
} from "./presumptive-rate-catalogue.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

/**
 * Resolves the production rule exclusively from the code-owned,
 * period-specific registry.
 *
 * Caller-supplied rate rules are never accepted as production authority.
 * Registry entries currently remain needs_review, so the engine must
 * refuse to calculate until their statutory sources are verified.
 */
export function assessPresumptiveIncome(
  eligibilityInput: unknown,
  actualProfitRupees?: number,
): PresumptiveIncomeCalculationResult {
  const input = isRecord(eligibilityInput)
    ? eligibilityInput
    : undefined;

  const rule = input
    ? getPresumptiveRateRuleForPeriod(
        input.scheme,
        input.period,
      )
    : undefined;

  return calculatePresumptiveIncome({
    eligibilityInput,
    ...(rule
      ? {
          rateRule: {
            id: rule.id,
            scheme: rule.scheme,
            period: input?.period,
            verificationStatus: rule.verificationStatus,
            source: rule.source,
            calculation: rule.calculation,
            notes: rule.notes,
          },
        }
      : {}),
    ...(actualProfitRupees !== undefined
      ? { actualProfitRupees }
      : {}),
  });
}