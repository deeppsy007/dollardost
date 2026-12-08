import type { IndiaTaxPeriod } from "./types.ts";

import { validateIndiaTaxCalculationInput } from "./calculation-input-validation.ts";
import { getIndiaTaxRuleSetForPeriod } from "./rules.ts";
import { assessSpecialRateIncome } from "./special-rate-assessment.ts";
import { resolveIndiaTaxSlabSchedule } from "./slab-rates.ts";
import {
  assessPresumptiveIncome,
} from "./presumptive-assessment.ts";

export type IndiaTaxReadinessStatus =
  | "invalid"
  | "requires_information"
  | "needs_review"
  | "ready_for_supported_calculation";

export interface IndiaTaxReadinessIssue {
  code: string;
  severity: "blocking" | "warning";
  message: string;
  lineId?: string;
}

export interface IndiaTaxPresumptiveReadiness {
  lineId: string;
  scheme: string;

  status:
    | "eligible"
    | "ineligible"
    | "requires_review"
    | "requires_information";

  calculationPerformed: false;
  calculationStatus:
    | "calculated"
    | "ineligible"
    | "requires_information"
    | "requires_review";
  presumptiveIncomeRupees: null;

  reasons: string[];
  message: string;

  assessmentResult?: ReturnType<typeof assessPresumptiveIncome>;
}

export interface IndiaTaxCalculationReadiness {
  status: IndiaTaxReadinessStatus;
  calculationPerformed: false;
  taxLiabilityCalculated: false;

  inputValidation: ReturnType<
    typeof validateIndiaTaxCalculationInput
  >;

  ruleSet: {
    found: boolean;
    id?: string;
    verificationStatus?: string;
  };

  slabSchedule: ReturnType<
    typeof resolveIndiaTaxSlabSchedule
  >;

  specialRateAssessment: ReturnType<
    typeof assessSpecialRateIncome
  >;

  presumptiveAssessments: IndiaTaxPresumptiveReadiness[];

  issues: IndiaTaxReadinessIssue[];

  disclaimer: string;
}

const DISCLAIMER =
  "This is a calculation-readiness assessment only. No taxable income, " +
  "tax, rebate, surcharge, cess, refund, or balance payable has been " +
  "calculated. Legal provisions and eligibility remain subject to " +
  "verification and professional review.";

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getIncomeLines(input: unknown): unknown[] {
  if (!isRecord(input) || !Array.isArray(input.income)) {
    return [];
  }

  return input.income;
}

function collectPresumptiveReadiness(
  incomeLines: unknown[],
  period: unknown,
  taxpayer: unknown,
): IndiaTaxPresumptiveReadiness[] {
  return incomeLines.flatMap<IndiaTaxPresumptiveReadiness>((line): IndiaTaxPresumptiveReadiness[] => {
    if (!isRecord(line)) {
      return [];
    }

    if (
      line.businessMethod !== "presumptive" ||
      typeof line.presumptiveScheme !== "string"
    ) {
      return [];
    }

    const lineId =
      typeof line.id === "string" ? line.id : "unknown";

    const eligibilityInput = line.presumptiveEligibility;

    if (!isRecord(eligibilityInput)) {
      return [{
        lineId,
        scheme: line.presumptiveScheme,
        status: "requires_information" as const,
        calculationPerformed: false as const,
        calculationStatus: "requires_information" as const,
        presumptiveIncomeRupees: null,
        reasons: [
          "Explicit presumptive eligibility inputs have not been collected.",
          "Gross receipts are not inferred from the income line amount.",
        ],
        message:
          "Eligibility information is missing. Supply explicit activity, " +
          "gross receipts, and the applicable statutory eligibility answers.",
      }];
    }

    const assessmentResult = assessPresumptiveIncome({
      period,
      scheme: line.presumptiveScheme,

      taxpayerEntity:
        isRecord(taxpayer) ? taxpayer.entity : undefined,

      residentialStatus:
        isRecord(taxpayer)
          ? taxpayer.residentialStatus
          : undefined,

      ...eligibilityInput,
    });

    const eligibilityStatus = assessmentResult.eligibilityStatus;
    const reasons = [
      ...assessmentResult.eligibilityReasons,
      ...assessmentResult.issues,
    ];

    let message: string;

    if (eligibilityStatus === "ineligible") {
      message =
        "The supplied inputs indicate that this presumptive scheme " +
        "is not applicable. Review the reasons and select an appropriate treatment.";
    } else if (eligibilityStatus !== "eligible") {
      message =
        "Eligibility could not be confirmed. Resolve the missing, " +
        "uncertain, or review-required inputs.";
    } else if (assessmentResult.status === "calculated") {
      message =
        "Eligibility passed and the presumptive-income engine returned a calculation. " +
        "Final tax liability is not calculated by this assessment.";
    } else if (assessmentResult.status === "requires_information") {
      message =
        "Eligibility checks passed, but the presumptive-income engine requires an explicit rate rule. " +
        "No presumptive-income amount was calculated.";
    } else {
      message =
        "Eligibility checks passed, but a matching verified statutory rate rule " +
        "is not registered for this scheme and period. No presumptive-income amount was calculated.";
    }

    return [{
      lineId,
      scheme: line.presumptiveScheme,
      status: eligibilityStatus,
      calculationPerformed: false as const,
      calculationStatus: assessmentResult.status,
      presumptiveIncomeRupees: null,
      reasons,
      message,
      assessmentResult,
    }];
  });
}

function collectIssues(
  validation: ReturnType<
    typeof validateIndiaTaxCalculationInput
  >,
  ruleSetFound: boolean,
  ruleSetVerificationStatus: string | undefined,
  slabScheduleStatus: string | undefined,
  specialRateStatus: string,
  presumptiveAssessments: IndiaTaxPresumptiveReadiness[],
): IndiaTaxReadinessIssue[] {
  const issues: IndiaTaxReadinessIssue[] = [];

  for (const issue of validation.warnings) {
    issues.push({
      code: issue.code,
      severity: "warning",
      message: issue.message,
    });
  }

  if (!ruleSetFound) {
    issues.push({
      code: "RULE_SET_NOT_FOUND",
      severity: "blocking",
      message:
        "No rule set could be resolved for the selected tax period.",
    });
  } else if (ruleSetVerificationStatus !== "verified") {
    issues.push({
      code: "RULE_SET_NOT_VERIFIED",
      severity: "warning",
      message:
        "The selected tax rule set is not verified for production tax calculation.",
    });
  }

  if (slabScheduleStatus !== "verified") {
    issues.push({
      code: "SLAB_SCHEDULE_NOT_VERIFIED",
      severity: "warning",
      message:
        "The slab schedule is not verified for production tax calculation.",
    });
  }

  if (specialRateStatus === "needs_review") {
    issues.push({
      code: "SPECIAL_RATE_REQUIRES_REVIEW",
      severity: "warning",
      message:
        "One or more special-rate income entries require legal review.",
    });
  }

  for (const assessment of presumptiveAssessments) {
    let code: string;

    if (assessment.status === "eligible") {
      code = "PRESUMPTIVE_ELIGIBILITY_CONFIRMED_CALCULATION_UNAVAILABLE";
    } else if (assessment.status === "ineligible") {
      code = "PRESUMPTIVE_SCHEME_INELIGIBLE";
    } else if (assessment.status === "requires_review") {
      code = "PRESUMPTIVE_ELIGIBILITY_REQUIRES_REVIEW";
    } else {
      code = "PRESUMPTIVE_ELIGIBILITY_INFORMATION_REQUIRED";
    }

    issues.push({
      code,
      severity: "warning",
      message: assessment.message,
      lineId: assessment.lineId,
    });
  }

  return issues;
}

export function assessIndiaTaxCalculationReadiness(
  input: unknown,
): IndiaTaxCalculationReadiness {
  const validation = validateIndiaTaxCalculationInput(input);

  const period =
    isRecord(input) && isRecord(input.period)
      ? input.period as unknown as IndiaTaxPeriod
      : undefined;

  const taxpayer =
    isRecord(input) && isRecord(input.taxpayer)
      ? input.taxpayer
      : undefined;

  const incomeLines = getIncomeLines(input);

  const ruleSet = period
    ? getIndiaTaxRuleSetForPeriod(period)
    : undefined;

  const slabSchedule = resolveIndiaTaxSlabSchedule(
    period,
    taxpayer,
  );

  // The special-rate assessor expects an object-shaped period.
  // Pass an empty invalid object when the period is missing so
  // incomplete user input returns an assessment instead of throwing.
  const assessmentPeriod =
    period ?? ({} as IndiaTaxPeriod);

  const specialRateAssessment = assessSpecialRateIncome(
    assessmentPeriod,
    taxpayer,
    incomeLines,
  );

  const presumptiveAssessments =
    collectPresumptiveReadiness(
      incomeLines,
      period,
      taxpayer,
    );

  const ruleSetVerificationStatus =
    ruleSet?.verificationStatus;

  const slabScheduleStatus =
    isRecord(slabSchedule)
      ? String(slabSchedule.status)
      : undefined;

  const issues = collectIssues(
    validation,
    Boolean(ruleSet),
    ruleSetVerificationStatus,
    slabScheduleStatus,
    specialRateAssessment.status,
    presumptiveAssessments,
  );

  let status: IndiaTaxReadinessStatus;

  if (!validation.valid) {
    status = "invalid";
  } else if (
    validation.requiresInformation ||
    presumptiveAssessments.length > 0
  ) {
    status = "requires_information";
  } else if (
    validation.requiresProfessionalReview ||
    ruleSetVerificationStatus !== "verified" ||
    slabScheduleStatus !== "verified" ||
    specialRateAssessment.status === "needs_review" ||
    specialRateAssessment.status === "requires_information"
  ) {
    status = "needs_review";
  } else if (validation.canCalculate) {
    status = "ready_for_supported_calculation";
  } else {
    status = "needs_review";
  }

  return {
    status,
    calculationPerformed: false,
    taxLiabilityCalculated: false,

    inputValidation: validation,

    ruleSet: {
      found: Boolean(ruleSet),
      ...(ruleSet ? { id: ruleSet.id } : {}),
      ...(ruleSetVerificationStatus
        ? { verificationStatus: ruleSetVerificationStatus }
        : {}),
    },

    slabSchedule,
    specialRateAssessment,
    presumptiveAssessments,
    issues,
    disclaimer: DISCLAIMER,
  };
}
