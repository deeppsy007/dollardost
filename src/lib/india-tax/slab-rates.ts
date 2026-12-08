import type {
  IndiaTaxPeriod,
  TaxpayerEntity,
  ResidentialStatus,
  TaxRegime,
} from "./types.ts";

import { validateIndiaTaxPeriod } from "./period.ts";

export interface TaxSlabBand {
  lowerLimitRupees: number;
  upperLimitRupees: number | null;
  ratePercent: number;
  baseTaxRupees: number;
}

export type SlabScheduleVerificationStatus =
  | "needs_review";

export interface TaxSlabSchedule {
  id: string;
  label: string;
  act: IndiaTaxPeriod["act"];
  periodLabel: string;
  regime: "old" | "new";
  taxpayerCategory:
    | "general_individual_or_huf_or_aop_or_boi_or_ajp"
    | "resident_senior_individual"
    | "resident_super_senior_individual";
  provision: string;
  effectiveFrom: string;
  effectiveTo?: string;
  verificationStatus: SlabScheduleVerificationStatus;
  sources: Array<{
    title: string;
    authority: string;
    url: string;
    provision: string;
    sourceType:
      | "primary_legislation"
      | "official_legislation_portal"
      | "official_guidance";
    checkedOn: string;
  }>;
  bands: TaxSlabBand[];
  notes: string[];
}

export interface SlabScheduleResolution {
  status:
    | "supported"
    | "requires_information"
    | "unsupported"
    | "invalid_input";
  schedule?: TaxSlabSchedule;
  code?: string;
  message?: string;
}

const INDIVIDUAL_SLAB_ENTITIES: TaxpayerEntity[] = [
  "individual",
  "huf",
  "aop",
  "boi",
  "artificial_juridical_person",
];

const NEW_REGIME_BANDS: TaxSlabBand[] = [
  { lowerLimitRupees: 0, upperLimitRupees: 400000, ratePercent: 0, baseTaxRupees: 0 },
  { lowerLimitRupees: 400000, upperLimitRupees: 800000, ratePercent: 5, baseTaxRupees: 0 },
  { lowerLimitRupees: 800000, upperLimitRupees: 1200000, ratePercent: 10, baseTaxRupees: 20000 },
  { lowerLimitRupees: 1200000, upperLimitRupees: 1600000, ratePercent: 15, baseTaxRupees: 60000 },
  { lowerLimitRupees: 1600000, upperLimitRupees: 2000000, ratePercent: 20, baseTaxRupees: 120000 },
  { lowerLimitRupees: 2000000, upperLimitRupees: 2400000, ratePercent: 25, baseTaxRupees: 200000 },
  { lowerLimitRupees: 2400000, upperLimitRupees: null, ratePercent: 30, baseTaxRupees: 300000 },
];

const OLD_GENERAL_BANDS: TaxSlabBand[] = [
  { lowerLimitRupees: 0, upperLimitRupees: 250000, ratePercent: 0, baseTaxRupees: 0 },
  { lowerLimitRupees: 250000, upperLimitRupees: 500000, ratePercent: 5, baseTaxRupees: 0 },
  { lowerLimitRupees: 500000, upperLimitRupees: 1000000, ratePercent: 20, baseTaxRupees: 12500 },
  { lowerLimitRupees: 1000000, upperLimitRupees: null, ratePercent: 30, baseTaxRupees: 112500 },
];

const OLD_SENIOR_BANDS: TaxSlabBand[] = [
  { lowerLimitRupees: 0, upperLimitRupees: 300000, ratePercent: 0, baseTaxRupees: 0 },
  { lowerLimitRupees: 300000, upperLimitRupees: 500000, ratePercent: 5, baseTaxRupees: 0 },
  { lowerLimitRupees: 500000, upperLimitRupees: 1000000, ratePercent: 20, baseTaxRupees: 10000 },
  { lowerLimitRupees: 1000000, upperLimitRupees: null, ratePercent: 30, baseTaxRupees: 110000 },
];

const OLD_SUPER_SENIOR_BANDS: TaxSlabBand[] = [
  { lowerLimitRupees: 0, upperLimitRupees: 500000, ratePercent: 0, baseTaxRupees: 0 },
  { lowerLimitRupees: 500000, upperLimitRupees: 1000000, ratePercent: 20, baseTaxRupees: 0 },
  { lowerLimitRupees: 1000000, upperLimitRupees: null, ratePercent: 30, baseTaxRupees: 100000 },
];

const SOURCES = {
  ay: {
    old: [
      {
        title: "Finance Act, 2026 - Gazette of India",
        authority: "Ministry of Law and Justice, Government of India",
        url: "https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1",
        provision: "Finance Act, 2026, section 2(1); First Schedule, Part I-A",
        sourceType: "primary_legislation",
        checkedOn: "2026-11-30",
      },
    ],
    new: [
      {
        title: "Finance Act, 2025 - amendment of section 115BAC",
        authority: "Income Tax Department, Government of India",
        url: "https://wmstatic-prd.incometaxindia.gov.in/web/guest/w/section-25-125",
        provision: "Finance Act, 2025, section 25; Income-tax Act, 1961, section 115BAC(1A)(iii)",
        sourceType: "official_legislation_portal",
        checkedOn: "2026-11-30",
      },
      {
        title: "Section 115BAC - current consolidated provision",
        authority: "Income Tax Department, Government of India",
        url: "https://wmstatic-prd.incometaxindia.gov.in/web/guest/w/section-115bac-6",
        provision: "Income-tax Act, 1961, section 115BAC(1A)(iii)",
        sourceType: "official_legislation_portal",
        checkedOn: "2026-11-30",
      },
    ],
  },
  ty: {
    old: [
      {
        title: "Finance Act, 2026 - Gazette of India",
        authority: "Ministry of Law and Justice, Government of India",
        url: "https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1",
        provision: "Finance Act, 2026, section 3(1); First Schedule, Part I-B",
        sourceType: "primary_legislation",
        checkedOn: "2026-11-30",
      },
    ],
    new: [
      {
        title: "Income-tax Act, 2025 - as amended by Finance Act, 2026",
        authority: "Income Tax Department, Government of India",
        url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf",
        provision: "Income-tax Act, 2025, section 202(1)",
        sourceType: "primary_legislation",
        checkedOn: "2026-11-30",
      },
      {
        title: "Section 202 - current consolidated provision",
        authority: "Income Tax Department, Government of India",
        url: "https://wmstatic-prd.incometaxindia.gov.in/web/guest/w/section-202-78",
        provision: "Income-tax Act, 2025, section 202(1)",
        sourceType: "official_legislation_portal",
        checkedOn: "2026-11-30",
      },
    ],
  },
} as const;

function cloneBands(bands: TaxSlabBand[]): TaxSlabBand[] {
  return bands.map((band) => ({ ...band }));
}

function makeSchedule(
  period: IndiaTaxPeriod,
  regime: "old" | "new",
  category: TaxSlabSchedule["taxpayerCategory"],
  bands: TaxSlabBand[],
): TaxSlabSchedule {
  const isAy = period.kind === "assessment_year";
  const periodLabel = isAy ? period.assessmentYear : period.taxYear;
  const sources = isAy ? SOURCES.ay[regime] : SOURCES.ty[regime];

  const categoryLabel =
    category === "resident_senior_individual"
      ? "Resident senior individual"
      : category === "resident_super_senior_individual"
        ? "Resident super-senior individual"
        : "General individual, HUF and specified person categories";

  return {
    id: `india-${isAy ? "ay" : "ty"}-${periodLabel}-${regime}-${category}`,
    label: `${periodLabel} - ${regime} regime - ${categoryLabel}`,
    act: period.act,
    periodLabel,
    regime,
    taxpayerCategory: category,
    provision: sources[0].provision,
    effectiveFrom: isAy ? "2025-04-01" : "2026-04-01",
    effectiveTo: isAy ? "2026-03-31" : undefined,
    verificationStatus: "needs_review",
    sources: sources.map((source) => ({ ...source })),
    bands: cloneBands(bands),
    notes: [
      "Slab schedule only. This is not a final tax-liability calculation.",
      "Rebate, surcharge, marginal relief, cess and special-rate income are excluded.",
      "The schedule remains marked needs_review pending final statutory cross-check.",
      "The applicable option and eligibility conditions must be checked separately.",
      "For old-regime resident individuals, senior status applies when age 60 is reached during the relevant previous year/tax year; super-senior status applies when age 80 is reached during that period. Age at period end captures these thresholds.",
    ],
  };
}

function invalid(message: string): SlabScheduleResolution {
  return {
    status: "invalid_input",
    code: "INVALID_SLAB_INPUT",
    message,
  };
}

function unsupported(code: string, message: string): SlabScheduleResolution {
  return { status: "unsupported", code, message };
}

function requiresInformation(
  code: string,
  message: string,
): SlabScheduleResolution {
  return { status: "requires_information", code, message };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

const VALID_RESIDENCE = new Set<ResidentialStatus>([
  "resident",
  "resident_not_ordinarily_resident",
  "non_resident",
  "undetermined",
]);

const VALID_REGIMES = new Set<TaxRegime>([
  "old",
  "new",
  "not_applicable",
  "undetermined",
]);

function isIndiaTaxPeriod(
  value: Record<string, unknown>,
): value is Record<string, unknown> & IndiaTaxPeriod {
  if (value.kind === "assessment_year") {
    return (
      value.act === "income_tax_act_1961" &&
      typeof value.assessmentYear === "string" &&
      typeof value.previousYear === "string"
    );
  }

  if (value.kind === "tax_year") {
    return (
      value.act === "income_tax_act_2025" &&
      typeof value.taxYear === "string" &&
      typeof value.financialYear === "string"
    );
  }

  return false;
}

export function resolveIndiaTaxSlabSchedule(
  periodInput: unknown,
  taxpayerInput: unknown,
): SlabScheduleResolution {
  if (!isObject(periodInput) || !isIndiaTaxPeriod(periodInput)) {
    return invalid("A valid tax period object is required.");
  }

  const periodResult = validateIndiaTaxPeriod(periodInput);

  if (!periodResult.valid) {
    return invalid(`Invalid tax period: ${periodResult.errors.join("; ")}`);
  }

  if (!isObject(taxpayerInput)) {
    return invalid("A taxpayer profile object is required.");
  }

  const entity = taxpayerInput.entity;
  const residence = taxpayerInput.residentialStatus;
  const regime = taxpayerInput.taxRegime;
  const age = taxpayerInput.ageAtPeriodEnd;

  if (typeof entity !== "string" || !VALID_ENTITIES.has(entity as TaxpayerEntity)) {
    return invalid("Taxpayer entity is missing or invalid.");
  }

  if (
    typeof residence !== "string" ||
    !VALID_RESIDENCE.has(residence as ResidentialStatus)
  ) {
    return invalid("Residential status is missing or invalid.");
  }

  if (
    typeof regime !== "string" ||
    !VALID_REGIMES.has(regime as TaxRegime)
  ) {
    return invalid("Tax regime is missing or invalid.");
  }

  if (age !== undefined && (
    typeof age !== "number" ||
    !Number.isInteger(age) ||
    age < 0
  )) {
    return invalid("Age must be a non-negative integer when supplied.");
  }

  if (residence === "undetermined") {
    return requiresInformation(
      "RESIDENTIAL_STATUS_REQUIRED",
      "Confirm residential status before selecting an individual slab schedule.",
    );
  }

  if (regime === "undetermined" || regime === "not_applicable") {
    return requiresInformation(
      "TAX_REGIME_REQUIRED",
      "Select the applicable old or new tax regime before resolving slab rates.",
    );
  }

  if (!INDIVIDUAL_SLAB_ENTITIES.includes(entity as TaxpayerEntity)) {
    return unsupported(
      "ENTITY_RATE_SCHEDULE_NOT_IMPLEMENTED",
      "This entity requires a separate rate schedule. Individual/HUF/AOP/BOI/AJP slabs must not be applied.",
    );
  }

  const period = periodInput as unknown as IndiaTaxPeriod;
  const isResident =
    residence === "resident" ||
    residence === "resident_not_ordinarily_resident";

  if (regime === "new") {
    return {
      status: "supported",
      schedule: makeSchedule(
        period,
        "new",
        "general_individual_or_huf_or_aop_or_boi_or_ajp",
        NEW_REGIME_BANDS,
      ),
    };
  }

  let category: TaxSlabSchedule["taxpayerCategory"] =
    "general_individual_or_huf_or_aop_or_boi_or_ajp";
  let bands = OLD_GENERAL_BANDS;

  if (entity === "individual" && isResident) {
    if (age === undefined) {
      return requiresInformation(
        "AGE_REQUIRED_FOR_OLD_REGIME",
        "Age on the last day of the relevant previous year/tax year is required to determine whether the resident individual reached age 60 or 80 at any time during that period.",
      );
    }

    if (age >= 80) {
      category = "resident_super_senior_individual";
      bands = OLD_SUPER_SENIOR_BANDS;
    } else if (age >= 60) {
      category = "resident_senior_individual";
      bands = OLD_SENIOR_BANDS;
    }
  }

  return {
    status: "supported",
    schedule: makeSchedule(period, "old", category, bands),
  };
}
