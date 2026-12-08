import type { IndiaTaxPeriod, TaxpayerEntity, ResidentialStatus } from "./types.ts";
import { validateIndiaTaxPeriod } from "./period.ts";
import { getSpecialRateRuleForPeriod } from "./special-rate-catalogue.ts";

export type CapitalGainProvision = "section_196" | "section_198";

export type CapitalAssetCategory =
  | "equity_share"
  | "equity_oriented_fund_unit"
  | "business_trust_unit";

export type HoldingPeriodClassification = "short_term" | "long_term";

export type ExplicitTaxFact = "yes" | "no" | "unknown";

export interface SpecialRateCapitalGainLine {
  id: string;
  provision: CapitalGainProvision;
  gainRupees: number;
  assetCategory: CapitalAssetCategory;
  holdingPeriod: HoldingPeriodClassification;
  sttOnAcquisition: ExplicitTaxFact;
  sttOnTransfer: ExplicitTaxFact;
  ifscTransaction: ExplicitTaxFact;
}

export interface SpecialRateCapitalGainInput {
  period: IndiaTaxPeriod;
  taxpayer: {
    entity: TaxpayerEntity;
    residentialStatus: ResidentialStatus;
  };
  lines: SpecialRateCapitalGainLine[];
}

export type SpecialRateCapitalGainStatus =
  | "invalid_input"
  | "requires_information"
  | "needs_review";

export type CapitalGainLineStatus =
  | "qualifying"
  | "not_qualifying"
  | "requires_information"
  | "unsupported"
  | "invalid";

export interface SpecialRateCapitalGainLineResult {
  id: string;
  provision: CapitalGainProvision;
  status: CapitalGainLineStatus;
  grossGainRupees: number;
  thresholdAllocatedRupees: null;
  taxableGainRupees: number | null;
  estimatedTaxRupees: number | null;
  issues: string[];
}

export interface SpecialRateCapitalGainResult {
  status: SpecialRateCapitalGainStatus;
  periodValid: boolean;
  section196: {
    ratePercent: number | null;
    qualifyingGainRupees: number | null;
    taxableGainRupees: number | null;
    estimatedTaxRupees: number | null;
  };
  section198: {
    ratePercent: number | null;
    thresholdRupees: number | null;
    qualifyingAggregateGainRupees: number | null;
    thresholdAppliedRupees: number | null;
    taxableAggregateGainRupees: number | null;
    estimatedTaxRupees: number | null;
  };
  totalEstimatedSpecialRateTaxRupees: number | null;
  lines: SpecialRateCapitalGainLineResult[];
  warnings: string[];
  finalTaxLiabilityCalculated: false;
  finalTaxLiabilityRupees: null;
}

const SECTION_196_ID = "ty-2026-27-2025-196";
const SECTION_198_ID = "ty-2026-27-2025-198";
const SECTION_198_THRESHOLD = 125000;

function roundRupees(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isValidAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isValidFact(value: unknown): value is ExplicitTaxFact {
  return value === "yes" || value === "no" || value === "unknown";
}

function getFactIssues(line: SpecialRateCapitalGainLine): string[] {
  const issues: string[] = [];

  if (!isValidFact(line.sttOnAcquisition)) {
    issues.push("STT-on-acquisition fact must be explicitly yes, no, or unknown.");
  }

  if (!isValidFact(line.sttOnTransfer)) {
    issues.push("STT-on-transfer fact must be explicitly yes, no, or unknown.");
  }

  return issues;
}

function evaluateEligibility(
  line: SpecialRateCapitalGainLine
): { status: CapitalGainLineStatus; issues: string[] } {
  const issues: string[] = [];

  if (!isValidFact(line.ifscTransaction)) {
    return {
      status: "invalid",
      issues: ["IFSC transaction status must be explicitly yes, no, or unknown."],
    };
  }

  if (line.ifscTransaction === "yes") {
    return {
      status: "unsupported",
      issues: ["IFSC transaction eligibility is outside this calculation's supported scope."],
    };
  }

  if (line.ifscTransaction === "unknown") {
    return {
      status: "requires_information",
      issues: ["IFSC transaction status must be confirmed."],
    };
  }

  if (
    line.assetCategory !== "equity_share" &&
    line.assetCategory !== "equity_oriented_fund_unit" &&
    line.assetCategory !== "business_trust_unit"
  ) {
    return {
      status: "invalid",
      issues: ["Unsupported or invalid capital asset category."],
    };
  }

  if (
    line.holdingPeriod !== "short_term" &&
    line.holdingPeriod !== "long_term"
  ) {
    return {
      status: "invalid",
      issues: ["Holding period must be explicitly short-term or long-term."],
    };
  }

  if (line.provision === "section_196" && line.holdingPeriod !== "short_term") {
    return {
      status: "not_qualifying",
      issues: ["Section 196 calculation requires short-term capital gains."],
    };
  }

  if (line.provision === "section_198" && line.holdingPeriod !== "long_term") {
    return {
      status: "not_qualifying",
      issues: ["Section 198 calculation requires long-term capital gains."],
    };
  }

  const factIssues = getFactIssues(line);
  if (factIssues.length > 0) {
    return { status: "invalid", issues: factIssues };
  }

  if (line.sttOnTransfer === "unknown") {
    return {
      status: "requires_information",
      issues: ["STT-on-transfer status must be confirmed."],
    };
  }

  if (line.sttOnTransfer === "no") {
    return {
      status: "not_qualifying",
      issues: ["STT-on-transfer requirement is not satisfied."],
    };
  }

  if (
    line.provision === "section_198" &&
    line.assetCategory === "equity_share"
  ) {
    if (line.sttOnAcquisition === "unknown") {
      return {
        status: "requires_information",
        issues: ["For equity shares under Section 198, STT on acquisition must be confirmed."],
      };
    }

    if (line.sttOnAcquisition === "no") {
      return {
        status: "not_qualifying",
        issues: ["Section 198 equity-share acquisition STT requirement is not satisfied."],
      };
    }
  }

  return { status: "qualifying", issues };
}

function emptyResult(
  status: SpecialRateCapitalGainStatus,
  periodValid: boolean,
  warnings: string[],
  lines: SpecialRateCapitalGainLineResult[] = []
): SpecialRateCapitalGainResult {
  return {
    status,
    periodValid,
    section196: {
      ratePercent: null,
      qualifyingGainRupees: null,
      taxableGainRupees: null,
      estimatedTaxRupees: null,
    },
    section198: {
      ratePercent: null,
      thresholdRupees: null,
      qualifyingAggregateGainRupees: null,
      thresholdAppliedRupees: null,
      taxableAggregateGainRupees: null,
      estimatedTaxRupees: null,
    },
    totalEstimatedSpecialRateTaxRupees: null,
    lines,
    warnings,
    finalTaxLiabilityCalculated: false,
    finalTaxLiabilityRupees: null,
  };
}

export function calculateSpecialRateCapitalGains(
  input: SpecialRateCapitalGainInput
): SpecialRateCapitalGainResult {
  const warnings = [
    "Special-rate tax amounts are withheld pending legal rule verification; this is not a final tax liability.",
    "Rebate, surcharge, cess, tax credits, balance payable, and other special provisions are not calculated.",
    "Basic-exemption adjustments are not calculated or inferred.",
    "Legal rule verification remains pending.",
  ];

  const periodValidation = validateIndiaTaxPeriod(input.period);

  if (!periodValidation.valid) {
    return emptyResult("invalid_input", false, [
      ...warnings,
      ...periodValidation.errors,
    ]);
  }

  if (
    input.period.kind !== "tax_year" ||
    input.period.act !== "income_tax_act_2025" ||
    input.period.taxYear !== "2026-27" ||
    input.period.financialYear !== "2026-27"
  ) {
    return emptyResult("invalid_input", true, [
      ...warnings,
      "This calculator only supports TY 2026-27 under the Income-tax Act, 2025.",
    ]);
  }

  if (!Array.isArray(input.lines)) {
    return emptyResult("invalid_input", true, [
      ...warnings,
      "Capital-gain lines must be supplied as an array.",
    ]);
  }

  const section196Rule = getSpecialRateRuleForPeriod(
    SECTION_196_ID,
    input.period
  );
  const section198Rule = getSpecialRateRuleForPeriod(
    SECTION_198_ID,
    input.period
  );

  if (!section196Rule || !section198Rule) {
    return emptyResult("invalid_input", true, [
      ...warnings,
      "The special-rate catalogue does not contain the required verified period entries.",
    ]);
  }

  const seenIds = new Set<string>();
  const assessed: SpecialRateCapitalGainLineResult[] = [];

  for (const line of input.lines) {
    const lineIssues: string[] = [];

    if (!line || typeof line !== "object") {
      return emptyResult("invalid_input", true, [
        ...warnings,
        "A capital-gain line is malformed.",
      ]);
    }

    if (typeof line.id !== "string" || line.id.trim() === "") {
      lineIssues.push("Line ID is required.");
    } else if (seenIds.has(line.id)) {
      lineIssues.push("Capital-gain line IDs must be unique.");
    } else {
      seenIds.add(line.id);
    }

    if (!isValidAmount(line.gainRupees)) {
      lineIssues.push("Gain amount must be a finite, non-negative rupee amount.");
    }

    if (line.provision !== "section_196" && line.provision !== "section_198") {
      lineIssues.push("Unsupported special-rate provision.");
    }

    if (lineIssues.length > 0) {
      assessed.push({
        id: typeof line.id === "string" ? line.id : "",
        provision: line.provision === "section_198" ? "section_198" : "section_196",
        status: "invalid",
        grossGainRupees: 0,
        thresholdAllocatedRupees: null,
        taxableGainRupees: null,
        estimatedTaxRupees: null,
        issues: lineIssues,
      });
      continue;
    }

    const eligibility = evaluateEligibility(line);

    assessed.push({
      id: line.id,
      provision: line.provision,
      status: eligibility.status,
      grossGainRupees: line.gainRupees,
      thresholdAllocatedRupees: null,
      taxableGainRupees: null,
      estimatedTaxRupees: null,
      issues: eligibility.issues,
    });
  }

  if (assessed.some((line) => line.status === "invalid")) {
    const result = emptyResult("invalid_input", true, warnings, assessed);
    return result;
  }

  const requiresInformation = assessed.some(
    (line) => line.status === "requires_information"
  );

  const rulesVerified =
    section196Rule.verificationStatus === "verified" &&
    section198Rule.verificationStatus === "verified";

  if (!rulesVerified || requiresInformation) {
    return emptyResult(
      requiresInformation ? "requires_information" : "needs_review",
      true,
      [
        ...warnings,
        ...(!rulesVerified
          ? ["Special-rate amounts are withheld because the required catalogue rules are not verified."]
          : []),
      ],
      assessed
    );
  }

  let section196Qualifying = 0;
  let section198Qualifying = 0;

  for (const line of assessed) {
    if (line.status !== "qualifying") continue;

    if (line.provision === "section_196") {
      section196Qualifying += line.grossGainRupees;
    } else {
      section198Qualifying += line.grossGainRupees;
    }
  }

  for (const line of assessed) {
    if (
      line.status !== "qualifying" ||
      line.provision !== "section_196"
    ) {
      continue;
    }

    line.taxableGainRupees = line.grossGainRupees;
    line.estimatedTaxRupees = roundRupees(
      line.taxableGainRupees * 0.2
    );
  }

  const section196Tax = roundRupees(
    assessed
      .filter(
        (
          line,
        ): line is typeof line & { estimatedTaxRupees: number } =>
          line.status === "qualifying" &&
          line.provision === "section_196" &&
          typeof line.estimatedTaxRupees === "number" &&
          Number.isFinite(line.estimatedTaxRupees)
      )
      .reduce((sum, line) => sum + line.estimatedTaxRupees, 0)
  );

  const section198Tax = roundRupees(
    Math.max(0, section198Qualifying - SECTION_198_THRESHOLD) * 0.125
  );


  return {
    status: requiresInformation ? "requires_information" : "needs_review",
    periodValid: true,
    section196: {
      ratePercent: 20,
      qualifyingGainRupees: roundRupees(section196Qualifying),
      taxableGainRupees: roundRupees(section196Qualifying),
      estimatedTaxRupees: section196Tax,
    },
    section198: {
      ratePercent: 12.5,
      thresholdRupees: SECTION_198_THRESHOLD,
      qualifyingAggregateGainRupees: roundRupees(section198Qualifying),
      thresholdAppliedRupees: roundRupees(
        Math.min(section198Qualifying, SECTION_198_THRESHOLD)
      ),
      taxableAggregateGainRupees: roundRupees(
        Math.max(0, section198Qualifying - SECTION_198_THRESHOLD)
      ),
      estimatedTaxRupees: section198Tax,
    },
    totalEstimatedSpecialRateTaxRupees: roundRupees(
      section196Tax + section198Tax
    ),
    lines: assessed,
    warnings,
    finalTaxLiabilityCalculated: false,
    finalTaxLiabilityRupees: null,
  };
}
