import type {
  IndiaTaxPeriod,
  IndiaTaxpayerProfile,
  TaxIncomeLine,
} from "./types";

import { validateIndiaTaxPeriod } from "./period.ts";
import {
  getSpecialRateRule,
  getSpecialRateRuleForPeriod,
} from "./special-rate-catalogue.ts";

export type SpecialRateAssessmentStatus =
  | "not_applicable"
  | "invalid"
  | "requires_information"
  | "needs_review";

export interface SpecialRateAssessmentIssue {
  code: string;
  severity: "warning" | "blocking";
  lineId?: string;
  message: string;
}

export interface SpecialRateLineAssessment {
  lineId: string;
  specialRateId?: string;
  provision?: string;
  verificationStatus?: "needs_review";
  status:
    | "invalid"
    | "requires_information"
    | "needs_review";
  issues: SpecialRateAssessmentIssue[];
}

export interface SpecialRateAssessmentResult {
  status: SpecialRateAssessmentStatus;
  periodValid: boolean;
  taxpayerProfileValid: boolean;
  assessedLineCount: number;
  lines: SpecialRateLineAssessment[];
  issues: SpecialRateAssessmentIssue[];
  disclaimer: string;
}

const VALID_ENTITIES = new Set([
  "individual",
  "huf",
  "firm",
  "llp",
  "company",
  "aop",
  "boi",
  "artificial_juridical_person",
  "other",
]);

const VALID_RESIDENTIAL_STATUSES = new Set([
  "resident",
  "resident_not_ordinarily_resident",
  "non_resident",
  "undetermined",
]);

const VALID_REGIMES = new Set([
  "new",
  "old",
  "not_applicable",
  "undetermined",
]);

const DISCLAIMER =
  "This assessment checks structural linkage and input completeness only. " +
  "It does not establish statutory eligibility, applicability, tax rates, " +
  "or tax liability. Catalogue rules remain subject to professional review.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validateTaxpayerProfile(
  taxpayer: unknown
): {
  valid: boolean;
  requiresInformation: boolean;
  issues: SpecialRateAssessmentIssue[];
} {
  const issues: SpecialRateAssessmentIssue[] = [];

  if (!isRecord(taxpayer)) {
    issues.push({
      code: "MISSING_TAXPAYER_PROFILE",
      severity: "blocking",
      message: "A taxpayer profile is required for assessment.",
    });

    return {
      valid: false,
      requiresInformation: true,
      issues,
    };
  }

  let valid = true;
  let requiresInformation = false;

  if (!VALID_ENTITIES.has(String(taxpayer.entity))) {
    valid = false;
    issues.push({
      code: "INVALID_TAXPAYER_ENTITY",
      severity: "blocking",
      message: "Taxpayer entity is missing or invalid.",
    });
  }

  if (
    !VALID_RESIDENTIAL_STATUSES.has(
      String(taxpayer.residentialStatus)
    )
  ) {
    valid = false;
    issues.push({
      code: "INVALID_RESIDENTIAL_STATUS",
      severity: "blocking",
      message: "Residential status is missing or invalid.",
    });
  } else if (taxpayer.residentialStatus === "undetermined") {
    requiresInformation = true;
    issues.push({
      code: "RESIDENTIAL_STATUS_UNDETERMINED",
      severity: "warning",
      message:
        "Residential status is undetermined. Provision-specific " +
        "applicability cannot be assessed.",
    });
  }

  if (!VALID_REGIMES.has(String(taxpayer.taxRegime))) {
    valid = false;
    issues.push({
      code: "INVALID_TAX_REGIME",
      severity: "blocking",
      message: "Tax regime is missing or invalid.",
    });
  } else if (taxpayer.taxRegime === "undetermined") {
    requiresInformation = true;
    issues.push({
      code: "TAX_REGIME_UNDETERMINED",
      severity: "warning",
      message:
        "Tax regime is undetermined. Provision-specific " +
        "applicability cannot be assessed.",
    });
  }

  if (
    taxpayer.ageAtPeriodEnd !== undefined &&
    (
      typeof taxpayer.ageAtPeriodEnd !== "number" ||
      !Number.isFinite(taxpayer.ageAtPeriodEnd) ||
      taxpayer.ageAtPeriodEnd < 0
    )
  ) {
    valid = false;
    issues.push({
      code: "INVALID_TAXPAYER_AGE",
      severity: "blocking",
      message: "Taxpayer age must be a finite non-negative number.",
    });
  }

  return { valid, requiresInformation, issues };
}

function isSpecialRateLine(line: unknown): boolean {
  return (
    isRecord(line) &&
    (
      line.treatment === "special_rate" ||
      line.specialRateId !== undefined ||
      line.head === "special_rate"
    )
  );
}

export function assessSpecialRateIncome(
  periodInput: unknown,
  taxpayerInput: unknown,
  incomeInput: unknown
): SpecialRateAssessmentResult {
  const periodValidation = validateIndiaTaxPeriod(
    periodInput as IndiaTaxPeriod
  );

  const periodValid = periodValidation.valid;

  const emptyResult = (
    status: SpecialRateAssessmentStatus,
    issues: SpecialRateAssessmentIssue[] = []
  ): SpecialRateAssessmentResult => ({
    status,
    periodValid,
    taxpayerProfileValid: false,
    assessedLineCount: 0,
    lines: [],
    issues,
    disclaimer: DISCLAIMER,
  });

  if (!periodValid) {
    return emptyResult("invalid", periodValidation.errors.map((message) => ({
      code: "INVALID_TAX_PERIOD",
      severity: "blocking",
      message,
    })));
  }

  if (!Array.isArray(incomeInput)) {
    return emptyResult("invalid", [{
      code: "INCOME_NOT_ARRAY",
      severity: "blocking",
      message: "Income must be an array.",
    }]);
  }

  const specialLines = incomeInput.filter(isSpecialRateLine);

  if (specialLines.length === 0) {
    return {
      status: "not_applicable",
      periodValid: true,
      taxpayerProfileValid: true,
      assessedLineCount: 0,
      lines: [],
      issues: [],
      disclaimer: DISCLAIMER,
    };
  }

  const profile = validateTaxpayerProfile(taxpayerInput);

  const lineAssessments: SpecialRateLineAssessment[] =
    specialLines.map((rawLine, index) => {
      const line = rawLine as Record<string, unknown>;
      const lineId = isNonEmptyString(line.id)
        ? line.id
        : `line-${index + 1}`;

      const issues: SpecialRateAssessmentIssue[] = [];

      if (line.treatment !== "special_rate") {
        issues.push({
          code: "SPECIAL_RATE_ID_WITHOUT_SPECIAL_TREATMENT",
          severity: "blocking",
          lineId,
          message:
            "A special-rate identifier or special-rate income head " +
            "requires special_rate treatment.",
        });
      }

      if (!isNonEmptyString(line.specialRateId)) {
        issues.push({
          code: "MISSING_SPECIAL_RATE_ID",
          severity: "blocking",
          lineId,
          message:
            "Special-rate income requires a registered special-rate identifier.",
        });
      } else {
        const registeredRule = getSpecialRateRule(line.specialRateId);

        if (!registeredRule) {
          issues.push({
            code: "UNKNOWN_SPECIAL_RATE_ID",
            severity: "blocking",
            lineId,
            message:
              "The special-rate identifier is not registered in the catalogue.",
          });
        } else {
          const periodRule = getSpecialRateRuleForPeriod(
            line.specialRateId,
            periodInput
          );

          if (!periodRule) {
            issues.push({
              code: "SPECIAL_RATE_PERIOD_MISMATCH",
              severity: "blocking",
              lineId,
              message:
                "The special-rate identifier does not match the selected tax period.",
            });
          } else {
            issues.push({
              code: "SPECIAL_RATE_REQUIRES_STATUTORY_REVIEW",
              severity: "warning",
              lineId,
              message:
                "The registered provision is not verified for " +
                "statutory applicability, conditions, or rate treatment.",
            });
          }
        }
      }

      if (!profile.valid) {
        issues.push(...profile.issues.map((issue) => ({
          ...issue,
          lineId,
        })));
      } else if (profile.requiresInformation) {
        issues.push(...profile.issues.map((issue) => ({
          ...issue,
          lineId,
        })));
      }

      const hasBlockingIssue = issues.some(
        (issue) => issue.severity === "blocking"
      );

      const hasInformationIssue = issues.some(
        (issue) =>
          issue.code === "RESIDENTIAL_STATUS_UNDETERMINED" ||
          issue.code === "TAX_REGIME_UNDETERMINED" ||
          issue.code === "MISSING_TAXPAYER_PROFILE"
      );

      const status = hasBlockingIssue
        ? "invalid"
        : hasInformationIssue
          ? "requires_information"
          : "needs_review";

      const matchingRule =
        isNonEmptyString(line.specialRateId)
          ? getSpecialRateRuleForPeriod(
              line.specialRateId,
              periodInput
            )
          : undefined;

      return {
        lineId,
        ...(isNonEmptyString(line.specialRateId)
          ? { specialRateId: line.specialRateId }
          : {}),
        ...(matchingRule
          ? {
              provision: matchingRule.provision,
              verificationStatus: matchingRule.verificationStatus,
            }
          : {}),
        status,
        issues,
      };
    });

  const allIssues = [
    ...profile.issues,
    ...lineAssessments.flatMap((assessment) => assessment.issues),
  ];

  const overallStatus: SpecialRateAssessmentStatus =
    lineAssessments.some((line) => line.status === "invalid")
      ? "invalid"
      : lineAssessments.some(
          (line) => line.status === "requires_information"
        )
        ? "requires_information"
        : "needs_review";

  return {
    status: overallStatus,
    periodValid: true,
    taxpayerProfileValid: profile.valid,
    assessedLineCount: lineAssessments.length,
    lines: lineAssessments,
    issues: allIssues,
    disclaimer: DISCLAIMER,
  };
}