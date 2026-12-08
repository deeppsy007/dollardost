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

export type SalaryEmploymentType =
  | "government"
  | "non_government"
  | "foreign_employer"
  | "unknown";

export type SalaryComponentCategory =
  | "basic_pay"
  | "dearness_allowance"
  | "house_rent_allowance"
  | "leave_travel_allowance"
  | "bonus"
  | "commission"
  | "wages"
  | "other_allowance"
  | "other";

export type SalaryPerquisiteValuationBasis =
  | "rule_based"
  | "employer_reported"
  | "user_entered"
  | "pending";

export type SalaryRetirementBenefitCategory =
  | "gratuity"
  | "pension"
  | "leave_encashment"
  | "provident_fund"
  | "superannuation"
  | "other";

export interface SalaryComponentInput {
  id: string;
  category: SalaryComponentCategory;
  description: string;
  amountRupees: number;
}

export interface SalaryPerquisiteInput {
  id: string;
  category: string;
  description: string;
  amountRupees: number;
  valuationBasis: SalaryPerquisiteValuationBasis;
}

export interface SalaryRetirementBenefitInput {
  id: string;
  category: SalaryRetirementBenefitCategory;
  description: string;
  amountRupees: number;
}

export interface SalaryExemptionClaimInput {
  id: string;
  sourceItemId: string;
  provision: string;
  amountRupees: number;
  userConfirmed: boolean;
  evidenceReference?: string;
}

export interface SalaryDetailsInput {
  employerName: string;
  employmentType: SalaryEmploymentType;
  components: SalaryComponentInput[];
  perquisites: SalaryPerquisiteInput[];
  retirementBenefits: SalaryRetirementBenefitInput[];
  exemptionClaims: SalaryExemptionClaimInput[];
}

export type HousePropertyType =
  | "residential"
  | "commercial"
  | "land"
  | "mixed_use"
  | "other";

export type HousePropertyOccupancyStatus =
  | "self_occupied"
  | "let_out"
  | "deemed_let_out"
  | "vacant";

export type HousePropertyGrossAnnualValueBasis =
  | "user_entered"
  | "professional_assessed"
  | "source_document";

export type HousePropertyLoanPurpose =
  | "acquisition"
  | "construction"
  | "repair"
  | "renewal"
  | "reconstruction"
  | "other";

export interface HousePropertyCoOwnerInput {
  id: string;
  name: string;
  relationship: string;
  ownershipSharePercent: number;
}

export interface HousePropertyOwnershipInput {
  taxpayerSharePercent: number;
  coOwners: HousePropertyCoOwnerInput[];

  // True only when the taxpayer and listed co-owners account
  // for the complete ownership of the property.
  ownershipFullyAllocated: boolean;
}

export interface HousePropertyOccupancyPeriodInput {
  id: string;
  status: HousePropertyOccupancyStatus;
  startDate: string;
  endDate: string;
}

export interface HousePropertyVacancyPeriodInput {
  id: string;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface HousePropertyRentalFactsInput {
  expectedAnnualRentRupees: number;
  actualRentReceivedRupees: number;
  actualRentReceivableRupees: number;
  unrealisedRentRupees: number;
  arrearsRecoveredRupees: number;
  vacancyPeriods: HousePropertyVacancyPeriodInput[];
}

export interface HousePropertyMunicipalTaxInput {
  amountAssessedRupees: number;
  amountPaidByOwnerRupees: number;
  paymentReference?: string;
}

export interface HousePropertyLoanInput {
  id: string;
  lenderName: string;
  loanReference?: string;
  purpose: HousePropertyLoanPurpose;
  interestPaidRupees: number;
  interestAccruedRupees: number;
  preConstructionInterestRupees: number;
  loanStartDate?: string;
  completionOrPossessionDate?: string;
  sourceReference?: string;
}

export interface HousePropertyGrossAnnualValueInput {
  amountRupees: number;
  basis: HousePropertyGrossAnnualValueBasis;
  sourceReference?: string;
}

export interface HousePropertyDetailsInput {
  propertyId: string;
  propertyType: HousePropertyType;
  address: string;

  ownership: HousePropertyOwnershipInput;
  occupancyPeriods: HousePropertyOccupancyPeriodInput[];

  rentalFacts: HousePropertyRentalFactsInput;
  municipalTaxes: HousePropertyMunicipalTaxInput;
  loans: HousePropertyLoanInput[];

  // This is a user-supplied gross annual value fact.
  // It is not a computed taxable income figure.
  grossAnnualValue: HousePropertyGrossAnnualValueInput;
}

export type HousePropertyAssessmentStatus =
  | "calculated"
  | "invalid"
  | "requires_information"
  | "requires_review";

export type HousePropertyAssessmentIssueSeverity =
  | "blocking"
  | "warning";

export interface HousePropertyAssessmentIssue {
  code: string;
  severity: HousePropertyAssessmentIssueSeverity;
  message: string;
  incomeLineId?: string;
  propertyId?: string;
  fieldPath?: string;
  ruleId?: string;
  ruleGroupId?: string;
}

export interface HousePropertyAppliedRuleReference {
  ruleId: string;
  ruleSetId: string;
  act: IndiaIncomeTaxAct;
  applicablePeriod: IndiaTaxPeriod;
  verificationStatus: RuleVerificationStatus;
  sourceReferences: TaxRuleSource[];
}

export interface HousePropertyOccupancySummary {
  periodCount: number | null;
  statuses: HousePropertyOccupancyStatus[];
}

export interface HousePropertyAssessmentPropertyResult {
  propertyId: string | null;
  incomeLineId: string;
  propertyType: HousePropertyType | null;
  occupancySummary: HousePropertyOccupancySummary;
  ownershipSharePercent: number | null;

  grossAnnualValueRupees: number | null;
  municipalTaxesAllowedRupees: number | null;
  netAnnualValueRupees: number | null;
  standardDeductionRupees: number | null;
  interestAllowedRupees: number | null;
  preConstructionInterestAllowedRupees: number | null;
  computedPropertyIncomeRupees: number | null;
  allocationToTaxpayerRupees: number | null;

  status: HousePropertyAssessmentStatus;
  issues: HousePropertyAssessmentIssue[];
  appliedRuleReferences: HousePropertyAppliedRuleReference[];
}

export interface HousePropertyAssessmentInput {
  period: unknown;
  ruleSetId: string;
  incomeLineId: string;
  incomeLine: unknown;
  housePropertyDetails?: unknown;
}

export interface HousePropertyAssessmentInputValidation {
  valid: boolean;
  errors: HousePropertyAssessmentIssue[];
}

export interface HousePropertyAssessmentResult {
  status: HousePropertyAssessmentStatus;
  calculationPerformed: boolean;
  incomeLineId: string;
  period: IndiaTaxPeriod | null;
  act: IndiaIncomeTaxAct | null;
  ruleSetId: string;
  ruleVerificationStatus: RuleVerificationStatus;

  propertyCount: number;
  calculatedPropertyCount: number;

  grossAnnualValueTotalRupees: number | null;
  municipalTaxesAllowedTotalRupees: number | null;
  netAnnualValueTotalRupees: number | null;
  standardDeductionTotalRupees: number | null;
  interestAllowedTotalRupees: number | null;
  computedHousePropertyIncomeRupees: number | null;

  properties: HousePropertyAssessmentPropertyResult[];
  issues: HousePropertyAssessmentIssue[];
  warnings: string[];
  appliedRuleReferences: HousePropertyAppliedRuleReference[];
}
export interface TaxIncomeLine {
  id: string;
  description: string;
  head: TaxIncomeHead;

  // Amounts are expressed in INR.
  grossAmountRupees: number;

  // Required for salary income. Itemised source amounts must be mutually
  // exclusive and reconcile to grossAmountRupees. Exemption claims are
  // user-supplied claims, not legal determinations.
  salaryDetails?: SalaryDetailsInput;

  // Required for house-property income; facts only, not a tax computation.
  housePropertyDetails?: HousePropertyDetailsInput;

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
  sourceType?: "primary_legislation" | "amending_legislation" | "official_rules" | "official_guidance";
  applicablePeriod?: string;
  incomePeriodStart?: string;
  incomePeriodEnd?: string;
  lawCheckedThrough?: string;
  applicabilityNote?: string;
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

  // Optional linked calculation results are validated by their receiving modules.
  presumptiveCalculations?: unknown;
  housePropertyAssessments?: unknown;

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
