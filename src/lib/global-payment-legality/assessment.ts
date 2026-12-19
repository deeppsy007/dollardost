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
  pkFreelancerEligibility?: "eligible" | "not_eligible" | "unknown";
  pkHasPkrAndEsfca?: "yes" | "no" | "unknown";
  phResidentCategory?: "citizen_resident" | "permanent_resident" | "domestic_company" | "foreign_branch" | "not_resident" | "unknown";
  phReceiptClassification?: "export_proceeds" | "non_trade_receipt" | "unknown";
  ngPayerNonResident?: "yes" | "no" | "unknown";
  ngServiceForNigeriaPe?: "yes" | "no" | "unknown";
  ngDomiciliaryAccountType?: "ordinary" | "export_proceeds" | "not_applicable" | "unknown";
  keCustomerOutsideKenya?: "yes" | "no" | "unknown";
  keServiceUsedOutsideKenya?: "yes" | "no" | "unknown";
  keEtimsInvoice?: "yes" | "no" | "not_applicable" | "unknown";
  brServiceResultOutsideBrazil?: "yes" | "no" | "unknown";
  idServiceUsedOutsideIndonesia?: "yes" | "no" | "unknown";
  idRecipientIsPkp?: "yes" | "no" | "unknown";
  mxServiceCategory?: "advertising" | "commissions_mediation" | "technical_assistance" | "qualifying_it" | "filming_recording" | "independent_personal_service" | "other_unknown";
  mxServiceUsedOutsideMexico?: "yes" | "no" | "unknown";
  mxForeignClientNoMexicanEstablishment?: "yes" | "no" | "unknown";
  mxContractedAndPaidByForeignClient?: "yes" | "no" | "unknown";
  mxQualifyingPaymentRoute?: "yes" | "no" | "unknown";
  mxRecipientMexicanTaxResident?: "yes" | "no" | "unknown";
  mxSatRegistrationAndCfdi?: "yes" | "no" | "unknown";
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
    scope: "Facilitation of inward export receipts and outward remittances for IT companies and freelancers; the annexure sets the individual freelancer account framework, one-time service declaration, ESFCA arrangements and foreign-currency retention conditions."
  },
  {
    regulator: "State Bank of Pakistan",
    title: "Annexure I: Revised Chapter 12, Para 12 of the Foreign Exchange Manual",
    url: "https://www.sbp.org.pk/assets/documents/circulars/EPD-2026-CL6-Annex-I.pdf",
    publishedOrUpdated: "2026-04-06",
    effectiveDate: "2026-04-06",
    scope: "Detailed conditions for eligible resident individual freelancers providing online services to persons outside Pakistan on a contract or project basis, including PKR account and ESFCA requirements and permitted retention."
  }
];

const PHILIPPINES_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Bangko Sentral ng Pilipinas",
    title: "Manual of Regulations on Foreign Exchange Transactions, updated May 2025",
    url: "https://www.bsp.gov.ph/Regulations/MORFXT/MORFXT.pdf",
    publishedOrUpdated: "2025-05",
    scope: "Section 20 addresses disposition of residents' foreign-exchange receipts and earnings from exports, including retention and deposits in foreign-currency accounts in the Philippines or abroad. The Manual's resident definition includes resident Philippine citizens, permanently resident non-citizens, Philippine juridical persons and qualifying foreign juridical units operating in the Philippines."
  },
  {
    regulator: "Bureau of Internal Revenue",
    title: "Revenue Memorandum Circular No. 24-2026",
    url: "https://bir-cdn.bir.gov.ph/BIR/pdf/RMC%20No.%2024-2026%20Digest.pdf",
    publishedOrUpdated: "2026",
    effectiveDate: "2026",
    scope: "Guidance on sourcing cross-border service income. It cautions that a payer's or recipient's location alone does not establish source; the service performance and applicable source-of-income analysis matter."
  }
];

const NIGERIA_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Central Bank of Nigeria",
    title: "Foreign Exchange Manual, 4th Edition, Memorandum 10(D) and Memorandum 20",
    url: "https://www.cbn.gov.ng/Out/2026/CCD/The%20new%20Forex%20Manual%20-%204th%20Edition.PDF",
    publishedOrUpdated: "2026-05",
    effectiveDate: "Not separately stated in the Manual",
    scope: "Memorandum 10(D) covers service exports, including ICT and digital, professional and business, and entertainment services. It identifies service invoices, contracts or service agreements, and evidence of foreign-exchange inflow as key records. The provision remains subject to review by the Federal Ministry of Finance. Memorandum 20 separately addresses ordinary and export-proceeds domiciliary accounts."
  },
  {
    regulator: "Federal Republic of Nigeria",
    title: "Nigeria Tax Act 2025",
    url: "https://www.nipc.gov.ng/wp-content/uploads/2025/07/Nigeria-Tax-Act-2025.pdf",
    publishedOrUpdated: "2025",
    effectiveDate: "2026-01-01",
    scope: "Defines exported services for tax purposes as services rendered to a non-resident person outside Nigeria by a taxable person, regardless of where rendered, excluding services rendered to a Nigerian permanent establishment of a non-resident. This tax definition is distinct from CBN foreign-exchange processing."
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
    url: "https://www.centralbank.go.ke/wp-content/uploads/2026/03/Central-Bank-of-Kenya-Act.pdf",
    publishedOrUpdated: "2026 consolidated legislation",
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

const BRAZIL_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Receita Federal do Brasil",
    title: "IRPF 2026: Perguntas e Respostas - Carnê-Leão",
    url: "https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/perguntas-e-respostas/dirpf/p-r-irpf-2026-v1-00-2026-04-23.pdf",
    publishedOrUpdated: "2026-04-23",
    effectiveDate: "2026 tax-year guidance",
    scope: "The guidance identifies foreign-source income received by an individual resident in Brazil, including non-employment work, as potentially subject to monthly Carnê-Leão. It is not a company tax regime or a calculation of final tax liability."
  },
  {
    regulator: "Banco Central do Brasil",
    title: "Resolução BCB nº 277, de 31 de dezembro de 2022 - current version",
    url: "https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?numero=277&tipo=Resolu%C3%A7%C3%A3o+BCB",
    publishedOrUpdated: "2026-10-09",
    effectiveDate: "As amended",
    scope: "Articles 13 and 46 address receipt of funds from abroad through an institution authorised to operate in the foreign-exchange market or another legally permitted form, and the receipt of export proceeds in reais or foreign currency. Article 46 also addresses qualifying credits to accounts abroad maintained by an institution authorised to operate in the Brazilian foreign-exchange market."
  },
  {
    regulator: "Sistema Nacional da Nota Fiscal de Serviço Eletrônica",
    title: "Guia do Emissor Público Nacional Web - service-export classification",
    url: "https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/atualizado-guia-emissorpubliconacionalweb_snnfse-ern-versao-1-0.pdf",
    publishedOrUpdated: "Current published technical guide",
    effectiveDate: "Subject to applicable ISS legislation",
    scope: "The national NFS-e guidance describes service-export treatment for ISS purposes by reference to services completed abroad or whose result is verified abroad, with supporting evidence. The payer being outside Brazil alone does not establish export treatment."
  }
];

const MEXICO_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Servicio de Administración Tributaria (SAT)",
    title: "Ley del Impuesto al Valor Agregado - Article 29",
    url: "https://wwwmat.sat.gob.mx/articulo/80321/articulo-29",
    publishedOrUpdated: "Official SAT text checked 2026-12-18",
    effectiveDate: "Current statutory text; verify amendments and applicable rules",
    scope: "Article 29 provides a 0% VAT rate for legally defined exports, including specified service categories and conditions. A foreign payer or a general creator-service description does not automatically qualify as an export."
  },
  {
    regulator: "Servicio de Administración Tributaria (SAT)",
    title: "Reglamento de la Ley del Impuesto al Valor Agregado - Articles 58 and 61",
    url: "https://wwwmat.sat.gob.mx/articulo/87895/articulo-58",
    publishedOrUpdated: "Official SAT text checked 2026-12-18",
    effectiveDate: "Current regulatory text; verify amendments and applicable rules",
    scope: "The rules address foreign use of services and conditions for specified independent personal services, including a foreign customer without a Mexican establishment, contracting and payment by that customer, and qualifying payment evidence and route. The precise service and facts must be reviewed."
  },
  {
    regulator: "Servicio de Administración Tributaria (SAT)",
    title: "Ley del Impuesto sobre la Renta - Article 113-E (RESICO)",
    url: "https://wwwmat.sat.gob.mx/articulo/58780/articulo-113-e",
    publishedOrUpdated: "Official SAT text checked 2026-12-18",
    effectiveDate: "Applicable tax year and current eligibility rules",
    scope: "The simplified trust regime is an optional regime for qualifying individuals meeting statutory conditions, including the prior-year income threshold. The threshold alone does not establish eligibility; exclusions and ongoing obligations must be checked. It is not an individual regime for companies."
  },
  {
    regulator: "Cámara de Diputados / Mexican Federal Government",
    title: "Ley del Impuesto sobre la Renta - Article 1",
    url: "https://www.diputados.gob.mx/LeyesBiblio/pdf/LISR.pdf",
    publishedOrUpdated: "Published consolidated text; amendment status must be rechecked",
    effectiveDate: "Subject to current amendments",
    scope: "Article 1 provides the baseline rule for Mexican tax residents' income-tax scope, including income regardless of where the source of wealth is located. Confirm the current consolidated law and the recipient's actual tax residence."
  }
];
const INDONESIA_SOURCES: JurisdictionSource[] = [
  {
    regulator: "Directorate General of Taxes, Ministry of Finance",
    title: "Minister of Finance Regulation No. 81 of 2024 - official record, as amended",
    url: "https://jdih.kemenkeu.go.id/dok/pmk-81-tahun-2024",
    publishedOrUpdated: "2024-10-18; amendment history checked through PMK 1/2026",
    effectiveDate: "2025-01-01; amended through 2026-01-22",
    scope: "Articles 279-285 address exports of taxable services, including the requirement that the service result be used outside the Indonesian customs territory, eligible service categories, VAT treatment, tax invoices and export reporting. The specific service classification and current PKP obligations must be confirmed."
  },
  {
    regulator: "Directorate General of Taxes",
    title: "Overview - Professional Individual Taxpayer Registration and NPPN",
    url: "https://www.pajak.go.id/en/taxpayer/personal/professional/registration/overview",
    publishedOrUpdated: "2026 current guidance",
    effectiveDate: "Applicable tax year and notification deadlines",
    scope: "Individual taxpayers performing freelance work generally register and maintain tax records. Eligible individuals with annual gross turnover below Rp4.8 billion may use NPPN if they submit the required notification through Coretax within the prescribed period. This is an individual income calculation method, not a company regime or automatic tax exemption."
  },
  {
    regulator: "Bank Indonesia",
    title: "Bank Indonesia Regulation No. 7 of 2023 - Export Proceeds and Import Payments, as amended by PBI 8/2026",
    url: "https://www.bi.go.id/id/publikasi/peraturan/Pages/PBI_082026.aspx",
    publishedOrUpdated: "2026-09-29",
    effectiveDate: "2026-09-30",
    scope: "The DHE framework concerns proceeds from exports of goods, including natural-resource and non-natural-resource goods. Do not automatically apply its goods-export deadlines or special-account rules to ordinary freelance or creator service receipts."
  }
];

export const JURISDICTION_COVERAGE: Record<string, JurisdictionCoverage> = {
  MX: {
    countryCode: "MX",
    coverage: "limited",
    summary: "Mexico has official SAT rules on specified service exports for VAT purposes and individual RESICO eligibility. A foreign payer alone does not establish a qualifying export: service classification, foreign customer status, contracting/payment facts and the prescribed payment route require review. Mexican tax residence, CFDI obligations, recipient type and the applicable income-tax regime also need confirmation.",
    sources: MEXICO_SOURCES
  },  ID: {
    countryCode: "ID",
    coverage: "limited",
    summary: "Indonesia has current tax-administration guidance on exports of taxable services and individual freelance-income records, including conditional NPPN use. The exact service classification, PKP/export documentation, company tax treatment and receiving-account arrangements require transaction-specific confirmation. Goods-export DHE rules are not automatically service-receipt rules.",
    sources: INDONESIA_SOURCES
  },
  BR: {
    countryCode: "BR",
    coverage: "limited",
    summary: "Brazil has official guidance on foreign-source income received by resident individuals, foreign-exchange receipts and service-export classification for ISS. Company tax treatment, municipal service classification and the facts of individual creator transactions require separate review.",
    sources: BRAZIL_SOURCES
  },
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

  if (recipientCountryCode === "BR") {
    checks.push("Brazil: Banco Central do Brasil Resolution BCB 277 addresses international receipts through an institution authorised to operate in the foreign-exchange market or another legally permitted form. Confirm that the actual bank, payment platform and transaction route meet the applicable requirements.");
    checks.push("Brazil: qualifying export proceeds may be received in reais or foreign currency. The regulation also addresses certain credits to accounts abroad maintained by institutions authorised to operate in the Brazilian foreign-exchange market. Do not assume this permits every unrelated overseas account or retention arrangement.");

    addMissing(
      missingInformation,
      !input.brServiceResultOutsideBrazil || input.brServiceResultOutsideBrazil === "unknown",
      "Brazil: establish where the service was completed or where its result was verified, and retain evidence supporting that location."
    );

    if (input.brServiceResultOutsideBrazil === "yes") {
      checks.push("Brazil: the stated facts may support service-export treatment for ISS if the service was completed abroad or its result was verified abroad and the evidence supports a demand satisfied in the foreign market. Confirm the applicable municipal rules and service classification.");
    } else if (input.brServiceResultOutsideBrazil === "no") {
      checks.push("Brazil: the stated facts do not establish the service-result condition for ISS export treatment. Do not classify the payment as an export merely because the payer is abroad.");
      missingInformation.push("Brazil: obtain the applicable municipal ISS classification and determine the domestic service-tax treatment.");
    }

    if (input.recipientType === "individual") {
      checks.push("Brazil: a Brazilian tax-resident individual receiving qualifying taxable income from a foreign source, including non-employment service income, may be subject to monthly Carnê-Leão. Confirm the individual's tax residence, income classification, treaty or foreign-tax-credit position and current Receita Federal guidance. No tax amount or final liability is calculated.");
    } else if (input.recipientType === "company") {
      checks.push("Brazil: Carnê-Leão is an individual income-tax mechanism and must not be applied automatically to a company. Identify the company's applicable tax regime, service classification, municipal ISS obligations and accounting treatment.");
      missingInformation.push("Brazil: identify the company's tax regime and obtain confirmation of the applicable federal, state and municipal tax and invoicing requirements.");
    } else {
      checks.push("Brazil: an intermediary requires separate analysis of the beneficial recipient, contractual service provider, invoicing party and applicable individual or company tax treatment.");
      missingInformation.push("Brazil: identify the beneficial recipient and the party legally supplying and invoicing the service before applying individual or company tax rules.");
    }

    if (
      input.receivingChannel === "foreign_account" ||
      input.fundsRetainedAbroad === "yes" ||
      input.fundsRetainedAbroad === "partly"
    ) {
      checks.push("Brazil: Resolution BCB 277 contains specific provisions for qualifying export proceeds credited to certain accounts abroad. Confirm that the precise account holder, institution, transaction and reporting arrangement meet those provisions.");
      missingInformation.push("Brazil: obtain confirmation from the authorised foreign-exchange institution of the legal basis, documentation and reporting treatment for the proposed overseas account or retention arrangement.");
    }
  }

  if (recipientCountryCode === "MX") {
    checks.push("Mexico: VAT export treatment is limited to services and transactions meeting the statutory categories and conditions. A foreign payer, overseas platform or foreign-currency payment alone does not establish a qualifying export.");
    checks.push("Mexico: Article 29 of the VAT Law lists specified service categories. Article 58 of the VAT Regulation and related provisions add conditions for foreign use and, for specified independent personal services, the foreign customer's status, contracting/payment and payment evidence.");
    checks.push("Mexico: confirm the actual receiving bank or payment provider, source of funds, currency conversion, account holder and supporting evidence. This assessment does not establish that a particular payment route or overseas-account arrangement is permitted.");

    addMissing(
      missingInformation,
      !input.mxServiceCategory || input.mxServiceCategory === "other_unknown",
      "Mexico: obtain a precise legal description and classification of the service. General content creation, sponsorships, platform monetization and affiliate income must not automatically be treated as a VAT-qualifying exported service."
    );

    addMissing(
      missingInformation,
      !input.mxServiceUsedOutsideMexico || input.mxServiceUsedOutsideMexico === "unknown",
      "Mexico: establish where the service is actually used or exploited and obtain evidence supporting any claimed use outside Mexico. The applicable test depends on the statutory service category."
    );

    if (input.mxServiceUsedOutsideMexico === "yes") {
      checks.push("Mexico: use or exploitation outside Mexico is a relevant fact for the service-export analysis, but does not by itself establish that the service qualifies for the 0% VAT rate.");
    } else if (input.mxServiceUsedOutsideMexico === "no") {
      checks.push("Mexico: the service is indicated as used or exploited in Mexico. Do not assume foreign-use export treatment; obtain advice on the applicable domestic VAT classification.");
      missingInformation.push("Mexico: confirm the domestic VAT classification, invoicing and reporting treatment where the service is used or exploited in Mexico.");
    }

    addMissing(
      missingInformation,
      !input.mxForeignClientNoMexicanEstablishment || input.mxForeignClientNoMexicanEstablishment === "unknown",
      "Mexico: confirm whether the contractual foreign customer is a non-resident without an establishment in Mexico relevant to the service."
    );

    addMissing(
      missingInformation,
      !input.mxContractedAndPaidByForeignClient || input.mxContractedAndPaidByForeignClient === "unknown",
      "Mexico: confirm who legally contracted for and paid for the service, and whether the foreign customer is the contracting and paying party."
    );

    addMissing(
      missingInformation,
      !input.mxQualifyingPaymentRoute || input.mxQualifyingPaymentRoute === "unknown",
      "Mexico: confirm whether payment evidence meets the applicable statutory route, including the required transfer or nominative-check conditions and the foreign financial-institution source where applicable."
    );

    addMissing(
      missingInformation,
      !input.mxRecipientMexicanTaxResident || input.mxRecipientMexicanTaxResident === "unknown",
      "Mexico: establish the recipient's actual Mexican income-tax residence and legal status."
    );

    addMissing(
      missingInformation,
      !input.mxSatRegistrationAndCfdi || input.mxSatRegistrationAndCfdi === "unknown",
      "Mexico: confirm RFC/SAT registration and whether the required CFDI invoice and, where applicable, payment complement have been issued."
    );

    if (input.mxServiceCategory === "other_unknown") {
      checks.push("Mexico: the service category is not identified as one of the specified categories selected for this assessment. Do not assume the VAT export rate applies; obtain a service-specific classification.");
    } else if (input.mxServiceCategory) {
      checks.push("Mexico: the selected service description may correspond to a category addressed by Article 29, but the exact statutory definition, recipient, use, contract and documentary conditions must be checked before applying any VAT rate.");
      missingInformation.push("Mexico: obtain professional confirmation that the precise service falls within the selected Article 29 category and satisfies all applicable VAT export conditions.");
    }

    if (
      input.mxForeignClientNoMexicanEstablishment === "yes" &&
      input.mxContractedAndPaidByForeignClient === "yes" &&
      input.mxQualifyingPaymentRoute === "yes" &&
      input.mxServiceCategory &&
      input.mxServiceCategory !== "other_unknown"
    ) {
      checks.push("Mexico: the supplied answers may support further review of the statutory service-export conditions. They do not establish zero-rated VAT treatment; the exact service category, foreign use, payment evidence and all legal requirements must still be verified.");
    } else if (
      input.mxForeignClientNoMexicanEstablishment === "no" ||
      input.mxContractedAndPaidByForeignClient === "no" ||
      input.mxQualifyingPaymentRoute === "no"
    ) {
      checks.push("Mexico: at least one selected fact does not establish the described foreign-customer/payment conditions. Do not assume VAT export treatment; determine the correct domestic VAT classification and invoicing treatment.");
      missingInformation.push("Mexico: obtain advice on the applicable domestic VAT treatment and any registration, invoicing or reporting obligations.");
    }

    if (input.mxRecipientMexicanTaxResident === "yes") {
      checks.push("Mexico: Mexican tax residents are generally within the income-tax scope for income regardless of source location. Confirm current law, income classification, deductions, tax residence and applicable obligations; no tax amount or final liability is calculated.");

      if (input.recipientType === "individual") {
        checks.push("Mexico: an eligible individual may be able to opt for RESICO, subject to the statutory income threshold, exclusions and ongoing requirements. The threshold alone does not establish eligibility, and this tool does not assign the regime.");
        missingInformation.push("Mexico: confirm whether the individual meets every current RESICO eligibility condition, including the applicable prior-year income threshold, exclusions, registration and filing obligations.");
      } else if (input.recipientType === "company") {
        checks.push("Mexico: individual RESICO under Article 113-E must not be applied to a company. Identify the company's legal form, income-tax regime, VAT position and applicable invoicing obligations.");
        missingInformation.push("Mexico: identify the company's applicable income-tax regime, VAT registration position and current SAT filing and invoicing obligations.");
      } else {
        checks.push("Mexico: an intermediary requires separate identification of the beneficial income recipient, contractual service provider, invoicing party and each party's tax status.");
        missingInformation.push("Mexico: identify the beneficial recipient and the party legally supplying and invoicing the service before applying individual or company tax rules.");
      }
    } else if (input.mxRecipientMexicanTaxResident === "no") {
      checks.push("Mexico: the recipient indicates they are not a Mexican tax resident. Do not apply the resident worldwide-income baseline automatically; determine the recipient's actual status, Mexican-source income exposure and any applicable withholding or permanent-establishment issues.");
      missingInformation.push("Mexico: establish the non-resident's Mexican-source income, withholding, establishment and filing position.");
    }

    if (input.mxSatRegistrationAndCfdi === "no") {
      checks.push("Mexico: the recipient indicates that RFC/SAT registration or required CFDI evidence is not in place. Confirm the exact registration and invoicing obligations before relying on the payment records.");
      missingInformation.push("Mexico: determine and complete any required SAT registration, CFDI issuance and payment-complement obligations.");
    } else if (input.mxSatRegistrationAndCfdi === "yes") {
      checks.push("Mexico: retain the RFC, CFDI, contract, service evidence, payment records and any required payment complement. Confirm that the documents accurately describe the service and comply with current SAT requirements.");
    }

    if (
      input.receivingChannel === "foreign_account" ||
      input.fundsRetainedAbroad === "yes" ||
      input.fundsRetainedAbroad === "partly"
    ) {
      checks.push("Mexico: the sources reviewed here do not establish a blanket permission or prohibition for this recipient to retain these service proceeds in an overseas account. Confirm the precise account, tax residence, reporting and bank requirements.");
      missingInformation.push("Mexico: obtain transaction-specific confirmation of the legal, tax and reporting treatment for the proposed overseas account or retention arrangement.");
    }
  }
  if (recipientCountryCode === "ID") {
    checks.push("Indonesia: do not automatically apply Bank Indonesia DHE goods-export deadlines or special-account rules to freelance, creator-platform, sponsorship or other service receipts. The cited DHE framework defines export proceeds by reference to exports of goods.");
    checks.push("Indonesia: confirm the receiving bank or payment provider's current requirements for the payment purpose, source-of-funds evidence, foreign-currency conversion and any funds retained abroad. This assessment does not establish that a particular overseas account or route is permitted.");

    addMissing(
      missingInformation,
      !input.idServiceUsedOutsideIndonesia || input.idServiceUsedOutsideIndonesia === "unknown",
      "Indonesia: establish whether the service result is actually used by the overseas customer outside Indonesia."
    );

    addMissing(
      missingInformation,
      !input.idRecipientIsPkp || input.idRecipientIsPkp === "unknown",
      "Indonesia: confirm whether the service provider is registered as a Pengusaha Kena Pajak (PKP) for VAT purposes."
    );

    if (input.idServiceUsedOutsideIndonesia === "yes") {
      checks.push("Indonesia: use outside Indonesia is a relevant element of the export-of-taxable-services framework in Articles 279-285 of PMK 81/2024. It does not by itself establish zero-rated export treatment: the service must fit the applicable taxable-service category and the PKP must meet the prescribed export-invoice and reporting requirements.");
      if (input.idRecipientIsPkp === "yes") {
        checks.push("Indonesia: because PKP status is indicated, obtain tax advice on whether this precise service falls within the current export-of-taxable-services categories and whether the required export notification, invoice and supporting records have been completed.");
        missingInformation.push("Indonesia: verify the current PMK 81/2024 export-service category and required export documentation for this exact service.");
      } else if (input.idRecipientIsPkp === "no") {
        checks.push("Indonesia: the recipient indicates it is not PKP. Do not assume the PKP export-of-taxable-services VAT facility or its zero rate applies to this receipt.");
        missingInformation.push("Indonesia: confirm the provider's VAT registration position and any other applicable domestic tax obligations.");
      }
    } else if (input.idServiceUsedOutsideIndonesia === "no") {
      checks.push("Indonesia: the stated facts do not establish use of the service result outside Indonesia. Do not assume export-of-taxable-services treatment solely because the payer is overseas.");
      missingInformation.push("Indonesia: obtain advice on the domestic VAT classification and treatment of the service.");
    }

    if (input.recipientType === "individual") {
      checks.push("Indonesia: an individual performing freelance work is generally required to register as a taxpayer and maintain the required income records. DJP guidance permits eligible individuals with annual gross turnover below Rp4.8 billion to use the Net Income Calculation Norms (NPPN), provided the required Coretax notification is submitted within the applicable deadline. Confirm eligibility, current-year deadlines and the correct classification of the work; no tax amount is calculated.");
      missingInformation.push("Indonesia: confirm individual tax registration, annual gross turnover, whether NPPN is available for this activity and whether the required notification was submitted on time.");
    } else if (input.recipientType === "company") {
      checks.push("Indonesia: the individual NPPN freelancer method must not be applied to a company. Identify the company's legal form, applicable corporate income-tax regime, VAT/PKP position and invoicing obligations separately.");
      missingInformation.push("Indonesia: identify the company's applicable income-tax regime, VAT registration and service classification.");
    } else {
      checks.push("Indonesia: an intermediary requires separate identification of the beneficial income recipient, contractual service provider, invoicing party and each party's tax and VAT status.");
      missingInformation.push("Indonesia: identify the beneficial recipient and the party legally supplying and invoicing the service before applying individual or company tax rules.");
    }

    if (
      input.receivingChannel === "foreign_account" ||
      input.fundsRetainedAbroad === "yes" ||
      input.fundsRetainedAbroad === "partly"
    ) {
      checks.push("Indonesia: the cited DHE goods-export framework does not itself establish the rules for retaining ordinary service receipts in an overseas account. Obtain confirmation from the receiving bank or qualified Indonesian adviser on the specific account holder, account location, transaction and applicable foreign-exchange reporting.");
      missingInformation.push("Indonesia: obtain transaction-specific confirmation of the legal and reporting treatment for the proposed overseas account or retention arrangement.");
    }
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
    checks.push("Pakistan: SBP's April 2026 freelancer facility is specifically for a resident individual in Pakistan providing online services to persons outside Pakistan on a contract or project basis. It is not automatically available to companies, intermediaries or every kind of creator income.");
    if (input.recipientType === "individual") {
      addMissing(missingInformation, !input.pkFreelancerEligibility || input.pkFreelancerEligibility === "unknown",
        "Pakistan: confirm whether you are a Pakistan-resident individual providing online services to an overseas customer on a contract or project basis.");
      if (input.pkFreelancerEligibility === "eligible") {
        checks.push("Pakistan: for an eligible freelancer, the SBP framework requires a PKR account and an Exporters' Special Foreign Currency Account (ESFCA) with the bank. The account declaration for the nature of services is one-time; the circular removes Form R for each eligible inward receipt.");
        addMissing(missingInformation, !input.pkHasPkrAndEsfca || input.pkHasPkrAndEsfca === "unknown",
          "Pakistan: confirm whether both the PKR account and ESFCA are opened and linked under the bank's freelancer process.");
        if (input.pkHasPkrAndEsfca === "no") {
          checks.push("Pakistan: the stated account setup is not yet in place; ask the bank to complete the eligible freelancer account arrangement before relying on this facility.");
        }
        checks.push("Pakistan: the ESFCA retention facility permits retention of USD 5,000 per month or 50% of export proceeds, whichever is higher, subject to the circular and account conditions. Do not apply this formula to a recipient who does not qualify for the freelancer facility.");
        if (input.receivingChannel === "foreign_account" || input.fundsRetainedAbroad === "yes" || input.fundsRetainedAbroad === "partly") {
          checks.push("Pakistan: an ESFCA is a designated account maintained with an authorized dealer in Pakistan; it is not the same as leaving proceeds in an unrelated overseas account.");
          missingInformation.push("Pakistan: obtain bank confirmation of the proposed overseas account arrangement; the ESFCA retention allowance does not itself establish permission for an unrelated foreign account.");
        }
      } else if (input.pkFreelancerEligibility === "not_eligible") {
        checks.push("Pakistan: the individual freelancer facility does not appear to fit the answers supplied. This does not establish that the payment is prohibited; the applicable exporter or other service-receipt framework must be identified separately.");
        missingInformation.push("Pakistan: identify the alternative SBP framework applicable to this recipient and service before treating the payment as covered.");
      }
    } else {
      checks.push("Pakistan: the individual freelancer account facility should not be applied to this company or intermediary. A separate IT company/exporter or other applicable SBP framework must be identified.");
      missingInformation.push("Pakistan: identify the recipient's applicable company/exporter or intermediary framework and obtain the bank's documentation and account requirements.");
    }
  }

  if (recipientCountryCode === "PH") {
    checks.push("Philippines: BSP Manual Section 20 allows residents to use, sell, retain or deposit qualifying export foreign-exchange proceeds in foreign-currency accounts in the Philippines or abroad. The rule applies to qualifying export proceeds, not automatically to every foreign payment.");
    addMissing(missingInformation, !input.phResidentCategory || input.phResidentCategory === "unknown",
      "Philippines: establish whether the recipient falls within the BSP Manual's resident definition (resident Philippine citizen, permanently resident non-citizen, Philippine juridical person, or qualifying foreign juridical unit operating in the Philippines).");
    addMissing(missingInformation, !input.phReceiptClassification || input.phReceiptClassification === "unknown",
      "Philippines: determine whether the receipt is an export receipt under BSP Section 20 or another category of non-trade receipt.");
    if (input.phResidentCategory === "not_resident") {
      checks.push("Philippines: the recipient has indicated they are not a BSP resident; do not rely on the resident export-proceeds disposition rule without identifying the applicable non-resident rule.");
      missingInformation.push("Philippines: obtain the applicable BSP treatment for a non-resident recipient.");
    }
    if (input.phReceiptClassification === "export_proceeds" && input.phResidentCategory && input.phResidentCategory !== "unknown" && input.phResidentCategory !== "not_resident") {
      checks.push("Philippines: on the supplied classification, Section 20's resident export-proceeds disposition rule is relevant, including retention and foreign-currency deposit options. Keep the contract, invoice/platform statement and proof of inward receipt to substantiate the classification.");
      if (input.receivingChannel === "foreign_account" || input.fundsRetainedAbroad === "yes" || input.fundsRetainedAbroad === "partly") {
        checks.push("Philippines: Section 20 provides for qualifying export proceeds to be retained or deposited in foreign-currency accounts abroad; retain evidence that the receipt actually qualifies as export proceeds.");
      }
    } else if (input.phReceiptClassification === "non_trade_receipt") {
      if (input.phResidentCategory && input.phResidentCategory !== "unknown" && input.phResidentCategory !== "not_resident") {
        checks.push("Philippines: BSP Manual Section 1 also addresses residents' non-trade foreign-exchange receipts. Do not label this receipt an export without a separate factual basis.");
      } else {
        checks.push("Philippines: the receipt has been classified as non-trade, but the resident non-trade disposition rule cannot be relied on unless the recipient meets the BSP resident definition.");
      }
    }
  }

  if (recipientCountryCode === "NG") {
    checks.push("Nigeria: CBN Foreign Exchange Manual Memorandum 10(D) lists ICT/digital, professional/business and entertainment services among service-export categories. The bank's capture and supporting records are separate from the tax-law test for an exported service.");
    checks.push("Nigeria: keep the service invoice, contract or service agreement, and evidence of foreign-exchange inflow. The CBN provision states it is subject to review by the Federal Ministry of Finance.");
    addMissing(missingInformation, !input.ngPayerNonResident || input.ngPayerNonResident === "unknown",
      "Nigeria: confirm whether the customer/payer is a non-resident person for the Nigeria Tax Act exported-service definition.");
    addMissing(missingInformation, !input.ngServiceForNigeriaPe || input.ngServiceForNigeriaPe === "unknown",
      "Nigeria: confirm whether the service is rendered to a Nigerian permanent establishment of a non-resident.");
    if (input.ngPayerNonResident === "yes" && input.ngServiceForNigeriaPe === "no") {
      checks.push("Nigeria: the answers align with the Tax Act 2025 definition of exported service (service rendered to a non-resident outside Nigeria, excluding service to that person's Nigerian permanent establishment). This is a tax classification, not automatic confirmation of CBN processing or VAT treatment.");
    } else if (input.ngPayerNonResident === "no" || input.ngServiceForNigeriaPe === "yes") {
      checks.push("Nigeria: the answers do not meet the stated exported-service definition. That does not by itself make the incoming payment unlawful; assess the correct domestic or other service-income treatment.");
      missingInformation.push("Nigeria: determine the applicable non-export service, tax and foreign-exchange treatment for this receipt.");
    }
    if (input.receivingChannel === "foreign_account" || input.fundsRetainedAbroad === "yes" || input.fundsRetainedAbroad === "partly") {
      addMissing(missingInformation, !input.ngDomiciliaryAccountType || input.ngDomiciliaryAccountType === "unknown",
        "Nigeria: identify whether the account is an ordinary domiciliary account or an export-proceeds domiciliary account.");
      if (input.ngDomiciliaryAccountType === "ordinary" || input.ngDomiciliaryAccountType === "export_proceeds") {
        checks.push(`Nigeria: the selected account category is "${input.ngDomiciliaryAccountType}". Apply the distinct operating and eligible-transaction rules in CBN Manual Memorandum 20; do not assume the two account types are interchangeable.`);
      }
      if (input.ngDomiciliaryAccountType === "not_applicable") {
        missingInformation.push("Nigeria: explain the actual account arrangement; the foreign-account retention question indicates that an account classification may still be needed.");
      }
    }
  }

  if (recipientCountryCode === "KE") {
    checks.push("Kenya: the CBK Act Part VIA provides for authorised foreign-exchange dealers and licensing. This is a framework for FX business; it does not by itself establish a blanket rule that every recipient must use one particular bank account.");
    checks.push("Kenya: for VAT export-of-services treatment, the key factual issue is whether the service is used or consumed outside Kenya. KRA's 2026 iCMS/iTax notice integrates export data and TIMS/eTIMS invoice information; it does not classify every creator or freelance receipt as an export.");
    addMissing(missingInformation, !input.keCustomerOutsideKenya || input.keCustomerOutsideKenya === "unknown",
      "Kenya: confirm whether the contractual customer/recipient of the service is outside Kenya.");
    addMissing(missingInformation, !input.keServiceUsedOutsideKenya || input.keServiceUsedOutsideKenya === "unknown",
      "Kenya: establish where the service is actually used or consumed; an overseas customer address alone is not sufficient evidence of export treatment.");
    addMissing(missingInformation, !input.keEtimsInvoice || input.keEtimsInvoice === "unknown",
      "Kenya: confirm whether a TIMS/eTIMS invoice is required and has been generated/transmitted, or document why it is not applicable.");
    if (input.keEtimsInvoice === "no") {
      checks.push("Kenya: you indicated that the required TIMS/eTIMS invoice has not been generated and transmitted. Resolve the invoicing requirement or establish why it does not apply before relying on export-reporting treatment.");
      missingInformation.push("Kenya: establish the applicable TIMS/eTIMS invoicing obligation and complete any required invoice generation and transmission.");
    }
    if (input.keCustomerOutsideKenya === "yes" && input.keServiceUsedOutsideKenya === "yes") {
      checks.push("Kenya: the answers support possible exported-services treatment, subject to the actual contract, recipient/user, nature of service and applicable VAT rules. Keep the invoice showing the overseas recipient, proof of payment and evidence of overseas use or consumption.");
    } else if (input.keCustomerOutsideKenya === "yes" && input.keServiceUsedOutsideKenya === "no") {
      checks.push("Kenya: an overseas customer alone does not establish an exported service where the service is used or consumed in Kenya. Do not assume zero-rated export treatment.");
      missingInformation.push("Kenya: determine the applicable domestic VAT treatment and invoicing obligations.");
    } else if (input.keCustomerOutsideKenya === "no") {
      checks.push("Kenya: the customer is in Kenya, so the ordinary exported-service evidence route is not established by the answers supplied. Assess domestic VAT treatment.");
      missingInformation.push("Kenya: determine domestic VAT classification, registration and invoicing obligations for the service.");
    }
    if (input.receivingChannel === "foreign_account" || input.fundsRetainedAbroad === "yes" || input.fundsRetainedAbroad === "partly") {
      checks.push("Kenya: the sources reviewed do not establish a blanket permission or prohibition for this recipient to retain this income in an overseas account. Confirm any account, tax and reporting obligations for the recipient's facts.");
      missingInformation.push("Kenya: obtain current advice on the specific foreign-account arrangement and any reporting or tax obligations.");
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
