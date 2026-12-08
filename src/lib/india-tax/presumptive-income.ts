import type {
  IndiaTaxPeriod,
  PresumptiveScheme,
  RuleVerificationStatus,
  TaxRuleSource,
} from "./types.ts";

import {
  checkPresumptiveEligibility,
} from "./presumptive-eligibility.ts";

export type PresumptiveIncomeCalculationStatus =
  | "calculated"
  | "ineligible"
  | "requires_information"
  | "requires_review";

export type PresumptiveIncomeCalculationMethod =
  | "percentage_of_receipts"
  | "vehicle_month"
  | "profession_percentage_or_actual_higher";

export interface PresumptivePercentageRule {
  method: "percentage_of_receipts";

  // Applied to all receipts if cashLikeRatePercent is omitted.
  ratePercent: number;

  // Optional separate rate for statutory cash-like receipts.
  cashLikeRatePercent?: number;
}

export interface PresumptiveVehicleRate {
  vehicleCategory: string;
  rupeesPerVehicleMonth: number;
}

export interface PresumptiveVehicleMonthRule {
  method: "vehicle_month";
  vehicleRates: PresumptiveVehicleRate[];
}

export interface PresumptiveProfessionActualHigherRule {
  method: "profession_percentage_or_actual_higher";
  ratePercent: number;
}

export type PresumptiveIncomeRateRule =
  | PresumptivePercentageRule
  | PresumptiveVehicleMonthRule
  | PresumptiveProfessionActualHigherRule;

export interface PresumptiveVehicleMonthInput {
  vehicleCategory: string;
  vehicleCount: number;
  monthsOwnedOrOperated: number;
}

export interface PresumptiveIncomeEngineInput {
  eligibilityInput: unknown;

  rateRule: {
    id: string;
    scheme: PresumptiveScheme;
    period: IndiaTaxPeriod;
    verificationStatus: RuleVerificationStatus;
    source: TaxRuleSource;
    calculation: PresumptiveIncomeRateRule;
    notes?: string[];
  };

  // Optional reporting input; it is not used as a substitute
  // for the eligibility check's explicitly supplied receipts.
  grossReceiptsRupees?: number;
  actualProfitRupees?: number;
  vehicleMonthInputs?: PresumptiveVehicleMonthInput[];
}

export interface PresumptiveIncomeCalculationResult {
  status: PresumptiveIncomeCalculationStatus;
  calculationPerformed: boolean;

  scheme: PresumptiveScheme | "unknown";
  period?: IndiaTaxPeriod;

  eligibilityStatus:
    | "eligible"
    | "ineligible"
    | "requires_review";

  eligibilityReasons: string[];

  grossReceiptsRupees: number | null;
  cashLikeReceiptsRupees: number | null;

  calculationMethod:
    | PresumptiveIncomeCalculationMethod
    | null;

  appliedRatePercent: number | null;
  presumptiveIncomeRupees: number | null;

  // Intentionally not calculated by this module.
  taxableIncomeRupees: null;
  taxLiabilityRupees: null;

  rateRuleId?: string;
  rateVerificationStatus?: RuleVerificationStatus;
  source?: TaxRuleSource;

  formula?: string;
  breakdown?: Array<{
    label: string;
    amountRupees: number;
  }>;

  issues: string[];
  notes: string[];
}

const VALID_VERIFICATION_STATUSES = new Set([
  "verified",
  "needs_review",
  "unverified",
  "superseded",
]);

const GOODS_CARRIAGE_SCHEMES = new Set([
  "old_44ae",
  "new_section_58_goods_carriage",
]);

const PROFESSIONAL_PRESUMPTIVE_SCHEMES = new Set([
  "old_44ada",
  "new_section_58_profession",
]);

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isValidAmount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function isValidPercent(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function isValidSource(value: unknown): value is TaxRuleSource {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    typeof value.authority === "string" &&
    value.authority.trim().length > 0 &&
    typeof value.url === "string" &&
    value.url.trim().length > 0 &&
    typeof value.checkedOn === "string" &&
    value.checkedOn.trim().length > 0
  );
}

function samePeriod(
  a: unknown,
  b: unknown
): boolean {
  if (!isRecord(a) || !isRecord(b)) {
    return false;
  }

  if (a.kind !== b.kind || a.act !== b.act) {
    return false;
  }

  if (a.kind === "assessment_year") {
    return (
      b.kind === "assessment_year" &&
      a.assessmentYear === b.assessmentYear &&
      a.previousYear === b.previousYear
    );
  }

  if (a.kind === "tax_year") {
    return (
      b.kind === "tax_year" &&
      a.taxYear === b.taxYear &&
      a.financialYear === b.financialYear
    );
  }

  return false;
}

function roundRupees(value: number): number {
  return Math.round(value);
}

function createResult(
  overrides: Partial<PresumptiveIncomeCalculationResult> = {}
): PresumptiveIncomeCalculationResult {
  return {
    status: "requires_information",
    calculationPerformed: false,

    scheme: "unknown",
    eligibilityStatus: "requires_review",
    eligibilityReasons: [],

    grossReceiptsRupees: null,
    cashLikeReceiptsRupees: null,

    calculationMethod: null,
    appliedRatePercent: null,
    presumptiveIncomeRupees: null,

    taxableIncomeRupees: null,
    taxLiabilityRupees: null,

    issues: [],
    notes: [
      "This module calculates presumptive income only.",
      "Taxable income and final tax liability are not calculated.",
    ],

    ...overrides,
  };
}

function fail(
  status: PresumptiveIncomeCalculationStatus,
  issue: string,
  overrides: Partial<PresumptiveIncomeCalculationResult> = {}
): PresumptiveIncomeCalculationResult {
  return createResult({
    status,
    issues: [issue],
    ...overrides,
  });
}

export function calculatePresumptiveIncome(
  input: unknown
): PresumptiveIncomeCalculationResult {
  if (!isRecord(input)) {
    return fail(
      "requires_information",
      "Calculation input must be an object."
    );
  }

  const eligibilityInput = input.eligibilityInput;

  const eligibility =
    checkPresumptiveEligibility(eligibilityInput);

  const eligibilityInputRecord =
    isRecord(eligibilityInput)
      ? eligibilityInput
      : null;

  const period =
    eligibilityInputRecord &&
    isRecord(eligibilityInputRecord.period)
      ? eligibilityInputRecord.period as unknown as IndiaTaxPeriod
      : undefined;

  const grossReceipts =
    eligibilityInputRecord &&
    isValidAmount(eligibilityInputRecord.grossReceiptsRupees)
      ? eligibilityInputRecord.grossReceiptsRupees
      : null;

  const cashLikeReceipts =
    eligibilityInputRecord &&
    isValidAmount(eligibilityInputRecord.cashLikeReceiptsRupees)
      ? eligibilityInputRecord.cashLikeReceiptsRupees
      : null;

  const common = {
    scheme: eligibility.scheme,
    ...(period ? { period } : {}),
    eligibilityStatus: eligibility.status,
    eligibilityReasons: eligibility.reasons,
    grossReceiptsRupees: grossReceipts,
    cashLikeReceiptsRupees: cashLikeReceipts,
  };

  if (eligibility.status === "ineligible") {
    return fail(
      "ineligible",
      "Presumptive-income calculation is blocked because eligibility failed.",
      common
    );
  }

  if (eligibility.status !== "eligible") {
    return fail(
      "requires_review",
      "Eligibility must be confirmed before presumptive income can be calculated.",
      common
    );
  }

  if (!isRecord(input.rateRule)) {
    if (PROFESSIONAL_PRESUMPTIVE_SCHEMES.has(eligibility.scheme)) {
      return fail(
        "requires_review",
        "Eligibility passed, but no registered verified statutory rate rule is available for this professional presumptive scheme and tax period. No presumptive-income amount was calculated.",
        common
      );
    }

    return fail(
      "requires_information",
      "A rate rule must be explicitly supplied.",
      common
    );
  }

  const rateRule = input.rateRule;

  if (
    typeof rateRule.id !== "string" ||
    rateRule.id.trim().length === 0
  ) {
    return fail(
      "requires_information",
      "A non-empty rate-rule identifier is required.",
      common
    );
  }

  if (rateRule.scheme !== eligibility.scheme) {
    return fail(
      "requires_review",
      "The rate rule scheme does not match the eligibility scheme.",
      common
    );
  }

  if (!samePeriod(rateRule.period, period)) {
    return fail(
      "requires_review",
      "The rate rule period does not match the selected tax period.",
      common
    );
  }

  if (
    typeof rateRule.verificationStatus !== "string" ||
    !VALID_VERIFICATION_STATUSES.has(
      rateRule.verificationStatus
    )
  ) {
    return fail(
      "requires_information",
      "The rate-rule verification status is invalid or missing.",
      common
    );
  }

  if (rateRule.verificationStatus !== "verified") {
    return fail(
      "requires_review",
      "The presumptive rate rule is not verified. No calculation was performed.",
      {
        ...common,
        rateRuleId: rateRule.id,
        rateVerificationStatus:
          rateRule.verificationStatus as RuleVerificationStatus,
      }
    );
  }

  if (!isValidSource(rateRule.source)) {
    return fail(
      "requires_information",
      "Verified rate rules must include complete source metadata.",
      {
        ...common,
        rateRuleId: rateRule.id,
        rateVerificationStatus: "verified",
      }
    );
  }

  const ruleBase = {
    ...common,
    rateRuleId: rateRule.id,
    rateVerificationStatus:
      rateRule.verificationStatus as RuleVerificationStatus,
    source: rateRule.source,
    notes: [
      "The caller supplied this rule as verified; this engine does not independently verify legal sources.",
      "Taxable income and final tax liability are not calculated.",
      ...(Array.isArray(rateRule.notes)
        ? rateRule.notes.filter(
            (note): note is string =>
              typeof note === "string"
          )
        : []),
    ],
  };

  const calculation = rateRule.calculation;

  if (!isRecord(calculation)) {
    return fail(
      "requires_information",
      "A supported calculation rule must be supplied.",
      ruleBase
    );
  }

  const goodsCarriageScheme =
    GOODS_CARRIAGE_SCHEMES.has(eligibility.scheme);

  if (goodsCarriageScheme) {
    if (calculation.method !== "vehicle_month") {
      return fail(
        "requires_review",
        "Goods-carriage schemes require a vehicle-month rate rule.",
        ruleBase
      );
    }

    return calculateVehicleMonthIncome(
      input,
      calculation,
      ruleBase
    );
  }

  if (calculation.method === "profession_percentage_or_actual_higher") {
    if (!PROFESSIONAL_PRESUMPTIVE_SCHEMES.has(eligibility.scheme)) {
      return fail(
        "requires_review",
        "The professional presumptive method is not supported for this scheme.",
        ruleBase
      );
    }

    return calculateProfessionalActualHigherIncome(
      input,
      eligibilityInputRecord,
      calculation,
      ruleBase
    );
  }

  if (calculation.method !== "percentage_of_receipts") {
    return fail(
      "requires_review",
      "This scheme requires a percentage-of-receipts calculation rule.",
      ruleBase
    );
  }

  return calculatePercentageIncome(
    eligibilityInputRecord,
    calculation,
    ruleBase
  );
}

function calculateProfessionalActualHigherIncome(
  input: Record<string, unknown>,
  eligibilityInput: Record<string, unknown> | null,
  calculation: Record<string, unknown>,
  ruleBase: Partial<PresumptiveIncomeCalculationResult>
): PresumptiveIncomeCalculationResult {
  const grossReceipts =
    eligibilityInput &&
    isValidAmount(eligibilityInput.grossReceiptsRupees)
      ? eligibilityInput.grossReceiptsRupees
      : null;

  if (grossReceipts === null || grossReceipts <= 0) {
    return fail(
      "requires_information",
      "Valid positive gross professional receipts are required.",
      ruleBase
    );
  }

  if (!isValidAmount(input.actualProfitRupees)) {
    return fail(
      "requires_information",
      "Enter actual professional profit claimed to calculate the higher-of amount.",
      ruleBase
    );
  }

  if (input.actualProfitRupees > grossReceipts) {
    return fail(
      "requires_information",
      "Actual professional profit cannot exceed the supplied gross professional receipts.",
      ruleBase
    );
  }

  if (calculation.ratePercent !== 50) {
    return fail(
      "requires_review",
      "The professional presumptive calculation requires the verified statutory 50% rate.",
      ruleBase
    );
  }

  const presumptiveFloor = roundRupees(grossReceipts * 0.5);
  const actualProfit = roundRupees(input.actualProfitRupees);
  const presumptiveIncome = Math.max(presumptiveFloor, actualProfit);
  const actualProfitBelowFloor = actualProfit < presumptiveFloor;

  return createResult({
    ...ruleBase,
    status: "calculated",
    calculationPerformed: true,
    calculationMethod: "profession_percentage_or_actual_higher",
    appliedRatePercent: 50,
    presumptiveIncomeRupees: presumptiveIncome,
    formula:
      "Higher of (gross professional receipts × 50%) and actual professional profit claimed",
    breakdown: [
      {
        label: "Gross professional receipts",
        amountRupees: roundRupees(grossReceipts),
      },
      {
        label: "50% presumptive floor",
        amountRupees: presumptiveFloor,
      },
      {
        label: "Actual professional profit claimed",
        amountRupees: actualProfit,
      },
      {
        label: "Presumptive income (higher amount)",
        amountRupees: presumptiveIncome,
      },
    ],
    issues: actualProfitBelowFloor
      ? [
          "Actual profit claimed is below the 50% presumptive floor. Books-of-account and audit implications are not assessed by this calculation."
        ]
      : [],
    notes: [
      ...(ruleBase.notes ?? []),
      "Cash-receipt information is used for the applicable eligibility threshold, not to split professional receipts into different presumptive rates.",
      "Where actual profit is below the presumptive floor, any books-of-account or audit obligation requires a separate assessment using the taxpayer's complete facts and total income.",
      "This result does not calculate taxable income or final tax liability.",
    ],
  });
}
function calculatePercentageIncome(
  eligibilityInput: Record<string, unknown> | null,
  calculation: Record<string, unknown>,
  ruleBase: Partial<PresumptiveIncomeCalculationResult>
): PresumptiveIncomeCalculationResult {
  const gross = eligibilityInput?.grossReceiptsRupees;
  const cash = eligibilityInput?.cashLikeReceiptsRupees;

  if (!isValidAmount(gross)) {
    return fail(
      "requires_information",
      "Explicit gross receipts are required for calculation.",
      ruleBase
    );
  }

  if (!isValidPercent(calculation.ratePercent)) {
    return fail(
      "requires_information",
      "A valid verified percentage rate between 0 and 100 is required.",
      ruleBase
    );
  }

  const rate = calculation.ratePercent;

  let presumptiveIncome: number;
  let breakdown: Array<{
    label: string;
    amountRupees: number;
  }>;

  let formula: string;

  if (calculation.cashLikeRatePercent !== undefined) {
    if (!isValidPercent(calculation.cashLikeRatePercent)) {
      return fail(
        "requires_information",
        "Cash-like receipt rate must be between 0 and 100.",
        ruleBase
      );
    }

    if (!isValidAmount(cash)) {
      return fail(
        "requires_information",
        "Cash-like receipts are required when separate cash and non-cash rates are supplied.",
        ruleBase
      );
    }

    if (cash > gross) {
      return fail(
        "requires_review",
        "Cash-like receipts cannot exceed gross receipts.",
        ruleBase
      );
    }

    const nonCash = gross - cash;
    const cashRate = calculation.cashLikeRatePercent;

    const nonCashIncome = nonCash * rate / 100;
    const cashIncome = cash * cashRate / 100;

    presumptiveIncome = roundRupees(
      nonCashIncome + cashIncome
    );

    breakdown = [
      {
        label: "Non-cash-like receipts",
        amountRupees: roundRupees(nonCashIncome),
      },
      {
        label: "Cash-like receipts",
        amountRupees: roundRupees(cashIncome),
      },
    ];

    formula =
      "(gross receipts - cash-like receipts) × non-cash rate + cash-like receipts × cash-like rate";
  } else {
    presumptiveIncome = roundRupees(
      gross * rate / 100
    );

    breakdown = [
      {
        label: "Gross receipts × presumptive rate",
        amountRupees: presumptiveIncome,
      },
    ];

    formula = "gross receipts × presumptive rate";
  }

  return createResult({
    ...ruleBase,
    status: "calculated",
    calculationPerformed: true,
    calculationMethod: "percentage_of_receipts",
    appliedRatePercent: rate,
    presumptiveIncomeRupees: presumptiveIncome,
    formula,
    breakdown,
    issues: [],
  });
}

function calculateVehicleMonthIncome(
  input: Record<string, unknown>,
  calculation: Record<string, unknown>,
  ruleBase: Partial<PresumptiveIncomeCalculationResult>
): PresumptiveIncomeCalculationResult {
  if (!Array.isArray(calculation.vehicleRates)) {
    return fail(
      "requires_information",
      "Vehicle-category rates must be supplied.",
      ruleBase
    );
  }

  if (!Array.isArray(input.vehicleMonthInputs)) {
    return fail(
      "requires_information",
      "Vehicle counts and months are required for goods-carriage calculation.",
      ruleBase
    );
  }

  const rates = new Map<string, number>();

  for (const candidate of calculation.vehicleRates) {
    if (!isRecord(candidate)) {
      return fail(
        "requires_information",
        "Each vehicle rate must be an object.",
        ruleBase
      );
    }

    if (
      typeof candidate.vehicleCategory !== "string" ||
      candidate.vehicleCategory.trim().length === 0 ||
      !isValidAmount(candidate.rupeesPerVehicleMonth)
    ) {
      return fail(
        "requires_information",
        "Vehicle rates require a category and non-negative rupees-per-vehicle-month amount.",
        ruleBase
      );
    }

    if (rates.has(candidate.vehicleCategory)) {
      return fail(
        "requires_review",
        "Duplicate vehicle-rate categories are not allowed.",
        ruleBase
      );
    }

    rates.set(
      candidate.vehicleCategory,
      candidate.rupeesPerVehicleMonth
    );
  }

  const seenCategories = new Set<string>();
  const breakdown: Array<{
    label: string;
    amountRupees: number;
  }> = [];

  let total = 0;

  for (const candidate of input.vehicleMonthInputs) {
    if (!isRecord(candidate)) {
      return fail(
        "requires_information",
        "Vehicle-month entries must be objects.",
        ruleBase
      );
    }

    const category = candidate.vehicleCategory;
    const count = candidate.vehicleCount;
    const months = candidate.monthsOwnedOrOperated;

    if (
      typeof category !== "string" ||
      category.trim().length === 0 ||
      !Number.isInteger(count) ||
      (count as number) <= 0 ||
      !Number.isInteger(months) ||
      (months as number) <= 0 ||
      (months as number) > 12
    ) {
      return fail(
        "requires_information",
        "Each vehicle entry requires a category, positive integer vehicle count, and months from 1 through 12.",
        ruleBase
      );
    }

    if (seenCategories.has(category)) {
      return fail(
        "requires_review",
        "Vehicle categories must not be duplicated. Combine their counts into one entry.",
        ruleBase
      );
    }

    seenCategories.add(category);

    const rate = rates.get(category);

    if (rate === undefined) {
      return fail(
        "requires_information",
        `No verified rate was supplied for vehicle category: ${category}.`,
        ruleBase
      );
    }

    const vehicleMonths = (count as number) * (months as number);
    const amount = roundRupees(vehicleMonths * rate);

    total += amount;

    breakdown.push({
      label: `${category}: ${count} vehicles × ${months} months × ₹${rate}`,
      amountRupees: amount,
    });
  }

  if (breakdown.length === 0) {
    return fail(
      "requires_information",
      "At least one vehicle-month entry is required.",
      ruleBase
    );
  }

  return createResult({
    ...ruleBase,
    status: "calculated",
    calculationPerformed: true,
    calculationMethod: "vehicle_month",
    appliedRatePercent: null,
    presumptiveIncomeRupees: roundRupees(total),
    formula: "sum of vehicle count × months × verified category rate",
    breakdown,
    issues: [],
  });
}
