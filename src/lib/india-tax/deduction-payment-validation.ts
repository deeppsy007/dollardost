export interface TaxDeductionValidationIssue {
  index: number;
  deductionId?: string;
  field?: string;
  code: string;
  message: string;
}

export interface TaxPaymentValidationIssue {
  field: string;
  code: string;
  message: string;
}

export interface TaxDeductionPaymentValidationResult {
  valid: boolean;
  deductionErrors: TaxDeductionValidationIssue[];
  paymentErrors: TaxPaymentValidationIssue[];
}

const PAYMENT_FIELDS = [
  "tdsRupees",
  "tcsRupees",
  "advanceTaxRupees",
  "selfAssessmentTaxRupees",
] as const;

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

export function validateTaxDeductionsAndPayments(
  deductions: unknown,
  payments: unknown
): TaxDeductionPaymentValidationResult {
  const deductionErrors: TaxDeductionValidationIssue[] = [];
  const paymentErrors: TaxPaymentValidationIssue[] = [];

  const addDeductionError = (
    index: number,
    code: string,
    message: string,
    deductionId?: string,
    field?: string
  ) => {
    deductionErrors.push({
      index,
      ...(deductionId ? { deductionId } : {}),
      ...(field ? { field } : {}),
      code,
      message,
    });
  };

  if (!Array.isArray(deductions)) {
    addDeductionError(
      -1,
      "DEDUCTIONS_NOT_ARRAY",
      "Deductions must be an array."
    );
  } else {
    const seenIds = new Set<string>();

    for (let index = 0; index < deductions.length; index += 1) {
      if (!Object.prototype.hasOwnProperty.call(deductions, index)) {
        addDeductionError(
          index,
          "MISSING_DEDUCTION_ENTRY",
          "Deduction array must not contain empty slots."
        );
        continue;
      }

      const candidate: unknown = deductions[index];

      if (!isRecord(candidate)) {
        addDeductionError(
          index,
          "INVALID_DEDUCTION_ENTRY",
          "Each deduction entry must be an object."
        );
        continue;
      }

      const deductionId = isNonEmptyString(candidate.id)
        ? candidate.id.trim()
        : undefined;

      if (!deductionId) {
        addDeductionError(
          index,
          "INVALID_DEDUCTION_ID",
          "Deduction ID must be a non-empty string.",
          undefined,
          "id"
        );
      } else if (seenIds.has(deductionId)) {
        addDeductionError(
          index,
          "DUPLICATE_DEDUCTION_ID",
          "Deduction IDs must be unique.",
          deductionId,
          "id"
        );
      } else {
        seenIds.add(deductionId);
      }

      if (!isNonEmptyString(candidate.provision)) {
        addDeductionError(
          index,
          "INVALID_DEDUCTION_PROVISION",
          "Deduction provision must be a non-empty string.",
          deductionId,
          "provision"
        );
      }

      if (!isNonEmptyString(candidate.description)) {
        addDeductionError(
          index,
          "INVALID_DEDUCTION_DESCRIPTION",
          "Deduction description must be a non-empty string.",
          deductionId,
          "description"
        );
      }

      if (!isValidAmount(candidate.amountRupees)) {
        addDeductionError(
          index,
          "INVALID_DEDUCTION_AMOUNT",
          "Deduction amount must be a finite, non-negative number in INR.",
          deductionId,
          "amountRupees"
        );
      }

      if (typeof candidate.userConfirmed !== "boolean") {
        addDeductionError(
          index,
          "INVALID_DEDUCTION_CONFIRMATION",
          "Deduction userConfirmed value must be a boolean.",
          deductionId,
          "userConfirmed"
        );
      }

      if (
        Object.prototype.hasOwnProperty.call(candidate, "note") &&
        typeof candidate.note !== "string"
      ) {
        addDeductionError(
          index,
          "INVALID_DEDUCTION_NOTE",
          "Deduction note must be a string when supplied.",
          deductionId,
          "note"
        );
      }
    }
  }

  if (!isRecord(payments)) {
    paymentErrors.push({
      field: "payments",
      code: "INVALID_PAYMENT_CREDITS",
      message: "Tax payment credits must be an object.",
    });
  } else {
    for (const field of PAYMENT_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(payments, field)) {
        paymentErrors.push({
          field,
          code: "MISSING_PAYMENT_AMOUNT",
          message: `${field} must be supplied, including when its value is zero.`,
        });
        continue;
      }

      if (!isValidAmount(payments[field])) {
        paymentErrors.push({
          field,
          code: "INVALID_PAYMENT_AMOUNT",
          message: `${field} must be a finite, non-negative number in INR.`,
        });
      }
    }
  }

  return {
    valid: deductionErrors.length === 0 && paymentErrors.length === 0,
    deductionErrors,
    paymentErrors,
  };
}