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

export type GstIntermediaryStatus =
  | "yes"
  | "no"
  | "unknown";

export interface GstReadinessIncomeSource {
  name?: unknown;
  recipientType?: unknown;
  intermediary?: unknown;
  supplyDescription?: unknown;
}

export interface GstReadinessInput {
  supplierCountryCode?: unknown;
  supplierState?: unknown;
  registrationStatus?: unknown;
  incomeSources?: unknown;
}

export interface GstReadinessAssessment {
  status: GstReadinessStatus;
  message: string;
  missingFields: string[];
}

const MAX_INCOME_SOURCES = 100;
const MAX_SOURCE_NAME_LENGTH = 100;
const MAX_SUPPLY_DESCRIPTION_LENGTH = 500;

const INDIAN_STATES_AND_UTS = new Set([
  "andhra pradesh",
  "arunachal pradesh",
  "assam",
  "bihar",
  "chhattisgarh",
  "goa",
  "gujarat",
  "haryana",
  "himachal pradesh",
  "jharkhand",
  "karnataka",
  "kerala",
  "madhya pradesh",
  "maharashtra",
  "manipur",
  "meghalaya",
  "mizoram",
  "nagaland",
  "odisha",
  "punjab",
  "rajasthan",
  "sikkim",
  "tamil nadu",
  "telangana",
  "tripura",
  "uttar pradesh",
  "uttarakhand",
  "west bengal",
  "andaman and nicobar islands",
  "chandigarh",
  "dadra and nagar haveli and daman and diu",
  "delhi",
  "nct of delhi",
  "jammu and kashmir",
  "ladakh",
  "lakshadweep",
  "puducherry",
]);

function safeString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function incomplete(missingFields: string[]): GstReadinessAssessment {
  return {
    status: "incomplete",
    message:
      "Basic supplier and supply information is incomplete. Complete the listed facts before requesting a GST review.",
    missingFields,
  };
}

/**
 * Collects information needed for a later human GST review.
 *
 * This function intentionally does not determine taxability, registration
 * obligations, place of supply, export status, zero-rating, reverse charge,
 * rates, or GST liability.
 */
export function assessGstReadiness(
  input: unknown,
): GstReadinessAssessment {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return incomplete(["Provide supplier information."]);
  }

  const data = input as GstReadinessInput;

  const country = safeString(data.supplierCountryCode).toUpperCase();

  if (!/^[A-Z]{2}$/.test(country)) {
    return incomplete(["Enter a valid two-letter supplier country code."]);
  }

  if (country !== "IN") {
    return {
      status: "out_of_scope",
      message:
        "This assessment only collects information for an Indian GST review. It does not assess VAT or GST obligations in another country.",
      missingFields: [],
    };
  }

  const missing: string[] = [];

  const supplierState = safeString(data.supplierState)
    .replace(/\s+/g, " ")
    .toLowerCase();

  if (!supplierState) {
    missing.push("Enter the supplier's Indian state or union territory.");
  } else if (!INDIAN_STATES_AND_UTS.has(supplierState)) {
    missing.push(
      "Enter a recognized Indian state or union territory name.",
    );
  }

  const registration = safeString(data.registrationStatus);

  if (
    registration !== "registered" &&
    registration !== "not_registered"
  ) {
    missing.push("Confirm whether the supplier is GST registered.");
  }

  if (!Array.isArray(data.incomeSources) || data.incomeSources.length === 0) {
    missing.push("Add at least one income source and its supply information.");
    return incomplete(missing);
  }

  if (data.incomeSources.length > MAX_INCOME_SOURCES) {
    missing.push(
      `Use no more than ${MAX_INCOME_SOURCES} income sources in one assessment.`,
    );
    return incomplete(missing);
  }

  data.incomeSources.forEach((rawSource, index) => {
    const sourceNumber = index + 1;

    if (
      typeof rawSource !== "object" ||
      rawSource === null ||
      Array.isArray(rawSource)
    ) {
      missing.push(`Income source ${sourceNumber}: provide a valid source record.`);
      return;
    }

    const source = rawSource as GstReadinessIncomeSource;

    const rawName = safeString(source.name);
    const name =
      rawName.length > MAX_SOURCE_NAME_LENGTH
        ? `Income source ${sourceNumber}`
        : rawName || `Income source ${sourceNumber}`;

    if (
      typeof source.name !== "undefined" &&
      source.name !== null &&
      typeof source.name !== "string"
    ) {
      missing.push(`${name}: source name must be text.`);
    } else if (rawName.length > MAX_SOURCE_NAME_LENGTH) {
      missing.push(
        `Income source ${sourceNumber}: name must be ${MAX_SOURCE_NAME_LENGTH} characters or fewer.`,
      );
    }

    if (
      source.recipientType !== "business" &&
      source.recipientType !== "individual"
    ) {
      missing.push(`${name}: confirm the recipient legal type.`);
    }

    if (
      source.intermediary !== "yes" &&
      source.intermediary !== "no"
    ) {
      missing.push(`${name}: confirm whether an intermediary is involved.`);
    }

    if (
      source.supplyDescription !== undefined &&
      typeof source.supplyDescription !== "string"
    ) {
      missing.push(`${name}: supply description must be text.`);
      return;
    }

    const description = safeString(source.supplyDescription);

    if (!description) {
      missing.push(`${name}: describe the service or supply.`);
    } else if (description.length > MAX_SUPPLY_DESCRIPTION_LENGTH) {
      missing.push(
        `${name}: supply description must be ${MAX_SUPPLY_DESCRIPTION_LENGTH} characters or fewer.`,
      );
    }
  });

  if (missing.length > 0) {
    return incomplete(missing);
  }

  return {
    status: "ready_for_review",
    message:
      "The basic supplier and income-source facts have been collected. This means only that the information is ready for a qualified GST review; it is not a legal GST determination.",
    missingFields: [],
  };
}
