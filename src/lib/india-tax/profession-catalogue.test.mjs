import test from "node:test";
import assert from "node:assert/strict";

import {
  classifySpecifiedProfession,
} from "./profession-catalogue.ts";

const oldPeriod = {
  kind: "assessment_year",
  act: "income_tax_act_1961",
  assessmentYear: "2026-27",
  previousYear: "2025-26",
};

const newPeriod = {
  kind: "tax_year",
  act: "income_tax_act_2025",
  taxYear: "2026-27",
  financialYear: "2026-27",
};

test("recognises legal profession under the old Act core list", () => {
  const result = classifySpecifiedProfession(oldPeriod, "legal");

  assert.equal(result.status, "listed_in_statute");
  assert.equal(result.specifiedProfessionAnswer, "yes");
  assert.match(result.provision, /44AA\(1\)/);
});

test("recognises accountancy under the old Act core list", () => {
  const result = classifySpecifiedProfession(oldPeriod, "accountancy");

  assert.equal(result.status, "listed_in_statute");
});

test("does not automatically include information technology in the old Act core list", () => {
  const result = classifySpecifiedProfession(
    oldPeriod,
    "information_technology"
  );

  assert.equal(
    result.status,
    "not_in_core_list_requires_notification_check"
  );
  assert.equal(result.specifiedProfessionAnswer, "unknown");
});

test("recognises information technology under the new Act", () => {
  const result = classifySpecifiedProfession(
    newPeriod,
    "information_technology"
  );

  assert.equal(result.status, "listed_in_statute");
  assert.equal(result.specifiedProfessionAnswer, "yes");
  assert.equal(result.provision, "Section 62(4)");
});

test("recognises company secretary under the new Act", () => {
  const result = classifySpecifiedProfession(
    newPeriod,
    "company_secretary"
  );

  assert.equal(result.status, "listed_in_statute");
});

test("does not automatically carry company secretary into the old Act core list", () => {
  const result = classifySpecifiedProfession(
    oldPeriod,
    "company_secretary"
  );

  assert.equal(
    result.status,
    "not_in_core_list_requires_notification_check"
  );
  assert.equal(result.specifiedProfessionAnswer, "unknown");
});

test("keeps creators out of automatic specified-profession classification", () => {
  for (const period of [oldPeriod, newPeriod]) {
    const result = classifySpecifiedProfession(period, "creator");

    assert.equal(
      result.status,
      "not_in_core_list_requires_notification_check"
    );
    assert.equal(result.specifiedProfessionAnswer, "unknown");
  }
});

test("requires notification verification for other notified professions", () => {
  const result = classifySpecifiedProfession(
    newPeriod,
    "other_notified_profession"
  );

  assert.equal(result.status, "requires_review");
  assert.equal(result.specifiedProfessionAnswer, "unknown");
});

test("requires review for an invalid tax period", () => {
  const result = classifySpecifiedProfession(
    { ...oldPeriod, previousYear: "2024-25" },
    "legal"
  );

  assert.equal(result.status, "requires_review");
  assert.equal(result.specifiedProfessionAnswer, "unknown");
});

test("requires review for an unsupported profession identifier", () => {
  const result = classifySpecifiedProfession(
    newPeriod,
    "made_up_profession"
  );

  assert.equal(result.status, "requires_review");
  assert.equal(result.professionId, "invalid");
});

test("does not claim a definitive negative for a profession outside the core list", () => {
  const result = classifySpecifiedProfession(newPeriod, "film_artist");

  assert.equal(
    result.status,
    "not_in_core_list_requires_notification_check"
  );
  assert.equal(result.specifiedProfessionAnswer, "unknown");
});
