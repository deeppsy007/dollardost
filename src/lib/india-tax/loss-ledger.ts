import type { IndiaTaxPeriod } from "./types";
import { validateIndiaTaxPeriod } from "./period.ts";

export type LossRecordKind = "current_year" | "brought_forward";
export type IndiaLossCategory =
  | "house_property" | "ordinary_business" | "speculation_business"
  | "specified_business" | "capital_loss_short_term" | "capital_loss_long_term"
  | "specified_activity" | "other_sources" | "agricultural" | "unclassified";
export type LossEvidenceAnswer = "yes" | "no" | "unknown";

export interface ComputedIncomePool {
  id: string;
  sourceCalculationId: string;
  head: "salary" | "house_property" | "business_profession" |
    "capital_gains" | "other_sources" | "agricultural" | "special_rate";
  treatment: "normal_rates" | "special_rate" | "exempt";
  amountRupees: number;
}

export interface IndiaLossLedgerRecord {
  id: string;
  kind: LossRecordKind;
  category: IndiaLossCategory;
  sourceDescription: string;
  sourceCalculationId: string;
  originPeriod: IndiaTaxPeriod;
  originalLossRupees: number;
  previouslySetOffRupees: number;
  returnFiledWithinApplicableTimeLimit: LossEvidenceAnswer;
  lossDeterminedUnderApplicableLaw: LossEvidenceAnswer;
  priorCarryForwardScheduleReference?: string;
  transitionEvidenceReference?: string;
}

export interface LossLedgerIssue {
  code: string;
  severity: "blocking" | "warning";
  recordId?: string;
  message: string;
}

export interface ValidatedIndiaLossRecord
  extends Omit<IndiaLossLedgerRecord, "originPeriod"> {
  originPeriod: IndiaTaxPeriod;
  remainingLossRupees: number;
}

export interface LossLedgerResult {
  status: "validated_for_review" | "blocked";
  calculationPerformed: false;
  setOffPerformed: false;
  carryForwardEligibilityDetermined: false;
  period?: IndiaTaxPeriod;
  computedIncomePools: ComputedIncomePool[];
  lossRecords: ValidatedIndiaLossRecord[];
  totalRecordedLossRupees: number | null;
  totalRemainingLossRupees: number | null;
  issues: LossLedgerIssue[];
  limitations: string[];
}

const LIMITATIONS = [
  "Validates record structure and provenance only; does not determine statutory eligibility.",
  "Does not perform intra-head or inter-head set-off.",
  "Does not determine carry-forward periods, filing conditions, ownership or regime restrictions.",
  "A validated record is not confirmation that the loss is allowable under the applicable Act.",
];

const CATEGORY_HEADS: Record<IndiaLossCategory, string[]> = {
  house_property: ["house_property"],
  ordinary_business: ["business_profession"],
  speculation_business: ["business_profession"],
  specified_business: ["business_profession"],
  capital_loss_short_term: ["capital_gains"],
  capital_loss_long_term: ["capital_gains"],
  specified_activity: ["other_sources"],
  other_sources: ["other_sources"],
  agricultural: ["agricultural"],
  unclassified: [],
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function nonBlank(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}
function validAmount(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0;
}
function validEvidence(v: unknown): v is LossEvidenceAnswer {
  return v === "yes" || v === "no" || v === "unknown";
}
function validPeriod(v: unknown): v is IndiaTaxPeriod {
  return isRecord(v) && validateIndiaTaxPeriod(v as IndiaTaxPeriod).valid;
}
function startYear(p: IndiaTaxPeriod): number {
  return Number((p.kind === "assessment_year"
    ? p.previousYear : p.financialYear).slice(0, 4));
}
function samePeriod(a: IndiaTaxPeriod, b: IndiaTaxPeriod): boolean {
  if (a.kind !== b.kind || a.act !== b.act) return false;
  if (a.kind === "assessment_year" && b.kind === "assessment_year") {
    return a.assessmentYear === b.assessmentYear &&
      a.previousYear === b.previousYear;
  }
  if (a.kind === "tax_year" && b.kind === "tax_year") {
    return a.taxYear === b.taxYear && a.financialYear === b.financialYear;
  }
  return false;
}
function makeIssue(
  code: string,
  severity: "blocking" | "warning",
  message: string,
  recordId?: string
): LossLedgerIssue {
  return { code, severity, message, ...(recordId ? { recordId } : {}) };
}
function blocked(
  issues: LossLedgerIssue[],
  period?: IndiaTaxPeriod,
  pools: ComputedIncomePool[] = [],
  records: ValidatedIndiaLossRecord[] = []
): LossLedgerResult {
  return {
    status: "blocked",
    calculationPerformed: false,
    setOffPerformed: false,
    carryForwardEligibilityDetermined: false,
    ...(period ? { period } : {}),
    computedIncomePools: pools,
    lossRecords: records,
    totalRecordedLossRupees: null,
    totalRemainingLossRupees: null,
    issues,
    limitations: [...LIMITATIONS],
  };
}

export function prepareIndiaLossLedger(input: unknown): LossLedgerResult {
  if (!isRecord(input)) {
    return blocked([makeIssue("INVALID_INPUT", "blocking", "Input must be an object.")]);
  }
  if (!validPeriod(input.period)) {
    return blocked([makeIssue("INVALID_PERIOD", "blocking", "A valid period under its matching Act is required.")]);
  }

  const period = input.period;
  if (!Array.isArray(input.computedIncomePools)) {
    return blocked([makeIssue("INVALID_INCOME_POOLS", "blocking", "Computed income pools must be an array.")], period);
  }
  if (!Array.isArray(input.lossRecords)) {
    return blocked([makeIssue("INVALID_LOSS_RECORDS", "blocking", "Loss records must be an array.")], period);
  }

  const issues: LossLedgerIssue[] = [];
  const pools: ComputedIncomePool[] = [];
  const poolIds = new Set<string>();

  input.computedIncomePools.forEach((raw, index) => {
    const heads = ["salary", "house_property", "business_profession",
      "capital_gains", "other_sources", "agricultural", "special_rate"];
    const treatments = ["normal_rates", "special_rate", "exempt"];

    if (!isRecord(raw) || !nonBlank(raw.id) ||
      !nonBlank(raw.sourceCalculationId) ||
      !heads.includes(String(raw.head)) ||
      !treatments.includes(String(raw.treatment)) ||
      !validAmount(raw.amountRupees)) {
      issues.push(makeIssue("INVALID_INCOME_POOL", "blocking",
        "Income pool at index " + index + " has invalid fields."));
      return;
    }
    if (poolIds.has(raw.id)) {
      issues.push(makeIssue("DUPLICATE_INCOME_POOL_ID", "blocking",
        "Duplicate income pool ID: " + raw.id));
      return;
    }
    if (
      raw.head === "special_rate" &&
      raw.treatment !== "special_rate"
    ) {
      issues.push(makeIssue("INCOME_POOL_CLASSIFICATION_MISMATCH", "blocking",
        "Inconsistent income pool classification: " + raw.id));
      return;
    }

    poolIds.add(raw.id);
    pools.push({
      id: raw.id,
      sourceCalculationId: raw.sourceCalculationId,
      head: raw.head as ComputedIncomePool["head"],
      treatment: raw.treatment as ComputedIncomePool["treatment"],
      amountRupees: raw.amountRupees,
    });
  });

  const records: ValidatedIndiaLossRecord[] = [];
  const recordIds = new Set<string>();
  const categories = Object.keys(CATEGORY_HEADS);

  input.lossRecords.forEach((raw, index) => {
    if (!isRecord(raw) || !nonBlank(raw.id) ||
      !nonBlank(raw.sourceDescription) ||
      !nonBlank(raw.sourceCalculationId) ||
      (raw.kind !== "current_year" && raw.kind !== "brought_forward") ||
      !categories.includes(String(raw.category)) ||
      !validAmount(raw.originalLossRupees) ||
      !validAmount(raw.previouslySetOffRupees) ||
      raw.previouslySetOffRupees > raw.originalLossRupees ||
      !validEvidence(raw.returnFiledWithinApplicableTimeLimit) ||
      !validEvidence(raw.lossDeterminedUnderApplicableLaw) ||
      !validPeriod(raw.originPeriod)) {
      issues.push(makeIssue("INVALID_LOSS_RECORD", "blocking",
        "Loss record at index " + index + " has invalid fields."));
      return;
    }

    if (recordIds.has(raw.id)) {
      issues.push(makeIssue("DUPLICATE_LOSS_RECORD_ID", "blocking",
        "Duplicate loss record ID: " + raw.id));
      return;
    }
    recordIds.add(raw.id);

    const origin = raw.originPeriod;

    if (raw.kind === "current_year" && !samePeriod(origin, period)) {
      issues.push(makeIssue("CURRENT_YEAR_PERIOD_MISMATCH", "blocking",
        "Current-year loss must originate in the selected period.", raw.id));
      return;
    }
    if (origin.act === "income_tax_act_2025" &&
      period.act === "income_tax_act_1961") {
      issues.push(makeIssue("FUTURE_ACT_LOSS_IN_OLD_ACT_PERIOD", "blocking",
        "New-Act loss cannot enter an old-Act ledger.", raw.id));
      return;
    }
    if (raw.kind === "brought_forward" &&
      startYear(origin) >= startYear(period)) {
      issues.push(makeIssue("BROUGHT_FORWARD_PERIOD_NOT_PRIOR", "blocking",
        "Brought-forward loss must originate before the selected period.", raw.id));
      return;
    }
    if (origin.act === "income_tax_act_1961" &&
      period.act === "income_tax_act_2025" &&
      raw.kind === "brought_forward" &&
      !nonBlank(raw.transitionEvidenceReference)) {
      issues.push(makeIssue("MISSING_TRANSITION_EVIDENCE", "blocking",
        "Old-Act loss requires transition evidence.", raw.id));
      return;
    }
    if (CATEGORY_HEADS[raw.category as IndiaLossCategory].length === 0) {
      issues.push(makeIssue("UNCLASSIFIED_LOSS_BLOCKED", "blocking",
        "Unclassified loss cannot enter an adjustment pool.", raw.id));
      return;
    }
    if (raw.kind === "brought_forward" &&
      !nonBlank(raw.priorCarryForwardScheduleReference)) {
      issues.push(makeIssue("MISSING_CARRY_FORWARD_SCHEDULE", "blocking",
        "Brought-forward loss requires its prior carry-forward schedule reference.", raw.id));
      return;
    }

    if (raw.returnFiledWithinApplicableTimeLimit === "unknown" ||
      raw.lossDeterminedUnderApplicableLaw === "unknown") {
      issues.push(makeIssue("LOSS_ELIGIBILITY_EVIDENCE_INCOMPLETE", "warning",
        "Filing or determination evidence is unresolved; eligibility is unconfirmed.", raw.id));
    }
    if (raw.returnFiledWithinApplicableTimeLimit === "no" ||
      raw.lossDeterminedUnderApplicableLaw === "no") {
      issues.push(makeIssue("LOSS_ELIGIBILITY_EVIDENCE_NEGATIVE", "warning",
        "Evidence indicates possible disqualification; review is required before set-off.", raw.id));
    }

    records.push({
      id: raw.id,
      kind: raw.kind,
      category: raw.category as IndiaLossCategory,
      sourceDescription: raw.sourceDescription,
      sourceCalculationId: raw.sourceCalculationId,
      originPeriod: origin,
      originalLossRupees: raw.originalLossRupees,
      previouslySetOffRupees: raw.previouslySetOffRupees,
      remainingLossRupees: raw.originalLossRupees - raw.previouslySetOffRupees,
      returnFiledWithinApplicableTimeLimit: raw.returnFiledWithinApplicableTimeLimit,
      lossDeterminedUnderApplicableLaw: raw.lossDeterminedUnderApplicableLaw,
      ...(nonBlank(raw.priorCarryForwardScheduleReference)
        ? { priorCarryForwardScheduleReference: raw.priorCarryForwardScheduleReference } : {}),
      ...(nonBlank(raw.transitionEvidenceReference)
        ? { transitionEvidenceReference: raw.transitionEvidenceReference } : {}),
    });
  });

  if (issues.some((item) => item.severity === "blocking")) {
    return blocked(issues, period, pools, records);
  }

  return {
    status: "validated_for_review",
    calculationPerformed: false,
    setOffPerformed: false,
    carryForwardEligibilityDetermined: false,
    period,
    computedIncomePools: pools,
    lossRecords: records,
    totalRecordedLossRupees: records.reduce((sum, item) => sum + item.originalLossRupees, 0),
    totalRemainingLossRupees: records.reduce((sum, item) => sum + item.remainingLossRupees, 0),
    issues,
    limitations: [...LIMITATIONS],
  };
}