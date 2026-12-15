import test from "node:test";
import assert from "node:assert/strict";
import { assessPakistanWorkspace } from "./readiness.ts";

test("FBR assessment requires all declared readiness fields", () => {
  const result = assessPakistanWorkspace("fbr", {
    taxYear: "2027",
    taxpayerType: "Individual",
    taxResidency: "Resident",
    ntn: "yes",
    iris: "yes",
  });

  assert.equal(result.status, "incomplete");
  assert.ok(result.missing.includes("ATL status"));
  assert.ok(result.missing.includes("Wealth statement"));
});

test("FBR assessment never claims tax payable or final legal compliance", () => {
  const result = assessPakistanWorkspace("fbr", {
    taxYear: "2027",
    taxpayerType: "Individual",
    taxResidency: "Resident",
    ntn: "yes",
    iris: "yes",
    atl: "yes",
    incomeRecords: "yes",
    expenses: "yes",
    return: "yes",
    wealthStatement: "yes",
    withholding: "yes",
  });

  assert.equal(result.status, "ready_for_review");
  assert.ok(result.notes.some((note) => note.includes("does not determine taxable income")));
});

test("platform assessment requires at least one selected income stream", () => {
  const result = assessPakistanWorkspace("platform", {
    residency: "Resident in Pakistan",
    atl: "yes",
    platformRecords: "yes",
    bankWithholding: "yes",
    certificate: "yes",
    reconciliation: "yes",
  });

  assert.equal(result.status, "incomplete");
  assert.ok(result.missing.includes("At least one income stream"));
});

test("sponsorship and affiliate income are not automatically classified as Section 154B", () => {
  const result = assessPakistanWorkspace(
    "platform",
    {
      residency: "Resident in Pakistan",
      atl: "yes",
      platformRecords: "yes",
      bankWithholding: "yes",
      certificate: "yes",
      reconciliation: "yes",
    },
    ["Sponsorships", "Affiliate"],
  );

  assert.equal(result.status, "ready_for_review");
  assert.equal(result.selectedIncomeTypes.length, 2);
  assert.equal(result.notes.filter((note) => note.includes("not automatically")).length, 2);
});

test("platform assessment flags missing withholding evidence", () => {
  const result = assessPakistanWorkspace(
    "platform",
    {
      residency: "Resident in Pakistan",
      atl: "yes",
      platformRecords: "yes",
      bankWithholding: "no",
      certificate: "unsure",
      reconciliation: "yes",
    },
    ["YouTube"],
  );

  assert.equal(result.status, "needs_review");
  assert.equal(result.outstanding, 1);
  assert.equal(result.requiringReview, 1);
});

test("export assessment allows PSEB to be marked not applicable", () => {
  const result = assessPakistanWorkspace("export", {
    service: "Design / video / creative services",
    pseb: "not_applicable",
    contract: "yes",
    invoices: "yes",
    account: "yes",
    declaration: "yes",
    purposeCode: "yes",
    remittance: "yes",
    taxEvidence: "yes",
  });

  assert.equal(result.status, "ready_for_review");
  assert.ok(result.notes.some((note) => note.includes("Section 154A eligibility")));
});

test("non-IT export review does not require PSEB or Section 154A evidence", () => {
  const result = assessPakistanWorkspace("export", {
    service: "Design / video / creative services",
    contract: "yes",
    invoices: "yes",
    account: "yes",
    declaration: "yes",
    purposeCode: "yes",
    remittance: "yes",
  });

  assert.equal(result.status, "ready_for_review");
  assert.ok(!result.missing.includes("PSEB registration"));
  assert.ok(!result.missing.includes("Section 154A tax evidence"));
  assert.ok(result.notes.some((note) => note.includes("Section 154A eligibility")));
});

test("IT export review still requests PSEB and Section 154A evidence", () => {
  const result = assessPakistanWorkspace("export", {
    service: "Software / IT services",
    contract: "yes",
    invoices: "yes",
    account: "yes",
    declaration: "yes",
    purposeCode: "yes",
    remittance: "yes",
  });

  assert.equal(result.status, "incomplete");
  assert.ok(result.missing.includes("PSEB registration"));
  assert.ok(result.missing.includes("Section 154A tax evidence"));
});
test("provincial assessment identifies the selected authority without inventing a rate", () => {
  const result = assessPakistanWorkspace("provincial", {
    province: "Punjab",
    service: "Design / video production",
    classification: "yes",
    location: "yes",
    registration: "yes",
    returns: "yes",
    invoices: "yes",
    withholding: "yes",
  });

  assert.equal(result.status, "ready_for_review");
  assert.equal(result.jurisdictionNote, "Punjab Revenue Authority (PRA)");
  assert.ok(result.notes.some((note) => note.includes("No rate or threshold")));
});

test("uncertain jurisdiction remains under review", () => {
  const result = assessPakistanWorkspace("provincial", {
    province: "Multiple / unsure",
    service: "Mixed / other",
    classification: "unsure",
    location: "unsure",
    registration: "unsure",
    returns: "unsure",
    invoices: "yes",
    withholding: "unsure",
  });

  assert.equal(result.status, "needs_review");
});
