import test from "node:test";
import assert from "node:assert/strict";
import { recommendUsTaxForm } from "./decision.ts";

const base = {
  usPerson: "no",
  recipientType: "individual",
  beneficialOwner: "yes",
  intermediary: "no",
  effectivelyConnected: "no",
  servicesPerformedInUs: "no",
  foreignGovernmentOrExemptOrganization: "no",
  entityTaxClassification: "beneficial_owner"
};

test("U.S. person is directed to W-9", () => {
  const result = recommendUsTaxForm({ ...base, usPerson: "yes" });
  assert.equal(result.form, "Form W-9");
  assert.equal(result.status, "likely_match");
});

test("foreign individual beneficial owner is directed to W-8BEN", () => {
  const result = recommendUsTaxForm(base);
  assert.equal(result.form, "Form W-8BEN");
  assert.equal(result.status, "likely_match");
});

test("foreign entity beneficial owner is directed to W-8BEN-E", () => {
  const result = recommendUsTaxForm({
    ...base,
    recipientType: "entity",
    entityTaxClassification: "beneficial_owner"
  });
  assert.equal(result.form, "Form W-8BEN-E");
});

test("intermediary is routed to W-8IMY review", () => {
  const result = recommendUsTaxForm({ ...base, intermediary: "yes" });
  assert.match(result.form, /W-8IMY/);
  assert.equal(result.status, "specialist_review");
});

test("effectively connected income is routed to W-8ECI review", () => {
  const result = recommendUsTaxForm({ ...base, effectivelyConnected: "yes" });
  assert.match(result.form, /W-8ECI/);
});

test("personal services performed in U.S. are routed to 8233 or W-4 review", () => {
  const result = recommendUsTaxForm({ ...base, servicesPerformedInUs: "yes" });
  assert.match(result.form, /8233/);
});

test("disregarded entity is not automatically assigned W-8BEN-E", () => {
  const result = recommendUsTaxForm({
    ...base,
    recipientType: "entity",
    entityTaxClassification: "disregarded"
  });
  assert.equal(result.status, "specialist_review");
  assert.doesNotMatch(result.form, /^Form W-8BEN-E$/);
});

test("missing U.S. tax status requests more information", () => {
  const result = recommendUsTaxForm({ ...base, usPerson: "unsure" });
  assert.equal(result.status, "need_more_information");
});

test("foreign government or exempt organization is flagged for W-8EXP review", () => {
  const result = recommendUsTaxForm({
    ...base,
    foreignGovernmentOrExemptOrganization: "yes"
  });
  assert.match(result.form, /W-8EXP/);
  assert.equal(result.status, "specialist_review");
});

test("individual's unknown service location is not guessed", () => {
  const result = recommendUsTaxForm({
    ...base,
    servicesPerformedInUs: "unsure"
  });
  assert.equal(result.status, "need_more_information");
});
test("unknown foreign government or exempt organization status requests more information", () => {
  const result = recommendUsTaxForm({
    ...base,
    foreignGovernmentOrExemptOrganization: "unsure"
  });
  assert.equal(result.status, "need_more_information");
  assert.equal(result.form, "Not determined");
});
