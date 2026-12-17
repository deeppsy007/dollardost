import test from "node:test";
import assert from "node:assert/strict";
import { assessUsWithholding } from "./assessment.ts";

function makeInput(overrides = {}) {
  return {
    payerCountryCode: "US",
    recipientTaxResidenceCountryCode: "IN",
    recipientType: "individual",
    paymentTaxCharacter: "services",
    servicesPerformedLocation: "outside_us",
    ...overrides,
  };
}

test("services performed outside the US are classified as foreign-source", () => {
  const result = assessUsWithholding(makeInput());

  assert.equal(result.sourceStatus, "foreign_source");
  assert.equal(result.withholdingReview, "no_us_withholding_indicated");
  assert.equal(result.treatyReviewRecommended, false);
});

test("a US client does not override foreign-source service location", () => {
  const result = assessUsWithholding(
    makeInput({ servicesPerformedLocation: "outside_us" }),
  );

  assert.equal(result.sourceStatus, "foreign_source");
});

test("services performed inside the US receive compensation review", () => {
  const result = assessUsWithholding(
    makeInput({ servicesPerformedLocation: "inside_us" }),
  );

  assert.equal(result.sourceStatus, "us_source");
  assert.equal(result.withholdingReview, "compensation_withholding_review");
  assert.equal(result.treatyReviewRecommended, true);
});

test("services performed in both locations require allocation", () => {
  const result = assessUsWithholding(
    makeInput({ servicesPerformedLocation: "both" }),
  );

  assert.equal(result.sourceStatus, "mixed_source");
  assert.ok(result.evidenceNeeded.length > 0);
  assert.equal(result.withholdingReview, "compensation_withholding_review");
});

test("unknown service location is escalated for withholding-agent review", () => {
  const result = assessUsWithholding(
    makeInput({ servicesPerformedLocation: "unknown" }),
  );

  assert.equal(result.sourceStatus, "not_established");
  assert.equal(result.withholdingReview, "specialist_review");
});

test("royalties depend on where intellectual property is used", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "royalties",
      intellectualPropertyUseLocation: "inside_us",
    }),
  );

  assert.equal(result.sourceStatus, "us_source");
  assert.equal(result.withholdingReview, "potential_fdap_withholding_review");
});

test("interest source follows the debtor residence input", () => {
  const usResult = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "US",
    }),
  );

  const foreignResult = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "IN",
      debtorLegalType: "corporation",
      debtorUsTradeOrBusinessStatus: "no",
    }),
  );

  assert.equal(usResult.sourceStatus, "us_source");
  assert.equal(foreignResult.sourceStatus, "foreign_source");
});

test("dividend source follows the distributing corporation country", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "dividends",
      payerCorporationCountryCode: "US",
    }),
  );

  assert.equal(result.sourceStatus, "us_source");
  assert.equal(result.withholdingReview, "potential_fdap_withholding_review");
});

test("platform monetization is not automatically treated as a royalty", () => {
  const result = assessUsWithholding(
    makeInput({ paymentTaxCharacter: "platform_monetization" }),
  );

  assert.equal(result.sourceStatus, "specialist_review");
  assert.equal(result.withholdingReview, "specialist_review");
});

test("intermediary recipients receive W-8IMY documentation review", () => {
  const result = assessUsWithholding(
    makeInput({ recipientType: "intermediary" }),
  );

  assert.equal(result.documentationReview, "review_w8imy");
});

test("entity recipients receive W-8BEN-E documentation review", () => {
  const result = assessUsWithholding(
    makeInput({ recipientType: "entity" }),
  );

  assert.equal(result.documentationReview, "review_w8ben_e");
});

test("no withholding amount or recipient-country tax is calculated", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentAmount: 500,
      paymentCurrency: "USD",
    }),
  );

  assert.equal(result.estimatedWithholdingAmount, null);
  assert.equal(result.recipientCountryTaxCalculated, false);
  assert.equal(result.treatyRateApplied, false);
});

test("unsupported payer countries are rejected", () => {
  assert.throws(
    () => assessUsWithholding(makeInput({ payerCountryCode: "GB" })),
    /US payer routes only/,
  );
});

test("unsupported recipient countries are rejected", () => {
  assert.throws(
    () =>
      assessUsWithholding(
        makeInput({ recipientTaxResidenceCountryCode: "CA" }),
      ),
    /limited to IN, PK and BD/,
  );
});

test("invalid payment amounts are rejected", () => {
  assert.throws(
    () => assessUsWithholding(makeInput({ paymentAmount: -1 })),
    /non-negative finite number/,
  );
});
test("interest paid by a foreign debtor with no US trade or business is foreign-source", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "GB",
      debtorLegalType: "corporation",
      debtorUsTradeOrBusinessStatus: "no",
    }),
  );

  assert.equal(result.sourceStatus, "foreign_source");
});

test("interest from a foreign debtor requires more evidence when US business status is unknown", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "GB",
      debtorLegalType: "corporation",
      debtorUsTradeOrBusinessStatus: "unknown",
    }),
  );

  assert.equal(result.sourceStatus, "not_established");
  assert.equal(result.withholdingReview, "specialist_review");
  assert.ok(result.evidenceNeeded.length >= 1);
});

test("interest from a foreign debtor can be US-source when paid by its US business", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "GB",
      debtorLegalType: "corporation",
      debtorUsTradeOrBusinessStatus: "yes",
      interestPaidByUsTradeOrBusiness: "yes",
      interestAllocableToUsEci: "no",
    }),
  );

  assert.equal(result.sourceStatus, "us_source");
  assert.equal(result.withholdingReview, "potential_fdap_withholding_review");
});

test("foreign corporation dividends can contain a US-source portion", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "dividends",
      payerCorporationCountryCode: "GB",
      foreignCorporationUsEciGrossIncomeThreshold: "at_least_25_percent",
    }),
  );

  assert.equal(result.sourceStatus, "mixed_source");
  assert.equal(result.withholdingReview, "specialist_review");
  assert.ok(result.evidenceNeeded.length >= 1);
  assert.ok(result.notes.some((note) => note.includes("25%")));
});

test("foreign corporation dividends below the threshold are classified as foreign-source", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "dividends",
      payerCorporationCountryCode: "GB",
      foreignCorporationUsEciGrossIncomeThreshold: "below_25_percent",
    }),
  );

  assert.equal(result.sourceStatus, "foreign_source");
});

test("foreign corporation dividends without threshold evidence require review", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "dividends",
      payerCorporationCountryCode: "GB",
    }),
  );

  assert.equal(result.sourceStatus, "not_established");
  assert.equal(result.withholdingReview, "specialist_review");
});

test("invalid location evidence is rejected", () => {
  assert.throws(
    () =>
      assessUsWithholding(
        makeInput({ servicesPerformedLocation: "somewhere" }),
      ),
    /invalid location value/,
  );
});

test("non-string payment currency is rejected safely", () => {
  assert.throws(
    () => assessUsWithholding(makeInput({ paymentCurrency: 123 })),
    /three-letter currency code/,
  );
});

// Foreign debtor legal type must be established before applying entity rules.
test("foreign individual interest does not require entity business evidence", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "GB",
      debtorLegalType: "individual",
    }),
  );

  assert.equal(result.sourceStatus, "foreign_source");
  assert.equal(result.withholdingReview, "no_us_withholding_indicated");
});

test("foreign debtor with unknown legal type requires specialist review", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "GB",
      debtorLegalType: "unknown",
      debtorUsTradeOrBusinessStatus: "no",
    }),
  );

  assert.equal(result.sourceStatus, "not_established");
  assert.equal(result.withholdingReview, "specialist_review");
});

test("foreign partnership requires active-business-outside-US qualification", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "GB",
      debtorLegalType: "partnership",
      debtorUsTradeOrBusinessStatus: "no",
      foreignPartnershipActiveBusinessOutsideUs: "unknown",
    }),
  );

  assert.equal(result.sourceStatus, "not_established");
  assert.equal(result.withholdingReview, "specialist_review");
  assert.ok(
    result.evidenceNeeded.some((item) =>
      item.toLowerCase().includes("predominantly engaged"),
    ),
  );
});

test("qualifying foreign partnership without a US trade or business is foreign-source", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "GB",
      debtorLegalType: "partnership",
      foreignPartnershipActiveBusinessOutsideUs: "yes",
      debtorUsTradeOrBusinessStatus: "no",
    }),
  );

  assert.equal(result.sourceStatus, "foreign_source");
});

test("qualifying foreign partnership interest paid by its US business receives US-source review", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "GB",
      debtorLegalType: "partnership",
      foreignPartnershipActiveBusinessOutsideUs: "yes",
      debtorUsTradeOrBusinessStatus: "yes",
      interestPaidByUsTradeOrBusiness: "yes",
      interestAllocableToUsEci: "no",
    }),
  );

  assert.equal(result.sourceStatus, "us_source");
  assert.equal(result.withholdingReview, "potential_fdap_withholding_review");
});

test("other foreign debtor legal arrangements are escalated", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "GB",
      debtorLegalType: "other",
    }),
  );

  assert.equal(result.sourceStatus, "specialist_review");
  assert.equal(result.withholdingReview, "specialist_review");
});

test("US debtor does not require foreign legal-type or business evidence", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "interest",
      debtorResidenceCountryCode: "US",
    }),
  );

  assert.equal(result.sourceStatus, "us_source");
});

// Additional source-classification regression tests.
test("rent on US property is classified as US-source", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "rent",
      propertyLocation: "inside_us",
    }),
  );

  assert.equal(result.sourceStatus, "us_source");
  assert.equal(result.withholdingReview, "potential_fdap_withholding_review");
});

test("rent on foreign property is classified as foreign-source", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "rent",
      propertyLocation: "outside_us",
    }),
  );

  assert.equal(result.sourceStatus, "foreign_source");
  assert.equal(result.withholdingReview, "no_us_withholding_indicated");
});

test("rent involving US and foreign property requires specialist review", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "rent",
      propertyLocation: "both",
    }),
  );

  assert.equal(result.sourceStatus, "mixed_source");
  assert.equal(result.withholdingReview, "specialist_review");
  assert.ok(result.evidenceNeeded.length > 0);
});

test("royalties involving US and foreign IP use require allocation review", () => {
  const result = assessUsWithholding(
    makeInput({
      paymentTaxCharacter: "royalties",
      intellectualPropertyUseLocation: "both",
    }),
  );

  assert.equal(result.sourceStatus, "mixed_source");
  assert.equal(result.withholdingReview, "specialist_review");
  assert.ok(result.evidenceNeeded.length > 0);
});

test("invalid distributing corporation country codes are rejected", () => {
  assert.throws(
    () =>
      assessUsWithholding(
        makeInput({
          paymentTaxCharacter: "dividends",
          payerCorporationCountryCode: "USA",
        }),
      ),
    /valid two-letter country code/,
  );
});
