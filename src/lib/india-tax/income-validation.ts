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

function validateSalaryDetails(
  value: unknown,
  grossAmountRupees: unknown
): Array<{ code: string; message: string }> {
  const errors: Array<{ code: string; message: string }> = [];

  const add = (code: string, message: string) => {
    errors.push({ code, message });
  };

  if (!isRecord(value)) {
    add(
      "MISSING_SALARY_DETAILS",
      "Salary income requires structured employer, component, perquisite, retirement-benefit and exemption-claim details."
    );
    return errors;
  }

  if (!isNonEmptyString(value.employerName)) {
    add("INVALID_SALARY_EMPLOYER", "Salary employer name must be supplied.");
  }

  const employmentTypes = new Set([
    "government",
    "non_government",
    "foreign_employer",
    "unknown",
  ]);

  if (!employmentTypes.has(String(value.employmentType))) {
    add(
      "INVALID_SALARY_EMPLOYMENT_TYPE",
      "Salary employment type is not supported."
    );
  }

  const sourceItems = new Map<string, number>();
  let sourceTotal = 0;
  let sourceItemCount = 0;

  const validateSourceArray = (
    field: "components" | "perquisites" | "retirementBenefits",
    allowedCategories: Set<string> | null
  ) => {
    const items = value[field];

    if (!Array.isArray(items)) {
      add(
        "INVALID_SALARY_SOURCE_ARRAY",
        `Salary ${field} must be supplied as an array.`
      );
      return;
    }

    for (let itemIndex = 0; itemIndex < items.length; itemIndex += 1) {
      const item = items[itemIndex];

      if (!isRecord(item)) {
        add(
          "INVALID_SALARY_SOURCE_ITEM",
          `Salary ${field} item ${itemIndex + 1} must be an object.`
        );
        continue;
      }

      if (!isNonEmptyString(item.id)) {
        add(
          "INVALID_SALARY_SOURCE_ID",
          `Salary ${field} item ${itemIndex + 1} requires a non-empty ID.`
        );
      } else if (sourceItems.has(item.id)) {
        add(
          "DUPLICATE_SALARY_SOURCE_ID",
          "Salary source item IDs must be unique across components, perquisites and retirement benefits."
        );
      }

      if (!isNonEmptyString(item.description)) {
        add(
          "INVALID_SALARY_SOURCE_DESCRIPTION",
          `Salary ${field} item ${itemIndex + 1} requires a description.`
        );
      }

      if (!isNonEmptyString(item.category)) {
        add(
          "INVALID_SALARY_SOURCE_CATEGORY",
          `Salary ${field} item ${itemIndex + 1} requires a category.`
        );
      } else if (
        allowedCategories &&
        !allowedCategories.has(item.category)
      ) {
        add(
          "UNSUPPORTED_SALARY_SOURCE_CATEGORY",
          `Salary ${field} item ${itemIndex + 1} has an unsupported category.`
        );
      }

      if (!isValidAmount(item.amountRupees)) {
        add(
          "INVALID_SALARY_SOURCE_AMOUNT",
          `Salary ${field} item ${itemIndex + 1} must have a finite, non-negative INR amount.`
        );
      } else {
        sourceTotal += item.amountRupees;
        sourceItemCount += 1;

        if (
          isNonEmptyString(item.id) &&
          !sourceItems.has(item.id)
        ) {
          sourceItems.set(item.id, item.amountRupees);
        }
      }

      if (
        field === "perquisites" &&
        !new Set([
          "rule_based",
          "employer_reported",
          "user_entered",
          "pending",
        ]).has(String(item.valuationBasis))
      ) {
        add(
          "INVALID_PERQUISITE_VALUATION_BASIS",
          `Salary perquisite item ${itemIndex + 1} requires a supported valuation basis.`
        );
      }
    }
  };

  validateSourceArray(
    "components",
    new Set([
      "basic_pay",
      "dearness_allowance",
      "house_rent_allowance",
      "leave_travel_allowance",
      "bonus",
      "commission",
      "wages",
      "other_allowance",
      "other",
    ])
  );

  validateSourceArray("perquisites", null);

  validateSourceArray(
    "retirementBenefits",
    new Set([
      "gratuity",
      "pension",
      "leave_encashment",
      "provident_fund",
      "superannuation",
      "other",
    ])
  );

  if (sourceItemCount === 0) {
    add(
      "EMPTY_SALARY_SOURCE_ITEMS",
      "Salary requires at least one valid itemised component, perquisite or retirement benefit."
    );
  }

  if (
    isValidAmount(grossAmountRupees) &&
    Math.abs(sourceTotal - grossAmountRupees) > 0.01
  ) {
    add(
      "SALARY_GROSS_RECONCILIATION_MISMATCH",
      "Itemised salary components, perquisites and retirement benefits must reconcile to grossAmountRupees."
    );
  }

  if (!Array.isArray(value.exemptionClaims)) {
    add(
      "INVALID_SALARY_EXEMPTION_CLAIMS",
      "Salary exemption claims must be supplied as an array, even when there are no claims."
    );
  } else {
    const claimIds = new Set<string>();
    const claimedBySource = new Map<string, number>();

    for (
      let claimIndex = 0;
      claimIndex < value.exemptionClaims.length;
      claimIndex += 1
    ) {
      const claim = value.exemptionClaims[claimIndex];

      if (!isRecord(claim)) {
        add(
          "INVALID_SALARY_EXEMPTION_CLAIM",
          `Salary exemption claim ${claimIndex + 1} must be an object.`
        );
        continue;
      }

      if (!isNonEmptyString(claim.id)) {
        add(
          "INVALID_SALARY_EXEMPTION_CLAIM_ID",
          `Salary exemption claim ${claimIndex + 1} requires a non-empty ID.`
        );
      } else if (claimIds.has(claim.id)) {
        add(
          "DUPLICATE_SALARY_EXEMPTION_CLAIM_ID",
          "Salary exemption claim IDs must be unique."
        );
      } else {
        claimIds.add(claim.id);
      }

      if (!isNonEmptyString(claim.provision)) {
        add(
          "MISSING_SALARY_EXEMPTION_PROVISION",
          `Salary exemption claim ${claimIndex + 1} requires a provision identifier.`
        );
      }

      if (!isNonEmptyString(claim.sourceItemId)) {
        add(
          "MISSING_SALARY_EXEMPTION_SOURCE",
          `Salary exemption claim ${claimIndex + 1} must identify its source salary item.`
        );
      } else if (!sourceItems.has(claim.sourceItemId)) {
        add(
          "UNKNOWN_SALARY_EXEMPTION_SOURCE",
          `Salary exemption claim ${claimIndex + 1} refers to an unknown salary source item.`
        );
      }

      if (!isValidAmount(claim.amountRupees)) {
        add(
          "INVALID_SALARY_EXEMPTION_AMOUNT",
          `Salary exemption claim ${claimIndex + 1} must have a finite, non-negative INR amount.`
        );
      } else if (isNonEmptyString(claim.sourceItemId)) {
        const previous = claimedBySource.get(claim.sourceItemId) ?? 0;
        claimedBySource.set(
          claim.sourceItemId,
          previous + claim.amountRupees
        );
      }

      if (typeof claim.userConfirmed !== "boolean") {
        add(
          "SALARY_EXEMPTION_CONFIRMATION_REQUIRED",
          `Salary exemption claim ${claimIndex + 1} must explicitly record whether the user confirmed the claim.`
        );
      }

      if (
        claim.evidenceReference !== undefined &&
        typeof claim.evidenceReference !== "string"
      ) {
        add(
          "INVALID_SALARY_EXEMPTION_EVIDENCE",
          `Salary exemption claim ${claimIndex + 1} evidence reference must be text.`
        );
      }
    }

    for (const [sourceId, claimedAmount] of claimedBySource.entries()) {
      const sourceAmount = sourceItems.get(sourceId);

      if (
        sourceAmount !== undefined &&
        claimedAmount - sourceAmount > 0.01
      ) {
        add(
          "SALARY_EXEMPTION_EXCEEDS_SOURCE",
          `Total exemption claims against salary source ${sourceId} exceed that source item's amount.`
        );
      }
    }
  }

  return errors;
}

function isValidHousePropertyDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function getHousePropertyTaxPeriodBounds(
  period: IndiaTaxPeriod
): { startDate: string; endDate: string } {
  const startYear = Number(
    period.kind === "assessment_year"
      ? period.previousYear.slice(0, 4)
      : period.financialYear.slice(0, 4)
  );

  return {
    startDate: `${startYear}-04-01`,
    endDate: `${startYear + 1}-03-31`,
  };
}

function validateHousePropertyDetails(
  value: unknown,
  grossAmountRupees: unknown,
  taxPeriod: IndiaTaxPeriod
): Array<{ code: string; message: string }> {
  const errors: Array<{ code: string; message: string }> = [];

  const add = (code: string, message: string) => {
    errors.push({ code, message });
  };

  if (!isRecord(value)) {
    add(
      "MISSING_HOUSE_PROPERTY_DETAILS",
      "House-property income requires structured property details."
    );
    return errors;
  }

  const details = value as Record<string, unknown>;
  const taxPeriodBounds = getHousePropertyTaxPeriodBounds(taxPeriod);
  const validLetOutPeriods: Array<{ startDate: string; endDate: string }> = [];

  if (!isNonEmptyString(details.propertyId)) {
    add("INVALID_PROPERTY_ID", "Property ID must be a non-empty string.");
  }

  const propertyTypes = new Set([
    "residential",
    "commercial",
    "land",
    "mixed_use",
    "other",
  ]);

  if (!propertyTypes.has(String(details.propertyType))) {
    add("INVALID_PROPERTY_TYPE", "Property type is not supported.");
  }

  if (!isNonEmptyString(details.address)) {
    add("INVALID_PROPERTY_ADDRESS", "Property address or identification is required.");
  }

  // Ownership and co-owner allocation.
  if (!isRecord(details.ownership)) {
    add("MISSING_PROPERTY_OWNERSHIP", "Property ownership details are required.");
  } else {
    const ownership = details.ownership as Record<string, unknown>;
    const taxpayerShare = ownership.taxpayerSharePercent;

    if (
      typeof taxpayerShare !== "number" ||
      !Number.isFinite(taxpayerShare) ||
      taxpayerShare < 0 ||
      taxpayerShare > 100
    ) {
      add(
        "INVALID_TAXPAYER_OWNERSHIP_SHARE",
        "Taxpayer ownership share must be between 0 and 100 percent."
      );
    }

    if (!Array.isArray(ownership.coOwners)) {
      add("INVALID_PROPERTY_CO_OWNERS", "Co-owners must be supplied as an array.");
    }

    if (typeof ownership.ownershipFullyAllocated !== "boolean") {
      add(
        "INVALID_OWNERSHIP_ALLOCATION_STATUS",
        "Ownership allocation status must be explicitly confirmed."
      );
    }

    if (Array.isArray(ownership.coOwners)) {
      const ownerIds = new Set<string>();
      let totalShare =
        typeof taxpayerShare === "number" && Number.isFinite(taxpayerShare)
          ? taxpayerShare
          : 0;

      for (const owner of ownership.coOwners) {
        if (!isRecord(owner)) {
          add("INVALID_PROPERTY_CO_OWNER", "Each co-owner must be an object.");
          continue;
        }

        if (!isNonEmptyString(owner.id)) {
          add("INVALID_CO_OWNER_ID", "Each co-owner requires a unique ID.");
        } else {
          const ownerId = owner.id.trim();

          if (ownerIds.has(ownerId)) {
            add("DUPLICATE_CO_OWNER_ID", "Co-owner IDs must be unique.");
          }

          ownerIds.add(ownerId);
        }

        if (!isNonEmptyString(owner.name)) {
          add("INVALID_CO_OWNER_NAME", "Co-owner name is required.");
        }

        if (!isNonEmptyString(owner.relationship)) {
          add("INVALID_CO_OWNER_RELATIONSHIP", "Co-owner relationship is required.");
        }

        const share = owner.ownershipSharePercent;

        if (
          typeof share !== "number" ||
          !Number.isFinite(share) ||
          share <= 0 ||
          share > 100
        ) {
          add(
            "INVALID_CO_OWNER_SHARE",
            "Each co-owner share must be greater than 0 and no more than 100 percent."
          );
        } else {
          totalShare += share;
        }
      }

      if (totalShare > 100.000001) {
        add(
          "PROPERTY_OWNERSHIP_EXCEEDS_100",
          "Taxpayer and co-owner shares cannot exceed 100 percent."
        );
      }

      if (
        ownership.ownershipFullyAllocated === true &&
        Math.abs(totalShare - 100) > 0.000001
      ) {
        add(
          "PROPERTY_OWNERSHIP_NOT_FULLY_ALLOCATED",
          "Ownership marked fully allocated must total exactly 100 percent."
        );
      }
    }
  }

  // Occupancy periods.
  const occupancyStatuses = new Set([
    "self_occupied",
    "let_out",
    "deemed_let_out",
    "vacant",
  ]);

  if (!Array.isArray(details.occupancyPeriods) || details.occupancyPeriods.length === 0) {
    add(
      "MISSING_PROPERTY_OCCUPANCY_PERIODS",
      "At least one occupancy period is required."
    );
  } else {
    const periodIds = new Set<string>();
    const validPeriods: Array<{
      startDate: string;
      endDate: string;
      status: string;
    }> = [];

    for (const period of details.occupancyPeriods) {
      if (!isRecord(period)) {
        add("INVALID_PROPERTY_OCCUPANCY_PERIOD", "Each occupancy period must be an object.");
        continue;
      }

      if (!isNonEmptyString(period.id)) {
        add("INVALID_OCCUPANCY_PERIOD_ID", "Occupancy period ID is required.");
      } else {
        const id = period.id.trim();

        if (periodIds.has(id)) {
          add("DUPLICATE_OCCUPANCY_PERIOD_ID", "Occupancy period IDs must be unique.");
        }

        periodIds.add(id);
      }

      if (!occupancyStatuses.has(String(period.status))) {
        add("INVALID_OCCUPANCY_STATUS", "Occupancy status is not supported.");
      }

      if (!isValidHousePropertyDate(period.startDate) || !isValidHousePropertyDate(period.endDate)) {
        add(
          "INVALID_OCCUPANCY_DATES",
          "Occupancy start and end dates must be valid YYYY-MM-DD dates."
        );
      } else if (period.startDate > period.endDate) {
        add(
          "OCCUPANCY_DATE_RANGE_INVALID",
          "Occupancy start date cannot be after its end date."
        );
      } else {
        if (
          period.startDate < taxPeriodBounds.startDate ||
          period.endDate > taxPeriodBounds.endDate
        ) {
          add(
            "OCCUPANCY_OUTSIDE_TAX_PERIOD",
            `Occupancy dates must fall within the selected tax period (${taxPeriodBounds.startDate} to ${taxPeriodBounds.endDate}).`
          );
        }

        const occupancyStatus = String(period.status);

        validPeriods.push({
          startDate: period.startDate,
          endDate: period.endDate,
          status: occupancyStatus,
        });

        if (
          occupancyStatus === "let_out" &&
          period.startDate >= taxPeriodBounds.startDate &&
          period.endDate <= taxPeriodBounds.endDate
        ) {
          validLetOutPeriods.push({
            startDate: period.startDate,
            endDate: period.endDate,
          });
        }
      }
    }

    for (let i = 0; i < validPeriods.length; i += 1) {
      for (let j = i + 1; j < validPeriods.length; j += 1) {
        const a = validPeriods[i];
        const b = validPeriods[j];

        if (a.startDate <= b.endDate && b.startDate <= a.endDate) {
          add(
            "OVERLAPPING_OCCUPANCY_PERIODS",
            "Occupancy periods for one property must not overlap."
          );
        }
      }
    }

    const orderedPeriods = [...validPeriods].sort((a, b) =>
      a.startDate.localeCompare(b.startDate)
    );

    for (let i = 1; i < orderedPeriods.length; i += 1) {
      const previous = orderedPeriods[i - 1];
      const current = orderedPeriods[i];
      const dayAfterPrevious = new Date(
        Date.parse(`${previous.endDate}T00:00:00.000Z`) + 86400000
      ).toISOString().slice(0, 10);

      if (
        current.startDate > previous.endDate &&
        current.startDate !== dayAfterPrevious
      ) {
        add(
          "OCCUPANCY_TIMELINE_GAP",
          "The supplied occupancy timeline contains an unexplained gap between periods."
        );
        break;
      }
    }
  }

  // Rental facts are separate source amounts. No legal annual-value
  // or taxable-income calculation is performed here.
  if (!isRecord(details.rentalFacts)) {
    add("MISSING_PROPERTY_RENTAL_FACTS", "Rental facts are required.");
  } else {
    const rental = details.rentalFacts as Record<string, unknown>;

    const rentalFields = [
      "expectedAnnualRentRupees",
      "actualRentReceivedRupees",
      "actualRentReceivableRupees",
      "unrealisedRentRupees",
      "arrearsRecoveredRupees",
    ];

    for (const field of rentalFields) {
      if (!isValidAmount(rental[field])) {
        add(
          "INVALID_PROPERTY_RENTAL_AMOUNT",
          `${field} must be a finite, non-negative INR amount.`
        );
      }
    }

    if (!Array.isArray(rental.vacancyPeriods)) {
      add("INVALID_PROPERTY_VACANCY_PERIODS", "Vacancy periods must be an array.");
    } else {
      const vacancyIds = new Set<string>();
      const validVacancyPeriods: Array<{
        startDate: string;
        endDate: string;
      }> = [];

      for (const vacancy of rental.vacancyPeriods) {
        if (!isRecord(vacancy)) {
          add("INVALID_PROPERTY_VACANCY_PERIOD", "Each vacancy period must be an object.");
          continue;
        }

        if (!isNonEmptyString(vacancy.id)) {
          add("INVALID_VACANCY_PERIOD_ID", "Vacancy period ID is required.");
        } else {
          const id = vacancy.id.trim();

          if (vacancyIds.has(id)) {
            add("DUPLICATE_VACANCY_PERIOD_ID", "Vacancy period IDs must be unique.");
          }

          vacancyIds.add(id);
        }

        const vacancyStartDate: unknown = vacancy.startDate;
        const vacancyEndDate: unknown = vacancy.endDate;

        if (
          !isValidHousePropertyDate(vacancyStartDate) ||
          !isValidHousePropertyDate(vacancyEndDate) ||
          vacancyStartDate > vacancyEndDate
        ) {
          add(
            "INVALID_VACANCY_DATES",
            "Vacancy dates must be valid and the start date must not follow the end date."
          );
        } else {
          validVacancyPeriods.push({
            startDate: vacancyStartDate,
            endDate: vacancyEndDate,
          });

          if (
            vacancyStartDate < taxPeriodBounds.startDate ||
            vacancyEndDate > taxPeriodBounds.endDate
          ) {
            add(
              "VACANCY_OUTSIDE_TAX_PERIOD",
              `Vacancy dates must fall within the selected tax period (${taxPeriodBounds.startDate} to ${taxPeriodBounds.endDate}).`
            );
          }

          const containedInLetOutPeriod = validLetOutPeriods.some(
            (occupancy) =>
              vacancyStartDate >= occupancy.startDate &&
              vacancyEndDate <= occupancy.endDate
          );

          if (!containedInLetOutPeriod) {
            add(
              "VACANCY_NOT_WITHIN_LET_OUT_PERIOD",
              "Each rental vacancy period must be contained within a valid let-out occupancy period for this property."
            );
          }
        }

        if (!isNonEmptyString(vacancy.reason)) {
          add("MISSING_VACANCY_REASON", "Each vacancy period requires a reason.");
        }
      }

      for (let i = 0; i < validVacancyPeriods.length; i += 1) {
        for (let j = i + 1; j < validVacancyPeriods.length; j += 1) {
          const a = validVacancyPeriods[i];
          const b = validVacancyPeriods[j];

          if (a.startDate <= b.endDate && b.startDate <= a.endDate) {
            add(
              "OVERLAPPING_VACANCY_PERIODS",
              "Vacancy periods for one property must not overlap."
            );
          }
        }
      }
    }
  }

  // Municipal taxes: assessed and actually paid are distinct facts.
  if (!isRecord(details.municipalTaxes)) {
    add("MISSING_MUNICIPAL_TAX_FACTS", "Municipal tax facts are required.");
  } else {
    const municipal = details.municipalTaxes as Record<string, unknown>;

    if (!isValidAmount(municipal.amountAssessedRupees)) {
      add(
        "INVALID_MUNICIPAL_TAX_ASSESSED",
        "Municipal taxes assessed must be a finite, non-negative INR amount."
      );
    }

    if (!isValidAmount(municipal.amountPaidByOwnerRupees)) {
      add(
        "INVALID_MUNICIPAL_TAX_PAID",
        "Municipal taxes paid by the owner must be a finite, non-negative INR amount."
      );
    }

    if (
      municipal.paymentReference !== undefined &&
      typeof municipal.paymentReference !== "string"
    ) {
      add(
        "INVALID_MUNICIPAL_TAX_REFERENCE",
        "Municipal tax payment reference must be text."
      );
    }
  }

  // Loan-level interest and dates. No deduction is calculated here.
  if (!Array.isArray(details.loans)) {
    add("INVALID_PROPERTY_LOANS", "Property loans must be supplied as an array.");
  } else {
    const loanIds = new Set<string>();
    const loanPurposes = new Set([
      "acquisition",
      "construction",
      "repair",
      "renewal",
      "reconstruction",
      "other",
    ]);

    for (const loan of details.loans) {
      if (!isRecord(loan)) {
        add("INVALID_PROPERTY_LOAN", "Each property loan must be an object.");
        continue;
      }

      if (!isNonEmptyString(loan.id)) {
        add("INVALID_PROPERTY_LOAN_ID", "Each loan requires an ID.");
      } else {
        const id = loan.id.trim();

        if (loanIds.has(id)) {
          add("DUPLICATE_PROPERTY_LOAN_ID", "Property loan IDs must be unique.");
        }

        loanIds.add(id);
      }

      if (!isNonEmptyString(loan.lenderName)) {
        add("INVALID_PROPERTY_LOAN_LENDER", "Loan lender name is required.");
      }

      if (!loanPurposes.has(String(loan.purpose))) {
        add("INVALID_PROPERTY_LOAN_PURPOSE", "Property loan purpose is not supported.");
      }

      for (const field of [
        "interestPaidRupees",
        "interestAccruedRupees",
        "preConstructionInterestRupees",
      ]) {
        if (!isValidAmount(loan[field])) {
          add(
            "INVALID_PROPERTY_LOAN_INTEREST",
            `${field} must be a finite, non-negative INR amount.`
          );
        }
      }

      for (const field of ["loanStartDate", "completionOrPossessionDate"]) {
        if (
          loan[field] !== undefined &&
          !isValidHousePropertyDate(loan[field])
        ) {
          add(
            "INVALID_PROPERTY_LOAN_DATE",
            `${field} must be a valid YYYY-MM-DD date when supplied.`
          );
        }
      }

      if (
        isValidHousePropertyDate(loan.loanStartDate) &&
        isValidHousePropertyDate(loan.completionOrPossessionDate) &&
        loan.loanStartDate > loan.completionOrPossessionDate
      ) {
        add(
          "PROPERTY_LOAN_DATE_ORDER_INVALID",
          "Loan start date cannot be after the completion or possession date."
        );
      }

      for (const field of ["loanReference", "sourceReference"]) {
        if (loan[field] !== undefined && typeof loan[field] !== "string") {
          add(
            "INVALID_PROPERTY_LOAN_REFERENCE",
            `${field} must be text when supplied.`
          );
        }
      }
    }
  }

  // Explicit gross annual value and reconciliation to the income line.
  if (!isRecord(details.grossAnnualValue)) {
    add("MISSING_GROSS_ANNUAL_VALUE", "Gross annual value details are required.");
  } else {
    const grossValue = details.grossAnnualValue as Record<string, unknown>;

    if (!isValidAmount(grossValue.amountRupees)) {
      add(
        "INVALID_GROSS_ANNUAL_VALUE",
        "Gross annual value must be a finite, non-negative INR amount."
      );
    } else if (
      isValidAmount(grossAmountRupees) &&
      Math.abs(grossValue.amountRupees - grossAmountRupees) > 0.01
    ) {
      add(
        "HOUSE_PROPERTY_GROSS_RECONCILIATION_MISMATCH",
        "House-property gross annual value must reconcile to the income line gross amount."
      );
    }

    const bases = new Set([
      "user_entered",
      "professional_assessed",
      "source_document",
    ]);

    if (!bases.has(String(grossValue.basis))) {
      add(
        "INVALID_GROSS_ANNUAL_VALUE_BASIS",
        "Gross annual value basis must be explicitly identified."
      );
    }

    if (
      grossValue.sourceReference !== undefined &&
      typeof grossValue.sourceReference !== "string"
    ) {
      add(
        "INVALID_GROSS_ANNUAL_VALUE_REFERENCE",
        "Gross annual value source reference must be text."
      );
    }
  }

  return errors;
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

    if (candidate.head === "salary") {
      const salaryErrors = validateSalaryDetails(
        candidate.salaryDetails,
        candidate.grossAmountRupees
      );

      for (const item of salaryErrors) {
        addError(index, item.code, item.message, lineId);
      }
    } else if (candidate.salaryDetails !== undefined) {
      addError(
        index,
        "SALARY_DETAILS_ON_NON_SALARY_INCOME",
        "Salary details can only be attached to salary income.",
        lineId
      );
    }

    if (candidate.head === "house_property") {
      const housePropertyErrors = validateHousePropertyDetails(
        candidate.housePropertyDetails,
        candidate.grossAmountRupees,
        validPeriod
      );

      for (const item of housePropertyErrors) {
        addError(index, item.code, item.message, lineId);
      }
    } else if (candidate.housePropertyDetails !== undefined) {
      addError(
        index,
        "HOUSE_PROPERTY_DETAILS_ON_NON_HOUSE_PROPERTY_INCOME",
        "House-property details can only be attached to house-property income.",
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