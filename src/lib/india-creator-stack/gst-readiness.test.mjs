import test from "node:test";
import assert from "node:assert/strict";
import { assessGstReadiness } from "./gst-readiness.ts";

function makeInput(overrides = {}) {
  return {
    supplierCountryCode: "IN",
    supplierState: "Maharashtra",
    registrationStatus: "registered",
    incomeSources: [{
      name: "Freelance services",
      recipientType: "business",
      intermediary: "no",
      supplyDescription: "Software development services",
    }],
    ...overrides,
  };
}

test("legacy complete facts remain ready for human review, never a legal determination", () => {
  const result = assessGstReadiness(makeInput());
  assert.equal(result.status, "ready_for_review");
  assert.equal(result.determinationPerformed, false);
  assert.ok(result.reviewFlags.length > 0);
});

test("invalid root input is incomplete", () => {
  assert.equal(assessGstReadiness(null).status, "incomplete");
});

test("malformed and non-Indian country codes are handled safely", () => {
  assert.equal(assessGstReadiness(makeInput({ supplierCountryCode: "IND" })).status, "incomplete");
  assert.equal(assessGstReadiness(makeInput({ supplierCountryCode: "US" })).status, "out_of_scope");
});

test("supplier state and registration status are required", () => {
  const result = assessGstReadiness(makeInput({ supplierState: "", registrationStatus: "unknown" }));
  assert.ok(result.missingFields.some(x => /state or union territory/i.test(x)));
  assert.ok(result.missingFields.some(x => /GST registered/i.test(x)));
});

test("income sources are required and capped", () => {
  assert.equal(assessGstReadiness(makeInput({ incomeSources: [] })).status, "incomplete");
  const source = makeInput().incomeSources[0];
  assert.equal(assessGstReadiness(makeInput({ incomeSources: Array(101).fill(source) })).status, "incomplete");
});

test("source recipient, intermediary and description are validated", () => {
  const result = assessGstReadiness(makeInput({ incomeSources: [{
    name: "A", recipientType: "unknown", intermediary: "unknown", supplyDescription: ""
  }]}));
  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /recipient legal type/i);
  assert.match(result.missingFields.join(" "), /intermediary/i);
});

test("optional turnover facts validate numeric bounds and INR currency", () => {
  const invalid = assessGstReadiness(makeInput({
    turnoverCurrency: "USD",
    panAggregateTurnoverPreviousFy: "-1",
    financialYear: "not-a-year",
  }));
  assert.equal(invalid.status, "incomplete");
  assert.match(invalid.missingFields.join(" "), /INR amount/i);
  assert.match(invalid.missingFields.join(" "), /financial year/i);
});

test("financial year accepts hyphen and en-dash short and expanded formats", () => {
  const enDash = String.fromCharCode(0x2013);
  const accepted = [
    "2026-27",
    "2026" + enDash + "27",
    "2026-2027",
    "2026" + enDash + "2027",
  ];

  for (const financialYear of accepted) {
    const result = assessGstReadiness(makeInput({ financialYear }));
    assert.equal(result.status, "ready_for_review", financialYear);
    assert.equal(result.determinationPerformed, false);
    assert.ok(
      !result.missingFields.some((field) => /financial year/i.test(field)),
      financialYear,
    );
    assert.equal(result.determinationPerformed, false);
  }
});

test("financial year rejects missing separators and malformed formats", () => {
  const rejected = [
    "202627",
    "2026/27",
    "2026-7",
    "not-a-year",
  ];

  for (const financialYear of rejected) {
    const result = assessGstReadiness(makeInput({ financialYear }));
    assert.equal(result.status, "incomplete", financialYear);
    assert.ok(
      result.missingFields.some((field) => /financial year/i.test(field)),
      financialYear,
    );
    assert.match(result.missingFields.join(" "), /financial year/i);
  }
});
test("valid turnover facts are accepted as user-provided facts, not statutory conclusions", () => {
  const result = assessGstReadiness(makeInput({
    businessConstitution: "sole_proprietorship",
    panAggregateTurnoverPreviousFy: "1800000",
    panAggregateTurnoverCurrentFy: 900000,
    turnoverCurrency: "INR",
    financialYear: "2026-27",
    compositionSchemeStatus: "no",
  }));
  assert.equal(result.status, "ready_for_review");
  assert.equal(result.determinationPerformed, false);
});

test("source-level international transaction facts are surfaced as review flags", () => {
  const result = assessGstReadiness(makeInput({
    incomeSources: [{
      name: "Overseas client",
      recipientType: "business",
      intermediary: "no",
      supplyDescription: "Design services",
      recipientCountryCode: "US",
      supplyType: "services",
      considerationAmount: "2500",
      considerationCurrency: "USD",
      paymentReceivedInForeignCurrency: "yes",
      recipientIsRelatedParty: "no",
      supplierAndRecipientDistinctEstablishments: "no",
    }],
  }));
  assert.equal(result.status, "ready_for_review");
  assert.deepEqual(result.sourceReviews[0].reviewFlags, []);
  assert.equal(result.determinationPerformed, false);
});

test("unknown recipient country and supply classification remain visible review flags", () => {
  const result = assessGstReadiness(makeInput({
    incomeSources: [{
      name: "Unclassified supply",
      recipientType: "business",
      intermediary: "no",
      supplyDescription: "Services",
    }],
  }));
  assert.equal(result.status, "ready_for_review");
  assert.ok(result.sourceReviews[0].reviewFlags.some(x => /Recipient country/i.test(x)));
  assert.ok(result.sourceReviews[0].reviewFlags.some(x => /Supply classification/i.test(x)));
});

test("malformed optional source amount and currency are rejected", () => {
  const result = assessGstReadiness(makeInput({
    incomeSources: [{
      name: "Bad amount",
      recipientType: "business",
      intermediary: "no",
      supplyDescription: "Services",
      considerationAmount: "-500",
      considerationCurrency: "US",
    }],
  }));
  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /non-negative amount/i);
  assert.match(result.missingFields.join(" "), /three-letter/i);
});

test("review flags and missing facts are separate", () => {
  const result = assessGstReadiness(makeInput({
    businessConstitution: "sole_proprietorship",
    turnoverCurrency: "INR",
    panAggregateTurnoverPreviousFy: "100000",
    panAggregateTurnoverCurrentFy: "120000",
    financialYear: "2026-27",
    compositionSchemeStatus: "no",
    incomeSources: [{
      name: "Source",
      recipientType: "business",
      intermediary: "no",
      supplyDescription: "Services",
      recipientCountryCode: "IN",
      recipientState: "Maharashtra",
      supplyType: "services",
      considerationAmount: 50000,
      considerationCurrency: "INR",
      paymentReceivedInForeignCurrency: "no",
      recipientIsRelatedParty: "no",
      supplierAndRecipientDistinctEstablishments: "no",
    }],
  }));
  assert.equal(result.status, "ready_for_review");
  assert.deepEqual(result.missingFields, []);
  assert.deepEqual(result.reviewFlags, []);
  assert.deepEqual(result.sourceReviews[0].reviewFlags, []);
});


test("financial year rejects non-consecutive and impossible year ranges", () => {
  const rejected = [
    "2026-28",
    "2026-99",
    "2026-2028",
    "2026-2099",
    "2099-00",
    "2099-2100",
  ];

  for (const financialYear of rejected) {
    const result = assessGstReadiness(makeInput({ financialYear }));
    assert.equal(result.status, "incomplete", financialYear);
    assert.ok(
      result.missingFields.some((field) => /financial year/i.test(field)),
      financialYear,
    );
  }
});

test("financial year accepts the final consecutive year before 2100", () => {
  const result = assessGstReadiness(makeInput({ financialYear: "2098-99" }));
  assert.equal(result.status, "ready_for_review");
  assert.equal(result.determinationPerformed, false);
});

test("Indian recipient state is surfaced as an optional review fact", () => {
  const missingState = assessGstReadiness(makeInput({
    incomeSources: [{
      ...makeInput().incomeSources[0],
      recipientCountryCode: "IN",
      recipientState: "",
    }],
  }));

  assert.equal(missingState.status, "ready_for_review");
  assert.ok(
    missingState.sourceReviews[0].reviewFlags.some(
      (flag) => /Indian recipient state/i.test(flag),
    ),
  );
  assert.equal(missingState.determinationPerformed, false);

  const suppliedState = assessGstReadiness(makeInput({
    incomeSources: [{
      ...makeInput().incomeSources[0],
      recipientCountryCode: "IN",
      recipientState: "Karnataka",
    }],
  }));

  assert.equal(suppliedState.status, "ready_for_review");
  assert.ok(
    !suppliedState.sourceReviews[0].reviewFlags.some(
      (flag) => /Indian recipient state/i.test(flag),
    ),
  );
});

test("foreign recipient state remains optional context", () => {
  const result = assessGstReadiness(makeInput({
    incomeSources: [{
      ...makeInput().incomeSources[0],
      recipientCountryCode: "US",
      recipientState: "",
    }],
  }));

  assert.equal(result.status, "ready_for_review");
  assert.ok(
    !result.sourceReviews[0].reviewFlags.some(
      (flag) => /recipient state or union territory/i.test(flag),
    ),
  );
});

test("malformed recipient state input is rejected", () => {
  for (const recipientState of [123, "x".repeat(101)]) {
    const result = assessGstReadiness(makeInput({
      incomeSources: [{
        ...makeInput().incomeSources[0],
        recipientCountryCode: "IN",
        recipientState,
      }],
    }));

    assert.equal(result.status, "incomplete");
    assert.ok(
      result.missingFields.some(
        (field) => /recipient state or region/i.test(field),
      ),
    );
  }
});