import type {
  HousePropertyAssessmentInput,
  HousePropertyAssessmentInputValidation,
  HousePropertyAssessmentIssue,
  HousePropertyAssessmentPropertyResult,
  HousePropertyAssessmentResult,
  IndiaTaxPeriod,
  IndiaTaxRuleSet,
  RuleVerificationStatus,
  TaxIncomeLine,
} from "./types";

import {
  getIndiaTaxRuleSet,
} from "./rules.ts";

import {
  listHousePropertyRulesForPeriod,
  resolveHousePropertyRulesForPeriod,
} from "./house-property-rule-catalogue.ts";

import {
  validateIndiaTaxPeriod,
} from "./period.ts";

import {
  validateTaxIncomeLines,
} from "./income-validation.ts";

const REQUIRED_HOUSE_PROPERTY_RULE_GROUPS = [
  "occupancy_classification",
  "rental_and_vacancy_treatment",
  "gross_annual_value",
  "municipal_tax_eligibility",
  "net_annual_value",
  "standard_deduction",
  "borrowed_capital_interest",
  "pre_construction_interest",
  "co_ownership_allocation",
  "property_aggregation",
  "property_loss_treatment",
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

function normaliseForComparison(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normaliseForComparison);
  }

  if (isRecord(value)) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, normaliseForComparison(value[key])])
    );
  }

  return value;
}

function semanticallyEqual(left: unknown, right: unknown): boolean {
  return (
    JSON.stringify(normaliseForComparison(left)) ===
    JSON.stringify(normaliseForComparison(right))
  );
}

function issue(
  code: string,
  message: string,
  options: {
    severity?: "blocking" | "warning";
    incomeLineId?: string;
    propertyId?: string;
    fieldPath?: string;
    ruleId?: string;
    ruleGroupId?: string;
  } = {}
): HousePropertyAssessmentIssue {
  return {
    code,
    severity: options.severity ?? "blocking",
    message,
    ...(options.incomeLineId
      ? { incomeLineId: options.incomeLineId }
      : {}),
    ...(options.propertyId
      ? { propertyId: options.propertyId }
      : {}),
    ...(options.fieldPath
      ? { fieldPath: options.fieldPath }
      : {}),
    ...(options.ruleId ? { ruleId: options.ruleId } : {}),
    ...(options.ruleGroupId
      ? { ruleGroupId: options.ruleGroupId }
      : {}),
  };
}

function validPeriod(value: unknown): value is IndiaTaxPeriod {
  if (!isRecord(value)) {
    return false;
  }

  if (
    value.kind !== "assessment_year" &&
    value.kind !== "tax_year"
  ) {
    return false;
  }

  return validateIndiaTaxPeriod(value as unknown as IndiaTaxPeriod).valid;
}

function emptyResult(args: {
  incomeLineId: string;
  period: IndiaTaxPeriod | null;
  ruleSetId: string;
  ruleVerificationStatus: RuleVerificationStatus;
  issues: HousePropertyAssessmentIssue[];
  properties?: HousePropertyAssessmentPropertyResult[];
  appliedRuleReferences?: HousePropertyAssessmentResult["appliedRuleReferences"];
  status?: HousePropertyAssessmentResult["status"];
}): HousePropertyAssessmentResult {
  const properties = args.properties ?? [];

  return {
    status: args.status ?? "requires_review",
    calculationPerformed: false,
    incomeLineId: args.incomeLineId,
    period: args.period,
    act: args.period?.act ?? null,
    ruleSetId: args.ruleSetId,
    ruleVerificationStatus: args.ruleVerificationStatus,

    propertyCount: properties.length,
    calculatedPropertyCount: 0,

    grossAnnualValueTotalRupees: null,
    municipalTaxesAllowedTotalRupees: null,
    netAnnualValueTotalRupees: null,
    standardDeductionTotalRupees: null,
    interestAllowedTotalRupees: null,
    computedHousePropertyIncomeRupees: null,

    properties,
    issues: args.issues,
    warnings: [],
    appliedRuleReferences: args.appliedRuleReferences ?? [],
  };
}

export function validateHousePropertyAssessmentInput(
  input: unknown
): HousePropertyAssessmentInputValidation {
  const errors: HousePropertyAssessmentIssue[] = [];

  if (!isRecord(input)) {
    return {
      valid: false,
      errors: [
        issue(
          "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID",
          "House-property assessment input must be an object."
        ),
      ],
    };
  }

  if (!validPeriod(input.period)) {
    errors.push(
      issue(
        "INVALID_TAX_PERIOD",
        "A valid Act-specific tax period is required.",
        { fieldPath: "period" }
      )
    );
  }

  if (!isNonEmptyString(input.ruleSetId)) {
    errors.push(
      issue(
        "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID",
        "A rule-set identifier is required.",
        { fieldPath: "ruleSetId" }
      )
    );
  }

  if (!isNonEmptyString(input.incomeLineId)) {
    errors.push(
      issue(
        "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID",
        "An income-line identifier is required.",
        { fieldPath: "incomeLineId" }
      )
    );
  }

  if (!isRecord(input.incomeLine)) {
    errors.push(
      issue(
        "HOUSE_PROPERTY_INCOME_LINE_REQUIRED",
        "A structured house-property income line is required.",
        { fieldPath: "incomeLine" }
      )
    );
  }

  const hasSeparateDetails =
    input.housePropertyDetails !== undefined;

  const hasEmbeddedDetailsInput =
    isRecord(input.incomeLine) &&
    input.incomeLine.housePropertyDetails !== undefined;

  const hasEmbeddedDetails =
    hasEmbeddedDetailsInput &&
    isRecord(input.incomeLine.housePropertyDetails);

  if (hasEmbeddedDetailsInput && !hasEmbeddedDetails) {
    errors.push(
      issue(
        "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID",
        "Embedded house-property details must be a structured object when supplied.",
        { fieldPath: "incomeLine.housePropertyDetails" }
      )
    );
  }

  if (
    hasSeparateDetails &&
    !isRecord(input.housePropertyDetails)
  ) {
    errors.push(
      issue(
        "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID",
        "House-property details must be a structured object when supplied separately.",
        { fieldPath: "housePropertyDetails" }
      )
    );
  } else if (
    !hasSeparateDetails &&
    !hasEmbeddedDetails &&
    !hasEmbeddedDetailsInput
  ) {
    errors.push(
      issue(
        "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID",
        "House-property details are required either inside the income line or as a separate input.",
        { fieldPath: "housePropertyDetails" }
      )
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

function buildPropertyFacts(
  incomeLineId: string,
  details: Record<string, unknown>
): HousePropertyAssessmentPropertyResult {
  const ownership = isRecord(details.ownership)
    ? details.ownership
    : {};

  const hasOccupancyPeriods = Array.isArray(details.occupancyPeriods);
  const occupancyPeriods = hasOccupancyPeriods
    ? details.occupancyPeriods
    : [];

  const statuses = occupancyPeriods
    .filter(isRecord)
    .map((period) => period.status)
    .filter(
      (status): status is HousePropertyAssessmentPropertyResult["occupancySummary"]["statuses"][number] =>
        status === "self_occupied" ||
        status === "let_out" ||
        status === "deemed_let_out" ||
        status === "vacant"
    );

  const validPropertyTypes = [
    "residential",
    "commercial",
    "land",
    "mixed_use",
    "other",
  ];

  return {
    propertyId: isNonEmptyString(details.propertyId)
      ? details.propertyId
      : null,
    incomeLineId,
    propertyType:
      typeof details.propertyType === "string" &&
      validPropertyTypes.includes(details.propertyType)
        ? details.propertyType as HousePropertyAssessmentPropertyResult["propertyType"]
        : null,
    occupancySummary: {
      periodCount: hasOccupancyPeriods
        ? occupancyPeriods.length
        : null,
      statuses,
    },
    ownershipSharePercent:
      typeof ownership.taxpayerSharePercent === "number" &&
      Number.isFinite(ownership.taxpayerSharePercent)
        ? ownership.taxpayerSharePercent
        : null,

    grossAnnualValueRupees: null,
    municipalTaxesAllowedRupees: null,
    netAnnualValueRupees: null,
    standardDeductionRupees: null,
    interestAllowedRupees: null,
    preConstructionInterestAllowedRupees: null,
    computedPropertyIncomeRupees: null,
    allocationToTaxpayerRupees: null,

    status: "requires_review",
    issues: [],
    appliedRuleReferences: [],
  };
}

function validatePropertyFacts(
  details: Record<string, unknown>,
  period: IndiaTaxPeriod,
  incomeLineId: string
): HousePropertyAssessmentIssue[] {
  const errors: HousePropertyAssessmentIssue[] = [];
  const propertyId = isNonEmptyString(details.propertyId)
    ? details.propertyId
    : undefined;

  const add = (code: string, message: string, fieldPath: string) => {
    errors.push(issue(code, message, {
      incomeLineId,
      propertyId,
      fieldPath,
    }));
  };
  if (!isNonEmptyString(details.propertyId)) {
    add(
      "HOUSE_PROPERTY_FACT_INVALID",
      "A non-empty property ID is required.",
      "propertyId"
    );
  }

  const parseDate = (value: unknown): number | null => {
    if (
      typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
      return null;
    }

    const timestamp = Date.parse(`${value}T00:00:00.000Z`);

    if (
      !Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString().slice(0, 10) !== value
    ) {
      return null;
    }

    return timestamp;
  };

  const financialYear =
    period.kind === "assessment_year"
      ? period.previousYear
      : period.financialYear;

  const yearMatch = /^(\d{4})-(\d{2})$/.exec(financialYear);
  if (!yearMatch) {
    add(
      "HOUSE_PROPERTY_FACT_INVALID",
      "The selected tax period does not provide a usable financial-year boundary.",
      "period"
    );
    return errors;
  }

  const startYear = Number(yearMatch[1]);
  const endYear = startYear + 1;
  const expectedEndSuffix = String(endYear).slice(-2);

  if (yearMatch[2] !== expectedEndSuffix) {
    add(
      "HOUSE_PROPERTY_FACT_INVALID",
      "The financial-year label is inconsistent.",
      "period"
    );
    return errors;
  }

  const periodStart = Date.UTC(startYear, 3, 1);
  const periodEnd = Date.UTC(endYear, 2, 31);

  const isNonNegativeAmount = (value: unknown): value is number =>
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0;

  const ownership = isRecord(details.ownership)
    ? details.ownership
    : null;

  if (!ownership) {
    add(
      "HOUSE_PROPERTY_FACT_INVALID",
      "Structured ownership details are required.",
      "ownership"
    );
  } else {
    const taxpayerShare = ownership.taxpayerSharePercent;
    const coOwners = ownership.coOwners;

    if (
      typeof taxpayerShare !== "number" ||
      !Number.isFinite(taxpayerShare) ||
      taxpayerShare < 0 ||
      taxpayerShare > 100
    ) {
      add(
        "HOUSE_PROPERTY_FACT_INVALID",
        "The taxpayer ownership share must be between 0 and 100 percent.",
        "ownership.taxpayerSharePercent"
      );
    }

    if (!Array.isArray(coOwners)) {
      add(
        "HOUSE_PROPERTY_FACT_INVALID",
        "Co-owners must be supplied as an array.",
        "ownership.coOwners"
      );
    } else {
      const ids = new Set<string>();
      let coOwnerTotal = 0;
      let sharesValid = true;

      for (const [index, coOwner] of coOwners.entries()) {
        if (
          !isRecord(coOwner) ||
          !isNonEmptyString(coOwner.id) ||
          ids.has(coOwner.id) ||
          !isNonEmptyString(coOwner.name) ||
          !isNonEmptyString(coOwner.relationship) ||
          !isNonNegativeAmount(coOwner.ownershipSharePercent) ||
          coOwner.ownershipSharePercent > 100
        ) {
          sharesValid = false;
          add(
            "HOUSE_PROPERTY_FACT_INVALID",
            "Each co-owner must have a unique ID, name, relationship and valid ownership share.",
            `ownership.coOwners.${index}`
          );
          continue;
        }

        ids.add(coOwner.id);
        coOwnerTotal += coOwner.ownershipSharePercent;
      }

      if (
        ownership.ownershipFullyAllocated === true &&
        typeof taxpayerShare === "number" &&
        Number.isFinite(taxpayerShare) &&
        sharesValid &&
        Math.abs(taxpayerShare + coOwnerTotal - 100) > 0.000001
      ) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Taxpayer and co-owner shares must total 100 percent when ownership is declared fully allocated.",
          "ownership"
        );
      }
    }

    if (typeof ownership.ownershipFullyAllocated !== "boolean") {
      add(
        "HOUSE_PROPERTY_FACT_INVALID",
        "The ownership allocation confirmation must be explicitly true or false.",
        "ownership.ownershipFullyAllocated"
      );
    }
  }

  const periods: Array<{ start: number; end: number; id: string; status: string }> = [];

  if (!Array.isArray(details.occupancyPeriods) ||
      details.occupancyPeriods.length === 0) {
    add(
      "HOUSE_PROPERTY_FACT_INVALID",
      "At least one occupancy period is required.",
      "occupancyPeriods"
    );
  } else {
    const ids = new Set<string>();
    const allowedStatuses = [
      "self_occupied",
      "let_out",
      "deemed_let_out",
      "vacant",
    ];

    for (const [index, entry] of details.occupancyPeriods.entries()) {
      const path = `occupancyPeriods.${index}`;

      if (!isRecord(entry)) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Each occupancy period must be a structured object.",
          path
        );
        continue;
      }

      if (
        !isNonEmptyString(entry.id) ||
        ids.has(entry.id) ||
        !allowedStatuses.includes(String(entry.status))
      ) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Each occupancy period needs a unique ID and a supported occupancy status.",
          path
        );
        continue;
      }

      ids.add(entry.id);

      const start = parseDate(entry.startDate);
      const end = parseDate(entry.endDate);

      if (start === null || end === null || start > end) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Occupancy dates must be valid ISO dates with the start on or before the end.",
          path
        );
        continue;
      }

      if (start < periodStart || end > periodEnd) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Occupancy periods must fall within the selected financial year.",
          path
        );
      }

      periods.push({ start, end, id: entry.id, status: String(entry.status) });
    }

    periods.sort((a, b) => a.start - b.start);

    for (let index = 1; index < periods.length; index += 1) {
      const previous = periods[index - 1];
      const current = periods[index];

      if (current.start <= previous.end) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Occupancy periods must not overlap.",
          "occupancyPeriods"
        );
        break;
      }
    }

    for (let index = 1; index < periods.length; index += 1) {
      if (periods[index].start !== periods[index - 1].end + 86400000) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "The supplied occupancy timeline contains an unexplained gap between periods.",
          "occupancyPeriods"
        );
        break;
      }
    }
  }

  const rental = isRecord(details.rentalFacts)
    ? details.rentalFacts
    : null;

  if (!rental) {
    add(
      "HOUSE_PROPERTY_FACT_INVALID",
      "Structured rental facts are required.",
      "rentalFacts"
    );
  } else {
    for (const field of [
      "expectedAnnualRentRupees",
      "actualRentReceivedRupees",
      "actualRentReceivableRupees",
      "unrealisedRentRupees",
      "arrearsRecoveredRupees",
    ]) {
      if (!isNonNegativeAmount(rental[field])) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Rental amounts must be finite, non-negative numbers.",
          `rentalFacts.${field}`
        );
      }
    }

    if (!Array.isArray(rental.vacancyPeriods)) {
      add(
        "HOUSE_PROPERTY_FACT_INVALID",
        "Vacancy periods must be supplied as an array.",
        "rentalFacts.vacancyPeriods"
      );
    } else {
      const vacancyIds = new Set<string>();
      const vacancyRanges: Array<{ start: number; end: number }> = [];

      for (const [index, vacancy] of rental.vacancyPeriods.entries()) {
        const path = `rentalFacts.vacancyPeriods.${index}`;

        if (
          !isRecord(vacancy) ||
          !isNonEmptyString(vacancy.id) ||
          vacancyIds.has(vacancy.id) ||
          !isNonEmptyString(vacancy.reason)
        ) {
          add(
            "HOUSE_PROPERTY_FACT_INVALID",
            "Each vacancy period requires a unique ID and a reason.",
            path
          );
          continue;
        }

        vacancyIds.add(vacancy.id);

        const start = parseDate(vacancy.startDate);
        const end = parseDate(vacancy.endDate);

        if (
          start === null ||
          end === null ||
          start > end ||
          start < periodStart ||
          end > periodEnd
        ) {
          add(
            "HOUSE_PROPERTY_FACT_INVALID",
            "Vacancy dates must be valid, ordered and within the selected financial year.",
            path
          );
          continue;
        }

        vacancyRanges.push({ start, end });
        const containedInLetOutPeriod = periods.some(
          (occupancy) =>
            occupancy.status === "let_out" &&
            occupancy.start >= periodStart &&
            occupancy.end <= periodEnd &&
            start >= occupancy.start &&
            end <= occupancy.end
        );

        if (!containedInLetOutPeriod) {
          add(
            "HOUSE_PROPERTY_FACT_INVALID",
            "Each vacancy period must be contained within a valid let-out occupancy period.",
            path
          );
        }
      }

      vacancyRanges.sort((a, b) => a.start - b.start);

      for (let index = 1; index < vacancyRanges.length; index += 1) {
        if (vacancyRanges[index].start <= vacancyRanges[index - 1].end) {
          add(
            "HOUSE_PROPERTY_FACT_INVALID",
            "Vacancy periods must not overlap.",
            "rentalFacts.vacancyPeriods"
          );
          break;
        }
      }
    }
  }

  const municipalTaxes = isRecord(details.municipalTaxes)
    ? details.municipalTaxes
    : null;

  if (!municipalTaxes) {
    add(
      "HOUSE_PROPERTY_FACT_INVALID",
      "Structured municipal-tax facts are required.",
      "municipalTaxes"
    );
  } else {
    for (const field of [
      "amountAssessedRupees",
      "amountPaidByOwnerRupees",
    ]) {
      if (!isNonNegativeAmount(municipalTaxes[field])) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Municipal-tax amounts must be finite, non-negative numbers.",
          `municipalTaxes.${field}`
        );
      }
    }
  }

  if (!Array.isArray(details.loans)) {
    add(
      "HOUSE_PROPERTY_FACT_INVALID",
      "Property loans must be supplied as an array.",
      "loans"
    );
  } else {
    const loanIds = new Set<string>();
    const allowedLoanPurposes = [
      "acquisition",
      "construction",
      "repair",
      "renewal",
      "reconstruction",
      "other",
    ];

    for (const [index, loan] of details.loans.entries()) {
      const path = `loans.${index}`;

      if (
        !isRecord(loan) ||
        !isNonEmptyString(loan.id) ||
        loanIds.has(loan.id) ||
        !isNonEmptyString(loan.lenderName)
      ) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Each loan requires a unique ID and lender name.",
          path
        );
        continue;
      }

      loanIds.add(loan.id);

      if (!allowedLoanPurposes.includes(String(loan.purpose))) {
        add(
          "HOUSE_PROPERTY_FACT_INVALID",
          "Each loan must have a supported purpose.",
          `${path}.purpose`
        );
      }

      for (const field of [
        "interestPaidRupees",
        "interestAccruedRupees",
        "preConstructionInterestRupees",
      ]) {
        if (!isNonNegativeAmount(loan[field])) {
          add(
            "HOUSE_PROPERTY_FACT_INVALID",
            "Loan-interest amounts must be finite, non-negative numbers.",
            `${path}.${field}`
          );
        }
      }

      for (const field of ["loanStartDate", "completionOrPossessionDate"]) {
        if (
          loan[field] !== undefined &&
          loan[field] !== null &&
          loan[field] !== "" &&
          parseDate(loan[field]) === null
        ) {
          add(
            "HOUSE_PROPERTY_FACT_INVALID",
            "Optional loan dates must be valid ISO dates when supplied.",
            `${path}.${field}`
          );
        }
      }

      for (const field of ["loanReference", "sourceReference"]) {
        if (
          loan[field] !== undefined &&
          loan[field] !== null &&
          !isNonEmptyString(loan[field])
        ) {
          add(
            "HOUSE_PROPERTY_FACT_INVALID",
            "Optional loan references must be non-empty when supplied.",
            `${path}.${field}`
          );
        }
      }
    }
  }

  const grossAnnualValue = isRecord(details.grossAnnualValue)
    ? details.grossAnnualValue
    : null;

  if (
    !grossAnnualValue ||
    !isNonNegativeAmount(grossAnnualValue.amountRupees) ||
    ![
      "user_entered",
      "professional_assessed",
      "source_document",
    ].includes(String(grossAnnualValue.basis))
  ) {
    add(
      "HOUSE_PROPERTY_FACT_INVALID",
      "Gross annual value must be a non-negative amount with a supported evidence basis.",
      "grossAnnualValue"
    );
  } else {
    if (
      ["professional_assessed", "source_document"].includes(
        String(grossAnnualValue.basis)
      ) &&
      !isNonEmptyString(grossAnnualValue.sourceReference)
    ) {
      add(
        "HOUSE_PROPERTY_FACT_INVALID",
        "A source reference is required for professionally assessed or source-document gross annual value.",
        "grossAnnualValue.sourceReference"
      );
    } else if (
      grossAnnualValue.sourceReference !== undefined &&
      grossAnnualValue.sourceReference !== null &&
      !isNonEmptyString(grossAnnualValue.sourceReference)
    ) {
      add(
        "HOUSE_PROPERTY_FACT_INVALID",
        "A supplied gross annual value source reference must be non-empty.",
        "grossAnnualValue.sourceReference"
      );
    }
  }

  return errors;
}
export function assessIndiaHouseProperty(
  input: unknown
): HousePropertyAssessmentResult {
  const inputValidation = validateHousePropertyAssessmentInput(input);

  if (!inputValidation.valid || !isRecord(input)) {
    return emptyResult({
      incomeLineId:
        isRecord(input) && isNonEmptyString(input.incomeLineId)
          ? input.incomeLineId
          : "",
      period: null,
      ruleSetId:
        isRecord(input) && isNonEmptyString(input.ruleSetId)
          ? input.ruleSetId
          : "",
      ruleVerificationStatus: "unverified",
      issues: inputValidation.errors,
      status: "invalid",
    });
  }

  const period = input.period as IndiaTaxPeriod;
  const incomeLineId = input.incomeLineId as string;
  const ruleSetId = input.ruleSetId as string;
  const suppliedIncomeLine =
    input.incomeLine as Record<string, unknown>;

  const hasSeparateDetails =
    input.housePropertyDetails !== undefined;

  const details = (
    hasSeparateDetails
      ? input.housePropertyDetails
      : suppliedIncomeLine.housePropertyDetails
  ) as Record<string, unknown>;

  const incomeLine: Record<string, unknown> = {
    ...suppliedIncomeLine,
    housePropertyDetails: details,
  };

  const issues: HousePropertyAssessmentIssue[] = [];

  const ruleSet: IndiaTaxRuleSet | undefined =
    getIndiaTaxRuleSet(ruleSetId);

  if (!ruleSet) {
    issues.push(
      issue(
        "RULE_SET_NOT_FOUND",
        "The selected tax rule set could not be found.",
        { incomeLineId, fieldPath: "ruleSetId" }
      )
    );

    return emptyResult({
      incomeLineId,
      period,
      ruleSetId,
      ruleVerificationStatus: "unverified",
      issues,
    });
  }

  if (
    ruleSet.act !== period.act ||
    ruleSet.periodKind !== period.kind
  ) {
    issues.push(
      issue(
        "RULE_SET_PERIOD_MISMATCH",
        "The selected rule set does not match the selected Act and tax-period type.",
        { incomeLineId, fieldPath: "ruleSetId" }
      )
    );
  }

  const periodRules = listHousePropertyRulesForPeriod(period);
  const resolvedRules = resolveHousePropertyRulesForPeriod(
    ruleSetId,
    period
  );

  // Retain period rules as diagnostic candidates if resolution fails,
  // so a wrong rule-set selection is reported as a mismatch, not absence.
  const catalogueRules =
    resolvedRules.length > 0 ? resolvedRules : periodRules;

  const matchingRules = catalogueRules.filter(
    (rule) => rule.ruleSetId === ruleSetId
  );

  const appliedRuleReferences =
    matchingRules.map((rule) => ({
      ruleId: rule.id,
      ruleSetId: rule.ruleSetId,
      act: rule.act,
      applicablePeriod: { ...period },
      verificationStatus: rule.verificationStatus,
      sourceReferences: rule.sources.map((source) => ({ ...source })),
    }));

  for (const groupId of REQUIRED_HOUSE_PROPERTY_RULE_GROUPS) {
    const candidates = catalogueRules.filter(
      (rule) => rule.groupId === groupId
    );

    const matchingRule = candidates.find(
      (rule) => rule.ruleSetId === ruleSetId
    );

    if (candidates.length === 0) {
      issues.push(
        issue(
          "REQUIRED_RULE_MISSING",
          `No catalogue rule is registered for required group '${groupId}' in this period.`,
          {
            incomeLineId,
            fieldPath: `housePropertyRules.${groupId}`,
            ruleGroupId: groupId,
          }
        )
      );
      continue;
    }

    if (!matchingRule) {
      issues.push(
        issue(
          "REQUIRED_RULE_MISMATCH",
          `Catalogue rule group '${groupId}' does not belong to the selected rule set. Candidate rule: '${candidates[0].id}'.`,
          {
            incomeLineId,
            fieldPath: `housePropertyRules.${groupId}`,
            ruleId: candidates[0].id,
            ruleGroupId: groupId,
          }
        )
      );
      continue;
    }

    if (matchingRule.verificationStatus !== "verified") {
      issues.push(
        issue(
          "REQUIRED_RULE_NOT_VERIFIED",
          `House-property rule '${matchingRule.id}' for group '${groupId}' is '${matchingRule.verificationStatus}'. Its dependent calculation remains withheld.`,
          {
            incomeLineId,
            fieldPath: `housePropertyRules.${groupId}`,
            ruleId: matchingRule.id,
            ruleGroupId: groupId,
          }
        )
      );
    }
  }

  if (ruleSet.verificationStatus !== "verified") {
    issues.push(
      issue(
        "RULE_SET_NOT_VERIFIED",
        "The selected rule set is not verified for statutory house-property calculations.",
        { incomeLineId, fieldPath: "ruleSetId" }
      )
    );
  }

  if (incomeLine.head !== "house_property") {
    issues.push(
      issue(
        "HOUSE_PROPERTY_INCOME_LINE_REQUIRED",
        "The linked income line must have the house_property head.",
        { incomeLineId, fieldPath: "incomeLine.head" }
      )
    );
  }

  if (incomeLine.id !== incomeLineId) {
    issues.push(
      issue(
        "HOUSE_PROPERTY_INCOME_LINE_ID_MISMATCH",
        "The income-line identifier does not match the supplied income line.",
        { incomeLineId, fieldPath: "incomeLine.id" }
      )
    );
  }

  if (
    hasSeparateDetails &&
    suppliedIncomeLine.housePropertyDetails !== undefined &&
    !semanticallyEqual(
      suppliedIncomeLine.housePropertyDetails,
      details
    )
  ) {
    issues.push(
      issue(
        "HOUSE_PROPERTY_DETAILS_CONFLICT",
        "The embedded and separately supplied house-property details do not match.",
        {
          incomeLineId,
          propertyId:
            typeof details.propertyId === "string"
              ? details.propertyId
              : undefined,
          fieldPath: "housePropertyDetails",
        }
      )
    );
  }

  const incomeValidation = validateTaxIncomeLines(
    [incomeLine as unknown as TaxIncomeLine],
    period
  );

  for (const validationIssue of incomeValidation.errors) {
    issues.push(
      issue(
        validationIssue.code,
        validationIssue.message,
        {
          incomeLineId:
            validationIssue.lineId ?? incomeLineId,
          propertyId:
            typeof details.propertyId === "string"
              ? details.propertyId
              : undefined,
          fieldPath: "incomeLine",
        }
      )
    );
  }

  const factValidationIssues = validatePropertyFacts(
    details,
    period,
    incomeLineId
  );
  issues.push(...factValidationIssues);
  const hasInvalidAssessmentInput =
    !incomeValidation.valid ||
    issues.some(
      (entry) =>
        entry.code === "HOUSE_PROPERTY_ASSESSMENT_INPUT_INVALID" ||
        entry.code === "HOUSE_PROPERTY_FACT_INVALID" ||
        entry.code === "HOUSE_PROPERTY_DETAILS_CONFLICT" ||
        entry.code === "HOUSE_PROPERTY_INCOME_LINE_REQUIRED" ||
        entry.code === "HOUSE_PROPERTY_INCOME_LINE_ID_MISMATCH"
    );

  const property = buildPropertyFacts(incomeLineId, details);

  property.issues = issues.filter(
    (entry) =>
      (
        typeof entry.propertyId === "string" &&
        entry.propertyId === property.propertyId
      ) ||
      factValidationIssues.includes(entry)
  );
  property.appliedRuleReferences = appliedRuleReferences;

  property.status = hasInvalidAssessmentInput
    ? "invalid"
    : issues.length > 0
      ? "requires_review"
      : "requires_information";

  return emptyResult({
    incomeLineId,
    period,
    ruleSetId,
    ruleVerificationStatus: ruleSet.verificationStatus,
    issues,
    properties: [property],
    appliedRuleReferences,
    status: hasInvalidAssessmentInput
      ? "invalid"
      : "requires_review",  });
}

export type {
  HousePropertyAssessmentInput,
};
