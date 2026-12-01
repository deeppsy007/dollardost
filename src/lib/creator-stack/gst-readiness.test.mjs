import test from "node:test";
import assert from "node:assert/strict";

import { assessGstReadiness } from "./gst-readiness.ts";

function makeInput(overrides = {}) {
  return {
    supplierCountryCode: "IN",
    supplierState: "Maharashtra",
    registrationStatus: "registered",
    incomeSources: [
      {
        name: "Freelance services",
        recipientType: "business",
        intermediary: "no",
        supplyDescription: "Software development services",
      },
    ],
    ...overrides,
  };
}

test("complete Indian supplier facts are ready for review only", () => {
  const result = assessGstReadiness(makeInput());

  assert.equal(result.status, "ready_for_review");
  assert.equal(result.missingFields.length, 0);
  assert.match(result.message, /not a legal GST determination/i);
});

test("invalid input is incomplete", () => {
  const result = assessGstReadiness(null);

  assert.equal(result.status, "incomplete");
  assert.ok(result.missingFields.length > 0);
});

test("missing supplier country is incomplete", () => {
  const result = assessGstReadiness(
    makeInput({ supplierCountryCode: "" }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /supplier country/i);
});

test("malformed supplier country is incomplete", () => {
  const result = assessGstReadiness(
    makeInput({ supplierCountryCode: "IND" }),
  );

  assert.equal(result.status, "incomplete");
});

test("non-Indian supplier is outside Indian GST assessment scope", () => {
  const result = assessGstReadiness(
    makeInput({ supplierCountryCode: "US" }),
  );

  assert.equal(result.status, "out_of_scope");
  assert.match(result.message, /does not assess VAT or GST obligations/i);
});

test("missing supplier state is incomplete", () => {
  const result = assessGstReadiness(
    makeInput({ supplierState: "" }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /state or union territory/i);
});

test("unknown registration status is incomplete", () => {
  const result = assessGstReadiness(
    makeInput({ registrationStatus: "unknown" }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /GST registered/i);
});

test("no income sources is incomplete", () => {
  const result = assessGstReadiness(
    makeInput({ incomeSources: [] }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /at least one income source/i);
});

test("unknown recipient type is incomplete", () => {
  const result = assessGstReadiness(
    makeInput({
      incomeSources: [
        {
          name: "Source A",
          recipientType: "unknown",
          intermediary: "no",
          supplyDescription: "Design services",
        },
      ],
    }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /recipient legal type/i);
});

test("unknown intermediary status is incomplete", () => {
  const result = assessGstReadiness(
    makeInput({
      incomeSources: [
        {
          name: "Source A",
          recipientType: "business",
          intermediary: "unknown",
          supplyDescription: "Design services",
        },
      ],
    }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /intermediary/i);
});

test("missing supply description is incomplete", () => {
  const result = assessGstReadiness(
    makeInput({
      incomeSources: [
        {
          name: "Source A",
          recipientType: "individual",
          intermediary: "no",
          supplyDescription: "",
        },
      ],
    }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /describe the service or supply/i);
});

test("multiple sources are assessed independently", () => {
  const result = assessGstReadiness(
    makeInput({
      incomeSources: [
        {
          name: "Source A",
          recipientType: "business",
          intermediary: "no",
          supplyDescription: "Development",
        },
        {
          name: "Source B",
          recipientType: "unknown",
          intermediary: "yes",
          supplyDescription: "",
        },
      ],
    }),
  );

  assert.equal(result.status, "incomplete");
  assert.ok(
    result.missingFields.some((field) => field.includes("Source B")),
  );
  assert.ok(
    !result.missingFields.some((field) => field.includes("Source A")),
  );
});
test("supplier state must be a recognized Indian state or union territory", () => {
  const result = assessGstReadiness(
    makeInput({ supplierState: "Atlantis" }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /recognized Indian state/i);
});

test("state validation is case-insensitive and tolerates extra spaces", () => {
  const result = assessGstReadiness(
    makeInput({ supplierState: "  maHARASHTRA  " }),
  );

  assert.equal(result.status, "ready_for_review");
});

test("malformed income source records are rejected", () => {
  for (const invalidSource of [null, 123, "invalid", [], true]) {
    const result = assessGstReadiness(
      makeInput({ incomeSources: [invalidSource] }),
    );

    assert.equal(result.status, "incomplete");
    assert.match(result.missingFields.join(" "), /valid source record/i);
  }
});

test("income source count is capped at 100", () => {
  const source = {
    name: "Source",
    recipientType: "business",
    intermediary: "no",
    supplyDescription: "Services",
  };

  const accepted = assessGstReadiness(
    makeInput({ incomeSources: Array(100).fill(source) }),
  );

  assert.equal(accepted.status, "ready_for_review");

  const rejected = assessGstReadiness(
    makeInput({ incomeSources: Array(101).fill(source) }),
  );

  assert.equal(rejected.status, "incomplete");
  assert.match(rejected.missingFields.join(" "), /no more than 100/i);
});

test("source names longer than 100 characters are rejected", () => {
  const result = assessGstReadiness(
    makeInput({
      incomeSources: [
        {
          name: "A".repeat(101),
          recipientType: "business",
          intermediary: "no",
          supplyDescription: "Services",
        },
      ],
    }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /100 characters or fewer/i);
});

test("supply descriptions longer than 500 characters are rejected", () => {
  const result = assessGstReadiness(
    makeInput({
      incomeSources: [
        {
          name: "Source A",
          recipientType: "business",
          intermediary: "no",
          supplyDescription: "A".repeat(501),
        },
      ],
    }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /500 characters or fewer/i);
});

test("non-string supply descriptions are rejected", () => {
  const result = assessGstReadiness(
    makeInput({
      incomeSources: [
        {
          name: "Source A",
          recipientType: "business",
          intermediary: "no",
          supplyDescription: 123,
        },
      ],
    }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /supply description must be text/i);
});

test("non-string source names are rejected", () => {
  const result = assessGstReadiness(
    makeInput({
      incomeSources: [
        {
          name: 123,
          recipientType: "business",
          intermediary: "no",
          supplyDescription: "Services",
        },
      ],
    }),
  );

  assert.equal(result.status, "incomplete");
  assert.match(result.missingFields.join(" "), /source name must be text/i);
});
