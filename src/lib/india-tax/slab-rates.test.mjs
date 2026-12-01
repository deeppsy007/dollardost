import test from "node:test";
import assert from "node:assert/strict";

import { resolveIndiaTaxSlabSchedule } from "./slab-rates.ts";

const ay = {
  kind: "assessment_year",
  act: "income_tax_act_1961",
  assessmentYear: "2026-27",
  previousYear: "2025-26",
};

const ty = {
  kind: "tax_year",
  act: "income_tax_act_2025",
  taxYear: "2026-27",
  financialYear: "2026-27",
};

function taxpayer(overrides = {}) {
  return {
    entity: "individual",
    residentialStatus: "resident",
    taxRegime: "new",
    ageAtPeriodEnd: 35,
    ...overrides,
  };
}

test("resolves AY 2026-27 new-regime slabs", () => {
  const result = resolveIndiaTaxSlabSchedule(ay, taxpayer());

  assert.equal(result.status, "supported");
  assert.equal(result.schedule?.id.includes("india-ay-2026-27-new"), true);
  assert.deepEqual(
    result.schedule?.bands.map((band) => band.ratePercent),
    [0, 5, 10, 15, 20, 25, 30],
  );
  assert.deepEqual(
    result.schedule?.bands.map((band) => band.upperLimitRupees),
    [400000, 800000, 1200000, 1600000, 2000000, 2400000, null],
  );
});

test("resolves TY 2026-27 new-regime slabs independently", () => {
  const result = resolveIndiaTaxSlabSchedule(ty, taxpayer());

  assert.equal(result.status, "supported");
  assert.equal(result.schedule?.act, "income_tax_act_2025");
  assert.equal(result.schedule?.provision, "Income-tax Act, 2025, section 202(1)");
});

test("new-regime slabs do not depend on age", () => {
  const young = resolveIndiaTaxSlabSchedule(ty, taxpayer({ ageAtPeriodEnd: 20 }));
  const older = resolveIndiaTaxSlabSchedule(ty, taxpayer({ ageAtPeriodEnd: 90 }));

  assert.deepEqual(young.schedule?.bands, older.schedule?.bands);
});

test("new-regime schedule supports HUF", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ entity: "huf", ageAtPeriodEnd: undefined }),
  );

  assert.equal(result.status, "supported");
});

test("new-regime schedule supports AOP, BOI and artificial juridical person", () => {
  for (const entity of ["aop", "boi", "artificial_juridical_person"]) {
    const result = resolveIndiaTaxSlabSchedule(
      ty,
      taxpayer({ entity, ageAtPeriodEnd: undefined }),
    );

    assert.equal(result.status, "supported", entity);
  }
});

test("old-regime resident individual below 60 uses general slabs", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 59 }),
  );

  assert.equal(result.status, "supported");
  assert.equal(
    result.schedule?.taxpayerCategory,
    "general_individual_or_huf_or_aop_or_boi_or_ajp",
  );
  assert.deepEqual(
    result.schedule?.bands.map((band) => band.upperLimitRupees),
    [250000, 500000, 1000000, null],
  );
});

test("old-regime resident individual aged 60 uses senior slabs", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 60 }),
  );

  assert.equal(result.status, "supported");
  assert.equal(result.schedule?.taxpayerCategory, "resident_senior_individual");
  assert.equal(result.schedule?.bands[0].upperLimitRupees, 300000);
});

test("old-regime resident individual aged 79 still uses senior slabs", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 79 }),
  );

  assert.equal(result.status, "supported");
  assert.equal(result.schedule?.taxpayerCategory, "resident_senior_individual");
});

test("old-regime resident individual aged 80 uses super-senior slabs", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 80 }),
  );

  assert.equal(result.status, "supported");
  assert.equal(
    result.schedule?.taxpayerCategory,
    "resident_super_senior_individual",
  );
  assert.equal(result.schedule?.bands[0].upperLimitRupees, 500000);
});

test("old-regime non-resident individual uses general slabs regardless of age", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({
      taxRegime: "old",
      residentialStatus: "non_resident",
      ageAtPeriodEnd: 90,
    }),
  );

  assert.equal(result.status, "supported");
  assert.equal(
    result.schedule?.taxpayerCategory,
    "general_individual_or_huf_or_aop_or_boi_or_ajp",
  );
  assert.equal(result.schedule?.bands[0].upperLimitRupees, 250000);
});

test("old-regime RNOR individual receives resident age-based slabs", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({
      taxRegime: "old",
      residentialStatus: "resident_not_ordinarily_resident",
      ageAtPeriodEnd: 65,
    }),
  );

  assert.equal(result.status, "supported");
  assert.equal(result.schedule?.taxpayerCategory, "resident_senior_individual");
});

test("old-regime resident individual requires age information", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: undefined }),
  );

  assert.equal(result.status, "requires_information");
  assert.equal(result.code, "AGE_REQUIRED_FOR_OLD_REGIME");
});

test("old-regime HUF uses general slabs without individual age", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({
      entity: "huf",
      taxRegime: "old",
      ageAtPeriodEnd: undefined,
    }),
  );

  assert.equal(result.status, "supported");
  assert.equal(
    result.schedule?.taxpayerCategory,
    "general_individual_or_huf_or_aop_or_boi_or_ajp",
  );
});

test("old-regime AOP, BOI and AJP use general slabs", () => {
  for (const entity of ["aop", "boi", "artificial_juridical_person"]) {
    const result = resolveIndiaTaxSlabSchedule(
      ay,
      taxpayer({
        entity,
        taxRegime: "old",
        ageAtPeriodEnd: undefined,
      }),
    );

    assert.equal(result.status, "supported", entity);
  }
});

test("firm does not accidentally receive individual slabs", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ entity: "firm" }),
  );

  assert.equal(result.status, "unsupported");
  assert.equal(result.code, "ENTITY_RATE_SCHEDULE_NOT_IMPLEMENTED");
});

test("LLP does not accidentally receive individual slabs", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ entity: "llp" }),
  );

  assert.equal(result.status, "unsupported");
});

test("company does not accidentally receive individual slabs", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ entity: "company" }),
  );

  assert.equal(result.status, "unsupported");
});

test("undetermined residence requires information", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ residentialStatus: "undetermined" }),
  );

  assert.equal(result.status, "requires_information");
  assert.equal(result.code, "RESIDENTIAL_STATUS_REQUIRED");
});

test("undetermined regime requires information", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "undetermined" }),
  );

  assert.equal(result.status, "requires_information");
  assert.equal(result.code, "TAX_REGIME_REQUIRED");
});

test("invalid period is rejected", () => {
  const result = resolveIndiaTaxSlabSchedule(
    {
      kind: "assessment_year",
      act: "income_tax_act_2025",
      assessmentYear: "2026-27",
      previousYear: "2025-26",
    },
    taxpayer(),
  );

  assert.equal(result.status, "invalid_input");
});

test("invalid age is rejected", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 60.5 }),
  );

  assert.equal(result.status, "invalid_input");
});

test("schedule data is returned defensively", () => {
  const first = resolveIndiaTaxSlabSchedule(ay, taxpayer());

  assert.equal(first.status, "supported");
  first.schedule.bands[0].ratePercent = 99;

  const second = resolveIndiaTaxSlabSchedule(ay, taxpayer());

  assert.equal(second.schedule.bands[0].ratePercent, 0);
});

test("all schedules remain marked needs_review", () => {
  for (const period of [ay, ty]) {
    for (const regime of ["old", "new"]) {
      const result = resolveIndiaTaxSlabSchedule(
        period,
        taxpayer({
          taxRegime: regime,
          ageAtPeriodEnd: regime === "old" ? 35 : undefined,
        }),
      );

      assert.equal(result.schedule?.verificationStatus, "needs_review");
    }
  }
});

test("new-regime cumulative base tax values are internally consistent", () => {
  const result = resolveIndiaTaxSlabSchedule(ty, taxpayer());

  assert.equal(result.status, "supported");
  assert.deepEqual(
    result.schedule.bands.map((band) => band.baseTaxRupees),
    [0, 0, 20000, 60000, 120000, 200000, 300000],
  );
});

test("old-regime cumulative base tax values are internally consistent", () => {
  const general = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 35 }),
  );
  const senior = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 65 }),
  );
  const superSenior = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 85 }),
  );

  assert.deepEqual(
    general.schedule.bands.map((band) => band.baseTaxRupees),
    [0, 0, 12500, 112500],
  );
  assert.deepEqual(
    senior.schedule.bands.map((band) => band.baseTaxRupees),
    [0, 0, 10000, 110000],
  );
  assert.deepEqual(
    superSenior.schedule.bands.map((band) => band.baseTaxRupees),
    [0, 0, 100000],
  );
});


test("every supported schedule carries complete dated source provenance", () => {
  for (const period of [ay, ty]) {
    for (const regime of ["old", "new"]) {
      const result = resolveIndiaTaxSlabSchedule(
        period,
        taxpayer({
          taxRegime: regime,
          ageAtPeriodEnd: regime === "old" ? 35 : undefined,
        }),
      );

      assert.equal(result.status, "supported");
      const schedule = result.schedule;

      assert.ok(Array.isArray(schedule.sources));
      assert.ok(schedule.sources.length >= 1);

      for (const source of schedule.sources) {
        assert.ok(source.title.length > 0);
        assert.ok(source.authority.length > 0);
        assert.ok(source.url.startsWith("https://"));
        assert.ok(source.provision.length > 0);
        assert.match(source.checkedOn, /^\d{4}-\d{2}-\d{2}$/);
        assert.ok([
          "primary_legislation",
          "official_legislation_portal",
          "official_guidance",
        ].includes(source.sourceType));
      }

      assert.equal(
        schedule.provision,
        schedule.sources[0].provision,
      );
    }
  }
});

test("AY old-regime schedule cites enacted Finance Act 2026 Part I-A", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 35 }),
  );

  assert.equal(result.schedule.sources[0].sourceType, "primary_legislation");
  assert.match(result.schedule.sources[0].title, /Finance Act, 2026/);
  assert.match(result.schedule.sources[0].provision, /section 2\(1\)/);
  assert.match(result.schedule.sources[0].provision, /Part I-A/);
});

test("TY old-regime schedule cites enacted Finance Act 2026 Part I-B", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 35 }),
  );

  assert.equal(result.schedule.sources[0].sourceType, "primary_legislation");
  assert.match(result.schedule.sources[0].title, /Finance Act, 2026/);
  assert.match(result.schedule.sources[0].provision, /section 3\(1\)/);
  assert.match(result.schedule.sources[0].provision, /Part I-B/);
});

test("AY new-regime schedule cites the Finance Act 2025 section 115BAC amendment", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ay,
    taxpayer({ taxRegime: "new" }),
  );

  assert.ok(result.schedule.sources.length >= 2);
  assert.match(result.schedule.sources[0].provision, /section 115BAC\(1A\)\(iii\)/);
  assert.match(result.schedule.sources[0].title, /Finance Act, 2025/);
});

test("TY new-regime schedule cites the amended Income-tax Act 2025 section 202", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ taxRegime: "new" }),
  );

  assert.ok(result.schedule.sources.length >= 2);
  assert.equal(result.schedule.sources[0].sourceType, "primary_legislation");
  assert.match(result.schedule.sources[0].provision, /section 202\(1\)/);
  assert.match(result.schedule.sources[0].title, /as amended by Finance Act, 2026/);
});

test("source metadata is returned defensively", () => {
  const result = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ taxRegime: "new" }),
  );

  const originalTitle = result.schedule.sources[0].title;
  result.schedule.sources[0].title = "tampered";
  result.schedule.sources.push({
    title: "tampered",
    authority: "tampered",
    url: "https://example.invalid",
    provision: "tampered",
    sourceType: "official_guidance",
    checkedOn: "2026-11-30",
  });

  const again = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ taxRegime: "new" }),
  );

  assert.equal(again.schedule.sources[0].title, originalTitle);
  assert.equal(again.schedule.sources.length, 2);
});

test("old-regime age classification uses age reached during the period", () => {
  const senior = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 60 }),
  );
  const superSenior = resolveIndiaTaxSlabSchedule(
    ty,
    taxpayer({ taxRegime: "old", ageAtPeriodEnd: 80 }),
  );

  assert.equal(senior.schedule.taxpayerCategory, "resident_senior_individual");
  assert.equal(superSenior.schedule.taxpayerCategory, "resident_super_senior_individual");
  assert.ok(senior.schedule.notes.some((note) => note.includes("reached during")));
});