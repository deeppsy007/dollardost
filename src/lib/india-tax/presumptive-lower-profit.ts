import type { IndiaTaxPeriod } from "./types";
import { validateIndiaTaxPeriod } from "./period.ts";
import {
  classifySpecifiedProfession,
  type ProfessionId,
  type ProfessionClassification,
} from "./profession-catalogue.ts";

export type LowerProfitStatus =
  | "not_applicable"
  | "needs_information"
  | "threshold_not_exceeded"
  | "audit_triggered"
  | "requires_review";

export type LowerProfitInput = {
  period: unknown;
  taxpayerEntity: "individual" | "firm";
  residentialStatus:
    | "resident"
    | "resident_not_ordinarily_resident"
    | "non_resident"
    | "undetermined";
  taxRegime: "old" | "new" | "undetermined";
  ageDuringPeriod?: number;
  grossReceiptsRupees: number;
  actualProfitRupees?: number;
  totalIncomeRupees?: number;
  eligibilityStatus: "eligible" | "ineligible" | "requires_review";
  professionId: ProfessionId;
};

export interface LowerProfitAssessment {
  status: LowerProfitStatus;
  lowerProfitCondition: "yes" | "no" | "unknown";
  thresholdRupees: number | null;
  totalIncomeExceedsThreshold: boolean | null;
  booksStatus:
    | "required_under_section_62"
    | "requires_separate_section_44AA_review"
    | "not_determined";
  auditStatus:
    | "triggered_under_section_44ADA_4"
    | "triggered_under_section_58_3"
    | "not_triggered"
    | "not_determined";
  professionClassification: ProfessionClassification;
  reasons: string[];
  source: {
    provision: string;
    thresholdBasis: string;
  };
}

type Act = "old" | "new";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validMoney(value: unknown): value is number {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0;
}

function resolveAct(period: unknown): Act | null {
  if (!isRecord(period)) return null;

  try {
    if (!validateIndiaTaxPeriod(period as unknown as IndiaTaxPeriod).valid) {
      return null;
    }
  } catch {
    return null;
  }

  if (
    period.kind === "assessment_year" &&
    period.act === "income_tax_act_1961"
  ) return "old";

  if (
    period.kind === "tax_year" &&
    period.act === "income_tax_act_2025"
  ) return "new";

  return null;
}

function resolveBooksStatus(
  act: Act,
  classification: ProfessionClassification,
): LowerProfitAssessment["booksStatus"] {
  if (classification.specifiedProfessionAnswer !== "yes") {
    return "not_determined";
  }

  return act === "new"
    ? "required_under_section_62"
    : "requires_separate_section_44AA_review";
}

function resolveThreshold(
  input: LowerProfitInput,
  act: Act,
): { amount: number; basis: string } | null {
  if (input.taxpayerEntity === "firm") {
    return {
      amount: 0,
      basis: "Firm: no individual basic exemption threshold applied",
    };
  }

  if (input.taxRegime === "undetermined") return null;

  if (act === "old" && input.taxRegime === "new") {
    return {
      amount: 400000,
      basis: "AY 2026-27: new-regime threshold; verify applicable law and taxpayer facts",
    };
  }

  if (act === "new" && input.taxRegime === "new") {
    return {
      amount: 400000,
      basis: "TY 2026-27: section 202 threshold; verify applicable law and taxpayer facts",
    };
  }

  if (input.taxRegime !== "old") return null;

  if (
    input.residentialStatus === "resident" ||
    input.residentialStatus === "resident_not_ordinarily_resident"
  ) {
    if (
      input.ageDuringPeriod === undefined ||
      !Number.isInteger(input.ageDuringPeriod) ||
      input.ageDuringPeriod < 0
    ) return null;

    if (input.ageDuringPeriod >= 80) {
      return {
        amount: 500000,
        basis: "Old regime: resident super-senior individual threshold; verify applicable law",
      };
    }

    if (input.ageDuringPeriod >= 60) {
      return {
        amount: 300000,
        basis: "Old regime: resident senior individual threshold; verify applicable law",
      };
    }
  }

  return {
    amount: 250000,
    basis: "Old regime: general individual threshold; verify applicable law",
  };
}

export function assessPresumptiveLowerProfit(
  rawInput: unknown,
): LowerProfitAssessment {
  const emptyClassification = classifySpecifiedProfession(null, null);

  const empty = (
    status: LowerProfitStatus,
    reason: string,
    provision = "Input validation",
  ): LowerProfitAssessment => ({
    status,
    lowerProfitCondition: "unknown",
    thresholdRupees: null,
    totalIncomeExceedsThreshold: null,
    booksStatus: "not_determined",
    auditStatus: "not_determined",
    professionClassification: emptyClassification,
    reasons: [reason],
    source: { provision, thresholdBasis: "Not resolved" },
  });

  if (!isRecord(rawInput)) {
    return empty("needs_information", "Assessment input must be an object.");
  }

  const input = rawInput as unknown as LowerProfitInput;
  const act = resolveAct(input.period);

  if (!act) {
    return empty(
      "requires_review",
      "The selected tax period is invalid or unsupported.",
    );
  }

  const professionClassification = classifySpecifiedProfession(
    input.period,
    input.professionId,
  );

  const provision = act === "old"
    ? "Income-tax Act, 1961 - section 44ADA(4)"
    : "Income-tax Act, 2025 - sections 58(3), 62 and 63";

  const booksStatus = resolveBooksStatus(act, professionClassification);

  const baseReasons = [
    `Profession classification: ${professionClassification.status}.`,
    professionClassification.explanation,
  ];

  if (
    input.taxpayerEntity !== "individual" &&
    input.taxpayerEntity !== "firm"
  ) {
    return {
      ...empty("requires_review", "The taxpayer entity is not supported.", provision),
      professionClassification,
      booksStatus,
      reasons: [...baseReasons, "Taxpayer entity is not supported."],
    };
  }

  if (
    input.residentialStatus === "undetermined" ||
    !["resident", "resident_not_ordinarily_resident", "non_resident"].includes(
      input.residentialStatus,
    )
  ) {
    return {
      ...empty("needs_information", "Confirm residential status.", provision),
      professionClassification,
      booksStatus,
      reasons: [...baseReasons, "Confirm residential status before assessing the audit trigger."],
    };
  }

  // Books obligations are assessed independently of presumptive eligibility.
  if (input.eligibilityStatus === "ineligible") {
    return {
      ...empty(
        "not_applicable",
        "The taxpayer is not eligible for the presumptive scheme; the scheme's lower-profit audit test does not apply.",
        provision,
      ),
      professionClassification,
      booksStatus,
      auditStatus: "not_triggered",
      reasons: [
        ...baseReasons,
        "Section 58/44ADA presumptive eligibility was not established.",
        booksStatus === "required_under_section_62"
          ? "The Section 62 books obligation remains independently applicable."
          : booksStatus === "requires_separate_section_44AA_review"
            ? "Review any independent Section 44AA books obligation separately."
            : "The independent books position remains unresolved and requires review.",
      ],
    };
  }

  if (input.eligibilityStatus !== "eligible") {
    return {
      ...empty(
        "requires_review",
        "Presumptive eligibility has not been established.",
        provision,
      ),
      professionClassification,
      booksStatus,
      reasons: [
        ...baseReasons,
        "The lower-profit audit test cannot be concluded until presumptive eligibility is established.",
        booksStatus === "required_under_section_62"
          ? "The Section 62 books obligation remains independently applicable."
          : "The independent books position must be reviewed separately.",
      ],
    };
  }

  if (professionClassification.specifiedProfessionAnswer !== "yes") {
    return {
      ...empty(
        "requires_review",
        "The profession catalogue does not establish this activity as a specified profession.",
        provision,
      ),
      professionClassification,
      booksStatus,
      reasons: [
        ...baseReasons,
        "Do not infer specified-profession status from an unlisted or unresolved category.",
        "Check the exact activity and any applicable notification before proceeding.",
      ],
    };
  }

  if (!validMoney(input.grossReceiptsRupees) || input.grossReceiptsRupees <= 0) {
    return {
      ...empty("needs_information", "Enter valid gross professional receipts greater than zero.", provision),
      professionClassification,
      booksStatus,
      reasons: [...baseReasons, "Enter valid gross professional receipts greater than zero."],
    };
  }

  if (
    input.actualProfitRupees === undefined ||
    !validMoney(input.actualProfitRupees) ||
    input.actualProfitRupees > input.grossReceiptsRupees
  ) {
    return {
      ...empty("needs_information", "Enter actual professional profit not exceeding gross receipts.", provision),
      professionClassification,
      booksStatus,
      reasons: [...baseReasons, "Enter actual professional profit not exceeding gross receipts."],
    };
  }

  const presumptiveBenchmark = input.grossReceiptsRupees * 0.5;
  const lowerProfit = input.actualProfitRupees < presumptiveBenchmark;

  if (!lowerProfit) {
    return {
      status: "not_applicable",
      lowerProfitCondition: "no",
      thresholdRupees: null,
      totalIncomeExceedsThreshold: null,
      booksStatus,
      auditStatus: "not_triggered",
      professionClassification,
      reasons: [
        ...baseReasons,
        "Actual professional profit is not below the 50% benchmark used for this lower-profit test.",
        act === "new"
          ? "Section 62(1)(a) books requirements remain independently applicable."
          : "Any independent books-maintenance obligation under Section 44AA must be reviewed separately.",
      ],
      source: {
        provision,
        thresholdBasis: "Threshold not needed because the lower-profit condition is not met",
      },
    };
  }

  if (!validMoney(input.totalIncomeRupees)) {
    return {
      status: "needs_information",
      lowerProfitCondition: "yes",
      thresholdRupees: null,
      totalIncomeExceedsThreshold: null,
      booksStatus,
      auditStatus: "not_determined",
      professionClassification,
      reasons: [
        ...baseReasons,
        "Actual professional profit is below the 50% benchmark.",
        "Enter total income for the relevant tax period to assess the audit trigger.",
      ],
      source: {
        provision,
        thresholdBasis: "Awaiting total income and threshold inputs",
      },
    };
  }

  const threshold = resolveThreshold(input, act);

  if (!threshold) {
    return {
      status: "needs_information",
      lowerProfitCondition: "yes",
      thresholdRupees: null,
      totalIncomeExceedsThreshold: null,
      booksStatus,
      auditStatus: "not_determined",
      professionClassification,
      reasons: [
        ...baseReasons,
        "Actual professional profit is below the 50% benchmark.",
        "Tax regime and/or age information is required to resolve the applicable threshold.",
      ],
      source: {
        provision,
        thresholdBasis: "Not resolved",
      },
    };
  }

  const exceeds = input.totalIncomeRupees > threshold.amount;

  return {
    status: exceeds ? "audit_triggered" : "threshold_not_exceeded",
    lowerProfitCondition: "yes",
    thresholdRupees: threshold.amount,
    totalIncomeExceedsThreshold: exceeds,
    booksStatus,
    auditStatus: exceeds
      ? act === "old"
        ? "triggered_under_section_44ADA_4"
        : "triggered_under_section_58_3"
      : "not_triggered",
    professionClassification,
    reasons: [
      ...baseReasons,
      "Actual professional profit is below 50% of gross professional receipts.",
      `Total income ${exceeds ? "exceeds" : "does not exceed"} the currently configured threshold of INR ${threshold.amount}.`,
      "The threshold values are configuration inputs and must be verified against the applicable law before treating this result as a final legal conclusion.",
      exceeds
        ? act === "old"
          ? "The Section 44ADA(4) lower-profit audit condition is met, subject to confirmation of all statutory conditions."
          : "The Section 58(3) lower-profit audit condition is met, subject to confirmation of all statutory conditions."
        : act === "new"
          ? "The Section 58(3) audit condition is not met; Section 62(1)(a) books requirements remain independently applicable."
          : "The Section 44ADA(4) audit condition is not met; review any independent Section 44AA books requirement separately.",
    ],
    source: {
      provision,
      thresholdBasis: threshold.basis,
    },
  };
}