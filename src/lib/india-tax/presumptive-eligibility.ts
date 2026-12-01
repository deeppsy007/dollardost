import type {
  IndiaTaxPeriod,
  PresumptiveScheme,
  TaxpayerEntity,
  ResidentialStatus,
} from "./types";

import { validateIndiaTaxPeriod } from "./period.ts";
import { classifySpecifiedProfession } from "./profession-catalogue.ts";
import type { ProfessionId } from "./profession-catalogue.ts";

export type EligibilityAnswer = "yes" | "no" | "unknown";

export type PresumptiveEligibilityStatus =
  | "eligible"
  | "ineligible"
  | "requires_review";

export type PresumptiveBusinessActivity =
  | "general_business"
  | "specified_profession"
  | "goods_carriage"
  | "unknown";

export interface PresumptiveEligibilityInput {
  period: IndiaTaxPeriod;
  scheme: PresumptiveScheme;

  taxpayerEntity: TaxpayerEntity;
  residentialStatus: ResidentialStatus;

  activity: PresumptiveBusinessActivity;

  // Optional period-aware statutory profession classification.
  professionId?: ProfessionId;

  grossReceiptsRupees?: number;

  // Include statutory cash-equivalent receipts, including
  // non-account-payee cheques/drafts where the law requires.
  cashLikeReceiptsRupees?: number;

  // Whether the taxpayer earns commission or brokerage income.
  commissionOrBrokerageIncome?: EligibilityAnswer;

  agencyBusiness?: EligibilityAnswer;

  // Old Act: relevant restricted deductions under section 44AD.
  // New Act: deduction under Chapter VIII-C.
  claimsRelevantRestrictedDeduction?: EligibilityAnswer;

  // Must be answered for schemes that exclude specified professions.
  isSpecifiedProfession?: EligibilityAnswer;

  // Maximum number owned at any time during the selected period.
  goodsCarriagesOwnedAtAnyTime?: number;

  // Confirms actual business of plying, hiring or leasing goods carriages.
  carriesOnGoodsCarriageBusiness?: EligibilityAnswer;

  // Whether the five-year presumptive lockout applies.
  // Relevant to the general-business schemes.
  presumptiveLockoutApplies?: EligibilityAnswer;
}

export interface PresumptiveEligibilityResult {
  status: PresumptiveEligibilityStatus;
  scheme: PresumptiveScheme | "unknown";
  reasons: string[];
  ruleReference: string;
  calculationPerformed: false;
}

const VALID_SCHEMES = new Set<string>([
  "old_44ad",
  "old_44ada",
  "old_44ae",
  "new_section_58_business",
  "new_section_58_profession",
  "new_section_58_goods_carriage",
]);

const VALID_ENTITIES = new Set<string>([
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

const VALID_RESIDENTIAL_STATUSES = new Set<string>([
  "resident",
  "resident_not_ordinarily_resident",
  "non_resident",
  "undetermined",
]);

const VALID_ANSWERS = new Set<string>([
  "yes",
  "no",
  "unknown",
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

function isValidPeriod(value: unknown): value is IndiaTaxPeriod {
  if (!isRecord(value)) {
    return false;
  }

  try {
    return validateIndiaTaxPeriod(
      value as unknown as IndiaTaxPeriod
    ).valid;
  } catch {
    return false;
  }
}

function result(
  status: PresumptiveEligibilityStatus,
  scheme: PresumptiveScheme | "unknown",
  reasons: string[],
  ruleReference: string
): PresumptiveEligibilityResult {
  return {
    status,
    scheme,
    reasons,
    ruleReference,
    calculationPerformed: false,
  };
}

export function checkPresumptiveEligibility(
  input: unknown
): PresumptiveEligibilityResult {
  if (!isRecord(input)) {
    return result(
      "requires_review",
      "unknown",
      ["Eligibility input must be an object."],
      "Input validation"
    );
  }

  const scheme =
    typeof input.scheme === "string" &&
    VALID_SCHEMES.has(input.scheme)
      ? input.scheme as PresumptiveScheme
      : "unknown";

  if (scheme === "unknown") {
    return result(
      "requires_review",
      scheme,
      ["A supported presumptive scheme must be selected."],
      "Input validation"
    );
  }

  if (!isValidPeriod(input.period)) {
    return result(
      "requires_review",
      scheme,
      ["A valid assessment year or tax year must be supplied."],
      "Tax-period validation"
    );
  }

  const period = input.period;

  const professionClassification =
    Object.prototype.hasOwnProperty.call(input, "professionId")
      ? classifySpecifiedProfession(period, input.professionId)
      : undefined;

  // A supplied catalogue classification takes precedence over a manual answer.
  // Unlisted or unresolved categories remain unknown.
  const specifiedProfessionAnswer =
    professionClassification
      ? professionClassification.specifiedProfessionAnswer
      : input.isSpecifiedProfession;

  const oldScheme = scheme.startsWith("old_");
  const expectedPeriodKind = oldScheme
    ? "assessment_year"
    : "tax_year";

  if (period.kind !== expectedPeriodKind) {
    return result(
      "ineligible",
      scheme,
      [
        oldScheme
          ? "The selected 1961 Act scheme cannot be used for a tax-year period."
          : "The selected Section 58 scheme cannot be used for an assessment-year period.",
      ],
      oldScheme ? "Income-tax Act, 1961" : "Income-tax Act, 2025"
    );
  }

  const reasons: string[] = [];
  let hasDisqualification = false;
  let needsReview = false;

  const disqualify = (message: string) => {
    hasDisqualification = true;
    reasons.push(message);
  };

  const review = (message: string) => {
    needsReview = true;
    reasons.push(message);
  };

  const requireAnswer = (
    value: unknown,
    label: string
  ): EligibilityAnswer | null => {
    if (
      typeof value !== "string" ||
      !VALID_ANSWERS.has(value)
    ) {
      review(`${label} must be answered yes, no or unknown.`);
      return null;
    }

    if (value === "unknown") {
      review(`${label} requires confirmation.`);
      return null;
    }

    return value as EligibilityAnswer;
  };

  const entity =
    typeof input.taxpayerEntity === "string" &&
    VALID_ENTITIES.has(input.taxpayerEntity)
      ? input.taxpayerEntity
      : null;

  const requiresEntityClassification =
    scheme !== "old_44ae" &&
    scheme !== "new_section_58_goods_carriage";

  if (!entity && requiresEntityClassification) {
    review("A valid taxpayer entity must be selected.");
  }

  const residentialStatus =
    typeof input.residentialStatus === "string" &&
    VALID_RESIDENTIAL_STATUSES.has(input.residentialStatus)
      ? input.residentialStatus
      : null;

  const requiresResidentStatus =
    scheme !== "old_44ae" &&
    scheme !== "new_section_58_goods_carriage";

  if (requiresResidentStatus) {
    if (!residentialStatus || residentialStatus === "undetermined") {
      review("A confirmed residential status is required for this scheme.");
    } else if (residentialStatus === "non_resident") {
      disqualify(
        "This presumptive scheme requires the taxpayer to be resident in India."
      );
    }
    // Resident but not ordinarily resident (RNOR) is still resident.
  }

  const activity =
    typeof input.activity === "string"
      ? input.activity
      : "unknown";

  if (
    ![
      "general_business",
      "specified_profession",
      "goods_carriage",
      "unknown",
    ].includes(activity)
  ) {
    review("The business or professional activity is invalid.");
  }

  const requireEntity = (
    allowed: string[],
    description: string
  ) => {
    if (entity && !allowed.includes(entity)) {
      disqualify(description);
    }
  };

  const checkActivity = (
    expected: PresumptiveBusinessActivity,
    description: string
  ) => {
    if (activity === "unknown") {
      review("The business or professional activity needs confirmation.");
    } else if (
      ![
        "general_business",
        "specified_profession",
        "goods_carriage",
      ].includes(activity)
    ) {
      // Invalid values were already marked for review above.
      return;
    } else if (activity !== expected) {
      disqualify(description);
    }
  };

  const checkYesNo = (
    value: unknown,
    label: string,
    disqualifyingAnswer: "yes" | "no"
  ) => {
    const answer = requireAnswer(value, label);

    if (answer === disqualifyingAnswer) {
      disqualify(`${label} is incompatible with the selected scheme.`);
    }
  };

  const checkTurnoverLimit = (
    standardLimit: number,
    higherLimit: number,
    label: string
  ) => {
    const gross = input.grossReceiptsRupees;

    if (!isValidAmount(gross)) {
      review("Valid gross turnover or gross receipts are required.");
      return;
    }

    if (gross <= standardLimit) {
      return;
    }

    if (gross > higherLimit) {
      disqualify(
        `${label} exceed the maximum statutory threshold.`
      );
      return;
    }

    const cash = input.cashLikeReceiptsRupees;

    if (!isValidAmount(cash)) {
      review(
        "Cash-like receipts must be supplied to assess the higher threshold."
      );
      return;
    }

    if (cash > gross) {
      review(
        "Cash-like receipts cannot exceed total gross receipts."
      );
      return;
    }

    if (cash / gross > 0.05) {
      disqualify(
        "Cash-like receipts exceed 5% of gross receipts, so the higher threshold is unavailable."
      );
    }
  };

  if (scheme === "old_44ad") {
    checkActivity(
      "general_business",
      "Section 44AD does not cover the selected activity."
    );

    requireEntity(
      ["individual", "huf", "firm"],
      "Section 44AD is limited to resident individuals, HUFs and firms other than LLPs."
    );

    checkYesNo(
      specifiedProfessionAnswer,
      "Specified-profession status",
      "yes"
    );

    checkYesNo(
      input.commissionOrBrokerageIncome,
      "Commission or brokerage income",
      "yes"
    );

    checkYesNo(
      input.agencyBusiness,
      "Agency business",
      "yes"
    );

    checkYesNo(
      input.claimsRelevantRestrictedDeduction,
      "Restricted deduction claim under the old Act",
      "yes"
    );

    checkYesNo(
      input.presumptiveLockoutApplies,
      "Section 44AD five-year lockout",
      "yes"
    );

    checkTurnoverLimit(
      20000000,
      30000000,
      "Section 44AD turnover or gross receipts"
    );
  }

  if (scheme === "old_44ada") {
    checkActivity(
      "specified_profession",
      "Section 44ADA requires a specified profession."
    );

    requireEntity(
      ["individual", "firm"],
      "Section 44ADA is limited to resident individuals and partnership firms other than LLPs."
    );

    checkYesNo(
      specifiedProfessionAnswer,
      "Specified-profession status under section 44AA(1)",
      "no"
    );

    checkTurnoverLimit(
      5000000,
      7500000,
      "Section 44ADA gross receipts"
    );
  }

  if (scheme === "old_44ae") {
    checkActivity(
      "goods_carriage",
      "Section 44AE requires a goods-carriage business."
    );

    checkYesNo(
      input.carriesOnGoodsCarriageBusiness,
      "Goods-carriage business activity",
      "no"
    );

    const count = input.goodsCarriagesOwnedAtAnyTime;

    if (
      typeof count !== "number" ||
      !Number.isInteger(count) ||
      count < 0
    ) {
      review(
        "The maximum number of goods carriages owned at any time must be supplied."
      );
    } else if (count > 10) {
      disqualify(
        "Section 44AE requires ownership of no more than ten goods carriages at any time during the previous year."
      );
    }
  }

  if (scheme === "new_section_58_business") {
    checkActivity(
      "general_business",
      "Section 58 Table serial number 1 does not cover the selected activity."
    );

    requireEntity(
      ["individual", "huf", "firm"],
      "Section 58 general business is limited to resident individuals, HUFs and firms other than LLPs."
    );

    checkYesNo(
      specifiedProfessionAnswer,
      "Specified-profession status under section 62(4)",
      "yes"
    );

    checkYesNo(
      input.commissionOrBrokerageIncome,
      "Commission or brokerage income",
      "yes"
    );

    checkYesNo(
      input.agencyBusiness,
      "Agency business",
      "yes"
    );

    checkYesNo(
      input.claimsRelevantRestrictedDeduction,
      "Chapter VIII-C deduction claim",
      "yes"
    );

    checkYesNo(
      input.presumptiveLockoutApplies,
      "Section 58 five-year lockout",
      "yes"
    );

    checkTurnoverLimit(
      20000000,
      30000000,
      "Section 58 general-business turnover or gross receipts"
    );
  }

  if (scheme === "new_section_58_profession") {
    checkActivity(
      "specified_profession",
      "Section 58 Table serial number 3 requires a specified profession."
    );

    requireEntity(
      ["individual", "firm"],
      "Section 58 specified-profession treatment is limited to resident individuals and firms other than LLPs."
    );

    checkYesNo(
      specifiedProfessionAnswer,
      "Specified-profession status under section 62(4)",
      "no"
    );

    checkTurnoverLimit(
      5000000,
      7500000,
      "Section 58 specified-profession gross receipts"
    );
  }

  if (scheme === "new_section_58_goods_carriage") {
    checkActivity(
      "goods_carriage",
      "Section 58 Table serial number 2 requires a goods-carriage business."
    );

    checkYesNo(
      input.carriesOnGoodsCarriageBusiness,
      "Goods-carriage business activity",
      "no"
    );

    const count = input.goodsCarriagesOwnedAtAnyTime;

    if (
      typeof count !== "number" ||
      !Number.isInteger(count) ||
      count < 0
    ) {
      review(
        "The maximum number of goods carriages owned at any time must be supplied."
      );
    } else if (count > 10) {
      disqualify(
        "Section 58 Table serial number 2 requires ownership of no more than ten goods carriages at any time during the tax year."
      );
    }
  }

  if (hasDisqualification) {
    return result(
      "ineligible",
      scheme,
      reasons,
      oldScheme
        ? "Income-tax Act, 1961"
        : "Income-tax Act, 2025"
    );
  }

  if (needsReview) {
    return result(
      "requires_review",
      scheme,
      reasons,
      oldScheme
        ? "Income-tax Act, 1961"
        : "Income-tax Act, 2025"
    );
  }

  return result(
    "eligible",
    scheme,
    ["All eligibility conditions represented by this checker are satisfied."],
    oldScheme
      ? "Income-tax Act, 1961"
      : "Income-tax Act, 2025"
  );
}
