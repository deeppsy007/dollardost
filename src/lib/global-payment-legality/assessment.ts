export const COUNTRY_CODES = [
  "AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ",
  "BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS",
  "BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN",
  "CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE",
  "EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF",
  "GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM",
  "HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM",
  "JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC",
  "LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK",
  "ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA",
  "NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG",
  "PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW",
  "SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS",
  "ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO",
  "TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI",
  "VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"
] as const;

export type RecipientType = "individual" | "company" | "intermediary";

export type PaymentPurpose =
  | "freelance_services"
  | "creator_platform_services"
  | "sponsorship_services"
  | "affiliate_commission"
  | "royalty_or_license"
  | "digital_product"
  | "goods"
  | "loan_or_investment"
  | "gift_or_donation"
  | "other";

export type CoverageStatus = "researched" | "limited" | "not_yet_covered";

export type AssessmentOutcome =
  | "no_restriction_identified"
  | "additional_checks_required"
  | "potential_restriction_review"
  | "insufficient_information";

export interface PaymentLegalityInput {
  payerCountryCode: string;
  recipientCountryCode: string;
  recipientType: RecipientType;
  paymentPurpose: PaymentPurpose;
  servicePerformanceCountryCode?: string;
  receivingChannel?: "bank" | "payment_platform" | "wallet" | "foreign_account" | "unknown";
  fundsRetainedAbroad?: "yes" | "no" | "partly" | "unknown";
  hasContractOrPlatformRecord?: "yes" | "no" | "unknown";
  hasInvoiceOrPaymentStatement?: "yes" | "no" | "unknown";
}

export interface JurisdictionSource {
  regulator: string;
  title: string;
  url: string;
  publishedOrUpdated: string;
  effectiveDate: string;
  scope: string;
}

export interface JurisdictionCoverage {
  countryCode: string;
  coverage: CoverageStatus;
  summary: string;
  sources: JurisdictionSource[];
}

export interface PaymentLegalityAssessment {
  payerCountryCode: string;
  recipientCountryCode: string;
  recipientType: RecipientType;
  paymentPurpose: PaymentPurpose;
  coverage: CoverageStatus;
  outcome: AssessmentOutcome;
  outcomeLabel: string;
  jurisdictionSummary: string;
  checks: string[];
  missingInformation: string[];
  limitations: string[];
  sources: JurisdictionSource[];
  legalApproval: false;
  bankAcceptanceConfirmed: false;
}

const INDIA_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Reserve Bank of India",
    title: "Foreign Exchange Management (Export and Import of Goods and Services) Regulations, 2026",
    url: "https://www.rbi.org.in/Scripts/BS_FemaNotifications.aspx?Id=13277",
    publishedOrUpdated: "2026-11-02",
    effectiveDate: "2026-10-01",
    scope: "Export of services by Indian residents, realization and repatriation of export proceeds, authorized-dealer bank checks and specified reporting procedures."
  }
];

const BANGLADESH_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Bangladesh Bank",
    title: "FEPD-1 Circular No. 26: Consolidated foreign-exchange instructions, including export of services",
    url: "https://www.bb.org.bd/mediaroom/circulars/fepd/jul302026fepd-126e.pdf",
    publishedOrUpdated: "2026-07-30",
    effectiveDate: "2026-07-30",
    scope: "Non-physical service exports, electronic evidence, inward remittance processing, Form-C threshold, OPGSP channel limits, repatriation and eligible foreign-currency retention arrangements."
  },
  {
    regulator: "Bangladesh Bank",
    title: "FEPD-1 Circular No. 45: Monitoring of receipt of income from foreign sources",
    url: "https://www.bb.org.bd/en/index.php/mediaroom/circular",
    publishedOrUpdated: "2026-12-02",
    effectiveDate: "2026-12-02",
    scope: "Risk-based bank monitoring of foreign-source income, customer profiles, supporting documents and retention abroad under applicable foreign-exchange rules."
  }
];

const PAKISTAN_SOURCES: JurisdictionSource[] = [
  {
    regulator: "State Bank of Pakistan",
    title: "EPD Circular Letter No. 06 of 2026",
    url: "https://www.sbp.org.pk/epd/2026/FECL6.htm",
    publishedOrUpdated: "2026-04-06",
    effectiveDate: "2026-04-06",
    scope: "Facilitation of inward export receipts and outward remittances for IT companies and freelancers; detailed application requires review of the amended Foreign Exchange Manual."
  }
];

const PHILIPPINES_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Bangko Sentral ng Pilipinas",
    title: "Manual of Regulations on Foreign Exchange Transactions, updated May 2025",
    url: "https://www.bsp.gov.ph/Regulations/MORFXT/MORFXT.pdf",
    publishedOrUpdated: "2025-05",
    scope: "Section 20 addresses disposition of residents' foreign-exchange receipts and earnings from exports, including retention and deposits in foreign-currency accounts in the Philippines or abroad. Application to a particular creator or freelance service receipt requires confirmation of its export classification."
  }
];

const NIGERIA_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Central Bank of Nigeria",
    title: "Foreign Exchange Manual, 4th Edition, Memorandum 10(D) and Memorandum 20",
    url: "https://www.cbn.gov.ng/Out/2026/CCD/The%20new%20Forex%20Manual%20-%204th%20Edition.PDF",
    publishedOrUpdated: "2026-05",
    effectiveDate: "Not separately stated in the Manual",
    scope: "Memorandum 10(D) covers service exports, including ICT and digital, professional and business, and entertainment services. It directs authorised dealer banks to capture service-export receipts and identifies service invoices, contracts or service agreements, and evidence of foreign-exchange inflow as key records. The provision remains subject to review by the Federal Ministry of Finance. Memorandum 20 separately addresses ordinary and export-proceeds domiciliary accounts."
  }
];

const KENYA_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Central Bank of Kenya",
    title: "Guidelines on Foreign Exchange",
    url: "https://www.centralbank.go.ke/wp-content/uploads/2016/08/foreignexchangeguidelines.pdf",
    publishedOrUpdated: "2002-09-01",
    effectiveDate: "Not separately stated in the Guidelines",
    scope: "The CBK Guidelines describe authorised-dealer roles, foreign-currency invoicing and receipt handling, and supporting-document expectations. The document dates from 2002; current bank procedures and subsequent legal developments must be confirmed rather than treating its historical thresholds as current rules."
  },
  {
    regulator: "Central Bank of Kenya",
    title: "Central Bank of Kenya Act, Part VIA",
    url: "https://www.centralbank.go.ke/images/docs/legislation/CBK_Act.pdf",
    publishedOrUpdated: "Current legislation; verify latest amendments",
    effectiveDate: "As amended",
    scope: "Part VIA provides the statutory framework for authorised foreign-exchange dealers and their licensing. Confirm that the receiving institution and proposed transaction are handled through an appropriately authorised channel."
  },
  {
    regulator: "Kenya Revenue Authority",
    title: "Integration of the Export Process in iCMS with the VAT Return in iTax",
    url: "https://www.kra.go.ke/news-center/public-notices/2368-integration-of-the-export-process-in-icms-with-the-vat-return-in-itax",
    publishedOrUpdated: "2026-04-23",
    effectiveDate: "2026-05",
    scope: "The notice describes export-data integration with VAT returns, including prefilling of exported taxable services based on generated and transmitted TIMS/eTIMS invoices. It does not establish that every creator or freelance payment is an exported taxable service."
  }
];

export const JURISDICTION_COVERAGE: Record<string, JurisdictionCoverage> = {
  IN: {
    countryCode: "IN",
    coverage: "researched",
    summary: "Service-export and foreign-exchange guidance is available. The exact reporting route, realization requirements and bank documentation depend on the transaction and applicable RBI directions.",
    sources: INDIA_SOURCES
  },
  BD: {
    countryCode: "BD",
    coverage: "researched",
    summary: "Bangladesh Bank has specific guidance for non-physical service exports, electronic evidence, inward remittances and monitoring of funds retained abroad. Eligibility and permitted retention arrangements require transaction-specific review.",
    sources: BANGLADESH_SOURCES
  },
  PK: {
    countryCode: "PK",
    coverage: "limited",
    summary: "A 2026 SBP circular addresses freelancer and IT-service export receipts. The detailed current requirements must be checked against the amended Foreign Exchange Manual and the recipient bank's instructions.",
    sources: PAKISTAN_SOURCES
  },
  PH: {
    countryCode: "PH",
    coverage: "limited",
    summary: "The BSP Foreign Exchange Manual contains general rules on the disposition of export proceeds, including retention and foreign-currency deposits. Whether a particular creator or freelance service receipt qualifies, and its documentation and reporting treatment, requires transaction-specific confirmation.",
    sources: PHILIPPINES_SOURCES
  },
  NG: {
    countryCode: "NG",
    coverage: "limited",
    summary: "The CBN Foreign Exchange Manual expressly addresses service exports, including ICT and digital, professional and business, and entertainment services. Banks are directed to capture receipts and record specified supporting documents. The service-export provision remains subject to review by the Federal Ministry of Finance, and account-specific treatment requires bank confirmation.",
    sources: NIGERIA_SOURCES
  },
  KE: {
    countryCode: "KE",
    coverage: "limited",
    summary: "Kenya has a statutory authorised-dealer framework and CBK foreign-exchange guidance on foreign-currency receipts. The available CBK Guidelines date from 2002, while current KRA export-service reporting guidance does not classify every creator or freelance receipt. Confirm the current bank, service-classification, invoicing and tax-reporting treatment.",
    sources: KENYA_SOURCES
  }
};

const SUPPORTED_SERVICE_PURPOSES = new Set<PaymentPurpose>([
  "freelance_services",
  "creator_platform_services",
  "sponsorship_services",
  "affiliate_commission"
]);

function normalizeCode(value: string, field: string): string {
  if (typeof value !== "string") {
    throw new Error(`${field} must be a two-letter ISO country code.`);
  }

  const code = value.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || !COUNTRY_CODES.includes(code as typeof COUNTRY_CODES[number])) {
    throw new Error(`${field} must be a recognized two-letter ISO country code.`);
  }
  return code;
}

function addMissing(
  list: string[],
  condition: boolean,
  message: string
): void {
  if (condition) list.push(message);
}

export function getJurisdictionCoverage(countryCode: string): JurisdictionCoverage {
  const code = normalizeCode(countryCode, "countryCode");
  return JURISDICTION_COVERAGE[code] ?? {
    countryCode: code,
    coverage: "not_yet_covered",
    summary: "DollarDost has not yet completed a source-backed recipient-country assessment for this jurisdiction.",
    sources: []
  };
}

export function assessPaymentLegality(
  input: PaymentLegalityInput
): PaymentLegalityAssessment {
  const payerCountryCode = normalizeCode(input.payerCountryCode, "payerCountryCode");
  const recipientCountryCode = normalizeCode(input.recipientCountryCode, "recipientCountryCode");

  if (!["individual", "company", "intermediary"].includes(input.recipientType)) {
    throw new Error("recipientType is invalid.");
  }

  const coverage = getJurisdictionCoverage(recipientCountryCode);
  const checks: string[] = [];
  const missingInformation: string[] = [];
  const limitations: string[] = [
    "This is an information and readiness assessment, not a legal opinion or transaction authorization.",
    "Payer-country sanctions, capital controls, tax withholding and payment-provider rules are not comprehensively assessed in this release.",
    "Bank or platform acceptance does not establish that the underlying payment is legally permitted.",
    "No tax, withholding, foreign-exchange conversion or final regulatory liability is calculated."
  ];

  if (!SUPPORTED_SERVICE_PURPOSES.has(input.paymentPurpose)) {
    return {
      payerCountryCode,
      recipientCountryCode,
      recipientType: input.recipientType,
      paymentPurpose: input.paymentPurpose,
      coverage: coverage.coverage,
      outcome: "insufficient_information",
      outcomeLabel: "Not assessed: payment type outside the current scope",
      jurisdictionSummary: coverage.summary,
      checks: ["This payment type is outside the currently assessed service-export categories."],
      missingInformation: ["Obtain country-specific advice for the legal classification and applicable regulatory route."],
      limitations,
      sources: coverage.sources,
      legalApproval: false,
      bankAcceptanceConfirmed: false
    };
  }

  if (coverage.coverage === "not_yet_covered") {
    return {
      payerCountryCode,
      recipientCountryCode,
      recipientType: input.recipientType,
      paymentPurpose: input.paymentPurpose,
      coverage: coverage.coverage,
      outcome: "insufficient_information",
      outcomeLabel: "Recipient-country rules not yet covered",
      jurisdictionSummary: coverage.summary,
      checks: ["No recipient-country legal conclusion is available for this route."],
      missingInformation: ["Verify recipient-country foreign-exchange, service-export, tax and reporting requirements with official sources and the receiving bank."],
      limitations,
      sources: [],
      legalApproval: false,
      bankAcceptanceConfirmed: false
    };
  }

  checks.push("Confirm the payer's identity, country, business purpose and payment origin.");
  checks.push("Confirm that the recipient is the legal beneficial recipient and not an undisclosed nominee or intermediary.");
  checks.push("Confirm the service description, contract, invoice or platform statement matches the actual work performed.");

  addMissing(missingInformation, !input.servicePerformanceCountryCode, "Identify where the services were physically performed.");
  if (input.servicePerformanceCountryCode) {
    const serviceCountry = normalizeCode(input.servicePerformanceCountryCode, "servicePerformanceCountryCode");
    if (serviceCountry !== recipientCountryCode) {
      checks.push("The services were performed outside the recipient's country of residence; check whether this changes the export classification or creates obligations in the performance country.");
    }
  }

  addMissing(missingInformation, !input.receivingChannel || input.receivingChannel === "unknown", "Identify the receiving bank, payment platform, wallet or foreign account.");
  addMissing(missingInformation, !input.hasContractOrPlatformRecord || input.hasContractOrPlatformRecord === "unknown", "Confirm whether a contract, platform record or equivalent service evidence exists.");
  addMissing(missingInformation, !input.hasInvoiceOrPaymentStatement || input.hasInvoiceOrPaymentStatement === "unknown", "Confirm whether an invoice, payment statement or equivalent evidence exists.");
  addMissing(missingInformation, !input.fundsRetainedAbroad || input.fundsRetainedAbroad === "unknown", "Confirm whether proceeds will be repatriated, partly retained abroad or fully retained abroad.");

  if (input.hasContractOrPlatformRecord === "no") {
    checks.push("The absence of a contract or platform record may trigger additional bank source-of-funds questions.");
  }
  if (input.hasInvoiceOrPaymentStatement === "no") {
    checks.push("Ask the receiving bank which alternative evidence it accepts for this service-export payment.");
  }

  if (recipientCountryCode === "IN") {
    checks.push("India: check the applicable RBI service-export reporting, realization and repatriation requirements and the authorized-dealer bank's process.");
    checks.push("India: check whether an Export Declaration Form or an applicable exception/deemed-submission procedure applies to this service export.");
    if (input.receivingChannel === "foreign_account" || input.fundsRetainedAbroad === "yes" || input.fundsRetainedAbroad === "partly") {
      checks.push("India: obtain authorized-dealer guidance on whether the foreign-account arrangement and retention are permitted for this recipient and service.");
      missingInformation.push("Confirm the legal basis and conditions for any foreign-account retention or permitted foreign-currency account.");
    }
  }

  if (recipientCountryCode === "BD") {
    checks.push("Bangladesh: check the applicable service-export evidence, repatriation, purpose-code and authorized-dealer bank requirements.");
    checks.push("Bangladesh: determine whether Form-C applies to the remittance amount and whether the selected payment channel is permitted.");
    checks.push("Bangladesh: confirm whether any ERQ or other foreign-currency retention facility applies to this service and recipient.");
    if (input.receivingChannel === "foreign_account" || input.fundsRetainedAbroad === "yes" || input.fundsRetainedAbroad === "partly") {
      checks.push("Bangladesh: verify the legal basis for retaining proceeds abroad; Circular No. 45 requires risk-based bank monitoring of foreign-source income and retention under applicable rules.");
      missingInformation.push("Confirm that the specific foreign-account or retention arrangement is permitted under the Foreign Exchange Regulation Act and current Bangladesh Bank directions.");
    }
  }

  if (recipientCountryCode === "PK") {
    checks.push("Pakistan: confirm the current SBP Foreign Exchange Manual requirements for the recipient's service category and receiving bank.");
    checks.push("Pakistan: confirm whether the freelancer or IT exporter account framework applies and which declaration, purpose-code and evidence steps the bank currently requires.");
    missingInformation.push("Obtain confirmation of the current amended Para 12, Chapter 12 requirements from the receiving authorized dealer.");
  }

  if (recipientCountryCode === "PH") {
    checks.push("Philippines: confirm with the receiving bank whether the creator or freelance service receipt qualifies as an export under the applicable BSP foreign-exchange rules.");
    checks.push("Philippines: confirm the required contract, invoice, platform statement, purpose classification and any bank reporting or documentation for the specific receipt.");
    missingInformation.push("Obtain receiving-bank confirmation of the export classification and applicable documentation for this service receipt.");
    if (input.receivingChannel === "foreign_account" || input.fundsRetainedAbroad === "yes" || input.fundsRetainedAbroad === "partly") {
      checks.push("Philippines: BSP Manual Section 20 addresses retention and foreign-currency deposits of export proceeds; confirm that this particular service receipt qualifies and that the proposed account arrangement is covered.");
      missingInformation.push("Philippines: confirm the legal classification and retention treatment for this specific receipt before relying on the general export-proceeds rule.");
    }
  }

  if (recipientCountryCode === "NG") {
    checks.push("Nigeria: the CBN Foreign Exchange Manual lists ICT and digital, professional and business, and entertainment activities among service exports. Confirm with the receiving authorised dealer bank how the actual creator or freelance service is classified.");
    checks.push("Nigeria: confirm that the authorised dealer bank captures the service-export receipt and ask which service invoice, contract or service agreement, and evidence of foreign-exchange inflow it requires.");
    missingInformation.push("Nigeria: obtain receiving-bank confirmation of the service-export classification and the records required for this receipt.");
    checks.push("Nigeria: the CBN Manual states that the service-export provision remains subject to review by the Federal Ministry of Finance. Confirm whether any subsequent guideline or bank instruction changes its application.");
    missingInformation.push("Nigeria: confirm the current status of the service-export guidance with the receiving authorised dealer bank.");
    if (input.receivingChannel === "foreign_account" || input.fundsRetainedAbroad === "yes" || input.fundsRetainedAbroad === "partly") {
      checks.push("Nigeria: confirm whether the proposed foreign-account arrangement is permitted for this recipient and receipt. The CBN Manual distinguishes ordinary domiciliary accounts from export-proceeds domiciliary accounts, which have separate operating and eligible-transaction documentation rules.");
      missingInformation.push("Nigeria: obtain bank confirmation of the applicable domiciliary-account category, permitted use and documentation before relying on foreign-account retention.");
    }
  }

  if (recipientCountryCode === "KE") {
    checks.push("Kenya: confirm with the receiving bank that the institution is an authorised foreign-exchange dealer and how it classifies this creator, freelance or other service receipt.");
    checks.push("Kenya: obtain the bank's current requirements for the service agreement or platform record, invoice or payment statement, and evidence of the incoming funds. Do not rely on historical documentation thresholds in the 2002 CBK Guidelines as current thresholds.");
    checks.push("Kenya: determine whether the service qualifies as an export of taxable services for VAT purposes. KRA's 2026 iCMS/iTax notice addresses export reporting and TIMS/eTIMS invoices, but does not classify every creator or freelance payment as an export.");
    missingInformation.push("Kenya: obtain receiving-bank confirmation of the current foreign-exchange classification, documentation and receipt-handling requirements.");
    missingInformation.push("Kenya: confirm the applicable VAT, invoicing and export-reporting treatment with KRA guidance or a qualified Kenyan tax professional.");
    if (input.receivingChannel === "foreign_account" || input.fundsRetainedAbroad === "yes" || input.fundsRetainedAbroad === "partly") {
      checks.push("Kenya: confirm the current legal and tax treatment of holding or retaining these proceeds in a foreign account, including any reporting obligations. Do not infer permission or prohibition from the historical CBK Guidelines alone.");
      missingInformation.push("Kenya: obtain current advice on the legality, reporting and tax treatment of the proposed foreign-account retention arrangement.");
    }
  }

  if (input.recipientType === "intermediary") {
    checks.push("Intermediary or nominee receipts require confirmation of beneficial ownership, agency authority, onward-payment obligations and any applicable licensing rules.");
    missingInformation.push("Establish the beneficial owner and legal authority of the intermediary.");
  }

  const outcome: AssessmentOutcome =
    coverage.coverage === "limited"
      ? "additional_checks_required"
      : missingInformation.length > 0
        ? "insufficient_information"
        : "additional_checks_required";

  const outcomeLabel =
    coverage.coverage === "limited"
      ? "Additional regulatory and bank checks required"
      : missingInformation.length > 0
        ? "Insufficient information: complete the evidence checks"
        : "Additional regulatory and bank checks required";

  return {
    payerCountryCode,
    recipientCountryCode,
    recipientType: input.recipientType,
    paymentPurpose: input.paymentPurpose,
    coverage: coverage.coverage,
    outcome,
    outcomeLabel,
    jurisdictionSummary: coverage.summary,
    checks,
    missingInformation,
    limitations,
    sources: coverage.sources,
    legalApproval: false,
    bankAcceptanceConfirmed: false
  };
}
