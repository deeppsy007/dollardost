import type { IndiaTaxPeriod, IndiaIncomeTaxAct } from "./types";
import { getIndiaTaxRuleSet, getIndiaTaxRuleSetForPeriod } from "./rules.ts";
import { validateIndiaTaxPeriod } from "./period.ts";

export const HOUSE_PROPERTY_RULE_GROUPS = [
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

export type HousePropertyRuleGroupId =
  (typeof HOUSE_PROPERTY_RULE_GROUPS)[number];

export type HousePropertyRuleSourceType =
  | "primary_legislation"
  | "amending_legislation"
  | "official_rules"
  | "official_guidance";

export interface HousePropertyRuleSource {
  title: string;
  authority: string;
  url: string;
  sourceType: HousePropertyRuleSourceType;
  checkedOn: string;
  applicablePeriod: string;
  incomePeriodStart: string;
  incomePeriodEnd: string;
  lawCheckedThrough: string;
  applicabilityNote: string;
}

export interface HousePropertyCalculationContract {
  inputFacts: string[];
  outputFacts: string[];
  dependencies: HousePropertyRuleGroupId[];
  exclusions: string[];
  unresolvedQuestions: string[];
}

export interface HousePropertyRule {
  id: string;
  ruleSetId: string;
  groupId: HousePropertyRuleGroupId;
  act: IndiaIncomeTaxAct;
  periodKind: IndiaTaxPeriod["kind"];
  periodLabel: string;
  provisions: string[];
  verificationStatus: "needs_review";
  sources: HousePropertyRuleSource[];
  calculationContract: HousePropertyCalculationContract;
  notes: string[];
}

const CHECKED_ON = "2026-12-05";

const OLD_ACT_APPLICABILITY =
  "AY 2026-27 (previous year 2025-26)";

const OLD_ACT_APPLICABILITY_NOTE =
  "Applies to income earned from 1 April 2025 through 31 March 2026 under the Income-tax Act, 1961. Apply only amendments effective for that income period. Do not import provisions effective from 1 April 2026 under the Income-tax Act, 2025.";

const OLD_ACT_SOURCES: HousePropertyRuleSource[] = [
  {
    title: "Income-tax Act, 1961 - official legislation portal",
    authority: "Income Tax Department, Government of India",
    url: "https://incometaxindia.gov.in/pages/acts/income-tax-act.aspx",
    sourceType: "primary_legislation",
    checkedOn: CHECKED_ON,
    applicablePeriod: OLD_ACT_APPLICABILITY,
    incomePeriodStart: "2025-04-01",
    incomePeriodEnd: "2026-03-31",
    lawCheckedThrough: "2026-03-31",
    applicabilityNote: OLD_ACT_APPLICABILITY_NOTE,
  },
  {
    title: "Income-tax Act, 1961 - Section 23, annual value, official 2025 text",
    authority: "Income Tax Department, Government of India",
    url: "https://wmstatic-prd.incometaxindia.gov.in/web/guest/w/section-23-64",
    sourceType: "primary_legislation",
    checkedOn: CHECKED_ON,
    applicablePeriod: OLD_ACT_APPLICABILITY,
    incomePeriodStart: "2025-04-01",
    incomePeriodEnd: "2026-03-31",
    lawCheckedThrough: "2026-03-31",
    applicabilityNote: "Section 23 source is identified as Year 2025 for AY 2026-27 and previous year 2025-26 (1 April 2025 through 31 March 2026). Confirm each amendment effective date; do not apply provisions effective only from 1 April 2026 to this previous year.",
  },
  {
    title: "Income-tax Act, 1961 - official house-property guidance",
    authority: "Income Tax Department, Government of India",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/assessment-of-income-from-house-pro-1",
    sourceType: "official_guidance",
    checkedOn: CHECKED_ON,
    applicablePeriod: OLD_ACT_APPLICABILITY,
    incomePeriodStart: "2025-04-01",
    incomePeriodEnd: "2026-03-31",
    lawCheckedThrough: "2026-03-31",
    applicabilityNote: "Explanatory guidance only for AY 2026-27 and previous year 2025-26 (1 April 2025 through 31 March 2026). The Act, applicable amendments and rules control if guidance differs; do not apply provisions effective only from 1 April 2026.",
  },
];

const NEW_ACT_APPLICABILITY =
  "TY 2026-27 (tax year 2026-27)";

const NEW_ACT_APPLICABILITY_NOTE =
  "Applies to income earned from 1 April 2026 through 31 March 2027 under the Income-tax Act, 2025, which commenced on 1 April 2026. The consolidated Act is identified as amended by the Finance Act, 2026. Recheck any later amendment or notification before relying on this period snapshot.";

const NEW_ACT_SOURCES: HousePropertyRuleSource[] = [
  {
    title: "Income-tax Act, 2025, as amended by Finance Act, 2026",
    authority: "Income Tax Department, Ministry of Finance, Government of India",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf",
    sourceType: "primary_legislation",
    checkedOn: CHECKED_ON,
    applicablePeriod: NEW_ACT_APPLICABILITY,
    incomePeriodStart: "2026-04-01",
    incomePeriodEnd: "2027-03-31",
    lawCheckedThrough: CHECKED_ON,
    applicabilityNote: NEW_ACT_APPLICABILITY_NOTE,
  },
  {
    title: "Finance Act, 2026",
    authority: "Government of India",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1",
    sourceType: "amending_legislation",
    checkedOn: CHECKED_ON,
    applicablePeriod: NEW_ACT_APPLICABILITY,
    incomePeriodStart: "2026-04-01",
    incomePeriodEnd: "2027-03-31",
    lawCheckedThrough: CHECKED_ON,
    applicabilityNote: "Use amendment provisions according to their individual commencement and effective dates. The Act's commencement date alone does not establish the effective date of every amendment.",
  },
  {
    title: "Income-tax Rules, 2026",
    authority: "Central Board of Direct Taxes, Government of India",
    url: "https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-03/En-Notified-IT-Rules-2026-20-03-2026.pdf",
    sourceType: "official_rules",
    checkedOn: CHECKED_ON,
    applicablePeriod: NEW_ACT_APPLICABILITY,
    incomePeriodStart: "2026-04-01",
    incomePeriodEnd: "2027-03-31",
    lawCheckedThrough: CHECKED_ON,
    applicabilityNote: "Rules notified for the new Act. Verify the particular rule, commencement, amendment and prescribed condition relevant to each contract.",
  },
];
interface RuleDefinition {
  groupId: HousePropertyRuleGroupId;
  provisions: string[];
  inputFacts: string[];
  outputFacts: string[];
  dependencies: HousePropertyRuleGroupId[];
  exclusions: string[];
  unresolvedQuestions: string[];
}

const COMMON_EXCLUSIONS = [
  "Does not calculate final taxable income or tax liability.",
  "Does not authorize inter-head loss set-off or carry-forward.",
  "Does not infer missing legal facts from user-entered amounts.",
];

const OLD_DEFINITIONS: RuleDefinition[] = [
  {
    groupId: "occupancy_classification",
    provisions: ["Section 22", "Section 23(2)", "Section 23(3)", "Section 23(4)"],
    inputFacts: [
      "property portions occupied by the owner for the owner's business or profession",
      "whether profits from that business or profession are chargeable to income-tax",
      "occupancy periods during the previous year",
      "owner occupation and reason for any inability to occupy",
      "number of houses for which self-occupation treatment is claimed",
      "house selection made by the assessee",
      "whether any part was actually let during the previous year",
      "other benefit derived from the property",
      "property portions used for different purposes",
    ],
    outputFacts: [
      "portions excluded from the house-property charge because of qualifying owner business or professional use",
      "self-occupation classification facts",
      "deemed-let-out classification facts requiring statutory determination",
      "qualifying house-selection facts",
      "occupancy facts requiring separate treatment by property portion",
    ],
    dependencies: [],
    exclusions: [
      "Does not decide legal ownership or deemed ownership.",
      "Does not treat business or professional use as qualifying unless the statutory chargeability condition is established.",
    ],
    unresolvedQuestions: [
      "Verify the AY 2026-27 text and effective amendments governing the number of qualifying self-occupied houses.",
      "Verify the conditions and interaction of Sections 23(2), 23(3) and 23(4), including actual letting and other benefits.",
      "Verify treatment of mixed-use properties and the evidence required to identify the excluded business or professional portion.",
    ],
  },
  {
    groupId: "rental_and_vacancy_treatment",
    provisions: [
      "Section 23(1)(b)",
      "Section 23(1)(c)",
      "Explanation to Section 23(1)",
      "Section 25A",
    ],
    inputFacts: [
      "rent received during the previous year",
      "rent receivable for the previous year",
      "contractual rent and tenancy dates",
      "vacancy start and end dates",
      "unrealised rent amount",
      "bona fide tenancy facts",
      "whether the defaulting tenant vacated or steps were taken to compel vacation",
      "whether the defaulting tenant occupies another property of the assessee",
      "recovery proceedings and reasonable recovery steps",
      "arrears of rent received during the previous year",
      "unrealised rent recovered during the previous year",
      "receipt or recovery date",
      "whether the amount was charged to tax in an earlier year",
      "whether the assessee owned the property in the year of receipt",
    ],
    outputFacts: [
      "rent and vacancy facts accepted for annual-value assessment",
      "unrealised-rent exclusion eligibility facts",
      "subsequently recovered unrealised-rent facts",
      "arrears-of-rent receipt facts",
      "Section 25A deduction base requiring separate determination",
    ],
    dependencies: ["occupancy_classification"],
    exclusions: [
      "Does not assume every unpaid rent amount qualifies as unrealised rent.",
      "Does not include arrears or subsequent recoveries in ordinary current-year rent without classifying their statutory treatment.",
      "Does not calculate the Section 25A deduction.",
    ],
    unresolvedQuestions: [
      "Verify the applicable prescribed unrealised-rent conditions and evidence under the Income-tax Rules, 1962.",
      "Verify vacancy relief conditions and the interaction between actual rent, expected rent and qualifying unrealised rent.",
      "Verify Section 25A treatment, receipt-year attribution, prior taxation and the 30% deduction for AY 2026-27.",
    ],
  },
  {
    groupId: "gross_annual_value",
    provisions: [
      "Section 22",
      "Section 23(1)(a)",
      "Section 23(1)(b)",
      "Section 23(1)(c)",
      "Section 23(5)",
    ],
    inputFacts: [
      "reasonable expected annual rent",
      "municipal valuation evidence",
      "fair-rent evidence",
      "standard-rent applicability and evidence",
      "actual rent received",
      "actual rent receivable",
      "rent and vacancy facts accepted under the rental treatment contract",
      "property portions and their respective uses",
      "stock-in-trade status",
      "competent-authority completion-certificate date",
      "date on which the property was first let",
      "period during which the stock-in-trade property remained wholly or partly unlet",
    ],
    outputFacts: [
      "expected-rent evidence and determination status",
      "actual-rent comparison facts",
      "vacancy-adjustment facts",
      "Section 23(5) stock-in-trade eligibility facts",
      "gross annual value determination status",
    ],
    dependencies: ["occupancy_classification", "rental_and_vacancy_treatment"],
    exclusions: [
      "Does not infer expected rent from unsupported market estimates.",
      "Does not apply rent-control or standard-rent limits without the required evidence.",
      "Does not apply the Section 23(5) concession without evidence of each statutory condition.",
      "Does not classify inseparable composite rent without separate legal review.",
    ],
    unresolvedQuestions: [
      "Verify the applicable expected-rent methodology, including municipal valuation, fair rent and standard-rent interaction.",
      "Verify the Section 23(5) stock-in-trade conditions and the exact completion-certificate and unlet-period requirements for AY 2026-27.",
      "Verify treatment of partial letting, mixed use, composite letting and property portions.",
    ],
  },
  {
    groupId: "municipal_tax_eligibility",
    provisions: ["Section 23(1), first proviso"],
    inputFacts: [
      "local-authority taxes levied on the property",
      "tax type and relevant property portion",
      "amount actually paid",
      "actual payment date",
      "previous-year attribution",
      "whether the owner bore the tax",
      "identity of the person who made the payment",
      "allocation evidence for multiple property portions",
    ],
    outputFacts: [
      "local-authority tax payment facts",
      "owner-borne tax eligibility facts",
      "eligible municipal-tax amount requiring statutory determination",
    ],
    dependencies: ["gross_annual_value"],
    exclusions: [
      "Does not treat accrued, assessed or billed but unpaid taxes as paid.",
      "Does not treat taxes borne by a tenant or another person as owner-paid without legal support.",
    ],
    unresolvedQuestions: [
      "Verify the owner-borne and actual-payment requirements for the relevant previous year.",
      "Verify period attribution and allocation where only part of a property or multiple properties are involved.",
    ],
  },
  {
    groupId: "net_annual_value",
    provisions: ["Section 23(1)", "Section 23(1), first proviso"],
    inputFacts: [
      "gross annual value determination",
      "eligible municipal-tax facts",
      "property-level allocation of municipal taxes",
    ],
    outputFacts: [
      "net annual value determination status",
      "gross annual value and municipal-tax reconciliation",
    ],
    dependencies: ["gross_annual_value", "municipal_tax_eligibility"],
    exclusions: [
      "Does not apply the Section 24 standard deduction.",
      "Does not include loan interest or other deductions in net annual value.",
    ],
    unresolvedQuestions: [
      "Verify the complete Section 23 annual-value and first-proviso interaction for each property category.",
      "Verify allocation where a property contains separately treated portions.",
    ],
  },
  {
    groupId: "standard_deduction",
    provisions: ["Section 24(a)"],
    inputFacts: [
      "net annual value",
      "property-level net annual value allocation",
      "applicable tax regime and property classification",
    ],
    outputFacts: [
      "standard-deduction eligibility facts",
      "standard-deduction base",
      "standard-deduction amount requiring statutory calculation",
    ],
    dependencies: ["net_annual_value"],
    exclusions: [
      "Does not apply business expenses, repairs or other actual expenditure as a substitute for the statutory deduction.",
      "Does not calculate the deduction in this catalogue.",
    ],
    unresolvedQuestions: [
      "Verify Section 24(a) applicability and the statutory base for AY 2026-27.",
      "Verify interaction with special property cases and the applicable tax regime.",
    ],
  },
  {
    groupId: "borrowed_capital_interest",
    provisions: ["Section 24(b)", "Section 115BAC"],
    inputFacts: [
      "capital borrowed and lender identity",
      "purpose of borrowing",
      "interest payable for the previous year",
      "date of borrowing",
      "property acquisition or construction date",
      "date construction was completed",
      "whether capital was used for acquisition, construction, repair, renewal or reconstruction",
      "property occupancy classification",
      "number of qualifying self-occupied properties",
      "tax regime and option exercised",
      "lender interest certificate",
      "refinancing and replacement-loan facts",
      "interest already claimed or allowed in another year",
    ],
    outputFacts: [
      "borrowed-capital purpose and evidence classification",
      "interest eligibility facts",
      "self-occupied-property limit classification",
      "tax-regime restriction classification",
      "interest amount requiring separate statutory determination",
    ],
    dependencies: ["occupancy_classification"],
    exclusions: [
      "Does not treat principal repayment as interest.",
      "Does not infer loan purpose from a lender or account name.",
      "Does not calculate an interest deduction or statutory ceiling.",
    ],
    unresolvedQuestions: [
      "Verify the Section 24(b) conditions, limits and acquisition or construction time requirements for AY 2026-27.",
      "Verify repair, renewal, reconstruction and refinancing treatment.",
      "Verify the Section 115BAC restriction and the relevant option and eligibility conditions.",
      "Verify certificate and evidence requirements.",
    ],
  },
  {
    groupId: "pre_construction_interest",
    provisions: ["Section 24(b), Explanation"],
    inputFacts: [
      "interest attributable to the pre-construction period",
      "loan purpose and borrowing date",
      "period from borrowing to the end of the financial year preceding acquisition or completion",
      "property acquisition or construction completion date",
      "year in which the first instalment could arise",
      "five-installment history",
      "prior-year instalments claimed or allowed",
      "amounts already deducted under another provision",
      "replacement-loan and refinancing facts",
    ],
    outputFacts: [
      "pre-construction period facts",
      "five-installment eligibility and timing facts",
      "previously claimed installment reconciliation",
      "remaining installment facts requiring statutory determination",
    ],
    dependencies: ["borrowed_capital_interest"],
    exclusions: [
      "Does not duplicate interest already deducted under another provision.",
      "Does not calculate instalments or assume the full pre-construction amount is eligible.",
    ],
    unresolvedQuestions: [
      "Verify the statutory commencement and five-installment timing for AY 2026-27.",
      "Verify eligibility where acquisition, construction, completion or refinancing dates differ.",
      "Verify interaction with the applicable Section 24(b) ceiling and tax regime.",
    ],
  },
  {
    groupId: "co_ownership_allocation",
    provisions: ["Section 26", "Section 27"],
    inputFacts: [
      "legal and beneficial ownership evidence",
      "ownership shares",
      "whether shares are definite and ascertainable",
      "ownership and transfer documents",
      "spouse or minor-child transfer facts",
      "impartible-estate facts",
      "co-operative society or association allotment or lease facts",
      "part-performance possession facts",
      "long-term rights or lease facts",
      "deemed-owner facts",
      "whether indeterminate shares require AOP treatment",
    ],
    outputFacts: [
      "co-owner classification",
      "definite and ascertainable share facts",
      "deemed-owner classification facts",
      "taxpayer-specific property-income allocation facts",
      "AOP classification referral where shares are not ascertainable",
    ],
    dependencies: [],
    exclusions: [
      "Does not assume entered ownership percentages establish legal entitlement.",
      "Does not determine ownership solely from receipt of rent.",
      "Does not resolve disputed title or property-law questions.",
    ],
    unresolvedQuestions: [
      "Verify all applicable Section 27 deemed-owner categories and their evidence requirements.",
      "Verify Section 26 treatment of definite and ascertainable shares, including the self-occupation relief interaction.",
      "Verify the correct referral where ownership shares are indeterminate.",
    ],
  },
  {
    groupId: "property_aggregation",
    provisions: ["Sections 22 to 27"],
    inputFacts: [
      "property-level occupancy classification",
      "property-level rental and vacancy treatment",
      "property-level gross annual value",
      "property-level municipal-tax eligibility",
      "property-level net annual value",
      "property-level standard deduction facts",
      "property-level borrowed-capital interest facts",
      "property-level pre-construction interest facts",
      "co-ownership and deemed-owner allocation facts",
      "separately treated property portions",
      "mixed-use and multiple-property facts",
    ],
    outputFacts: [
      "property-level reconciliation status",
      "aggregate house-property-head result before loss set-off",
      "ownership allocation reconciliation",
      "unresolved property-level classification blockers",
    ],
    dependencies: [
      "occupancy_classification",
      "rental_and_vacancy_treatment",
      "gross_annual_value",
      "municipal_tax_eligibility",
      "net_annual_value",
      "standard_deduction",
      "borrowed_capital_interest",
      "pre_construction_interest",
      "co_ownership_allocation",
    ],
    exclusions: [
      "Does not aggregate a property before its individual legal treatment is resolved.",
      "Does not combine different taxpayers' shares as one taxpayer's income.",
      "Does not include loss set-off or final taxable income.",
      "Does not classify inseparable composite rent without separate legal review.",
    ],
    unresolvedQuestions: [
      "Verify ordering and interaction of all property-level treatments across multiple properties.",
      "Verify mixed-use, partial letting, co-ownership and self-occupation interactions.",
      "Verify that each property-level amount is allocated once and is not duplicated in aggregation.",
    ],
  },
  {
    groupId: "property_loss_treatment",
    provisions: ["Section 70", "Section 71(1)", "Section 71(3A)", "Section 71B", "Section 115BAC"],
    inputFacts: [
      "computed current-year aggregate house-property result",
      "other current-year house-property income",
      "other-head income",
      "current-year house-property loss",
      "tax regime and option exercised",
      "brought-forward loss amount and originating assessment year",
      "remaining Section 71B carry-forward period",
      "previous-year return filing and loss-record facts",
      "prior set-off and carry-forward history",
    ],
    outputFacts: [
      "current-year intra-head loss classification",
      "current-year inter-head set-off eligibility classification",
      "Section 71(3A) limit classification",
      "Section 115BAC restriction classification",
      "brought-forward Section 71B eligibility facts",
      "remaining carry-forward-period facts",
    ],
    dependencies: ["property_aggregation"],
    exclusions: [
      "Does not execute intra-head or inter-head set-off.",
      "Does not execute carry-forward.",
      "Does not merge current-year and brought-forward losses without preserving their origin.",
      "Does not calculate total income or final tax liability.",
    ],
    unresolvedQuestions: [
      "Verify Section 70 intra-head ordering and Section 71 inter-head ordering.",
      "Verify the Section 71(3A) limit and its application for AY 2026-27.",
      "Verify the Section 115BAC restriction and the taxpayer's valid regime election.",
      "Verify Section 71B carry-forward period, prior-year provenance and filing conditions.",
    ],
  },
];

const NEW_DEFINITIONS: RuleDefinition[] = [
  {
    groupId: "occupancy_classification",
    provisions: ["Section 20(2)", "Section 21(6)", "Section 21(7)"],
    inputFacts: [
      "property portions occupied by the owner for the owner's business or profession",
      "whether profits from that business or profession are chargeable to income-tax",
      "occupancy periods during the tax year",
      "owner occupation and reason for inability to occupy",
      "number of houses specified for self-occupation treatment",
      "house selection made by the assessee",
      "whether any part was actually let during the tax year",
      "other benefit derived from the property",
      "property portions used for different purposes",
    ],
    outputFacts: [
      "portions excluded from the house-property charge under Section 20(2)",
      "self-occupation classification facts",
      "qualifying house-selection facts",
      "facts requiring separate treatment by property portion",
    ],
    dependencies: [],
    exclusions: [
      "Does not decide legal ownership or deemed ownership.",
      "Does not treat business or professional use as qualifying unless the statutory chargeability condition is established.",
    ],
    unresolvedQuestions: [
      "Verify Section 20(2) business or professional-use conditions and the required evidence.",
      "Verify the Section 21(6) and (7) self-occupation conditions, two-house limit, actual letting and other-benefit restrictions.",
      "Verify treatment of mixed-use properties and portions that cannot actually be occupied.",
    ],
  },
  {
    groupId: "rental_and_vacancy_treatment",
    provisions: ["Section 21(2)", "Section 21(4)", "Section 23(1)", "Section 23(2)", "Section 23(3)"],
    inputFacts: [
      "rent received during the tax year",
      "rent receivable during the tax year",
      "contractual rent and tenancy dates",
      "vacancy start and end dates",
      "unrealised rent amount",
      "prescribed unrealised-rent eligibility facts",
      "arrears of rent received during the tax year",
      "unrealised rent realised subsequently",
      "receipt or recovery date",
      "whether the amount was taxed in an earlier tax year",
      "whether the assessee owned the property in the year of receipt",
    ],
    outputFacts: [
      "rent and vacancy facts accepted for annual-value assessment",
      "unrealised-rent exclusion eligibility facts",
      "arrears and subsequent recovery receipt facts",
      "Section 23(3) deduction base requiring separate determination",
    ],
    dependencies: ["occupancy_classification"],
    exclusions: [
      "Does not assume every unpaid rent amount qualifies as unrealised rent.",
      "Does not combine arrears or later recoveries with ordinary current-year rent.",
      "Does not calculate the Section 23(3) deduction.",
    ],
    unresolvedQuestions: [
      "Verify prescribed unrealised-rent conditions under the Income-tax Rules, 2026.",
      "Verify vacancy treatment under Section 21(2) and its interaction with actual rent.",
      "Verify Section 23 receipt-year attribution, prior taxation, ownership status and the 30% deduction.",
    ],
  },
  {
    groupId: "gross_annual_value",
    provisions: ["Section 20", "Section 21(1)", "Section 21(2)", "Section 21(4)", "Section 21(5)"],
    inputFacts: [
      "reasonable expected annual rent",
      "municipal valuation evidence",
      "fair-rent evidence",
      "standard-rent applicability and evidence",
      "actual rent received",
      "actual rent receivable",
      "rent and vacancy facts accepted under the rental treatment contract",
      "property portions and their respective uses",
      "stock-in-trade status",
      "competent-authority completion-certificate date",
      "date on which the property was first let",
      "whether the property or relevant part was let during the tax year",
      "period during which the stock-in-trade property remained wholly or partly unlet",
    ],
    outputFacts: [
      "expected-rent evidence and determination status",
      "actual-rent comparison facts",
      "vacancy-adjustment facts",
      "unrealised-rent exclusion facts",
      "Section 21(5) stock-in-trade eligibility facts",
      "annual value determination status before local-authority tax reduction",
    ],
    dependencies: ["occupancy_classification", "rental_and_vacancy_treatment"],
    exclusions: [
      "Does not infer expected rent from unsupported market estimates.",
      "Does not apply rent-control or standard-rent limits without evidence.",
      "Does not apply the Section 21(5) concession without evidence of each statutory condition.",
      "Does not classify inseparable composite rent without separate legal review.",
    ],
    unresolvedQuestions: [
      "Verify expected-rent methodology and municipal valuation, fair rent and standard-rent interaction.",
      "Verify Section 21(5), including the Finance Act 2026 amendment effective 1 April 2026, the nil annual value for up to two years from the end of the financial year in which the competent-authority completion certificate is obtained, and the letting conditions.",
      "Verify partial letting, mixed use, composite letting and property-portion treatment.",
    ],
  },
  {
    groupId: "municipal_tax_eligibility",
    provisions: ["Section 21(3)"],
    inputFacts: [
      "local-authority taxes including service taxes",
      "tax type and relevant property portion",
      "amount actually paid",
      "actual payment date",
      "tax-year attribution",
      "whether the owner made the payment",
      "allocation evidence for multiple property portions",
    ],
    outputFacts: [
      "local-authority tax payment facts",
      "owner-payment eligibility facts",
      "eligible municipal-tax amount requiring statutory determination",
    ],
    dependencies: ["gross_annual_value"],
    exclusions: [
      "Does not treat accrued, assessed or billed but unpaid taxes as paid.",
      "Does not treat taxes paid by a tenant or another person as owner-paid without legal support.",
    ],
    unresolvedQuestions: [
      "Verify the Section 21(3) actual-payment and owner-payment conditions.",
      "Verify treatment of service taxes and allocation across property portions.",
      "Verify the relevant tax-year payment date irrespective of when the tax became payable.",
    ],
  },
  {
    groupId: "net_annual_value",
    provisions: ["Section 21(1)", "Section 21(2)", "Section 21(3)"],
    inputFacts: [
      "annual value determined under Section 21(1) and (2)",
      "eligible local-authority taxes actually paid by the owner",
      "property-level allocation of local-authority taxes",
    ],
    outputFacts: [
      "annual value after Section 21(3) reduction",
      "annual-value and local-authority-tax reconciliation",
    ],
    dependencies: ["gross_annual_value", "municipal_tax_eligibility"],
    exclusions: [
      "Does not apply deductions under Section 22.",
      "Does not include loan interest or other deductions in annual value.",
    ],
    unresolvedQuestions: [
      "Verify the interaction of Sections 21(1) to (3) for each property category.",
      "Verify allocation where only part of a property is taxable or separately treated.",
    ],
  },
  {
    groupId: "standard_deduction",
    provisions: ["Section 22(1)(a)"],
    inputFacts: [
      "annual value determined under Section 21 after its local-authority tax reduction",
      "property-level annual-value allocation",
      "applicable tax regime and property classification",
    ],
    outputFacts: [
      "standard-deduction eligibility facts",
      "standard-deduction base under Section 22(1)(a)",
      "standard-deduction amount requiring statutory calculation",
    ],
    dependencies: ["net_annual_value"],
    exclusions: [
      "Does not apply business expenses, repairs or other actual expenditure as a substitute for the statutory deduction.",
      "Does not calculate the deduction in this catalogue.",
    ],
    unresolvedQuestions: [
      "Verify the Section 22(1)(a) base and applicability for TY 2026-27.",
      "Verify interaction with special property cases and other provisions of the Act.",
    ],
  },
  {
    groupId: "borrowed_capital_interest",
    provisions: [
      "Section 22(1)(b)",
      "Section 22(2)",
      "Section 22(4)",
      "Section 22(5)",
      "Section 22(6)",
      "Section 202(2)(a)(v)",
    ],
    inputFacts: [
      "capital borrowed and lender identity",
      "purpose of borrowing",
      "interest payable for the tax year",
      "date of borrowing",
      "property acquisition or construction date",
      "date acquisition or construction was completed",
      "whether acquisition or construction was completed within five years from the end of the tax year in which capital was borrowed",
      "whether capital was used for acquisition, construction, repair, renewal or reconstruction",
      "property classification under Section 21(6)",
      "number of qualifying self-occupied properties",
      "tax regime and option exercised",
      "certificate from the person to whom interest is payable",
      "certificate details for interest on replacement or refinancing loans",
      "interest payable outside India",
      "whether tax was paid or deducted under Chapter XIX-B",
      "whether an agent in India exists under Section 306",
      "prior-period interest claimed or allowable",
    ],
    outputFacts: [
      "borrowed-capital purpose and evidence classification",
      "interest eligibility facts",
      "self-occupied-property ceiling classification",
      "aggregate ceiling classification across qualifying properties",
      "refinancing certificate facts",
      "outside-India interest restriction classification",
      "new-regime restriction classification",
      "interest amount requiring separate statutory determination",
    ],
    dependencies: ["occupancy_classification"],
    exclusions: [
      "Does not treat principal repayment as interest.",
      "Does not infer loan purpose from a lender or account name.",
      "Does not calculate interest deductions or statutory ceilings.",
      "Does not assume that interest payable outside India is automatically deductible.",
    ],
    unresolvedQuestions: [
      "Verify the Section 22(1)(b) and (2) conditions, limits and completion period for TY 2026-27.",
      "Verify application of the Rs. 2,00,000 and Rs. 30,000 alternatives in Section 22(2), including the five-year completion and certificate conditions, and reconcile the aggregate ceiling under Section 22(5) across qualifying properties.",
      "Verify the certificate contents and replacement-loan details required under Section 22(4).",
      "Verify Section 22(6) withholding and Indian-agent conditions for interest payable outside India.",
      "Verify the Section 202(2)(a)(v) restriction specifically for the deduction under Section 22(1)(b) for property referred to in Section 21(6), including its application under the selected tax regime.",
      "Verify the Finance Act 2026 amendments and their effective dates.",
    ],
  },
  {
    groupId: "pre_construction_interest",
    provisions: [
      "Section 22(1)(c)",
      "Section 22(2)",
      "Section 22(3)",
      "Section 22(4)",
      "Section 22(6)",
      "Section 202(2)(a)(v)",
    ],
    inputFacts: [
      "interest attributable to the prior period",
      "loan purpose and borrowing date",
      "period before the tax year in which the property was acquired or constructed",
      "property acquisition or construction completion date",
      "five-installment history",
      "prior-year instalments claimed or allowed",
      "amount already allowed under another provision",
      "replacement-loan and refinancing facts",
      "certificate from the person to whom interest is payable",
      "interest payable outside India",
      "tax paid or deducted under Chapter XIX-B",
      "existence of an Indian agent under Section 306",
      "property classification under Section 21(6)",
      "tax regime and option exercised",
    ],
    outputFacts: [
      "pre-construction period facts",
      "five-installment eligibility and timing facts",
      "prior deduction reconciliation",
      "refinancing certificate facts",
      "outside-India interest restriction classification",
      "new-regime restriction classification",
      "remaining installment facts requiring statutory determination",
    ],
    dependencies: ["borrowed_capital_interest"],
    exclusions: [
      "Does not duplicate interest already deducted under another provision.",
      "Does not calculate instalments or assume the full pre-construction amount is eligible.",
    ],
    unresolvedQuestions: [
      "Verify the five-installment timing under Section 22(1)(c).",
      "Verify the Section 22(3) reduction for interest already allowed under another provision.",
      "Verify the Section 22(4) refinancing certificate requirements.",
      "Verify whether the Section 202(2)(a)(v) restriction on Section 22(1)(b) also affects pre-construction interest deducted under Section 22(1)(c); do not assume that the restriction extends to clause (c).",
    ],
  },
  {
    groupId: "co_ownership_allocation",
    provisions: ["Section 24", "Section 25"],
    inputFacts: [
      "legal and beneficial ownership evidence",
      "ownership shares",
      "whether co-owner shares are definite and ascertainable",
      "ownership and transfer documents",
      "spouse or minor-child transfer facts",
      "impartible-estate facts",
      "co-operative society, company or association allotment or lease facts",
      "part-performance possession facts",
      "long-term lease or other property-right facts",
      "deemed-owner facts",
      "whether indeterminate shares require AOP treatment",
    ],
    outputFacts: [
      "co-owner classification",
      "definite and ascertainable share facts",
      "deemed-owner classification facts",
      "taxpayer-specific property-income allocation facts",
      "individual Section 21(6) relief eligibility facts",
      "AOP classification referral where shares are not ascertainable",
    ],
    dependencies: [],
    exclusions: [
      "Does not assume entered ownership percentages establish legal entitlement.",
      "Does not determine ownership solely from receipt of rent.",
      "Does not resolve disputed title or property-law questions.",
    ],
    unresolvedQuestions: [
      "Verify all deemed-owner categories under Section 25, including the long-term rights and lease provisions.",
      "Verify Section 24 definite-share requirements and individual Section 21(6) relief.",
      "Verify the correct referral where ownership shares are indeterminate.",
    ],
  },
  {
    groupId: "property_aggregation",
    provisions: ["Sections 20 to 25"],
    inputFacts: [
      "property-level occupancy classification",
      "property-level rental and vacancy treatment",
      "property-level annual value",
      "property-level local-authority tax reduction",
      "property-level standard deduction facts",
      "property-level borrowed-capital interest facts",
      "property-level pre-construction interest facts",
      "co-ownership and deemed-owner allocation facts",
      "separately treated property portions",
      "mixed-use and multiple-property facts",
    ],
    outputFacts: [
      "property-level reconciliation status",
      "aggregate house-property-head result before loss set-off",
      "ownership allocation reconciliation",
      "unresolved property-level classification blockers",
    ],
    dependencies: [
      "occupancy_classification",
      "rental_and_vacancy_treatment",
      "gross_annual_value",
      "municipal_tax_eligibility",
      "net_annual_value",
      "standard_deduction",
      "borrowed_capital_interest",
      "pre_construction_interest",
      "co_ownership_allocation",
    ],
    exclusions: [
      "Does not aggregate a property before its individual legal treatment is resolved.",
      "Does not combine different taxpayers' shares as one taxpayer's income.",
      "Does not include loss set-off or final taxable income.",
      "Does not classify inseparable composite rent without separate legal review.",
    ],
    unresolvedQuestions: [
      "Verify ordering and interaction of all property-level treatments across multiple properties.",
      "Verify mixed-use, partial letting, co-ownership and self-occupation interactions.",
      "Verify that each property-level amount is allocated once and is not duplicated in aggregation.",
    ],
  },
  {
    groupId: "property_loss_treatment",
    provisions: [
      "Section 108",
      "Section 109(1)(b)",
      "Section 110",
      "Section 202(2)(a)(v)",
      "Section 202(2)(b)(ii)",
      "Section 536(2)(m)",
    ],
    inputFacts: [
      "computed current-year aggregate house-property result",
      "other current-year house-property income",
      "other-head income",
      "current-year house-property loss",
      "tax regime and option exercised",
      "brought-forward loss amount",
      "originating Act and tax year for each brought-forward loss",
      "whether a loss arose under Section 71B of the repealed Act",
      "remaining eight-year carry-forward period",
      "prior set-off and carry-forward history",
      "whether the loss was attributable to a deduction restricted under Section 202",
    ],
    outputFacts: [
      "current-year intra-head loss classification",
      "current-year inter-head set-off eligibility classification",
      "Section 109(1)(b) limit classification",
      "Section 202 restriction classification",
      "new-Act Section 110 carry-forward eligibility facts",
      "old-Act Section 71B transition classification under Section 536(2)(m)",
      "remaining carry-forward-period facts",
    ],
    dependencies: ["property_aggregation"],
    exclusions: [
      "Does not execute intra-head or inter-head set-off.",
      "Does not execute carry-forward.",
      "Does not merge old-Act and new-Act losses without preserving their origin.",
      "Does not calculate total income or final tax liability.",
    ],
    unresolvedQuestions: [
      "Verify Section 108 intra-head ordering and Section 109(1)(b) inter-head restriction.",
      "Verify Section 110 carry-forward treatment and the eight-tax-year limit.",
      "Verify Section 202(2)(a)(v) and (2)(b)(ii) restrictions under the applicable regime.",
      "Verify Section 536(2)(m) and its express preservation of the repealed Section 71B treatment for qualifying brought-forward house-property losses.",
      "Verify loss-year ordering, remaining carry-forward period and the treatment of losses attributable to deductions restricted under the new regime.",
    ],
  },
];
function periodLabel(period: IndiaTaxPeriod): string {
  return period.kind === "assessment_year"
    ? `AY ${period.assessmentYear}`
    : `TY ${period.taxYear}`;
}

function resolveValidPeriod(input: unknown): IndiaTaxPeriod | undefined {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return undefined;
  }

  const candidate = input as Record<string, unknown>;

  if (
    candidate.kind === "assessment_year" &&
    candidate.act === "income_tax_act_1961" &&
    typeof candidate.assessmentYear === "string" &&
    typeof candidate.previousYear === "string"
  ) {
    const period = input as IndiaTaxPeriod;
    return validateIndiaTaxPeriod(period).valid ? period : undefined;
  }

  if (
    candidate.kind === "tax_year" &&
    candidate.act === "income_tax_act_2025" &&
    typeof candidate.taxYear === "string" &&
    typeof candidate.financialYear === "string"
  ) {
    const period = input as IndiaTaxPeriod;
    return validateIndiaTaxPeriod(period).valid ? period : undefined;
  }

  return undefined;
}

function cloneRule(rule: HousePropertyRule): HousePropertyRule {
  return {
    ...rule,
    provisions: [...rule.provisions],
    sources: rule.sources.map((source) => ({ ...source })),
    calculationContract: {
      inputFacts: [...rule.calculationContract.inputFacts],
      outputFacts: [...rule.calculationContract.outputFacts],
      dependencies: [...rule.calculationContract.dependencies],
      exclusions: [...rule.calculationContract.exclusions],
      unresolvedQuestions: [...rule.calculationContract.unresolvedQuestions],
    },
    notes: [...rule.notes],
  };
}

function buildRules(
  ruleSetId: string,
  act: IndiaIncomeTaxAct,
  periodKind: IndiaTaxPeriod["kind"],
  label: string,
  definitions: RuleDefinition[],
  sources: HousePropertyRuleSource[],
): HousePropertyRule[] {
  return definitions.map((definition) => ({
    id: `${periodKind === "assessment_year" ? "ay" : "ty"}-2026-27-${act === "income_tax_act_1961" ? "1961" : "2025"}-${definition.groupId}`,
    ruleSetId,
    groupId: definition.groupId,
    act,
    periodKind,
    periodLabel: label,
    provisions: [...definition.provisions],
    verificationStatus: "needs_review",
    sources: sources.map((source) => ({ ...source })),
    calculationContract: {
      inputFacts: [...definition.inputFacts],
      outputFacts: [...definition.outputFacts],
      dependencies: [...definition.dependencies],
      exclusions: [...COMMON_EXCLUSIONS, ...definition.exclusions],
      unresolvedQuestions: [...definition.unresolvedQuestions],
    },
    notes: [
      "Registry metadata only. This entry does not authorize a statutory calculation.",
      "Verification must be completed independently for this rule and period.",
    ],
  }));
}

const RULES: HousePropertyRule[] = [
  ...buildRules(
    "india-ay-2026-27-old-act",
    "income_tax_act_1961",
    "assessment_year",
    "AY 2026-27",
    OLD_DEFINITIONS,
    OLD_ACT_SOURCES,
  ),
  ...buildRules(
    "india-ty-2026-27-new-act",
    "income_tax_act_2025",
    "tax_year",
    "TY 2026-27",
    NEW_DEFINITIONS,
    NEW_ACT_SOURCES,
  ),
];

export function listHousePropertyRules(): HousePropertyRule[] {
  return RULES.map(cloneRule);
}

export function listHousePropertyRulesForPeriod(
  periodInput: unknown,
): HousePropertyRule[] {
  const period = resolveValidPeriod(periodInput);
  if (!period) return [];

  const label = periodLabel(period);

  return RULES
    .filter((rule) =>
      rule.act === period.act &&
      rule.periodKind === period.kind &&
      rule.periodLabel === label
    )
    .map(cloneRule);
}

export function getHousePropertyRule(
  ruleId: string,
): HousePropertyRule | undefined {
  const rule = RULES.find((candidate) => candidate.id === ruleId);
  return rule ? cloneRule(rule) : undefined;
}

export function getHousePropertyRuleForPeriod(
  ruleId: string,
  periodInput: unknown,
): HousePropertyRule | undefined {
  const period = resolveValidPeriod(periodInput);
  if (!period) return undefined;

  const rule = RULES.find((candidate) => candidate.id === ruleId);
  if (
    !rule ||
    rule.act !== period.act ||
    rule.periodKind !== period.kind ||
    rule.periodLabel !== periodLabel(period)
  ) {
    return undefined;
  }

  return cloneRule(rule);
}

export function resolveHousePropertyRulesForPeriod(
  ruleSetId: string,
  periodInput: unknown,
): HousePropertyRule[] {
  const period = resolveValidPeriod(periodInput);
  if (!period) return [];

  const parentRuleSet = getIndiaTaxRuleSet(ruleSetId);
  if (
    !parentRuleSet ||
    parentRuleSet.act !== period.act ||
    parentRuleSet.periodKind !== period.kind
  ) {
    return [];
  }

  const registeredPeriodRuleSet = getIndiaTaxRuleSetForPeriod(period);
  if (!registeredPeriodRuleSet || registeredPeriodRuleSet.id !== ruleSetId) {
    return [];
  }

  const resolved = RULES.filter((rule) =>
    rule.ruleSetId === ruleSetId &&
    rule.act === period.act &&
    rule.periodKind === period.kind &&
    rule.periodLabel === periodLabel(period)
  );

  if (resolved.length !== HOUSE_PROPERTY_RULE_GROUPS.length) {
    return [];
  }

  const groups = new Set(resolved.map((rule) => rule.groupId));
  if (groups.size !== HOUSE_PROPERTY_RULE_GROUPS.length) {
    return [];
  }

  return resolved.map(cloneRule);
}
