import type {
  IndiaTaxPeriod,
} from "./types";

import { validateIndiaTaxPeriod } from "./period.ts";
import { getSpecialRateRule, getSpecialRateRuleForPeriod } from "./special-rate-catalogue.ts";

export interface TaxIncomeValidationIssue {
  index: number;
  lineId?: string;
  code: string;
  message: string;
}

export interface TaxIncomeValidationResult {
  valid: boolean;
  errors: TaxIncomeValidationIssue[];
}

const VALID_HEADS = new Set([
  "salary",
  "house_property",
  "business_profession",
  "capital_gains",
  "other_sources",
  "agricultural",
  "special_rate",
]);

const VALID_TREATMENTS = new Set([
  "normal_rates",
  "special_rate",
  "exempt",
  "requires_review",
]);

const VALID_BUSINESS_METHODS = new Set([
  "actual_accounts",
  "presumptive",
]);

const VALID_PRESUMPTIVE_SCHEMES = new Set([
  "old_44ad",
  "old_44ada",
  "old_44ae",
  "new_section_58_business",
  "new_section_58_profession",
  "new_section_58_goods_carriage",
]);

const OLD_ACT_SCHEMES = new Set([
  "old_44ad",
  "old_44ada",
  "old_44ae",
]);

const NEW_ACT_SCHEMES = new Set([
  "new_section_58_business",
  "new_section_58_profession",
  "new_section_58_goods_carriage",
]);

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

function isValidAmount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  );
}

export function validateTaxIncomeLines(
  income: unknown,
  period: unknown
): TaxIncomeValidationResult {
  const errors: TaxIncomeValidationIssue[] = [];

  const addError = (
    index: number,
    code: string,
    message: string,
    lineId?: string
  ) => {
    errors.push({
      index,
      ...(lineId ? { lineId } : {}),
      code,
      message,
    });
  };

  if (
    !isRecord(period) ||
    (period.kind !== "assessment_year" && period.kind !== "tax_year")
  ) {
    addError(
      -1,
      "INVALID_TAX_PERIOD",
      "Tax period must be a valid assessment-year or tax-year object."
    );

    return { valid: false, errors };
  }

  const validPeriod = period as unknown as IndiaTaxPeriod;
  const periodValidation = validateIndiaTaxPeriod(validPeriod);

  if (!periodValidation.valid) {
    for (const message of periodValidation.errors) {
      addError(-1, "INVALID_TAX_PERIOD", message);
    }

    return { valid: false, errors };
  }

  if (!Array.isArray(income)) {
    addError(-1, "INCOME_NOT_ARRAY", "Income must be an array.");
    return { valid: false, errors };
  }

  const seenIds = new Set<string>();

  for (let index = 0; index < income.length; index += 1) {
    if (!Object.prototype.hasOwnProperty.call(income, index)) {
      addError(
        index,
        "MISSING_INCOME_LINE",
        "Income array must not contain empty slots."
      );
      continue;
    }

    const candidate: unknown = income[index];

    if (!isRecord(candidate)) {
      addError(
        index,
        "INVALID_INCOME_LINE",
        "Each income entry must be an object."
      );
      continue;
    }

    const lineId = isNonEmptyString(candidate.id)
      ? candidate.id.trim()
      : undefined;

    if (!lineId) {
      addError(
        index,
        "INVALID_INCOME_ID",
        "Income line ID must be a non-empty string."
      );
    } else if (seenIds.has(lineId)) {
      addError(
        index,
        "DUPLICATE_INCOME_ID",
        "Income line IDs must be unique.",
        lineId
      );
    } else {
      seenIds.add(lineId);
    }

    if (!isNonEmptyString(candidate.description)) {
      addError(
        index,
        "INVALID_DESCRIPTION",
        "Income description must be a non-empty string.",
        lineId
      );
    }

    if (!VALID_HEADS.has(String(candidate.head))) {
      addError(
        index,
        "INVALID_INCOME_HEAD",
        "Income head is not supported.",
        lineId
      );
    }

    if (!isValidAmount(candidate.grossAmountRupees)) {
      addError(
        index,
        "INVALID_GROSS_AMOUNT",
        "Gross income must be a finite, non-negative INR amount.",
        lineId
      );
    }

    if (
      candidate.allowableExpensesRupees !== undefined &&
      !isValidAmount(candidate.allowableExpensesRupees)
    ) {
      addError(
        index,
        "INVALID_ALLOWABLE_EXPENSES",
        "Allowable expenses must be a finite, non-negative INR amount.",
        lineId
      );
    }

    if (!VALID_TREATMENTS.has(String(candidate.treatment))) {
      addError(
        index,
        "INVALID_TREATMENT",
        "Income treatment is not supported.",
        lineId
      );
    }

    if (
      candidate.treatment === "special_rate"
    ) {
      if (!isNonEmptyString(candidate.specialRateId)) {
        addError(
          index,
          "MISSING_SPECIAL_RATE_ID",
          "Special-rate treatment requires a special-rate identifier.",
          lineId
        );
      } else {
        const registeredRule = getSpecialRateRule(candidate.specialRateId);

        if (!registeredRule) {
          addError(
            index,
            "UNKNOWN_SPECIAL_RATE_ID",
            "The special-rate identifier is not registered in the statutory catalogue.",
            lineId
          );
        } else if (!getSpecialRateRuleForPeriod(candidate.specialRateId, period)) {
          addError(
            index,
            "SPECIAL_RATE_PERIOD_MISMATCH",
            "The special-rate identifier does not belong to the selected tax period.",
            lineId
          );
        }
      }
    }

    if (
      candidate.treatment !== "special_rate" &&
      candidate.specialRateId !== undefined
    ) {
      addError(
        index,
        "UNEXPECTED_SPECIAL_RATE_ID",
        "A special-rate identifier is only allowed with special-rate treatment.",
        lineId
      );
    }

    const hasBusinessMethod =
      candidate.businessMethod !== undefined;

    const hasPresumptiveScheme =
      candidate.presumptiveScheme !== undefined;

    if (candidate.head !== "business_profession") {
      if (hasBusinessMethod || hasPresumptiveScheme) {
        addError(
          index,
          "BUSINESS_FIELDS_ON_NON_BUSINESS_INCOME",
          "Business method and presumptive scheme can only be used for business or professional income.",
          lineId
        );
      }

      if (candidate.allowableExpensesRupees !== undefined) {
        addError(
          index,
          "EXPENSES_ON_NON_BUSINESS_INCOME",
          "This field is reserved for actual business or professional expenses.",
          lineId
        );
      }
    }

    if (hasBusinessMethod && !VALID_BUSINESS_METHODS.has(
      String(candidate.businessMethod)
    )) {
      addError(
        index,
        "INVALID_BUSINESS_METHOD",
        "Business income method is not supported.",
        lineId
      );
    }

    if (hasPresumptiveScheme && !VALID_PRESUMPTIVE_SCHEMES.has(
      String(candidate.presumptiveScheme)
    )) {
      addError(
        index,
        "INVALID_PRESUMPTIVE_SCHEME",
        "Presumptive scheme is not supported.",
        lineId
      );
    }

    if (
      candidate.businessMethod === "actual_accounts" &&
      hasPresumptiveScheme
    ) {
      addError(
        index,
        "SCHEME_WITH_ACTUAL_ACCOUNTS",
        "Actual-accounting income must not specify a presumptive scheme.",
        lineId
      );
    }

    if (
      candidate.businessMethod === "presumptive" &&
      !hasPresumptiveScheme
    ) {
      addError(
        index,
        "MISSING_PRESUMPTIVE_SCHEME",
        "Presumptive income requires an explicitly selected scheme.",
        lineId
      );
    }

    if (
      hasPresumptiveScheme &&
      candidate.businessMethod !== "presumptive"
    ) {
      addError(
        index,
        "SCHEME_WITHOUT_PRESUMPTIVE_METHOD",
        "A presumptive scheme requires the presumptive business method.",
        lineId
      );
    }

    if (
      candidate.businessMethod === "presumptive" &&
      isValidAmount(candidate.allowableExpensesRupees) &&
      candidate.allowableExpensesRupees > 0
    ) {
      addError(
        index,
        "EXPENSES_ON_PRESUMPTIVE_INCOME",
        "Actual expenses must not be deducted again from presumptive income.",
        lineId
      );
    }

    if (hasPresumptiveScheme) {
      const scheme = candidate.presumptiveScheme;

      const oldActScheme =
        typeof scheme === "string" && OLD_ACT_SCHEMES.has(scheme);

      const newActScheme =
        typeof scheme === "string" && NEW_ACT_SCHEMES.has(scheme);

      if (
        oldActScheme &&
        validPeriod.kind !== "assessment_year"
      ) {
        addError(
          index,
          "OLD_SCHEME_IN_NEW_ACT_PERIOD",
          "A 1961 Act presumptive scheme cannot be selected for a tax-year period.",
          lineId
        );
      }

      if (
        newActScheme &&
        validPeriod.kind !== "tax_year"
      ) {
        addError(
          index,
          "NEW_SCHEME_IN_OLD_ACT_PERIOD",
          "A 2025 Act presumptive scheme cannot be selected for an assessment-year period.",
          lineId
        );
      }
    }

    if (
      candidate.creatorStackSourceId !== undefined &&
      !isNonEmptyString(candidate.creatorStackSourceId)
    ) {
      addError(
        index,
        "INVALID_CREATOR_STACK_SOURCE_ID",
        "Creator Stack source ID must be a non-empty string when supplied.",
        lineId
      );
    }

    if (
      candidate.note !== undefined &&
      typeof candidate.note !== "string"
    ) {
      addError(
        index,
        "INVALID_NOTE",
        "Income line note must be a string when supplied.",
        lineId
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}