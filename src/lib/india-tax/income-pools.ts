import type { IndiaTaxPeriod } from "./types.ts";
import { validateIndiaTaxPeriod } from "./period.ts";
import type { IncomeAggregationResult } from "./income-aggregation.ts";
import type { ComputedIncomePool } from "./loss-ledger.ts";

export interface IncomePoolAdapterIssue {
  code: string;
  message: string;
  incomeLineId?: string;
}

export interface IncomePoolAdapterResult {
  status: "ready" | "blocked";
  calculationPerformed: false;
  sourceAggregationStatus?: string;
  period?: IndiaTaxPeriod;
  computedIncomePools: ComputedIncomePool[];
  issues: IncomePoolAdapterIssue[];
  limitations: string[];
}

const LIMITATIONS = [
  "This adapter only transfers fully calculated income lines into provenance-labelled income pools.",
  "It does not calculate income, deductions, loss set-off, carry-forward eligibility, or tax liability.",
  "The aggregation result has no unique calculation-run ID. sourceCalculationId is therefore a deterministic line-level reference, not a calculation-run identifier.",
];

const VALID_HEADS = [
  "salary",
  "house_property",
  "business_profession",
  "capital_gains",
  "other_sources",
  "agricultural",
  "special_rate",
] as const;

const CLASSIFICATION_TREATMENT: Record<string, string> = {
  normal_rate: "normal_rates",
  special_rate: "special_rate",
  exempt: "exempt",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function blocked(
  issues: IncomePoolAdapterIssue[],
  sourceAggregationStatus?: string,
  period?: IndiaTaxPeriod,
): IncomePoolAdapterResult {
  return {
    status: "blocked",
    calculationPerformed: false,
    ...(sourceAggregationStatus
      ? { sourceAggregationStatus }
      : {}),
    ...(period ? { period } : {}),
    computedIncomePools: [],
    issues,
    limitations: [...LIMITATIONS],
  };
}

export function buildComputedIncomePools(
  aggregationInput: unknown,
): IncomePoolAdapterResult {
  if (!isRecord(aggregationInput)) {
    return blocked([{
      code: "INVALID_AGGREGATION_RESULT",
      message: "Income aggregation result must be an object.",
    }]);
  }

  const sourceStatus =
    typeof aggregationInput.status === "string"
      ? aggregationInput.status
      : undefined;

  if (
    aggregationInput.status !== "calculated" ||
    aggregationInput.calculationPerformed !== true
  ) {
    return blocked([{
      code: "AGGREGATION_NOT_COMPLETE",
      message: "Only a fully calculated income aggregation can be adapted.",
    }], sourceStatus);
  }

  if (!isRecord(aggregationInput.period)) {
    return blocked([{
      code: "INVALID_AGGREGATION_PERIOD",
      message: "A valid tax period is required in the aggregation result.",
    }], sourceStatus);
  }

  const period = aggregationInput.period as unknown as IndiaTaxPeriod;
  const periodValidation = validateIndiaTaxPeriod(period);

  if (!periodValidation.valid) {
    return blocked(periodValidation.errors.map((message) => ({
      code: "INVALID_AGGREGATION_PERIOD",
      message,
    })), sourceStatus);
  }

  if (!Array.isArray(aggregationInput.lines)) {
    return blocked([{
      code: "INVALID_AGGREGATION_LINES",
      message: "The aggregation result must contain a lines array.",
    }], sourceStatus, period);
  }

  const lines = aggregationInput.lines;

  if (
    !Number.isInteger(aggregationInput.incomeLineCount) ||
    !Number.isInteger(aggregationInput.calculatedLineCount) ||
    aggregationInput.incomeLineCount !== lines.length ||
    aggregationInput.calculatedLineCount !== lines.length
  ) {
    return blocked([{
      code: "AGGREGATION_LINE_COUNT_MISMATCH",
      message: "Aggregation line counts must both match the returned lines array.",
    }], sourceStatus, period);
  }

  const issues: IncomePoolAdapterIssue[] = [];
  const seenIds = new Set<string>();
  const pools: ComputedIncomePool[] = [];

  lines.forEach((rawLine, index) => {
    if (!isRecord(rawLine)) {
      issues.push({
        code: "INVALID_AGGREGATION_LINE",
        message: `Aggregation line at index ${index} must be an object.`,
      });
      return;
    }

    const lineId = rawLine.incomeLineId;

    if (!nonBlank(lineId)) {
      issues.push({
        code: "INVALID_INCOME_LINE_ID",
        message: `Aggregation line at index ${index} has no valid income-line ID.`,
      });
      return;
    }

    if (seenIds.has(lineId)) {
      issues.push({
        code: "DUPLICATE_INCOME_LINE_ID",
        message: `Duplicate income-line ID: ${lineId}.`,
        incomeLineId: lineId,
      });
      return;
    }
    seenIds.add(lineId);

    if (
      typeof rawLine.head !== "string" ||
      !VALID_HEADS.includes(rawLine.head as typeof VALID_HEADS[number])
    ) {
      issues.push({
        code: "INVALID_INCOME_HEAD",
        message: `Unsupported legal income head for line ${lineId}.`,
        incomeLineId: lineId,
      });
      return;
    }

    if (
      rawLine.classification === "requires_review" ||
      typeof rawLine.classification !== "string" ||
      !(rawLine.classification in CLASSIFICATION_TREATMENT)
    ) {
      issues.push({
        code: "UNRESOLVED_INCOME_CLASSIFICATION",
        message: `Income classification is not resolved for line ${lineId}.`,
        incomeLineId: lineId,
      });
      return;
    }

    const expectedTreatment =
      CLASSIFICATION_TREATMENT[rawLine.classification];

    if (
      rawLine.treatment !== "normal_rates" &&
      rawLine.treatment !== "special_rate" &&
      rawLine.treatment !== "exempt"
    ) {
      issues.push({
        code: "INVALID_INCOME_TREATMENT",
        message: `Unsupported income treatment for line ${lineId}.`,
        incomeLineId: lineId,
      });
      return;
    }

    if (rawLine.treatment !== expectedTreatment) {
      issues.push({
        code: "INCOME_CLASSIFICATION_TREATMENT_MISMATCH",
        message: `Classification and treatment do not agree for line ${lineId}.`,
        incomeLineId: lineId,
      });
      return;
    }

    if (
      rawLine.head === "special_rate" &&
      rawLine.treatment !== "special_rate"
    ) {
      issues.push({
        code: "SPECIAL_RATE_HEAD_TREATMENT_MISMATCH",
        message: `The special-rate head requires special-rate treatment for line ${lineId}.`,
        incomeLineId: lineId,
      });
      return;
    }

    if (
      typeof rawLine.computedIncomeRupees !== "number" ||
      !Number.isFinite(rawLine.computedIncomeRupees) ||
      rawLine.computedIncomeRupees < 0
    ) {
      issues.push({
        code: "INVALID_COMPUTED_INCOME",
        message: `A finite, non-negative computed income amount is required for line ${lineId}.`,
        incomeLineId: lineId,
      });
      return;
    }

    pools.push({
      id: `income-pool:${lineId}`,
      sourceCalculationId: `income-aggregation-line:${lineId}`,
      head: rawLine.head as ComputedIncomePool["head"],
      treatment: rawLine.treatment as ComputedIncomePool["treatment"],
      amountRupees: rawLine.computedIncomeRupees,
    });
  });

  if (issues.length > 0) {
    return blocked(issues, sourceStatus, period);
  }

  return {
    status: "ready",
    calculationPerformed: false,
    sourceAggregationStatus: sourceStatus,
    period,
    computedIncomePools: pools,
    issues: [],
    limitations: [...LIMITATIONS],
  };
}