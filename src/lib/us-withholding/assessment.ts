export type RecipientType = "individual" | "entity" | "intermediary";

export type PaymentTaxCharacter =
  | "services"
  | "royalties"
  | "interest"
  | "dividends"
  | "rent"
  | "platform_monetization"
  | "unclassified";

export type EvidenceLocation =
  | "inside_us"
  | "outside_us"
  | "both"
  | "unknown";

export type SourceStatus =
  | "us_source"
  | "foreign_source"
  | "mixed_source"
  | "not_established"
  | "specialist_review";

export type WithholdingReview =
  | "potential_fdap_withholding_review"
  | "compensation_withholding_review"
  | "specialist_review"
  | "no_us_withholding_indicated"
  | "cannot_assess";

export type DocumentationReview =
  | "review_w8ben"
  | "review_w8ben_e"
  | "review_w8imy"
  | "specialist_review";

export interface UsWithholdingAssessmentInput {
  payerCountryCode: string;
  recipientTaxResidenceCountryCode: string;
  recipientType: RecipientType;
  paymentTaxCharacter: PaymentTaxCharacter;

  // These are evidence inputs, not assumptions inferred from payer country.
  servicesPerformedLocation?: EvidenceLocation;
  intellectualPropertyUseLocation?: EvidenceLocation;
  propertyLocation?: EvidenceLocation;
  debtorResidenceCountryCode?: string;

  // Legal type is required before applying the foreign-entity interest rule.
  debtorLegalType?: "individual" | "corporation" | "partnership" | "other" | "unknown";

  // IRS Pub. 515 applies the foreign-partnership rule only when it is
  // predominantly engaged in active business outside the United States.
  foreignPartnershipActiveBusinessOutsideUs?: "yes" | "no" | "unknown";

  // Additional evidence for interest paid by a foreign debtor.
  debtorUsTradeOrBusinessStatus?: "yes" | "no" | "unknown";
  interestPaidByUsTradeOrBusiness?: "yes" | "no" | "unknown";
  interestAllocableToUsEci?: "yes" | "no" | "unknown";

  payerCorporationCountryCode?: string;

  // For dividends from a foreign corporation: its US-ECI gross-income
  // percentage over the relevant three-year period.
  foreignCorporationUsEciGrossIncomeThreshold?:
    | "at_least_25_percent"
    | "below_25_percent"
    | "unknown";

  // Context only. No withholding or recipient tax is calculated.
  paymentAmount?: number;
  paymentCurrency?: string;
}

export interface UsWithholdingAssessment {
  payerCountryCode: "US";
  recipientTaxResidenceCountryCode: "IN" | "PK" | "BD";
  recipientType: RecipientType;
  paymentTaxCharacter: PaymentTaxCharacter;
  sourceStatus: SourceStatus;
  sourceReason: string;
  evidenceNeeded: string[];
  withholdingReview: WithholdingReview;
  treatyReviewRecommended: boolean;
  documentationReview: DocumentationReview;
  estimatedWithholdingAmount: null;
  recipientCountryTaxCalculated: false;
  treatyRateApplied: false;
  notes: string[];
}

const INITIAL_RECIPIENT_COUNTRIES = new Set(["IN", "PK", "BD"]);

function normalizeCountryCode(value: string, field: string): string {
  if (typeof value !== "string" || !/^[A-Za-z]{2}$/.test(value.trim())) {
    throw new Error(`${field} must be a valid two-letter country code.`);
  }

  return value.trim().toUpperCase();
}

function classifyLocation(
  location: EvidenceLocation | undefined,
  evidenceLabel: string,
): {
  status: SourceStatus;
  reason: string;
  evidenceNeeded: string[];
} {
  if (!location || location === "unknown") {
    return {
      status: "not_established",
      reason: `${evidenceLabel} has not been established.`,
      evidenceNeeded: [`Establish ${evidenceLabel.toLowerCase()}.`],
    };
  }

  if (location === "inside_us") {
    return {
      status: "us_source",
      reason: `${evidenceLabel} is established as inside the United States.`,
      evidenceNeeded: [],
    };
  }

  if (location === "outside_us") {
    return {
      status: "foreign_source",
      reason: `${evidenceLabel} is established as outside the United States.`,
      evidenceNeeded: [],
    };
  }

  return {
    status: "mixed_source",
    reason: `${evidenceLabel} involves both US and non-US locations.`,
    evidenceNeeded: [
      "Obtain a supportable allocation between US and non-US activity.",
      "Retain records supporting the allocation.",
    ],
  };
}

export function assessUsWithholding(
  input: UsWithholdingAssessmentInput,
): UsWithholdingAssessment {
  if (!input || typeof input !== "object") {
    throw new Error("An assessment input is required.");
  }

  const payerCountryCode = normalizeCountryCode(
    input.payerCountryCode,
    "Payer country",
  );

  if (payerCountryCode !== "US") {
    throw new Error("V1 supports US payer routes only.");
  }

  const recipientCountry = normalizeCountryCode(
    input.recipientTaxResidenceCountryCode,
    "Recipient tax-residence country",
  );

  if (!INITIAL_RECIPIENT_COUNTRIES.has(recipientCountry)) {
    throw new Error("V1 recipient routes are limited to IN, PK and BD.");
  }

  if (!["individual", "entity", "intermediary"].includes(input.recipientType)) {
    throw new Error("Recipient type is invalid.");
  }

  const validCharacters: PaymentTaxCharacter[] = [
    "services",
    "royalties",
    "interest",
    "dividends",
    "rent",
    "platform_monetization",
    "unclassified",
  ];

  if (!validCharacters.includes(input.paymentTaxCharacter)) {
    throw new Error("Payment tax character is invalid.");
  }

  if (
    input.paymentAmount !== undefined &&
    (!Number.isFinite(input.paymentAmount) || input.paymentAmount < 0)
  ) {
    throw new Error("Payment amount must be a non-negative finite number.");
  }

  if (
    input.paymentCurrency !== undefined &&
    (typeof input.paymentCurrency !== "string" ||
      !/^[A-Za-z]{3}$/.test(input.paymentCurrency.trim()))
  ) {
    throw new Error("Payment currency must be a three-letter currency code.");
  }

  const validLocations = ["inside_us", "outside_us", "both", "unknown"];
  for (const [field, value] of Object.entries({
    servicesPerformedLocation: input.servicesPerformedLocation,
    intellectualPropertyUseLocation: input.intellectualPropertyUseLocation,
    propertyLocation: input.propertyLocation,
  })) {
    if (value !== undefined && !validLocations.includes(value)) {
      throw new Error(`${field} contains an invalid location value.`);
    }
  }

  const validEvidenceValues = ["yes", "no", "unknown"];
  for (const [field, value] of Object.entries({
    debtorUsTradeOrBusinessStatus: input.debtorUsTradeOrBusinessStatus,
    interestPaidByUsTradeOrBusiness: input.interestPaidByUsTradeOrBusiness,
    interestAllocableToUsEci: input.interestAllocableToUsEci,
  })) {
    if (value !== undefined && !validEvidenceValues.includes(value)) {
      throw new Error(`${field} contains an invalid evidence value.`);
    }
  }

  if (
    input.foreignCorporationUsEciGrossIncomeThreshold !== undefined &&
    ![
      "at_least_25_percent",
      "below_25_percent",
      "unknown",
    ].includes(input.foreignCorporationUsEciGrossIncomeThreshold)
  ) {
    throw new Error("Foreign corporation dividend evidence is invalid.");
  }

  const validDebtorTypes = [
    "individual",
    "corporation",
    "partnership",
    "other",
    "unknown",
  ];

  if (
    input.debtorLegalType !== undefined &&
    !validDebtorTypes.includes(input.debtorLegalType)
  ) {
    throw new Error("Debtor legal type is invalid.");
  }

  if (
    input.foreignPartnershipActiveBusinessOutsideUs !== undefined &&
    !["yes", "no", "unknown"].includes(
      input.foreignPartnershipActiveBusinessOutsideUs,
    )
  ) {
    throw new Error("Foreign partnership business evidence is invalid.");
  }

  let sourceStatus: SourceStatus = "not_established";
  let sourceReason = "";
  let evidenceNeeded: string[] = [];
  let withholdingReview: WithholdingReview = "cannot_assess";

  switch (input.paymentTaxCharacter) {
    case "services": {
      const result = classifyLocation(
        input.servicesPerformedLocation,
        "The place where the services were physically performed",
      );

      sourceStatus = result.status;
      sourceReason = result.reason;
      evidenceNeeded = result.evidenceNeeded;

      if (sourceStatus === "us_source" || sourceStatus === "mixed_source") {
        withholdingReview = "compensation_withholding_review";
      } else if (sourceStatus === "foreign_source") {
        withholdingReview = "no_us_withholding_indicated";
      } else if (sourceStatus === "not_established") {
        // IRS source-presumption rules can apply when source is unknown
        // at payment time. Flag review; do not calculate withholding.
        withholdingReview = "specialist_review";
      } else {
        withholdingReview = "specialist_review";
      }
      break;
    }

    case "royalties": {
      const result = classifyLocation(
        input.intellectualPropertyUseLocation,
        "The place where the intellectual property is used",
      );

      sourceStatus = result.status;
      sourceReason = result.reason;
      evidenceNeeded = result.evidenceNeeded;

      if (sourceStatus === "us_source") {
        withholdingReview = "potential_fdap_withholding_review";
      } else if (sourceStatus === "foreign_source") {
        withholdingReview = "no_us_withholding_indicated";
      } else if (sourceStatus === "mixed_source") {
        withholdingReview = "specialist_review";
      } else {
        withholdingReview = "cannot_assess";
      }
      break;
    }

    case "interest": {
      if (!input.debtorResidenceCountryCode) {
        sourceReason = "The debtor's country of residence has not been established.";
        evidenceNeeded = ["Establish the debtor's country of residence."];
        withholdingReview = sourceStatus === "us_source" ? "potential_fdap_withholding_review" : sourceStatus === "foreign_source" ? "no_us_withholding_indicated" : "specialist_review";
        break;
      }

      const debtorCountry = normalizeCountryCode(
        input.debtorResidenceCountryCode,
        "Debtor residence country",
      );

      if (debtorCountry === "US") {
        sourceStatus = "us_source";
        sourceReason =
          "The debtor is established as a US resident. Interest generally follows the residence of the obligor, subject to applicable exceptions.";
        withholdingReview = sourceStatus === "us_source" ? "potential_fdap_withholding_review" : sourceStatus === "foreign_source" ? "no_us_withholding_indicated" : "specialist_review";
        break;
      }

      if (!input.debtorLegalType || input.debtorLegalType === "unknown") {
        sourceStatus = "not_established";
        sourceReason =
          "The foreign debtor's legal type has not been established. The special foreign-corporation and foreign-partnership interest rule cannot be assumed.";
        evidenceNeeded = [
          "Establish whether the foreign debtor is an individual, corporation, or partnership.",
          "Obtain specialist review if the debtor is another legal arrangement.",
        ];
        withholdingReview = sourceStatus === "us_source" ? "potential_fdap_withholding_review" : sourceStatus === "foreign_source" ? "no_us_withholding_indicated" : "specialist_review";
        break;
      }

      if (input.debtorLegalType === "individual") {
        sourceStatus = "foreign_source";
        sourceReason =
          "The debtor is identified as a foreign individual. The foreign-corporation and foreign-partnership US-business interest exception has not been applied.";
        withholdingReview = sourceStatus === "us_source" ? "potential_fdap_withholding_review" : sourceStatus === "foreign_source" ? "no_us_withholding_indicated" : "specialist_review";
        break;
      }

      if (
        input.debtorLegalType !== "corporation" &&
        input.debtorLegalType !== "partnership"
      ) {
        sourceStatus = "specialist_review";
        sourceReason =
          "The foreign debtor's legal arrangement is not covered by the entity interest rule used in this assessment.";
        evidenceNeeded = [
          "Obtain specialist review of the debtor's legal and US tax classification.",
          "Establish the applicable interest sourcing rule.",
        ];
        withholdingReview = sourceStatus === "us_source" ? "potential_fdap_withholding_review" : sourceStatus === "foreign_source" ? "no_us_withholding_indicated" : "specialist_review";
        break;
      }

      if (
        input.debtorLegalType === "partnership" &&
        input.foreignPartnershipActiveBusinessOutsideUs !== "yes"
      ) {
        sourceStatus = "not_established";
        sourceReason =
          "The foreign-partnership qualification for the special interest sourcing rule has not been affirmatively established.";
        evidenceNeeded = [
          "Establish whether the foreign partnership is predominantly engaged in the active conduct of a trade or business outside the United States.",
          "If this qualification is not met or cannot be established, obtain specialist review of the applicable sourcing rule.",
        ];
        withholdingReview = sourceStatus === "us_source" ? "potential_fdap_withholding_review" : sourceStatus === "foreign_source" ? "no_us_withholding_indicated" : "specialist_review";
        break;
      }

      if (input.debtorUsTradeOrBusinessStatus === "no") {
        sourceStatus = "foreign_source";
        sourceReason =
          "The foreign corporation or qualifying foreign partnership is stated not to be engaged in a US trade or business.";
        withholdingReview = sourceStatus === "us_source" ? "potential_fdap_withholding_review" : sourceStatus === "foreign_source" ? "no_us_withholding_indicated" : "specialist_review";
        break;
      }

      if (input.debtorUsTradeOrBusinessStatus !== "yes") {
        sourceStatus = "not_established";
        sourceReason =
          "The foreign entity's US trade or business status has not been established.";
        evidenceNeeded = [
          "Establish whether the foreign corporation or qualifying foreign partnership is engaged in a US trade or business.",
        ];
        withholdingReview = sourceStatus === "us_source" ? "potential_fdap_withholding_review" : sourceStatus === "foreign_source" ? "no_us_withholding_indicated" : "specialist_review";
        break;
      }

      const paidByUsBusiness =
        input.interestPaidByUsTradeOrBusiness === "yes";
      const allocableToUsEci =
        input.interestAllocableToUsEci === "yes";
      const bothNegative =
        input.interestPaidByUsTradeOrBusiness === "no" &&
        input.interestAllocableToUsEci === "no";

      if (paidByUsBusiness && allocableToUsEci) {
        sourceStatus = "us_source";
        sourceReason =
          "The foreign entity is engaged in a US trade or business. The interest is stated to be paid by that US business and allocable to income effectively connected with that business.";
      } else if (paidByUsBusiness) {
        sourceStatus = "us_source";
        sourceReason =
          "The foreign entity is engaged in a US trade or business. The interest is stated to be paid by that US business. It is not stated to be allocable to income effectively connected with that business.";
      } else if (allocableToUsEci) {
        sourceStatus = "us_source";
        sourceReason =
          "The foreign entity is engaged in a US trade or business. The interest is stated not to be paid by that US business, but it is allocable to income effectively connected with that business.";
      } else if (bothNegative) {
        sourceStatus = "foreign_source";
        sourceReason =
          "The foreign entity is engaged in a US trade or business, but the interest is stated neither to be paid by that US business nor allocable to income effectively connected with that business.";
      } else {
        sourceStatus = "not_established";
        sourceReason =
          "The foreign entity's US trade or business connection is known, but the payment and effectively connected income facts are incomplete.";
        evidenceNeeded = [
          "Establish whether the interest is paid by the debtor's US trade or business.",
          "Establish whether the interest is allocable to income effectively connected with a US trade or business.",
        ];
      }

      withholdingReview =
        sourceStatus === "us_source"
          ? "potential_fdap_withholding_review"
          : sourceStatus === "foreign_source"
            ? "no_us_withholding_indicated"
            : "specialist_review";
      break;
    }

    case "dividends": {
      if (!input.payerCorporationCountryCode) {
        sourceReason = "The distributing corporation's country has not been established.";
        evidenceNeeded = [
          "Establish the distributing corporation's country and tax status.",
        ];
      } else {
        const corporationCountry = normalizeCountryCode(
          input.payerCorporationCountryCode,
          "Payer corporation country",
        );

        if (corporationCountry === "US") {
          sourceStatus = "us_source";
          sourceReason =
            "The distributing corporation is established as a US corporation.";
        } else if (
          input.foreignCorporationUsEciGrossIncomeThreshold ===
          "below_25_percent"
        ) {
          sourceStatus = "foreign_source";
          sourceReason =
            "The foreign corporation's US effectively connected gross income is stated to be below the 25% threshold for the relevant period.";
        } else if (
          input.foreignCorporationUsEciGrossIncomeThreshold ===
          "at_least_25_percent"
        ) {
          sourceStatus = "mixed_source";
          sourceReason =
            "The foreign corporation meets the 25% US effectively connected gross-income threshold; a portion of the dividend may be US-source.";
          evidenceNeeded = [
            "Obtain the foreign corporation's gross-income records for the relevant three-year period.",
            "Establish the amount of the dividend attributable to US effectively connected income using the applicable fraction.",
            "Obtain specialist review of the source allocation and withholding treatment.",
          ];
        } else {
          sourceStatus = "not_established";
          sourceReason =
            "The foreign corporation's US effectively connected gross-income percentage has not been established.";
          evidenceNeeded = [
            "Establish whether at least 25% of the foreign corporation's gross income for the relevant three-year period was effectively connected with a US trade or business.",
          ];
        }
      }

      withholdingReview =
        sourceStatus === "us_source"
          ? "potential_fdap_withholding_review"
          : sourceStatus === "foreign_source"
            ? "no_us_withholding_indicated"
            : "specialist_review";
      break;
    }

    case "rent": {
      const result = classifyLocation(
        input.propertyLocation,
        "The location of the property",
      );

      sourceStatus = result.status;
      sourceReason = result.reason;
      evidenceNeeded = result.evidenceNeeded;

      if (sourceStatus === "us_source") {
        withholdingReview = "potential_fdap_withholding_review";
      } else if (sourceStatus === "foreign_source") {
        withholdingReview = "no_us_withholding_indicated";
      } else if (sourceStatus === "mixed_source") {
        withholdingReview = "specialist_review";
      } else {
        withholdingReview = "cannot_assess";
      }
      break;
    }

    case "platform_monetization":
      sourceStatus = "specialist_review";
      sourceReason =
        "Platform monetization does not identify its US tax character or source by itself.";
      evidenceNeeded = [
        "Identify the legal nature of the payment under the relevant agreement and tax rules.",
        "Obtain the platform's payment and tax documentation.",
        "Establish the relevant source facts for the identified payment character.",
      ];
      withholdingReview = "specialist_review";
      break;

    case "unclassified":
      sourceStatus = "specialist_review";
      sourceReason =
        "The payment's tax character has not been established.";
      evidenceNeeded = [
        "Determine whether the payment is compensation for services, a royalty, interest, a dividend, rent, or another category.",
        "Review the contract and payment statement.",
      ];
      withholdingReview = "specialist_review";
      break;
  }

  let documentationReview: DocumentationReview;

  if (input.recipientType === "individual") {
    documentationReview = "review_w8ben";
  } else if (input.recipientType === "entity") {
    documentationReview = "review_w8ben_e";
  } else {
    documentationReview = "review_w8imy";
  }

  const treatyReviewRecommended =
    sourceStatus === "us_source" || sourceStatus === "mixed_source";

  const notes = [
    "A US payer does not by itself make a payment US-source.",
    "Source classification is not a final determination of withholding liability.",
    "Treaty eligibility, limitation provisions, beneficial ownership and valid documentation have not been assessed.",
    "The suggested W-8 form is a documentation review prompt, not a final form-selection determination.",
    "No withholding amount, treaty rate, recipient-country tax or final tax liability is calculated.",
  ];

  if (
    input.paymentTaxCharacter === "services" &&
    sourceStatus === "not_established"
  ) {
    notes.push(
      "IRS source-presumption rules may treat income as US-source when its source cannot be determined at the time of payment. This assessment flags the uncertainty for withholding-agent review and does not determine or calculate withholding.",
    );
  }

  if (
    input.paymentTaxCharacter === "dividends" &&
    sourceStatus === "mixed_source"
  ) {
    notes.push(
      "A foreign corporation may have a US-source dividend portion if at least 25% of its gross income for the relevant three-year period was effectively connected with a US trade or business. The applicable portion requires a separate calculation and evidence review.",
    );
  }

  if (withholdingReview === "potential_fdap_withholding_review") {
    notes.push(
      "Potential US-source FDAP treatment requires review of the applicable withholding rules, exceptions, treaty provisions and documentation. No default rate has been applied.",
    );
  }

  if (withholdingReview === "compensation_withholding_review") {
    notes.push(
      "US-source personal services require a separate review of compensation, applicable exceptions, treaty provisions and withholding procedures. FDAP treatment has not been assumed.",
    );
  }

  if (recipientCountry === "IN" || recipientCountry === "PK" || recipientCountry === "BD") {
    notes.push(
      "Recipient-country tax treatment is outside this US-payer assessment and must be assessed separately under the recipient country's rules.",
    );
  }

  return {
    payerCountryCode: "US",
    recipientTaxResidenceCountryCode: recipientCountry as "IN" | "PK" | "BD",
    recipientType: input.recipientType,
    paymentTaxCharacter: input.paymentTaxCharacter,
    sourceStatus,
    sourceReason,
    evidenceNeeded,
    withholdingReview,
    treatyReviewRecommended,
    documentationReview,
    estimatedWithholdingAmount: null,
    recipientCountryTaxCalculated: false,
    treatyRateApplied: false,
    notes,
  };
}