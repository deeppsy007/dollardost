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

test("Pakistan remains limited pending full current manual verification", () => {
  const result = assessPaymentLegality(makeInput({ recipientCountryCode: "PK" }));
  assert.equal(result.coverage, "limited");
  assert.equal(result.outcome, "additional_checks_required");
  assert.ok(result.missingInformation.some((item) => item.includes("amended Para 12")));
});

test("Philippines has limited BSP export-proceeds coverage and requires classification confirmation", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "PH",
    receivingChannel: "foreign_account",
    fundsRetainedAbroad: "yes"
  }));

  assert.equal(result.coverage, "limited");
  assert.equal(result.outcome, "additional_checks_required");
  assert.ok(result.sources.some((source) =>
    source.regulator === "Bangko Sentral ng Pilipinas"
  ));
  assert.ok(result.checks.some((item) =>
    item.includes("Philippines") && item.includes("classification")
  ));
  assert.ok(result.missingInformation.some((item) =>
    item.includes("Philippines") && item.includes("retention")
  ));
  assert.equal(result.legalApproval, false);
  assert.equal(result.bankAcceptanceConfirmed, false);
});
test("Nigeria has limited CBN service-export coverage and requires bank evidence confirmation", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "NG",
    receivingChannel: "bank"
  }));

  assert.equal(result.coverage, "limited");
  assert.equal(result.outcome, "additional_checks_required");
  assert.ok(result.sources.some((source) =>
    source.regulator === "Central Bank of Nigeria" &&
    source.title.includes("Foreign Exchange Manual")
  ));
  assert.ok(result.checks.some((item) =>
    item.includes("Nigeria") && item.includes("service exports")
  ));
  assert.ok(result.checks.some((item) =>
    item.includes("service invoice") || item.includes("service-export")
  ));
  assert.ok(result.missingInformation.some((item) =>
    item.includes("Nigeria") && item.includes("receiving-bank")
  ));
  assert.equal(result.legalApproval, false);
  assert.equal(result.bankAcceptanceConfirmed, false);
});

test("Nigeria foreign-account retention triggers domiciliary-account confirmation", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "NG",
    receivingChannel: "foreign_account",
    fundsRetainedAbroad: "yes"
  }));

  assert.ok(result.checks.some((item) =>
    item.includes("Nigeria") && item.includes("domiciliary accounts")
  ));
  assert.ok(result.missingInformation.some((item) =>
    item.includes("Nigeria") && item.includes("domiciliary-account")
  ));
});

test("Kenya has limited CBK and KRA coverage and requires current bank and tax confirmation", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "KE",
    receivingChannel: "bank"
  }));

  assert.equal(result.coverage, "limited");
  assert.equal(result.outcome, "additional_checks_required");
  assert.ok(result.sources.some((source) =>
    source.regulator === "Central Bank of Kenya" &&
    source.title.includes("Foreign Exchange")
  ));
  assert.ok(result.sources.some((source) =>
    source.regulator === "Kenya Revenue Authority" &&
    source.title.includes("iCMS")
  ));
  assert.ok(result.checks.some((item) =>
    item.includes("Kenya") && item.includes("authorised foreign-exchange dealer")
  ));
  assert.ok(result.checks.some((item) =>
    item.includes("Kenya") && item.includes("VAT")
  ));
  assert.ok(result.missingInformation.some((item) =>
    item.includes("Kenya") && item.includes("receiving-bank")
  ));
  assert.equal(result.legalApproval, false);
  assert.equal(result.bankAcceptanceConfirmed, false);
});

test("Kenya foreign-account retention triggers separate legal and reporting confirmation", () => {
  const result = assessPaymentLegality(makeInput({
    recipientCountryCode: "KE",
    receivingChannel: "foreign_account",
    fundsRetainedAbroad: "yes"
  }));

  assert.ok(result.checks.some((item) =>
    item.includes("Kenya") && item.includes("foreign account")
  ));
  assert.ok(result.missingInformation.some((item) =>
    item.includes("Kenya") && item.includes("foreign-account retention")
  ));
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
