export type GstReadinessStatus =
  | "incomplete"
  | "ready_for_review"
  | "out_of_scope";

export type GstRegistrationStatus =
  | "registered"
  | "not_registered"
  | "unknown";

export type GstRecipientType =
  | "business"
  | "individual"
  | "unknown";

export type GstIntermediaryStatus = "yes" | "no" | "unknown";
export type GstSupplyType = "goods" | "services" | "mixed" | "unknown";
export type GstYesNoUnknown = "yes" | "no" | "unknown";

export interface GstReadinessIncomeSource {
  name?: unknown;
  recipientType?: unknown;
  intermediary?: unknown;
  supplyDescription?: unknown;
  recipientCountryCode?: unknown;
  recipientState?: unknown;
  supplyType?: unknown;
  considerationAmount?: unknown;
  considerationCurrency?: unknown;
  paymentReceivedInForeignCurrency?: unknown;
  recipientIsRelatedParty?: unknown;
  supplierAndRecipientDistinctEstablishments?: unknown;
}

export interface GstReadinessInput {
  supplierCountryCode?: unknown;
  supplierState?: unknown;
  registrationStatus?: unknown;
  businessConstitution?: unknown;
  panAggregateTurnoverPreviousFy?: unknown;
  panAggregateTurnoverCurrentFy?: unknown;
  turnoverCurrency?: unknown;
  financialYear?: unknown;
  compositionSchemeStatus?: unknown;
  incomeSources?: unknown;
}

export interface GstReadinessSourceReview {
  sourceName: string;
  missingFacts: string[];
  reviewFlags: string[];
}

export interface GstReadinessAssessment {
  status: GstReadinessStatus;
  message: string;
  missingFields: string[];
  reviewFlags: string[];
  sourceReviews: GstReadinessSourceReview[];
  determinationPerformed: false;
}

const MAX_INCOME_SOURCES = 100;
const MAX_SOURCE_NAME_LENGTH = 100;
const MAX_SUPPLY_DESCRIPTION_LENGTH = 500;
const MAX_TURNOVER = 1_000_000_000_000_000;

const INDIAN_STATES_AND_UTS = new Set([
  "andhra pradesh", "arunachal pradesh", "assam", "bihar", "chhattisgarh",
  "goa", "gujarat", "haryana", "himachal pradesh", "jharkhand", "karnataka",
  "kerala", "madhya pradesh", "maharashtra", "manipur", "meghalaya", "mizoram",
  "nagaland", "odisha", "punjab", "rajasthan", "sikkim", "tamil nadu",
  "telangana", "tripura", "uttar pradesh", "uttarakhand", "west bengal",
  "andaman and nicobar islands", "chandigarh",
  "dadra and nagar haveli and daman and diu", "delhi", "nct of delhi",
  "jammu and kashmir", "ladakh", "lakshadweep", "puducherry",
]);

const COUNTRY_CODE = /^[A-Z]{2}$/;
const FINANCIAL_YEAR = /^(20\d{2})[-\u2013](\d{2}|\d{4})$/;

function isValidFinancialYear(value: string): boolean {
  const match = FINANCIAL_YEAR.exec(value);
  if (!match) return false;

  const startYear = Number(match[1]);
  const endPart = match[2];
  const endYear = endPart.length === 2
    ? Math.floor(startYear / 100) * 100 + Number(endPart)
    : Number(endPart);

  return startYear >= 2000 &&
    startYear <= 2098 &&
    endYear === startYear + 1;
}

function safeString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isYesNoUnknown(value: unknown): value is GstYesNoUnknown {
  return value === "yes" || value === "no" || value === "unknown";
}

function parseNonNegativeAmount(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 && value <= MAX_TURNOVER
      ? value
      : null;
  }
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= MAX_TURNOVER
    ? parsed
    : null;
}

function incomplete(
  missingFields: string[],
  reviewFlags: string[] = [],
  sourceReviews: GstReadinessSourceReview[] = [],
): GstReadinessAssessment {
  return {
    status: "incomplete",
    message:
      "Basic supplier and supply information is incomplete. Complete the listed facts before requesting a GST review.",
    missingFields,
    reviewFlags,
    sourceReviews,
    determinationPerformed: false,
  };
}

/**
 * Collects and validates factual inputs for a later GST review.
 *
 * This is deliberately not a GST legal engine. It does not decide registration
 * liability, aggregate-turnover treatment, taxability, place of supply,
 * export-of-services status, intermediary classification, zero-rating,
 * reverse charge, applicable rates, or GST liability.
 */
export function assessGstReadiness(input: unknown): GstReadinessAssessment {
  if (!isRecord(input)) return incomplete(["Provide supplier information."]);

  const country = safeString(input.supplierCountryCode).toUpperCase();
  if (!COUNTRY_CODE.test(country)) {
    return incomplete(["Enter a valid two-letter supplier country code."]);
  }

  if (country !== "IN") {
    return {
      status: "out_of_scope",
      message:
        "This assessment collects facts for an Indian GST review only. It does not assess VAT or GST obligations in another country.",
      missingFields: [],
      reviewFlags: [],
      sourceReviews: [],
      determinationPerformed: false,
    };
  }

  const missing: string[] = [];
  const reviewFlags: string[] = [];
  const supplierState = safeString(input.supplierState)
    .replace(/\s+/g, " ").toLowerCase();

  if (!supplierState) {
    missing.push("Enter the supplier's Indian state or union territory.");
  } else if (!INDIAN_STATES_AND_UTS.has(supplierState)) {
    missing.push("Enter a recognized Indian state or union territory name.");
  }

  if (
    input.registrationStatus !== "registered" &&
    input.registrationStatus !== "not_registered"
  ) {
    missing.push("Confirm whether the supplier is GST registered.");
  }

  const constitution = safeString(input.businessConstitution);
  if (!constitution) {
    reviewFlags.push("Business constitution has not been supplied.");
  } else if (![
    "individual", "sole_proprietorship", "partnership", "llp",
    "private_limited", "public_limited", "huf", "other",
  ].includes(constitution)) {
    missing.push("Select a valid business constitution.");
  }

  const turnoverCurrency = safeString(input.turnoverCurrency).toUpperCase();
  if (input.panAggregateTurnoverPreviousFy !== undefined &&
      input.panAggregateTurnoverPreviousFy !== null &&
      input.panAggregateTurnoverPreviousFy !== "") {
    if (turnoverCurrency !== "INR" ||
        parseNonNegativeAmount(input.panAggregateTurnoverPreviousFy) === null) {
      missing.push("Previous financial-year PAN aggregate turnover must be a valid non-negative INR amount.");
    }
  } else {
    reviewFlags.push("Previous financial-year PAN aggregate turnover has not been supplied.");
  }

  if (input.panAggregateTurnoverCurrentFy !== undefined &&
      input.panAggregateTurnoverCurrentFy !== null &&
      input.panAggregateTurnoverCurrentFy !== "") {
    if (turnoverCurrency !== "INR" ||
        parseNonNegativeAmount(input.panAggregateTurnoverCurrentFy) === null) {
      missing.push("Current financial-year PAN aggregate turnover must be a valid non-negative INR amount.");
    }
  } else {
    reviewFlags.push("Current financial-year PAN aggregate turnover has not been supplied.");
  }

  if (turnoverCurrency && turnoverCurrency !== "INR") {
    missing.push("Turnover amounts for this Indian GST readiness assessment must be entered in INR.");
  }

  const financialYear = safeString(input.financialYear);
  if (financialYear && !isValidFinancialYear(financialYear)) {
    missing.push("Enter the financial year in a format such as 2026-27.");
  } else if (!financialYear) {
    reviewFlags.push("The financial year for turnover figures has not been supplied.");
  }

  const composition = safeString(input.compositionSchemeStatus);
  if (composition && !["yes", "no", "unknown", "not_applicable"].includes(composition)) {
    missing.push("Select a valid composition-scheme status.");
  } else if (!composition || composition === "unknown") {
    reviewFlags.push("Composition-scheme status is unknown or has not been supplied.");
  }

  if (!Array.isArray(input.incomeSources) || input.incomeSources.length === 0) {
    missing.push("Add at least one income source and its supply information.");
    return incomplete(missing, reviewFlags);
  }
  if (input.incomeSources.length > MAX_INCOME_SOURCES) {
    missing.push(`Use no more than ${MAX_INCOME_SOURCES} income sources in one assessment.`);
    return incomplete(missing, reviewFlags);
  }

  const sourceReviews: GstReadinessSourceReview[] = [];
  input.incomeSources.forEach((rawSource, index) => {
    const n = index + 1;
    if (!isRecord(rawSource)) {
      missing.push(`Income source ${n}: provide a valid source record.`);
      return;
    }

    const rawName = safeString(rawSource.name);
    const name = rawName || `Income source ${n}`;
    const sourceMissing: string[] = [];
    const sourceFlags: string[] = [];

    if (typeof rawSource.name !== "undefined" && rawSource.name !== null &&
        typeof rawSource.name !== "string") {
      sourceMissing.push("Source name must be text.");
    } else if (rawName.length > MAX_SOURCE_NAME_LENGTH) {
      sourceMissing.push(`Source name must be ${MAX_SOURCE_NAME_LENGTH} characters or fewer.`);
    }

    if (!["business", "individual"].includes(String(rawSource.recipientType))) {
      sourceMissing.push("Confirm the recipient legal type.");
    }
    if (rawSource.intermediary !== "yes" && rawSource.intermediary !== "no") {
      sourceMissing.push("Confirm whether an intermediary is involved.");
    }

    if (typeof rawSource.supplyDescription !== "undefined" &&
        typeof rawSource.supplyDescription !== "string") {
      sourceMissing.push("Supply description must be text.");
    } else {
      const description = safeString(rawSource.supplyDescription);
      if (!description) sourceMissing.push("Describe the service or supply.");
      else if (description.length > MAX_SUPPLY_DESCRIPTION_LENGTH) {
        sourceMissing.push(`Supply description must be ${MAX_SUPPLY_DESCRIPTION_LENGTH} characters or fewer.`);
      }
    }

    const recipientCountry = safeString(rawSource.recipientCountryCode).toUpperCase();
    if (!recipientCountry) sourceFlags.push("Recipient country has not been supplied.");
    else if (!COUNTRY_CODE.test(recipientCountry)) {
      sourceMissing.push("Recipient country must be a valid two-letter country code.");
    }

    const recipientStateValue = rawSource.recipientState;
    const recipientState = safeString(recipientStateValue);

    if (recipientStateValue !== undefined &&
        recipientStateValue !== null &&
        typeof recipientStateValue !== "string") {
      sourceMissing.push("Recipient state or region must be text.");
    } else if (recipientState.length > 100) {
      sourceMissing.push("Recipient state or region must be 100 characters or fewer.");
    } else if (recipientCountry === "IN" && !recipientState) {
      sourceFlags.push("Indian recipient state or union territory has not been supplied.");
    }

    const supplyType = safeString(rawSource.supplyType);
    if (!supplyType || supplyType === "unknown") {
      sourceFlags.push("Supply classification (goods/services/mixed) has not been confirmed.");
    } else if (!["goods", "services", "mixed"].includes(supplyType)) {
      sourceMissing.push("Select goods, services or mixed supply.");
    }

    const amountProvided = rawSource.considerationAmount !== undefined &&
      rawSource.considerationAmount !== null && rawSource.considerationAmount !== "";
    if (amountProvided) {
      if (parseNonNegativeAmount(rawSource.considerationAmount) === null) {
        sourceMissing.push("Supply consideration must be a valid non-negative amount.");
      }
      const currency = safeString(rawSource.considerationCurrency).toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) {
        sourceMissing.push("Enter a valid three-letter consideration currency.");
      }
    } else {
      sourceFlags.push("Transaction consideration amount and currency have not been supplied.");
    }

    if (!isYesNoUnknown(rawSource.paymentReceivedInForeignCurrency)) {
      sourceFlags.push("Foreign-currency payment receipt status has not been confirmed.");
    } else if (rawSource.paymentReceivedInForeignCurrency === "unknown") {
      sourceFlags.push("Foreign-currency payment receipt status remains unknown.");
    }

    if (!isYesNoUnknown(rawSource.recipientIsRelatedParty)) {
      sourceFlags.push("Related-party status has not been confirmed.");
    } else if (rawSource.recipientIsRelatedParty === "unknown") {
      sourceFlags.push("Related-party status remains unknown.");
    }

    if (!isYesNoUnknown(rawSource.supplierAndRecipientDistinctEstablishments)) {
      sourceFlags.push("Distinct-establishment facts have not been confirmed.");
    } else if (rawSource.supplierAndRecipientDistinctEstablishments === "unknown") {
      sourceFlags.push("Distinct-establishment facts remain unknown.");
    }

    sourceMissing.forEach((item) => missing.push(`${name}: ${item}`));
    sourceReviews.push({
      sourceName: name,
      missingFacts: sourceMissing,
      reviewFlags: sourceFlags,
    });
  });

  if (missing.length > 0) return incomplete(missing, reviewFlags, sourceReviews);

  return {
    status: "ready_for_review",
    message:
      "The supplied facts passed basic input validation. Missing optional legal-review facts are listed as review flags. This is not a GST registration, taxability, export, place-of-supply or liability determination.",
    missingFields: [],
    reviewFlags,
    sourceReviews,
    determinationPerformed: false,
  };
}
