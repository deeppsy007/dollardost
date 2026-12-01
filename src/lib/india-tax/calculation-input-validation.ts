import type {
  IndiaTaxPeriod,
  IndiaTaxRuleSet,
  RuleVerificationStatus,
  TaxpayerEntity,
  ResidentialStatus,
  TaxRegime,
} from "./types";

import { validateIndiaTaxPeriod } from "./period.ts";
import { getSpecialRateRuleForPeriod } from "./special-rate-catalogue.ts";
import { validateTaxIncomeLines } from "./income-validation.ts";
import { validateTaxDeductionsAndPayments } from "./deduction-payment-validation.ts";
import {
  getIndiaTaxRuleSet,
  getIndiaTaxRuleSetForPeriod,
  canUseRuleSetForVerifiedCalculation,
} from "./rules.ts";

export interface CalculationInputIssue {
  field: string;
  code: string;
  message: string;
}

export interface IndiaTaxCalculationInputValidationResult {
  valid: boolean;
  canCalculate: boolean;
  requiresInformation: boolean;
  requiresProfessionalReview: boolean;
  errors: {
    inputErrors: CalculationInputIssue[];
    periodErrors: string[];
    taxpayerErrors: CalculationInputIssue[];
    incomeErrors: ReturnType<typeof validateTaxIncomeLines>["errors"];
    deductionErrors: ReturnType<
      typeof validateTaxDeductionsAndPayments
    >["deductionErrors"];
    paymentErrors: ReturnType<
      typeof validateTaxDeductionsAndPayments
    >["paymentErrors"];
    ruleSetErrors: CalculationInputIssue[];
  };
  warnings: CalculationInputIssue[];
  ruleSetVerificationStatus?: RuleVerificationStatus;
}

const VALID_ENTITIES = new Set<TaxpayerEntity>([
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

const VALID_RESIDENTIAL_STATUSES = new Set<ResidentialStatus>([
  "resident",
  "resident_not_ordinarily_resident",
  "non_resident",
  "undetermined",
]);

const VALID_TAX_REGIMES = new Set<TaxRegime>([
  "new",
  "old",
  "not_applicable",
  "undetermined",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isPeriodShape(value: unknown): value is Record<string, unknown> {
  return (
    isRecord(value) &&
    (value.kind === "assessment_year" || value.kind === "tax_year")
  );
}

function addIssue(
  target: CalculationInputIssue[],
  field: string,
  code: string,
  message: string
): void {
  target.push({ field, code, message });
}

export function validateIndiaTaxCalculationInput(
  input: unknown
): IndiaTaxCalculationInputValidationResult {
  const inputErrors: CalculationInputIssue[] = [];
  const periodErrors: string[] = [];
  const taxpayerErrors: CalculationInputIssue[] = [];
  const ruleSetErrors: CalculationInputIssue[] = [];
  const warnings: CalculationInputIssue[] = [];

  const emptyIncome = {
    valid: false,
    errors: [],
  } as ReturnType<typeof validateTaxIncomeLines>;

  const emptyDeductionPayment = {
    valid: false,
    deductionErrors: [],
    paymentErrors: [],
  } as ReturnType<typeof validateTaxDeductionsAndPayments>;

  if (!isRecord(input)) {
    addIssue(
      inputErrors,
      "input",
      "INVALID_CALCULATION_INPUT",
      "Calculation input must be an object."
    );

    return {
      valid: false,
      canCalculate: false,
      requiresInformation: false,
      requiresProfessionalReview: false,
      errors: {
        inputErrors,
        periodErrors,
        taxpayerErrors,
        incomeErrors: emptyIncome.errors,
        deductionErrors: emptyDeductionPayment.deductionErrors,
        paymentErrors: emptyDeductionPayment.paymentErrors,
        ruleSetErrors,
      },
      warnings,
    };
  }

  let periodIsValid = false;
  let period: IndiaTaxPeriod | undefined;

  if (!isPeriodShape(input.period)) {
    periodErrors.push(
      "Tax period must be a valid assessment-year or tax-year object."
    );
  } else {
    period = input.period as unknown as IndiaTaxPeriod;

    const periodValidation = validateIndiaTaxPeriod(period);
    periodErrors.push(...periodValidation.errors);
    periodIsValid = periodValidation.valid;
  }

  const incomeValidation = validateTaxIncomeLines(
    input.income,
    input.period
  );

  const deductionPaymentValidation =
    validateTaxDeductionsAndPayments(
      input.deductions,
      input.payments
    );

  const taxpayer = input.taxpayer;
  let requiresInformation = false;
  let requiresProfessionalReview = false;

  if (!isRecord(taxpayer)) {
    addIssue(
      taxpayerErrors,
      "taxpayer",
      "INVALID_TAXPAYER_PROFILE",
      "Taxpayer profile must be an object."
    );
  } else {
    if (!VALID_ENTITIES.has(taxpayer.entity as TaxpayerEntity)) {
      addIssue(
        taxpayerErrors,
        "taxpayer.entity",
        "INVALID_TAXPAYER_ENTITY",
        "Taxpayer entity is not supported."
      );
    }

    if (
      !VALID_RESIDENTIAL_STATUSES.has(
        taxpayer.residentialStatus as ResidentialStatus
      )
    ) {
      addIssue(
        taxpayerErrors,
        "taxpayer.residentialStatus",
        "INVALID_RESIDENTIAL_STATUS",
        "Residential status is not supported."
      );
    } else if (taxpayer.residentialStatus === "undetermined") {
      requiresInformation = true;
      addIssue(
        warnings,
        "taxpayer.residentialStatus",
        "RESIDENTIAL_STATUS_UNDETERMINED",
        "Residential status must be established before a tax calculation."
      );
    }

    if (!VALID_TAX_REGIMES.has(taxpayer.taxRegime as TaxRegime)) {
      addIssue(
        taxpayerErrors,
        "taxpayer.taxRegime",
        "INVALID_TAX_REGIME",
        "Tax regime is not supported."
      );
    } else if (taxpayer.taxRegime === "undetermined") {
      requiresInformation = true;
      addIssue(
        warnings,
        "taxpayer.taxRegime",
        "TAX_REGIME_UNDETERMINED",
        "Tax regime must be selected or established before a tax calculation."
      );
    }

    if (
      taxpayer.ageAtPeriodEnd !== undefined &&
      (
        typeof taxpayer.ageAtPeriodEnd !== "number" ||
        !Number.isFinite(taxpayer.ageAtPeriodEnd) ||
        !Number.isInteger(taxpayer.ageAtPeriodEnd) ||
        taxpayer.ageAtPeriodEnd < 0
      )
    ) {
      addIssue(
        taxpayerErrors,
        "taxpayer.ageAtPeriodEnd",
        "INVALID_TAXPAYER_AGE",
        "Age at period end must be a finite, non-negative whole number."
      );
    }
  }

  let ruleSetVerificationStatus: RuleVerificationStatus | undefined;

  if (typeof input.ruleSetId !== "string" || !input.ruleSetId.trim()) {
    addIssue(
      ruleSetErrors,
      "ruleSetId",
      "INVALID_RULE_SET_ID",
      "A non-empty rule set ID must be supplied."
    );
  } else if (!periodIsValid || !period) {
    addIssue(
      ruleSetErrors,
      "ruleSetId",
      "RULE_SET_CANNOT_BE_CHECKED",
      "The rule set cannot be matched until the tax period is valid."
    );
  } else {
    const selectedRuleSet = getIndiaTaxRuleSet(input.ruleSetId);
    const canonicalRuleSet = getIndiaTaxRuleSetForPeriod(period);

    if (!selectedRuleSet) {
      addIssue(
        ruleSetErrors,
        "ruleSetId",
        "UNKNOWN_RULE_SET",
        "The selected tax rule set is not registered."
      );
    } else if (
      !canonicalRuleSet ||
      canonicalRuleSet.id !== selectedRuleSet.id
    ) {
      addIssue(
        ruleSetErrors,
        "ruleSetId",
        "RULE_SET_PERIOD_MISMATCH",
        "The selected rule set is not the registered rule set for this tax period."
      );
    } else {
      ruleSetVerificationStatus = selectedRuleSet.verificationStatus;

      if (
        !canUseRuleSetForVerifiedCalculation(
          selectedRuleSet.verificationStatus
        )
      ) {
        requiresProfessionalReview = true;
        addIssue(
          warnings,
          "ruleSetId",
          "RULE_SET_NOT_VERIFIED",
          "This rule set has not been approved for verified tax calculations. Calculation is blocked pending legal and rule verification."
        );
      }
    }
  }

  if (
    incomeValidation.errors.some(
      (issue) => issue.code === "INVALID_TAX_PERIOD"
    )
  ) {
    // The period errors are already reported separately.
  }

  if (
    isRecord(input.income) === false &&
    Array.isArray(input.income)
  ) {
    // No additional action; the income validator owns array validation.
  }

  if (
    Array.isArray(input.income) &&
    input.income.some(
      (line) =>
        isRecord(line) &&
        line.treatment === "requires_review"
    )
  ) {
    requiresProfessionalReview = true;
    addIssue(
      warnings,
      "income",
      "INCOME_TREATMENT_REQUIRES_REVIEW",
      "At least one income line is explicitly marked as requiring review."
    );
  }

  if (periodIsValid && period && Array.isArray(input.income)) {
    const hasUnverifiedSpecialRate = input.income.some((line) => {
      if (
        !isRecord(line) ||
        line.treatment !== "special_rate" ||
        typeof line.specialRateId !== "string"
      ) {
        return false;
      }

      const rule = getSpecialRateRuleForPeriod(
        line.specialRateId,
        period
      );

      return rule?.verificationStatus === "needs_review";
    });

    if (hasUnverifiedSpecialRate) {
      requiresProfessionalReview = true;
      addIssue(
        warnings,
        "income",
        "SPECIAL_RATE_RULE_NOT_VERIFIED",
        "At least one selected special-rate provision is registered but has not been legally verified. Professional review is required before calculation."
      );
    }
  }
  if (
    Array.isArray(input.deductions) &&
    input.deductions.some(
      (deduction) =>
        isRecord(deduction) &&
        deduction.userConfirmed === false
    )
  ) {
    requiresInformation = true;
    addIssue(
      warnings,
      "deductions",
      "DEDUCTIONS_NOT_CONFIRMED",
      "One or more deduction entries have not been confirmed by the user."
    );
  }

  const valid =
    inputErrors.length === 0 &&
    periodErrors.length === 0 &&
    taxpayerErrors.length === 0 &&
    incomeValidation.valid &&
    deductionPaymentValidation.valid &&
    ruleSetErrors.length === 0;

  const canCalculate =
    valid &&
    !requiresInformation &&
    !requiresProfessionalReview &&
    ruleSetVerificationStatus !== undefined &&
    canUseRuleSetForVerifiedCalculation(ruleSetVerificationStatus);

  return {
    valid,
    canCalculate,
    requiresInformation,
    requiresProfessionalReview,
    errors: {
      inputErrors,
      periodErrors,
      taxpayerErrors,
      incomeErrors: incomeValidation.errors,
      deductionErrors: deductionPaymentValidation.deductionErrors,
      paymentErrors: deductionPaymentValidation.paymentErrors,
      ruleSetErrors,
    },
    warnings,
    ...(ruleSetVerificationStatus
      ? { ruleSetVerificationStatus }
      : {}),
  };
}