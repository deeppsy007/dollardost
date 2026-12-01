export type IndiaIncomeTaxAct =
  | "income_tax_act_1961"
  | "income_tax_act_2025";

export type IndiaTaxPeriod =
  | {
      kind: "assessment_year";
      act: "income_tax_act_1961";
      assessmentYear: string;
      previousYear: string;
    }
  | {
      kind: "tax_year";
      act: "income_tax_act_2025";
      taxYear: string;
      financialYear: string;
    };

export type TaxpayerEntity =
  | "individual"
  | "huf"
  | "firm"
  | "llp"
  | "company"
  | "aop"
  | "boi"
  | "artificial_juridical_person"
  | "other";

export type ResidentialStatus =
  | "resident"
  | "resident_not_ordinarily_resident"
  | "non_resident"
  | "undetermined";

export type TaxRegime =
  | "new"
  | "old"
  | "not_applicable"
  | "undetermined";

export interface IndiaTaxpayerProfile {
  entity: TaxpayerEntity;
  residentialStatus: ResidentialStatus;

  // Age as relevant to the selected tax period.
  // Used only where the applicable law makes age relevant.
  ageAtPeriodEnd?: number;

  taxRegime: TaxRegime;
}

export type TaxIncomeHead =
  | "salary"
  | "house_property"
  | "business_profession"
  | "capital_gains"
  | "other_sources"
  | "agricultural"
  | "special_rate";

export type BusinessIncomeMethod =
  | "actual_accounts"
  | "presumptive";

export type PresumptiveScheme =
  | "old_44ad"
  | "old_44ada"
  | "old_44ae"
  | "new_section_58_business"
  | "new_section_58_profession"
  | "new_section_58_goods_carriage";

export type PresumptiveEligibilityAnswer =
  | "yes"
  | "no"
  | "unknown";

export type PresumptiveEligibilityActivity =
  | "general_business"
  | "specified_profession"
  | "goods_carriage"
  | "unknown";

export interface TaxPresumptiveEligibilityInputs {
  activity: PresumptiveEligibilityActivity;

  // Explicit receipts for statutory eligibility assessment.
  // Never inferred automatically from income-line amounts.
  grossReceiptsRupees?: number;
  cashLikeReceiptsRupees?: number;

  professionId?: string;

  commissionOrBrokerageIncome?: PresumptiveEligibilityAnswer;
  agencyBusiness?: PresumptiveEligibilityAnswer;
  claimsRelevantRestrictedDeduction?: PresumptiveEligibilityAnswer;
  isSpecifiedProfession?: PresumptiveEligibilityAnswer;

  goodsCarriagesOwnedAtAnyTime?: number;
  carriesOnGoodsCarriageBusiness?: PresumptiveEligibilityAnswer;
  presumptiveLockoutApplies?: PresumptiveEligibilityAnswer;
}
export type TaxIncomeTreatment =
  | "normal_rates"
  | "special_rate"
  | "exempt"
  | "requires_review";

export interface TaxIncomeLine {
  id: string;
  description: string;
  head: TaxIncomeHead;

  // Amounts are expressed in INR.
  grossAmountRupees: number;

  // Actual allowable expenses, when applicable.
  // Must not be deducted again from presumptive income.
  allowableExpensesRupees?: number;

  businessMethod?: BusinessIncomeMethod;
  presumptiveScheme?: PresumptiveScheme;

  // Optional explicit statutory eligibility facts.
  // Eligibility is assessed separately from tax calculation.
  presumptiveEligibility?: TaxPresumptiveEligibilityInputs;

  treatment: TaxIncomeTreatment;
  specialRateId?: string;

  // Optional link to a Creator Stack income source.
  creatorStackSourceId?: string;

  note?: string;
}

export interface TaxDeductionInput {
  id: string;
  provision: string;
  description: string;
  amountRupees: number;

  // The engine will determine whether the selected regime
  // and tax year permit this deduction.
  userConfirmed: boolean;
  note?: string;
}

export interface TaxPaymentCredits {
  tdsRupees: number;
  tcsRupees: number;
  advanceTaxRupees: number;
  selfAssessmentTaxRupees: number;
}

export type RuleVerificationStatus =
  | "verified"
  | "needs_review"
  | "unverified"
  | "superseded";

export interface TaxRuleSource {
  title: string;
  authority: string;
  url: string;
  provision?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  checkedOn: string;
}

export interface IndiaTaxRuleSet {
  id: string;
  label: string;
  act: IndiaIncomeTaxAct;
  periodKind: IndiaTaxPeriod["kind"];

  effectiveFrom: string;
  effectiveTo?: string;

  verificationStatus: RuleVerificationStatus;
  sources: TaxRuleSource[];

  notes: string[];
}

export interface IndiaTaxCalculationInput {
  period: IndiaTaxPeriod;
  taxpayer: IndiaTaxpayerProfile;

  income: TaxIncomeLine[];
  deductions: TaxDeductionInput[];

  payments: TaxPaymentCredits;

  // Rule set must match the selected tax period and legislation.
  ruleSetId: string;
}

export type TaxCalculationStatus =
  | "calculated"
  | "requires_information"
  | "requires_professional_review";

export interface TaxCalculationWarning {
  code: string;
  severity: "info" | "warning" | "blocking";
  message: string;
}

export interface IndiaTaxCalculationResult {
  status: TaxCalculationStatus;
  period: IndiaTaxPeriod;

  grossIncomeRupees: number;
  businessProfessionalIncomeRupees: number;
  totalDeductionsRupees: number;
  taxableIncomeRupees: number;

  taxBeforeRebateRupees: number;
  rebateRupees: number;
  surchargeRupees: number;
  cessRupees: number;

  totalTaxLiabilityRupees: number;
  totalTaxPaidRupees: number;
  estimatedBalanceTaxRupees: number;

  ruleSetId: string;
  warnings: TaxCalculationWarning[];
}
