import type { IndiaTaxPeriod } from "./types";

const FIRST_NEW_ACT_TAX_YEAR = 2026;
const LAST_OLD_ACT_ASSESSMENT_YEAR = 2026;

export interface IndiaTaxPeriodValidation {
  valid: boolean;
  errors: string[];
}

function parseYearLabel(value: string): number | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value);

  if (!match) {
    return null;
  }

  const startYear = Number(match[1]);
  const expectedEnd = String((startYear + 1) % 100).padStart(2, "0");

  if (match[2] !== expectedEnd) {
    return null;
  }

  return startYear;
}

export function validateIndiaTaxPeriod(
  period: IndiaTaxPeriod
): IndiaTaxPeriodValidation {
  const errors: string[] = [];

  if (period.kind === "assessment_year") {
    const selectedAct: string = period.act;

    if (selectedAct !== "income_tax_act_1961") {
      errors.push(
        "Assessment-year periods must use the Income-tax Act, 1961."
      );
    }
    const assessmentStart = parseYearLabel(period.assessmentYear);
    const previousStart = parseYearLabel(period.previousYear);

    if (assessmentStart === null) {
      errors.push("Assessment year must use a valid YYYY-YY format.");
    }

    if (previousStart === null) {
      errors.push("Previous year must use a valid YYYY-YY format.");
    }

    if (
      assessmentStart !== null &&
      previousStart !== null &&
      assessmentStart !== previousStart + 1
    ) {
      errors.push(
        "Assessment year must immediately follow the previous year."
      );
    }

    if (
      assessmentStart !== null &&
      assessmentStart > LAST_OLD_ACT_ASSESSMENT_YEAR
    ) {
      errors.push(
        "The Income-tax Act, 1961 must not be selected for assessment years after AY 2026-27."
      );
    }
  } else {
    const selectedAct: string = period.act;

    if (selectedAct !== "income_tax_act_2025") {
      errors.push(
        "Tax-year periods must use the Income-tax Act, 2025."
      );
    }
    const taxYearStart = parseYearLabel(period.taxYear);
    const financialYearStart = parseYearLabel(period.financialYear);

    if (taxYearStart === null) {
      errors.push("Tax year must use a valid YYYY-YY format.");
    }

    if (financialYearStart === null) {
      errors.push("Financial year must use a valid YYYY-YY format.");
    }

    if (
      taxYearStart !== null &&
      financialYearStart !== null &&
      taxYearStart !== financialYearStart
    ) {
      errors.push("Tax year and financial year must match.");
    }

    if (
      taxYearStart !== null &&
      taxYearStart < FIRST_NEW_ACT_TAX_YEAR
    ) {
      errors.push(
        "The Income-tax Act, 2025 must not be selected before TY 2026-27."
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}