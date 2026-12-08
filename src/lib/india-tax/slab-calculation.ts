import type {
  IndiaTaxPeriod,
} from "./types.ts";

import {
  resolveIndiaTaxSlabSchedule,
  type TaxSlabSchedule,
  type TaxSlabBand,
} from "./slab-rates.ts";

export interface SlabBandCalculation {
  lowerLimitRupees: number;
  upperLimitRupees: number | null;
  ratePercent: number;
  taxableAmountInBandRupees: number;
  taxInBandRupees: number;
}

export type IndiaSlabCalculationStatus =
  | "calculated"
  | "requires_professional_review"
  | "requires_information"
  | "unsupported"
  | "invalid_input";

export interface IndiaSlabCalculationResult {
  status: IndiaSlabCalculationStatus;
  code?: string;
  message?: string;
  period?: IndiaTaxPeriod;
  schedule?: TaxSlabSchedule;
  taxableIncomeRupees?: number;
  slabTaxRupees?: number;
  bandBreakdown?: SlabBandCalculation[];
  warnings: string[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalid(message: string): IndiaSlabCalculationResult {
  return {
    status: "invalid_input",
    code: "INVALID_SLAB_CALCULATION_INPUT",
    message,
    warnings: [],
  };
}

function closeEnough(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(0.000001, Math.abs(b) * 1e-12);
}

function validateScheduleBands(
  bands: unknown,
): string | undefined {
  if (!Array.isArray(bands) || bands.length === 0) {
    return "The slab schedule has no valid tax bands.";
  }

  let expectedLowerLimit = 0;
  let expectedBaseTax = 0;

  for (let index = 0; index < bands.length; index++) {
    const band = bands[index] as TaxSlabBand;

    if (!isObject(band)) {
      return `Slab band ${index + 1} is not a valid object.`;
    }

    const { lowerLimitRupees, upperLimitRupees, ratePercent, baseTaxRupees } = band;

    if (
      typeof lowerLimitRupees !== "number" ||
      !Number.isFinite(lowerLimitRupees) ||
      lowerLimitRupees < 0
    ) {
      return `Slab band ${index + 1} has an invalid lower limit.`;
    }

    if (
      typeof ratePercent !== "number" ||
      !Number.isFinite(ratePercent) ||
      ratePercent < 0 ||
      ratePercent > 100
    ) {
      return `Slab band ${index + 1} has an invalid tax rate.`;
    }

    if (
      typeof baseTaxRupees !== "number" ||
      !Number.isFinite(baseTaxRupees) ||
      baseTaxRupees < 0
    ) {
      return `Slab band ${index + 1} has an invalid cumulative base tax.`;
    }

    if (!closeEnough(lowerLimitRupees, expectedLowerLimit)) {
      return `Slab band ${index + 1} has a gap or overlapping boundary.`;
    }

    if (!closeEnough(baseTaxRupees, expectedBaseTax)) {
      return `Slab band ${index + 1} has an inconsistent cumulative base tax.`;
    }

    const isLast = index === bands.length - 1;

    if (upperLimitRupees === null) {
      if (!isLast) {
        return "Only the final slab band may have an unlimited upper limit.";
      }
      continue;
    }

    if (
      typeof upperLimitRupees !== "number" ||
      !Number.isFinite(upperLimitRupees) ||
      upperLimitRupees <= lowerLimitRupees ||
      isLast
    ) {
      return `Slab band ${index + 1} has an invalid upper limit.`;
    }

    expectedBaseTax =
      baseTaxRupees +
      ((upperLimitRupees - lowerLimitRupees) * ratePercent) / 100;

    if (!Number.isFinite(expectedBaseTax)) {
      return `Slab band ${index + 1} produces an invalid cumulative tax value.`;
    }

    expectedLowerLimit = upperLimitRupees;
  }

  if (bands[bands.length - 1].upperLimitRupees !== null) {
    return "The final slab band must have an unlimited upper limit.";
  }

  return undefined;
}

function calculateBands(
  bands: TaxSlabBand[],
  taxableIncomeRupees: number,
): SlabBandCalculation[] {
  const breakdown: SlabBandCalculation[] = [];

  for (const band of bands) {
    const upperLimit = band.upperLimitRupees ?? taxableIncomeRupees;
    const taxableAmount = Math.max(
      0,
      Math.min(taxableIncomeRupees, upperLimit) - band.lowerLimitRupees,
    );

    if (taxableAmount <= 0) {
      continue;
    }

    breakdown.push({
      lowerLimitRupees: band.lowerLimitRupees,
      upperLimitRupees: band.upperLimitRupees,
      ratePercent: band.ratePercent,
      taxableAmountInBandRupees: taxableAmount,
      taxInBandRupees: (taxableAmount * band.ratePercent) / 100,
    });
  }

  return breakdown;
}

export function calculateIndiaSlabTax(
  periodInput: unknown,
  taxpayerInput: unknown,
  taxableIncomeInput: unknown,
): IndiaSlabCalculationResult {
  if (
    typeof taxableIncomeInput !== "number" ||
    !Number.isFinite(taxableIncomeInput) ||
    taxableIncomeInput < 0
  ) {
    return invalid("Taxable income must be a finite, non-negative INR amount.");
  }

  const resolution = resolveIndiaTaxSlabSchedule(
    periodInput,
    taxpayerInput,
  );

  if (resolution.status !== "supported" || !resolution.schedule) {
    const status: IndiaSlabCalculationStatus =
      resolution.status === "requires_information"
        ? "requires_information"
        : resolution.status === "unsupported"
          ? "unsupported"
          : "invalid_input";

    return {
      status,
      code: resolution.code,
      message: resolution.message,
      warnings: [],
    };
  }

  const schedule = resolution.schedule;
  const scheduleError = validateScheduleBands(schedule.bands);

  if (scheduleError) {
    return {
      status: "invalid_input",
      code: "INVALID_SLAB_SCHEDULE",
      message: scheduleError,
      warnings: [],
    };
  }

  const bandBreakdown = calculateBands(
    schedule.bands,
    taxableIncomeInput,
  );

  const slabTaxRupees = bandBreakdown.reduce(
    (total, band) => total + band.taxInBandRupees,
    0,
  );

  if (!Number.isFinite(slabTaxRupees)) {
    return invalid("The slab calculation produced a non-finite tax amount.");
  }

  const period = periodInput as IndiaTaxPeriod;

  return {
    status: "requires_professional_review",
    period: { ...period },
    schedule,
    taxableIncomeRupees: taxableIncomeInput,
    slabTaxRupees,
    bandBreakdown,
    warnings: [
      "This is slab tax before rebate, surcharge, marginal relief, cess, rounding and tax credits.",
      "Taxable income is supplied to this function; income aggregation and deduction eligibility are not calculated here.",
      "Special-rate income is not included in this slab calculation.",
      "The selected slab schedule is not verified. Treat this amount as a provisional calculation requiring professional review.",
    ],
  };
}