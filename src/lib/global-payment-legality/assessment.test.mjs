import test from "node:test";
import assert from "node:assert/strict";
import {
  COUNTRY_CODES,
  getJurisdictionCoverage,
  assessPaymentLegality
} from "./assessment.ts";

function makeInput(overrides = {}) {
  return {
    payerCountryCode: "US",
    recipientCountryCode: "IN",
    recipientType: "individual",
    paymentPurpose: "freelance_services",
    servicePerformanceCountryCode: "IN",
    receivingChannel: "bank",
    fundsRetainedAbroad: "no",
    hasContractOrPlatformRecord: "yes",
    hasInvoiceOrPaymentStatement: "yes",
    ...overrides
  };
}

test("country selector dataset contains worldwide ISO alpha-2 codes", () => {
  assert.ok(COUNTRY_CODES.length > 240);
  assert.ok(COUNTRY_CODES.includes("US"));
  assert.ok(COUNTRY_CODES.includes("GB"));
  assert.ok(COUNTRY_CODES.includes("IN"));
  assert.ok(COUNTRY_CODES.includes("PK"));
  assert.ok(COUNTRY_CODES.includes("BD"));
  assert.ok(COUNTRY_CODES.includes("KE"));
  assert.ok(COUNTRY_CODES.includes("BR"));
});

test("Brazil has limited recipient-country coverage and official sources", () => {
  const coverage = getJurisdictionCoverage("BR");
  assert.equal(coverage.coverage, "limited");
  assert.equal(coverage.sources.length, 3);
  assert.ok(coverage.sources.some((source) => source.title.includes("Resolução BCB")));
  assert.ok(coverage.sources.some((source) => source.title.includes("Carnê-Leão")));
});

test("unresearched recipient country is selectable but not legally assessed", () => {
  const result = assessPaymentLegality(makeInput({ recipientCountryCode: "CA" }));
  assert.equal(result.coverage, "not_yet_covered");
  assert.equal(result.outcome, "insufficient_information");
  assert.equal(result.legalApproval, false);
});

test("India service export returns regulatory checks, not legal approval", () => {
  const result = assessPaymentLegality(makeInput());
  assert.equal(result.coverage, "researched");
  assert.equal(result.outcome, "additional_checks_required");
  assert.ok(result.checks.some((item) => item.includes("RBI")));
  assert.equal(result.legalApproval, false);
  assert.equal(result.bankAcceptanceConfirmed, false);
});

test("India foreign-account retention triggers additional review", () => {
  const result = assessPaymentLegality(makeInput({
    receivingChannel: "foreign_account",
    fundsRetainedAbroad: "yes"
  }));
  assert.ok(result.missingInformation.some((item) => item.includes("foreign-account")));
});

test("Bangladesh includes current service-export and monitoring sources", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "BD",
    receivingChannel: "bank"
  }));
  assert.equal(result.coverage, "researched");
  assert.equal(result.sources.length, 2);
  assert.ok(result.checks.some((item) => item.includes("Form-C")));
});

test("Bangladesh retention abroad triggers legal-basis confirmation", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "BD",
    receivingChannel: "foreign_account",
    fundsRetainedAbroad: "yes"
  }));
  assert.ok(result.missingInformation.some((item) => item.includes("Foreign Exchange Regulation Act")));
});

test("Pakistan eligible resident freelancer receives the specific SBP account and retention findings", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "PK",
    pkFreelancerEligibility: "eligible",
    pkHasPkrAndEsfca: "yes"
  }));
  assert.equal(result.coverage, "limited");
  assert.ok(result.checks.some((item) => item.includes("one-time")));
  assert.ok(result.checks.some((item) => item.includes("USD 5,000 per month or 50%")));
  assert.ok(result.sources.some((source) => source.title.includes("Annexure I")));
  assert.equal(result.legalApproval, false);
});

test("Pakistan does not apply the individual freelancer facility to a company", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "PK",
    recipientType: "company"
  }));
  assert.ok(result.checks.some((item) => item.includes("should not be applied to this company")));
  assert.ok(result.missingInformation.some((item) => item.includes("company/exporter")));
});

test("Pakistan eligible freelancer with no ESFCA is told the facility setup is incomplete", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "PK",
    pkFreelancerEligibility: "eligible",
    pkHasPkrAndEsfca: "no"
  }));
  assert.ok(result.checks.some((item) => item.includes("not yet in place")));
});

test("Philippines Section 20 is only applied after resident and export-proceeds classification", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "PH",
    receivingChannel: "foreign_account",
    fundsRetainedAbroad: "yes",
    phResidentCategory: "citizen_resident",
    phReceiptClassification: "export_proceeds"
  }));
  assert.ok(result.checks.some((item) => item.includes("Section 20's resident export-proceeds")));
  assert.ok(result.checks.some((item) => item.includes("foreign-currency accounts abroad")));
  assert.equal(result.legalApproval, false);
});

test("Philippines does not treat a non-resident's receipt as covered by resident Section 20", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "PH",
    phResidentCategory: "not_resident",
    phReceiptClassification: "export_proceeds"
  }));
  assert.ok(result.checks.some((item) => item.includes("not a BSP resident")));
  assert.ok(result.missingInformation.some((item) => item.includes("non-resident recipient")));
  assert.ok(!result.checks.some((item) => item.includes("Section 1 also addresses residents")));
  assert.equal(result.coverage, "limited");
  assert.equal(result.legalApproval, false);
  assert.equal(result.bankAcceptanceConfirmed, false);
});

test("Nigeria distinguishes tax exported-service definition from CBN bank processing", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "NG",
    ngPayerNonResident: "yes",
    ngServiceForNigeriaPe: "no"
  }));
  assert.ok(result.checks.some((item) => item.includes("align with the Tax Act 2025 definition")));
  assert.ok(result.checks.some((item) => item.includes("CBN Foreign Exchange Manual")));
  assert.ok(result.sources.some((source) => source.title.includes("Nigeria Tax Act 2025")));
  assert.equal(result.coverage, "limited");
  assert.equal(result.legalApproval, false);
  assert.equal(result.bankAcceptanceConfirmed, false);
});

test("Nigeria does not classify service to a Nigerian permanent establishment as an exported service", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "NG",
    ngPayerNonResident: "yes",
    ngServiceForNigeriaPe: "yes"
  }));
  assert.ok(result.checks.some((item) => item.includes("do not meet the stated exported-service definition")));
});

test("Nigeria distinguishes ordinary and export-proceeds domiciliary account categories", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "NG",
    receivingChannel: "foreign_account",
    fundsRetainedAbroad: "yes",
    ngDomiciliaryAccountType: "ordinary"
  }));
  assert.ok(result.checks.some((item) => item.includes('"ordinary"')));
  assert.ok(result.checks.some((item) => item.includes("Memorandum 20")));
});

test("Kenya requires actual overseas use or consumption, not merely an overseas customer", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "KE",
    keCustomerOutsideKenya: "yes",
    keServiceUsedOutsideKenya: "no",
    keEtimsInvoice: "yes"
  }));
  assert.ok(result.checks.some((item) => item.includes("overseas customer alone does not establish")));
  assert.ok(result.missingInformation.some((item) => item.includes("domestic VAT treatment")));
  assert.equal(result.coverage, "limited");
  assert.notEqual(result.outcome, "no_restriction_identified");
  assert.equal(result.legalApproval, false);
  assert.equal(result.bankAcceptanceConfirmed, false);
});

test("Kenya identifies evidence supporting possible exported-services treatment", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "KE",
    keCustomerOutsideKenya: "yes",
    keServiceUsedOutsideKenya: "yes",
    keEtimsInvoice: "yes"
  }));
  assert.ok(result.checks.some((item) => item.includes("support possible exported-services treatment")));
  assert.ok(result.checks.some((item) => item.includes("proof of payment")));
});

test("royalty and licensing payments are explicitly outside the current assessment scope", () => {
  const result = assessPaymentLegality(makeInput({ paymentPurpose: "royalty_or_license" }));
  assert.equal(result.outcome, "insufficient_information");
  assert.equal(result.outcomeLabel, "Not assessed: payment type outside the current scope");
  assert.ok(result.checks[0].includes("outside"));
});

test("goods payments are explicitly outside the current service-export assessment scope", () => {
  const result = assessPaymentLegality(makeInput({ paymentPurpose: "goods" }));
  assert.equal(result.outcome, "insufficient_information");
  assert.equal(result.outcomeLabel, "Not assessed: payment type outside the current scope");
});

test("intermediary recipients trigger beneficial ownership checks", () => {
  const result = assessPaymentLegality(makeInput({ recipientType: "intermediary" }));
  assert.ok(result.checks.some((item) => item.includes("beneficial ownership")));
});

test("invalid country codes are rejected", () => {
  assert.throws(() => assessPaymentLegality(makeInput({ payerCountryCode: "ZZ" })));
});

test("unknown recipient country coverage is explicit", () => {
  assert.equal(getJurisdictionCoverage("CA").coverage, "not_yet_covered");
});

test("Brazil requires evidence of where the service result was verified", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "BR",
    servicePerformanceCountryCode: "BR"
  }));

  assert.equal(result.coverage, "limited");
  assert.ok(result.missingInformation.some((item) => item.includes("where the service was completed")));
  assert.ok(result.checks.some((item) => item.includes("Resolution BCB 277")));
  assert.equal(result.legalApproval, false);
  assert.equal(result.bankAcceptanceConfirmed, false);
});

test("Brazil does not treat a foreign payer alone as proof of service export", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "BR",
    brServiceResultOutsideBrazil: "no"
  }));

  assert.ok(result.checks.some((item) => item.includes("Do not classify the payment as an export")));
  assert.ok(result.missingInformation.some((item) => item.includes("municipal ISS classification")));
});

test("Brazil flags possible Carnê-Leão only for individual recipients", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "BR",
    recipientType: "individual",
    brServiceResultOutsideBrazil: "yes"
  }));

  assert.ok(result.checks.some((item) => item.includes("Brazilian tax-resident individual") && item.includes("Carnê-Leão")));
  assert.equal(result.coverage, "limited");
  assert.equal(result.legalApproval, false);
});

test("Brazil does not apply Carnê-Leão to company recipients", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "BR",
    recipientType: "company",
    brServiceResultOutsideBrazil: "yes"
  }));

  assert.ok(result.checks.some((item) => item.includes("Carnê-Leão is an individual income-tax mechanism")));
  assert.ok(result.missingInformation.some((item) => item.includes("company's tax regime")));
  assert.ok(!result.checks.some((item) => item.includes("Brazilian tax-resident individual")));
});

test("Brazil foreign-account retention requires transaction-specific confirmation", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "BR",
    receivingChannel: "foreign_account",
    fundsRetainedAbroad: "yes",
    brServiceResultOutsideBrazil: "yes"
  }));

  assert.ok(result.missingInformation.some((item) => item.includes("overseas account or retention arrangement")));
});
