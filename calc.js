/* Auto-generated single-engine calc.js by webapp-kit/tools/compile-calc.mjs (v1.2).
 * Source of truth: tools/calculator-kit/descriptor.json -> calc-descriptor.js + calc-kit.js.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.usMedbillShieldCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, (root) => {
  'use strict';

  const CK = (typeof module === 'object' && module.exports)
    ? require('./calc-kit.js')
    : root.CalculatorKit;
  const DESC = (typeof module === 'object' && module.exports)
    ? require('./calc-descriptor.js')
    : root.CalculatorDescriptor;

  if (!CK || !DESC) {
    throw new Error('us-medbill-shield: calc-kit.js and calc-descriptor.js must be loaded before calc.js');
  }

  const engine = CK.createCalculatorEngine(DESC);

  const LAW_META = Object.freeze({
    ruleSetId: "us-medbill-shield-2026",
    region: "US",
    taxYear: 2026,
    effectiveFrom: "2022-01-01",
    effectiveTo: "2026-12-31",
    reviewDue: "2027-01-15",
    authority: "Centers for Medicare & Medicaid Services (CMS), HHS ASPE, & IRS",
    officialUrl: "https://www.cms.gov/medical-bill-rights/help/dispute-a-bill",
    currency: "USD",
    timeZone: "America/New_York"
  });

  const STORAGE_KEYS = Object.freeze({
    stateV2: 'us-medbill-shield-state-v2',
    mirrorV2: 'us-medbill-shield-mirror-v2',
    optIn: 'us-medbill-shield-optin-v2',
    optInGen: 'us-medbill-shield-optingen-v2',
    lang: 'us-medbill-shield-lang-v1'
  });

  const DEFAULTS = Object.freeze({
  "gfeAmountUsd": "1000.00",
  "actualBillUsd": "1500.00",
  "daysSinceOriginalBill": "30",
  "billingScenario": "self_pay_gfe",
  "usRegion": "contiguous",
  "householdSize": "1",
  "annualIncomeUsd": "28000.00"
});

  const PRESETS = Object.freeze({
  "ppdrEligible": {
    "gfeAmountUsd": "1000.00",
    "actualBillUsd": "1500.00",
    "daysSinceOriginalBill": "30",
    "billingScenario": "self_pay_gfe",
    "usRegion": "contiguous",
    "householdSize": "1",
    "annualIncomeUsd": "28000.00"
  },
  "day120Cliff": {
    "gfeAmountUsd": "1000.00",
    "actualBillUsd": "2000.00",
    "daysSinceOriginalBill": "120",
    "billingScenario": "self_pay_gfe",
    "usRegion": "contiguous",
    "householdSize": "3",
    "annualIncomeUsd": "46000.00"
  },
  "day121Expired": {
    "gfeAmountUsd": "1000.00",
    "actualBillUsd": "2000.00",
    "daysSinceOriginalBill": "121",
    "billingScenario": "self_pay_gfe",
    "usRegion": "contiguous",
    "householdSize": "2",
    "annualIncomeUsd": "55000.00"
  },
  "oonEmergency": {
    "gfeAmountUsd": "0.00",
    "actualBillUsd": "6420.00",
    "daysSinceOriginalBill": "14",
    "billingScenario": "oon_emergency",
    "usRegion": "contiguous",
    "householdSize": "3",
    "annualIncomeUsd": "46000.00"
  }
});

  const DEFAULT_EVAL_DATE = '2026-06-01';

  function createDefaultRuntimeState() {
    return { ...DEFAULTS };
  }

  function normalizeOutputVal(v) {
    if (typeof v === 'bigint') {
      const n = Number(v);
      return Number.isSafeInteger(n) ? n : v.toString();
    }
    return v;
  }

  function evaluate(input, options) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return { ok: false, reason: 'invalid-input', errorField: null, errors: [] };
    }
    const evalDate = (options && Object.prototype.hasOwnProperty.call(options, 'evaluationDate') && options.evaluationDate !== undefined)
      ? options.evaluationDate
      : DEFAULT_EVAL_DATE;

    const res = engine.evaluate(input, { evaluationDate: evalDate });
    if (!res || !res.actionsAllowed) {
      const firstErr = Array.isArray(res?.errors) && res.errors.length ? res.errors[0] : null;
      return {
        ok: false,
        reason: res?.reason || firstErr?.code || 'validation-error',
        errorField: res?.errorField || firstErr?.field || (res?.reason === 'invalid-evaluation-date' ? 'evaluationDate' : null),
        errors: res?.errors || []
      };
    }

    const out = {
      ok: true,
      ruleSetId: res.snapshot.ruleSetId,
      evaluationDate: res.snapshot.evaluationDate
    };
    for (const [k, v] of Object.entries(res.snapshot.outputs || {})) {
      out[k] = normalizeOutputVal(v);
    }
    return out;
  }

  function evaluateRuntimeWithDrafts(state, drafts, options) {
    const merged = { ...(state || DEFAULTS), ...(drafts || {}) };
    return evaluate(merged, options);
  }

  function isValidStateV2(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    for (const k of Object.keys(DEFAULTS)) {
      if (!Object.prototype.hasOwnProperty.call(raw, k)) return false;
      if (typeof raw[k] !== 'string' && typeof raw[k] !== 'number') return false;
    }
    return evaluate(raw).ok === true;
  }

  return Object.freeze({
    LAW_META,
    STORAGE_KEYS,
    DEFAULTS,
    PRESETS,
    DEFAULT_EVAL_DATE,
    createDefaultRuntimeState,
    isValidStateV2,
    compute: evaluate,
    computeUsMedbillShield: evaluate,
    evaluateRuntimeWithDrafts
  });
});
