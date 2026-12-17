import test from "node:test";
import assert from "node:assert/strict";
import { assessBangladeshWorkspace } from "./readiness.ts";

test("income tax assessment remains incomplete when required evidence is missing", () => {
  const result = assessBangladeshWorkspace("income-tax", {});
  assert.equal(result.status, "incomplete");
  assert.ok(result.missing.includes("Tax year"));
  assert.ok(result.notes.some((note) => note.includes("does not calculate taxable income")));
});

test("income tax assessment flags an unreviewed exemption", () => {
  const answers = {
    taxYear: "2027",
    taxpayerType: "Individual",
    residency: "Resident",
    eTin: "yes",
    incomeRecords: "yes",
    bankEvidence: "yes",
    platformStatements: "yes",
    contractsInvoices: "yes",
    expenseRecords: "yes",
    withholdingEvidence: "yes",
    returnStatus: "yes",
    exemptionReview: "unsure",
  };
  const result = assessBangladeshWorkspace("income-tax", answers);
  assert.equal(result.status, "needs_review");
  assert.equal(result.requiringReview, 1);
});

test("platform assessment requires at least one income type", () => {
  const answers = {
    platformRecords: "yes",
    incomeTypes: "yes",
    grossRevenue: "yes",
    platformDeductions: "yes",
    taxDeductions: "yes",
    payoutStatements: "yes",
    bankCredits: "yes",
    reconciliation: "yes",
  };
  const result = assessBangladeshWorkspace("platform", answers);
  assert.equal(result.status, "incomplete");
  assert.ok(result.missing.includes("At least one creator income type"));
});

test("platform assessment preserves selected income types", () => {
  const answers = {
    platformRecords: "yes",
    incomeTypes: "yes",
    grossRevenue: "yes",
    platformDeductions: "yes",
    taxDeductions: "yes",
    payoutStatements: "yes",
    bankCredits: "yes",
    reconciliation: "yes",
  };
  const result = assessBangladeshWorkspace("platform", answers, ["YouTube", "Sponsorships"]);
  assert.deepEqual(result.selectedIncomeTypes, ["YouTube", "Sponsorships"]);
  assert.equal(result.status, "ready_for_review");
});

test("export assessment includes Bangladesh Bank evidence and transaction-limit cautions", () => {
  const result = assessBangladeshWorkspace("export", {});
  assert.ok(result.notes.some((note) => note.includes("USD 20,000")));
  assert.ok(result.notes.some((note) => note.includes("50%")));
  assert.ok(result.notes.some((note) => note.includes("does not determine export eligibility")));
});

test("VAT assessment does not decide exemption or registration obligation", () => {
  const result = assessBangladeshWorkspace("vat", {});
  assert.ok(result.notes.some((note) => note.includes("does not determine VAT exemption")));
});

test("negative answers require further evidence or action", () => {
  const result = assessBangladeshWorkspace("vat", {
    service: "Digital marketing",
    serviceDescription: "Marketing services",
    recipient: "Foreign business",
    incomeType: "Client service",
    classification: "no",
    sroEvidence: "yes",
    binStatus: "yes",
    registrationReview: "yes",
    invoiceRecords: "yes",
    returnStatus: "yes",
  });
  assert.equal(result.status, "needs_review");
  assert.equal(result.outstanding, 1);
});

test("unknown workspace is rejected", () => {
  assert.throws(
    () => assessBangladeshWorkspace("unknown", {}),
    /Unknown Bangladesh assessment workspace/,
  );
});