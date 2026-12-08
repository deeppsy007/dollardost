import test from "node:test";
import assert from "node:assert/strict";
import { calculateCreatorStack } from "../calculate.ts";

function makeRoute(overrides = {}) {
  return {
    providerName: "Test Provider",
    payoutCountryCode: "IN",
    payoutCurrency: "INR",
    referenceExchangeRate: 80,
    fxMarkupPercent: 0,
    processingFee: { kind: "none" },
    availability: "available",
    verificationStatus: "verified",
    ...overrides,
  };
}

function makeSource(overrides = {}) {
  return {
    id: "source-1",
    name: "Test Income",
    category: "freelance",
    amount: 100,
    currency: "USD",
    amountStage: "contract_amount",
    platformFeePercent: 0,
    platformFixedFee: 0,
    platformFixedFeeCurrency: "source",
    clientCountryCode: "US",
    paymentRoute: makeRoute(),
    ...overrides,
  };
}

function makeInput(source, overrides = {}) {
  return {
    incomeSources: [source],
    reportingCurrency: "INR",
    taxReserve: {
      enabled: false,
      percent: 0,
      base: "amount_received",
      eligibility: { status: "unknown" },
    },
    fxRatesToReporting: {
      USD_INR: {
        rate: 80,
        verificationStatus: "verified",
      },
    },
    ...overrides,
  };
}

test("net_received converts the received amount without payment deductions", () => {
  const source = makeSource({
    amountStage: "net_received",
    paymentRoute: undefined,
    receivedCurrency: "USD",
  });

  const result = calculateCreatorStack(makeInput(source));
  const row = result.sourceResults[0];

  assert.equal(row.platformFee, 0);
  assert.equal(row.fxCost, 0);
  assert.equal(row.paymentProcessingFee, 0);
  assert.equal(row.amountReceived, 100);
  assert.equal(row.receivedReportingAmount, 8000);
});

test("after_platform rejects a non-zero platform percentage", () => {
  const source = makeSource({
    amountStage: "after_platform",
    platformFeePercent: 10,
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /Test Income: platform fees must be 0 for after_platform/,
  );
});

test("after_platform rejects a non-zero platform fixed fee", () => {
  const source = makeSource({
    amountStage: "after_platform",
    platformFixedFee: 2,
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /Test Income: platform fees must be 0 for after_platform/,
  );
});

test("net_received rejects a non-zero platform percentage", () => {
  const source = makeSource({
    amountStage: "net_received",
    paymentRoute: undefined,
    platformFeePercent: 10,
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /Test Income: platform fees must be 0 for net_received/,
  );
});

test("net_received rejects a non-zero platform fixed fee", () => {
  const source = makeSource({
    amountStage: "net_received",
    paymentRoute: undefined,
    platformFixedFee: 2,
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /Test Income: platform fees must be 0 for net_received/,
  );
});

test("net_received rejects a supplied payment route", () => {
  const source = makeSource({
    amountStage: "net_received",
    platformFeePercent: 0,
    platformFixedFee: 0,
    paymentRoute: makeRoute(),
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /Test Income: paymentRoute must be omitted for net_received/,
  );
});

test("contract_amount applies the payment route", () => {
  const source = makeSource();
  const result = calculateCreatorStack(makeInput(source));
  const row = result.sourceResults[0];

  assert.equal(row.amountReceived, 8000);
  assert.equal(row.receivedReportingAmount, 8000);
  assert.equal(row.paymentRouteCostReportingAmount, 0);
});

test("same-currency payment routes skip FX conversion but retain platform and processing fees", () => {
  const source = makeSource({
    amount: 1000,
    currency: "INR",
    platformFeePercent: 10,
    paymentRoute: makeRoute({
      payoutCurrency: "INR",
      referenceExchangeRate: 80,
      fxMarkupPercent: 5,
      processingFee: {
        kind: "percentage_plus_fixed",
        percentageFee: { percent: 2, basis: "source_amount" },
        fixedFee: { amount: 10, currency: "source" },
      },
    }),
  });

  const result = calculateCreatorStack(makeInput(source));
  const row = result.sourceResults[0];

  assert.equal(row.platformFee, 100);
  assert.equal(row.fxCost, 0);
  assert.equal(row.paymentProcessingFee, 28);
  assert.equal(row.amountReceived, 872);
  assert.equal(row.receivedReportingAmount, 872);
  assert.equal(row.paymentRouteCostReportingAmount, 28);
});

test("Test E: source-currency fixed processing fee converts at provider rate with payout-basis percentage", () => {
  const source = makeSource({
    name: "Test E",
    amount: 100,
    currency: "USD",
    amountStage: "contract_amount",
    platformFeePercent: 10,
    platformFixedFee: 0,
    paymentRoute: makeRoute({
      payoutCurrency: "INR",
      referenceExchangeRate: 80,
      fxMarkupPercent: 2,
      processingFee: {
        kind: "percentage_plus_fixed",
        percentageFee: { percent: 1, basis: "payout_amount" },
        fixedFee: { amount: 1, currency: "source" },
      },
    }),
  });

  const result = calculateCreatorStack(
    makeInput(source, {
      reportingCurrency: "INR",
      fxRatesToReporting: {
        USD_INR: {
          rate: 88,
          verificationStatus: "verified",
        },
      },
    }),
  );

  const row = result.sourceResults[0];

  assert.equal(row.platformFee, 10);
  assert.equal(row.fxCost, 144);
  assert.equal(row.paymentProcessingFee, 148.96);
  assert.equal(row.amountReceived, 6907.04);
  assert.equal(row.receivedReportingAmount, 6907.04);
  assert.equal(row.paymentRouteCostReportingAmount, 292.96);
});
test("rejects a NaN income amount", () => {
  const source = makeSource({ amount: Number.NaN });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /finite number/,
  );
});

test("rejects a negative income amount", () => {
  const source = makeSource({ amount: -1 });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /cannot be negative/,
  );
});

test("rejects negative FX markup", () => {
  const source = makeSource({
    paymentRoute: makeRoute({ fxMarkupPercent: -0.01 }),
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /FX markup must be at least 0% and below 100%/,
  );
});

test("rejects FX markup of 100 percent", () => {
  const source = makeSource({
    paymentRoute: makeRoute({ fxMarkupPercent: 100 }),
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /FX markup must be at least 0% and below 100%/,
  );
});

test("rejects a missing reporting FX rate", () => {
  const source = makeSource();

  assert.throws(
    () =>
      calculateCreatorStack(
        makeInput(source, { fxRatesToReporting: {} }),
      ),
    /Missing FX rate USD_INR/,
  );
});

test("rejects a zero reporting FX rate", () => {
  const source = makeSource();

  assert.throws(
    () =>
      calculateCreatorStack(
        makeInput(source, {
          fxRatesToReporting: {
            USD_INR: {
              rate: 0,
              verificationStatus: "verified",
            },
          },
        }),
      ),
    /must be greater than zero/,
  );
});

function makeMainFixture() {
  const youtube = makeSource({
    id: "youtube",
    name: "YouTube",
    category: "youtube",
    amount: 1000,
    amountStage: "contract_amount",
    platformFeePercent: 45,
    paymentRoute: makeRoute({
      providerName: "Wise",
      referenceExchangeRate: 88.5,
      fxMarkupPercent: 0.5,
      processingFee: {
        kind: "percentage_plus_fixed",
        percentageFee: { percent: 1, basis: "source_amount" },
        fixedFee: { amount: 0, currency: "source" },
      },
    }),
  });

  const sponsorship = makeSource({
    id: "sponsorship",
    name: "Sponsorship",
    category: "sponsorship",
    amount: 2000,
    amountStage: "after_platform",
    platformFeePercent: 0,
    platformFixedFee: 0,
    paymentRoute: makeRoute({
      providerName: "PayPal",
      referenceExchangeRate: 88.5,
      fxMarkupPercent: 3.5,
      processingFee: {
        kind: "percentage_plus_fixed",
        percentageFee: { percent: 4.4, basis: "source_amount" },
        fixedFee: { amount: 0, currency: "source" },
      },
    }),
  });

  return makeInput(youtube, {
    incomeSources: [youtube, sponsorship],
    fxRatesToReporting: {
      USD_INR: {
        rate: 88.5,
        verificationStatus: "verified",
      },
    },
    taxReserve: {
      enabled: true,
      percent: 10,
      base: "amount_received",
      eligibility: { status: "confirmed" },
      verificationStatus: "verified",
    },
  });
}

test("main two-source example matches expected financial totals and top payment leak", () => {
  const result = calculateCreatorStack(makeMainFixture());

  assert.equal(result.totalEnteredIncome, 265500);
  assert.equal(result.amountBeforeTaxReserve, 211236.89);
  assert.equal(result.estimatedTaxReserve, 21123.69);
  assert.equal(result.estimatedTakeHome, 190113.20);

  const sponsorshipLeak = result.leakReport.find(
    (item) =>
      item.sourceId === "sponsorship" &&
      item.leakType === "payment_route",
  );

  assert.ok(sponsorshipLeak, "Sponsorship payment-route leak should exist");
  assert.equal(sponsorshipLeak.rank, 1);
  assert.equal(sponsorshipLeak.costReporting, 13710.42);
});

test("main example keeps YouTube platform fee separate from payment-route leaks", () => {
  const result = calculateCreatorStack(makeMainFixture());

  const youtubePlatformLeak = result.leakReport.find(
    (item) =>
      item.sourceId === "youtube" &&
      item.leakType === "platform",
  );

  const youtubePaymentLeak = result.leakReport.find(
    (item) =>
      item.sourceId === "youtube" &&
      item.leakType === "payment_route",
  );

  assert.ok(youtubePlatformLeak);
  assert.equal(youtubePlatformLeak.costReporting, 39825);
  assert.ok(youtubePaymentLeak);
  assert.equal(youtubePaymentLeak.costReporting, 727.69);
});

test("INR net_received amount of 100000 has zero fees and remains 100000", () => {
  const source = makeSource({
    amount: 100000,
    currency: "INR",
    amountStage: "net_received",
    receivedCurrency: "INR",
    paymentRoute: undefined,
  });

  const result = calculateCreatorStack(
    makeInput(source, {
      reportingCurrency: "INR",
      fxRatesToReporting: {},
    }),
  );

  const row = result.sourceResults[0];

  assert.equal(row.amountReceived, 100000);
  assert.equal(row.receivedReportingAmount, 100000);
  assert.equal(row.platformFee, 0);
  assert.equal(row.fxCost, 0);
  assert.equal(row.paymentProcessingFee, 0);
  assert.equal(result.estimatedTakeHome, 100000);
});

test("gross tax reserve base rejects mixed amount stages", () => {
  const contractSource = makeSource({
    id: "contract",
    amountStage: "contract_amount",
  });

  const receivedSource = makeSource({
    id: "received",
    amountStage: "net_received",
    paymentRoute: undefined,
  });

  assert.throws(
    () =>
      calculateCreatorStack(
        makeInput(contractSource, {
          incomeSources: [contractSource, receivedSource],
          taxReserve: {
            enabled: true,
            percent: 10,
            base: "gross",
            eligibility: { status: "confirmed" },
            verificationStatus: "verified",
          },
        }),
      ),
    /gross|contract_amount/i,
  );
});

test("payment processing fee greater than available amount throws", () => {
  const source = makeSource({
    paymentRoute: makeRoute({
      processingFee: {
        kind: "percentage_plus_fixed",
        percentageFee: { percent: 100, basis: "source_amount" },
        fixedFee: { amount: 1, currency: "source" },
      },
    }),
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /fees exceed the available/i,
  );
});

test("alternative route with a different payout country throws", () => {
  const source = makeSource({
    alternativeRoute: {
      providerName: "Alternative Provider",
      route: makeRoute({
        providerName: "Alternative Provider",
        payoutCountryCode: "US",
        payoutCurrency: "USD",
      }),
    },
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /same payout destination country/i,
  );
});

test("compliance checklist stays empty when no verified rule is supplied", () => {
  const source = makeSource();

  const result = calculateCreatorStack(
    makeInput(source, {
      complianceRules: [
        {
          id: "unverified-rule",
          label: "Unverified rule",
          why: "Test only",
          jurisdiction: "US",
          eligibilityConditions: {
            clientCountryCodes: ["US"],
          },
          verificationStatus: "unverified",
          source: "Test source",
          sourceUrl: "https://example.com",
          lastChecked: "2026-11-27",
        },
      ],
    }),
  );

  assert.deepEqual(result.complianceChecklist, []);
});

test("main two-source test", () => {
  const input = makeMainFixture();

  // Use the exact reporting FX rate from the manual calculation.
  input.fxRatesToReporting = {
    USD_INR: {
      rate: 88.5,
      verificationStatus: "verified",
    },
  };

  // PayPal remains primary; Wise is the alternative route.
  input.incomeSources[1].alternativeRoute = {
    providerName: "Wise",
    route: makeRoute({
      providerName: "Wise",
      payoutCountryCode: "IN",
      payoutCurrency: "INR",
      referenceExchangeRate: 88.5,
      fxMarkupPercent: 0.5,
      processingFee: {
        kind: "percentage_plus_fixed",
        percentageFee: { percent: 1, basis: "source_amount" },
        fixedFee: { amount: 0, currency: "source" },
      },
    }),
  };

  input.taxReserve = {
    enabled: true,
    percent: 10,
    base: "amount_received",
    eligibility: { status: "confirmed" },
    presetId: "test-verified-10-percent",
    verificationStatus: "verified",
    source: "Test fixture",
    sourceUrl: "https://example.com/test-tax-reserve",
    lastChecked: "2026-11-27",
  };

  input.complianceRules = [];

  const result = calculateCreatorStack(input);

  assert.equal(result.totalEnteredIncome, 265500);
  assert.ok(
    Math.abs(result.amountBeforeTaxReserve - 211236.89) <= 0.02,
    `Expected before-tax amount near 211236.89; received ${result.amountBeforeTaxReserve}`,
  );
  assert.equal(result.estimatedTaxReserve, 21123.69);
  assert.equal(result.estimatedTakeHome, 190113.20);

  assert.equal(result.leakReport[0].sourceId, "sponsorship");
  assert.equal(result.leakReport[0].leakType, "payment_route");
  assert.equal(result.leakReport[0].costReporting, 13710.42);

  const youtubePlatformLeak = result.leakReport.find(
    (item) =>
      item.sourceId === "youtube" &&
      item.leakType === "platform",
  );

  assert.ok(youtubePlatformLeak, "YouTube platform fee must be reported separately");
  assert.equal(youtubePlatformLeak.rank, 0);
  assert.equal(youtubePlatformLeak.costReporting, 39825);

  assert.equal(
    result.leakReport.some(
      (item) =>
        item.sourceId === "youtube" &&
        item.leakType === "payment_route" &&
        item.costReporting === 39825,
    ),
    false,
  );

  assert.deepEqual(result.complianceChecklist, []);
});

test("gross tax base with contract_amount and after_platform stages throws", () => {
  const contractSource = makeSource({
    id: "contract",
    name: "Contract income",
    amountStage: "contract_amount",
  });

  const afterPlatformSource = makeSource({
    id: "after-platform",
    name: "After-platform income",
    amountStage: "after_platform",
    platformFeePercent: 0,
    platformFixedFee: 0,
  });

  assert.throws(
    () =>
      calculateCreatorStack(
        makeInput(contractSource, {
          incomeSources: [contractSource, afterPlatformSource],
          taxReserve: {
            enabled: true,
            percent: 10,
            base: "gross",
            eligibility: { status: "confirmed" },
            presetId: "test-verified-gross",
            verificationStatus: "verified",
            source: "Test fixture",
            sourceUrl: "https://example.com/test-tax-reserve",
            lastChecked: "2026-11-27",
          },
        }),
      ),
    /gross|contract_amount/i,
  );
});

test("processing fee greater than payout throws instead of clamping", () => {
  const source = makeSource({
    paymentRoute: makeRoute({
      processingFee: {
        kind: "percentage_plus_fixed",
        percentageFee: { percent: 0, basis: "source_amount" },
        fixedFee: { amount: 8001, currency: "payout" },
      },
    }),
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /processing fees exceed the available payout|negative payout/i,
  );
});

test("alternative route with a different payout country throws", () => {
  const source = makeSource({
    paymentRoute: makeRoute({
      providerName: "Primary Provider",
      payoutCountryCode: "IN",
      payoutCurrency: "INR",
    }),
    alternativeRoute: {
      providerName: "Alternative Provider",
      route: makeRoute({
        providerName: "Alternative Provider",
        payoutCountryCode: "US",
        payoutCurrency: "USD",
      }),
    },
  });

  assert.throws(
    () => calculateCreatorStack(makeInput(source)),
    /same payout destination country/i,
  );
});

import {
  platformPresets,
  paymentRoutePresets,
  toEnginePlatformPreset,
  toEnginePaymentRoute,
} from "../presets.ts";

test("unverified platform presets accept complete user-entered fees", () => {
  for (const preset of Object.values(platformPresets)) {
    const result = toEnginePlatformPreset(preset, {
      percent: 10,
      fixedAmount: 0,
      fixedCurrency: "source",
    });

    assert.equal(result.percent, 10, preset.id);
    assert.equal(result.fixedFee, 0, preset.id);
    assert.equal(result.verificationStatus, "user_entered", preset.id);
  }
});

test("unverified payment route accepts fully user-entered rates and processing fee", () => {
  const result = toEnginePaymentRoute(
    paymentRoutePresets.paypal_india,
    80,
    1,
    { kind: "none" },
  );

  assert.equal(result.referenceExchangeRate, 80);
  assert.equal(result.fxMarkupPercent, 1);
  assert.deepEqual(result.processingFee, { kind: "none" });
  assert.equal(result.verificationStatus, "user_entered");
});

test("unverified payment route cannot supply inherited preset values", () => {
  assert.throws(
    () =>
      toEnginePaymentRoute(
        paymentRoutePresets.paypal_india,
        80,
        undefined,
        { kind: "none" },
      ),
    /verified/i,
  );
});

test("blank unverified platform draft accepts a complete user fee but cannot supply its own fee", () => {
  const blankDraft = {
    ...platformPresets.upwork,
    fee: {
      ...platformPresets.upwork.fee,
      percent: null,
      fixedAmount: null,
      fixedCurrency: null,
    },
  };

  const result = toEnginePlatformPreset(blankDraft, {
    percent: 10,
    fixedAmount: 0,
    fixedCurrency: "source",
  });

  assert.equal(result.verificationStatus, "user_entered");

  assert.throws(
    () => toEnginePlatformPreset(blankDraft),
    /verified/i,
  );
});

test("verified platform draft accepts a user-entered fee", () => {
  const draft = {
    ...platformPresets.upwork,
    verificationStatus: "verified",
  };

  const result = toEnginePlatformPreset(draft, {
    percent: 12,
    fixedAmount: 1,
    fixedCurrency: "source",
  });

  assert.equal(result.percent, 12);
  assert.equal(result.fixedFee, 1);
  assert.equal(result.fixedFeeCurrency, "source");
  assert.equal(result.verificationStatus, "user_entered");
});

test("source result keeps income identity separate from platform fee preset", () => {
  const source = makeSource({
    name: "YouTube",
    category: "youtube",
    platformFeePercent: 10,
    platformFeePreset: {
      presetId: "gumroad",
      label: "Gumroad",
      percent: 10,
      fixedFee: 0,
      fixedFeeCurrency: "source",
      verificationStatus: "user_entered",
    },
  });

  const result = calculateCreatorStack(makeInput(source));
  const row = result.sourceResults[0];

  assert.equal(row.sourceName, "YouTube");
  assert.equal(row.category, "youtube");
  assert.equal(row.platformFeePresetLabel, "Gumroad");
  assert.equal(row.platformFeePresetId, "gumroad");
  assert.equal(row.platformFeePresetVerificationStatus, "user_entered");
  assert.equal(row.platformFee, 10);
});
test("verified complete platform draft uses its published draft fee", () => {
  const draft = {
    ...platformPresets.upwork,
    verificationStatus: "verified",
    fee: {
      ...platformPresets.upwork.fee,
      percent: 10,
      fixedAmount: 2,
      fixedCurrency: "source",
    },
  };

  const result = toEnginePlatformPreset(draft);

  assert.equal(result.percent, 10);
  assert.equal(result.fixedFee, 2);
  assert.equal(result.verificationStatus, "verified");
});

test("verified platform draft rejects an invalid percentage", () => {
  const draft = {
    ...platformPresets.upwork,
    verificationStatus: "verified",
    fee: {
      ...platformPresets.upwork.fee,
      percent: 150,
      fixedAmount: 0,
      fixedCurrency: "source",
    },
  };

  assert.throws(() => toEnginePlatformPreset(draft), /percentage/i);
});

test("verified platform draft rejects a negative fixed fee", () => {
  const draft = {
    ...platformPresets.upwork,
    verificationStatus: "verified",
    fee: {
      ...platformPresets.upwork.fee,
      percent: 10,
      fixedAmount: -1,
      fixedCurrency: "source",
    },
  };

  assert.throws(() => toEnginePlatformPreset(draft), /fixed fee/i);
});

test("verified payment route accepts a user-entered processing fee", () => {
  const draft = {
    ...paymentRoutePresets.paypal_india,
    verificationStatus: "verified",
    referenceExchangeRate: 80,
    fxMarkupPercent: 1,
  };

  const userFee = {
    kind: "percentage_plus_fixed",
    percentageFee: { percent: 3, basis: "source_amount" },
    fixedFee: { amount: 0.5, currency: "source" },
  };

  const result = toEnginePaymentRoute(draft, undefined, undefined, userFee);

  assert.equal(result.referenceExchangeRate, 80);
  assert.equal(result.fxMarkupPercent, 1);
  assert.deepEqual(result.processingFee, userFee);
  assert.equal(result.verificationStatus, "user_entered");
});

test("verified PayPal draft converts its processing fee using source currency", () => {
  const draft = {
    ...paymentRoutePresets.paypal_india,
    verificationStatus: "verified",
    referenceExchangeRate: 80,
    fxMarkupPercent: 1,
  };

  const result = toEnginePaymentRoute(draft);

  assert.equal(result.processingFee.kind, "percentage_plus_fixed");
  assert.equal(result.processingFee.percentageFee.percent, 4.4);
  assert.equal(result.processingFee.percentageFee.basis, "source_amount");
  assert.equal(result.processingFee.fixedFee.amount, 0.3);
  assert.equal(result.processingFee.fixedFee.currency, "source");
  assert.equal(result.verificationStatus, "verified");
});

test("verified payment route rejects an invalid processing fee percentage", () => {
  const draft = {
    ...paymentRoutePresets.paypal_india,
    verificationStatus: "verified",
    referenceExchangeRate: 80,
    fxMarkupPercent: 1,
    processingFee: {
      ...paymentRoutePresets.paypal_india.processingFee,
      percent: 150,
    },
  };

  assert.throws(() => toEnginePaymentRoute(draft), /percentage/i);
});

test("user-entered payment route rate marks the converted route user-entered", () => {
  const draft = {
    ...paymentRoutePresets.paypal_india,
    verificationStatus: "verified",
    referenceExchangeRate: 80,
    fxMarkupPercent: 1,
  };

  const result = toEnginePaymentRoute(draft, 82);

  assert.equal(result.referenceExchangeRate, 82);
  assert.equal(result.verificationStatus, "user_entered");
});


test("business expenses reduce cash without changing existing take-home", () => {
  const result = calculateCreatorStack(
    makeInput(makeSource(), {
      businessExpenses: [
        {
          id: "expense-paid",
          description: "Software subscription",
          category: "software",
          amount: 10,
          currency: "INR",
          date: "2026-11-10",
          status: "paid",
        },
        {
          id: "expense-unpaid",
          description: "Contractor invoice",
          category: "contractor",
          amount: 20,
          currency: "INR",
          date: "2026-11-20",
          status: "unpaid",
        },
      ],
    }),
  );

  assert.equal(result.estimatedTakeHome, 8000);
  assert.equal(result.totalDeductions, 0);
  assert.equal(result.totalPaidExpensesReporting, 10);
  assert.equal(result.totalUnpaidExpensesReporting, 20);
  assert.equal(result.cashAfterPaidExpenses, 7990);
  assert.equal(result.estimatedAvailableCash, 7990);
  assert.equal(result.projectedCashAfterAllExpensesAndReserve, 7970);
  assert.equal(result.expenseResults.length, 2);
});

test("business expenses default to zero for backward-compatible inputs", () => {
  const result = calculateCreatorStack(makeInput(makeSource()));

  assert.equal(result.totalPaidExpensesReporting, 0);
  assert.equal(result.totalUnpaidExpensesReporting, 0);
  assert.equal(result.cashAfterPaidExpenses, 8000);
  assert.equal(result.estimatedAvailableCash, 8000);
  assert.equal(result.projectedCashAfterAllExpensesAndReserve, 8000);
  assert.deepEqual(result.expenseResults, []);
});

test("business expenses convert foreign currencies using reporting FX", () => {
  const result = calculateCreatorStack(
    makeInput(makeSource(), {
      businessExpenses: [
        {
          id: "expense-usd",
          description: "USD software",
          category: "software",
          amount: 5,
          currency: "USD",
          date: "2026-11-10",
          status: "paid",
        },
      ],
    }),
  );

  assert.equal(result.totalPaidExpensesReporting, 400);
  assert.equal(result.expenseResults[0].reportingAmount, 400);
  assert.equal(result.expenseResults[0].isEstimate, false);
});

test("business expenses reject a missing currency conversion rate", () => {
  const input = makeInput(makeSource(), {
    businessExpenses: [
      {
        id: "expense-eur",
        description: "EUR subscription",
        category: "software",
        amount: 10,
        currency: "EUR",
        date: "2026-11-10",
        status: "paid",
      },
    ],
  });

  assert.throws(
    () => calculateCreatorStack(input),
    /Missing FX rate|missing reporting FX rate/i,
  );
});

test("business expenses reject negative amounts", () => {
  const input = makeInput(makeSource(), {
    businessExpenses: [
      {
        id: "expense-negative",
        description: "Invalid expense",
        category: "software",
        amount: -1,
        currency: "INR",
        date: "2026-11-10",
        status: "paid",
      },
    ],
  });

  assert.throws(() => calculateCreatorStack(input), /cannot be negative/i);
});
test("business expenses reject zero amounts", () => {
  const input = makeInput(makeSource(), {
    businessExpenses: [
      {
        id: "expense-zero",
        description: "Zero-value expense",
        category: "software",
        amount: 0,
        currency: "INR",
        date: "2026-11-10",
        status: "paid",
      },
    ],
  });

  assert.throws(
    () => calculateCreatorStack(input),
    /must be greater than zero/i,
  );
});

test("business expenses reject invalid calendar dates", () => {
  const input = makeInput(makeSource(), {
    businessExpenses: [
      {
        id: "expense-date",
        description: "Invalid date",
        category: "software",
        amount: 10,
        currency: "INR",
        date: "2026-02-30",
        status: "paid",
      },
    ],
  });

  assert.throws(() => calculateCreatorStack(input), /valid calendar date/i);
});

test("business expenses reject duplicate IDs", () => {
  const input = makeInput(makeSource(), {
    businessExpenses: [
      {
        id: "duplicate",
        description: "First",
        category: "software",
        amount: 10,
        currency: "INR",
        date: "2026-11-10",
        status: "paid",
      },
      {
        id: "duplicate",
        description: "Second",
        category: "marketing",
        amount: 20,
        currency: "INR",
        date: "2026-11-11",
        status: "paid",
      },
    ],
  });

  assert.throws(() => calculateCreatorStack(input), /Duplicate business expense ID/i);
});

test("reporting period requires income cash receipt dates", () => {
  const input = makeInput(makeSource(), {
    reportingPeriod: {
      startDate: "2026-11-01",
      endDate: "2026-11-30",
    },
  });

  assert.throws(() => calculateCreatorStack(input), /cash receipt date/i);
});

test("reporting period rejects income dates outside the period", () => {
  const input = makeInput(
    makeSource({ cashDate: "2026-10-31" }),
    {
      reportingPeriod: {
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      },
    },
  );

  assert.throws(() => calculateCreatorStack(input), /must fall within the reporting period/i);
});

test("reporting period rejects expenses outside the period", () => {
  const input = makeInput(
    makeSource({ cashDate: "2026-11-15" }),
    {
      reportingPeriod: {
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      },
      businessExpenses: [
        {
          id: "outside-period",
          description: "Outside expense",
          category: "software",
          amount: 10,
          currency: "INR",
          date: "2026-12-01",
          status: "paid",
        },
      ],
    },
  );

  assert.throws(() => calculateCreatorStack(input), /must fall within the reporting period/i);
});

test("reporting period rejects start date after end date", () => {
  const input = makeInput(
    makeSource({ cashDate: "2026-11-15" }),
    {
      reportingPeriod: {
        startDate: "2026-11-30",
        endDate: "2026-11-01",
      },
    },
  );

  assert.throws(() => calculateCreatorStack(input), /must not be after/i);
});

test("reporting period rejects income dates after the period", () => {
  const input = makeInput(
    makeSource({ cashDate: "2026-12-01" }),
    {
      reportingPeriod: {
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      },
    },
  );

  assert.throws(
    () => calculateCreatorStack(input),
    /must fall within the reporting period/i,
  );
});

test("reporting period rejects expenses before the period", () => {
  const input = makeInput(
    makeSource({ cashDate: "2026-11-15" }),
    {
      reportingPeriod: {
        startDate: "2026-11-01",
        endDate: "2026-11-30",
      },
      businessExpenses: [
        {
          id: "before-period",
          description: "Earlier expense",
          category: "software",
          amount: 10,
          currency: "INR",
          date: "2026-10-31",
          status: "paid",
        },
      ],
    },
  );

  assert.throws(
    () => calculateCreatorStack(input),
    /must fall within the reporting period/i,
  );
});

test("reporting period accepts income and expenses on both boundary dates", () => {
  const input = makeInput(
    makeSource({
      amount: 1000,
      currency: "INR",
      cashDate: "2026-12-01",
    }),
    {
      reportingPeriod: {
        startDate: "2026-12-01",
        endDate: "2026-12-02",
      },
      businessExpenses: [
        {
          id: "start-boundary",
          description: "Start date expense",
          category: "software",
          amount: 100,
          currency: "INR",
          date: "2026-12-01",
          status: "paid",
        },
        {
          id: "end-boundary",
          description: "End date expense",
          category: "contractor",
          amount: 50,
          currency: "INR",
          date: "2026-12-02",
          status: "unpaid",
        },
      ],
    },
  );

  const result = calculateCreatorStack(input);

  assert.equal(result.totalEnteredIncome, 1000);
  assert.equal(result.totalPaidExpensesReporting, 100);
  assert.equal(result.totalUnpaidExpensesReporting, 50);
  assert.equal(result.cashAfterPaidExpenses, 900);
  assert.equal(result.estimatedAvailableCash, 900);
  assert.equal(result.projectedCashAfterAllExpensesAndReserve, 850);
});

test("reporting period calculates in-period cash totals with tax reserve", () => {
  const input = makeInput(
    makeSource({
      amount: 1000,
      currency: "INR",
      cashDate: "2026-12-02",
    }),
    {
      reportingPeriod: {
        startDate: "2026-12-01",
        endDate: "2026-12-02",
      },
      taxReserve: {
        enabled: true,
        percent: 10,
        base: "amount_received",
        eligibility: { status: "confirmed" },
        verificationStatus: "verified",
      },
      businessExpenses: [
        {
          id: "paid-in-period",
          description: "Paid software",
          category: "software",
          amount: 100,
          currency: "INR",
          date: "2026-12-02",
          status: "paid",
        },
        {
          id: "unpaid-in-period",
          description: "Unpaid contractor",
          category: "contractor",
          amount: 50,
          currency: "INR",
          date: "2026-12-02",
          status: "unpaid",
        },
      ],
    },
  );

  const result = calculateCreatorStack(input);

  assert.equal(result.estimatedTaxReserve, 100);
  assert.equal(result.estimatedTakeHome, 900);
  assert.equal(result.totalPaidExpensesReporting, 100);
  assert.equal(result.totalUnpaidExpensesReporting, 50);
  assert.equal(result.cashAfterPaidExpenses, 900);
  assert.equal(result.estimatedAvailableCash, 800);
  assert.equal(result.projectedCashAfterAllExpensesAndReserve, 750);
});

test("reporting period rejects invalid calendar dates", () => {
  const input = makeInput(
    makeSource({ cashDate: "2026-11-15" }),
    {
      reportingPeriod: {
        startDate: "2026-02-30",
        endDate: "2026-03-31",
      },
    },
  );

  assert.throws(
    () => calculateCreatorStack(input),
    /valid calendar date/i,
  );
});
test("business expenses reject invalid categories", () => {
  const input = makeInput(makeSource(), {
    businessExpenses: [
      {
        id: "expense-category",
        description: "Invalid category",
        category: "invalid",
        amount: 10,
        currency: "INR",
        date: "2026-11-10",
        status: "paid",
      },
    ],
  });

  assert.throws(() => calculateCreatorStack(input), /invalid category/i);
});

test("business expenses reject invalid payment status", () => {
  const input = makeInput(makeSource(), {
    businessExpenses: [
      {
        id: "expense-status",
        description: "Invalid status",
        category: "software",
        amount: 10,
        currency: "INR",
        date: "2026-11-10",
        status: "pending",
      },
    ],
  });

  assert.throws(() => calculateCreatorStack(input), /invalid payment status/i);
});

test("business expenses reject links to unknown income sources", () => {
  const input = makeInput(makeSource(), {
    businessExpenses: [
      {
        id: "expense-link",
        description: "Linked expense",
        category: "software",
        amount: 10,
        currency: "INR",
        date: "2026-11-10",
        status: "paid",
        linkedIncomeSourceId: "unknown-source",
      },
    ],
  });

  assert.throws(() => calculateCreatorStack(input), /income source that does not exist/i);
});

test("cash availability can become negative when paid expenses exceed receipts", () => {
  const result = calculateCreatorStack(
    makeInput(makeSource(), {
      businessExpenses: [
        {
          id: "large-expense",
          description: "Large expense",
          category: "equipment",
          amount: 9000,
          currency: "INR",
          date: "2026-11-10",
          status: "paid",
        },
      ],
    }),
  );

  assert.equal(result.cashAfterPaidExpenses, -1000);
  assert.equal(result.estimatedAvailableCash, -1000);
});
