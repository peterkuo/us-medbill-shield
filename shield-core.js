'use strict';

// Pure US medical billing eligibility & letter engine (no DOM dependencies).
// Sources:
// - 2026 & 2025 HHS Poverty Guidelines (ASPE / Federal Register)
// - IRC § 501(r) & 26 CFR § 1.501(r)-1, -4, -5, -6 (120-day ECA moratorium, 240-day FAP window, AGB)
// - Federal No Surprises Act, 45 CFR § 149.410 / § 149.420 / § 149.610 / § 149.620 ($400 GFE PPDR)

const FPL_TABLES = Object.freeze({
  2026: Object.freeze({
    contiguous: Object.freeze({ label: '48 Contiguous States & D.C.', base1: 15960, increment: 5680 }),
    alaska: Object.freeze({ label: 'Alaska', base1: 19950, increment: 7100 }),
    hawaii: Object.freeze({ label: 'Hawaii', base1: 18360, increment: 6530 })
  }),
  2025: Object.freeze({
    contiguous: Object.freeze({ label: '48 Contiguous States & D.C.', base1: 15650, increment: 5500 }),
    alaska: Object.freeze({ label: 'Alaska', base1: 19550, increment: 6880 }),
    hawaii: Object.freeze({ label: 'Hawaii', base1: 17990, increment: 6320 })
  })
});

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function clampMoney(value, fallback = 0) {
  const n = Number(String(value ?? '').replace(/[$,\s]/g, ''));
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(100_000_000, Math.round(n * 100) / 100);
}

function formatMoney(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '$0';
  const hasCents = Math.abs(n - Math.round(n)) >= 0.005;
  return '$' + n.toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0
  });
}

function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

function addDaysUtc(dt, days) {
  const out = new Date(dt.getTime());
  out.setUTCDate(out.getUTCDate() + days);
  return out;
}

function formatUtcDate(dt) {
  if (!dt) return '';
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
}

function computeFpl(regionKey, householdSize, year = 2026) {
  const yearTable = FPL_TABLES[year] || FPL_TABLES[2026];
  const row = yearTable[regionKey] || yearTable.contiguous;
  const size = clampInt(householdSize, 1, 20, 1);
  const fpl100 = row.base1 + (size - 1) * row.increment;
  return {
    year: FPL_TABLES[year] ? year : 2026,
    regionKey: yearTable[regionKey] ? regionKey : 'contiguous',
    regionLabel: row.label,
    householdSize: size,
    fpl100,
    fpl200: fpl100 * 2,
    fpl300: fpl100 * 3,
    fpl400: fpl100 * 4
  };
}

function assessEligibility(input = {}, todayDate = new Date()) {
  const year = Number(input.fplYear) === 2025 ? 2025 : 2026;
  const fpl = computeFpl(input.region, input.householdSize, year);
  const income = clampMoney(input.income, 0);
  const billAmount = clampMoney(input.billAmount, 0);
  const gfeAmount = input.gfeAmount === '' || input.gfeAmount === null || input.gfeAmount === undefined
    ? null
    : clampMoney(input.gfeAmount, 0);

  const fplRatio = fpl.fpl100 > 0 ? income / fpl.fpl100 : 0;
  const fplPercent = Math.round(fplRatio * 100);

  let tier = 'audit';
  let headline = 'Above 400% FPL — Request Itemized Audit & AGB / Hardship Review';
  let summary = 'Exceeds typical nonprofit hospital income cutoffs, though catastrophic medical-debt hardship clauses, prompt-pay discounts, and No Surprises Act rules may still reduce the balance.';
  let badge = 'Audit / NSA';

  if (fplPercent <= 200) {
    tier = 'free';
    headline = 'Likely 100% Charity Care Write-Off (<= 200% FPL)';
    summary = 'Most IRC 501(r) nonprofit hospitals waive 100% of emergency and medically necessary charges at or below 200% FPL. Submit the Financial Assistance Policy (FAP) application promptly.';
    badge = 'Likely Free Care';
  } else if (fplPercent <= 300) {
    tier = 'steep';
    headline = 'Likely Steep Discount & AGB Cap (201%–300% FPL)';
    summary = 'Most 501(r) policies grant 50%–100% sliding-scale discounts in this bracket and legally cap bills at Amounts Generally Billed (AGB) rather than gross chargemaster prices.';
    badge = 'Likely Discount + AGB';
  } else if (fplPercent <= 400) {
    tier = 'partial';
    headline = 'Possible Partial Assistance / State Cap (301%–400% FPL)';
    summary = 'Many hospital systems and state charity care laws (e.g., CA, NY, WA, IL) extend partial sliding-scale discounts or AGB caps up to 350%–400% FPL.';
    badge = 'Possible Partial Aid';
  }

  const parsedStmt = parseIsoDate(input.statementDate);
  let windows = null;
  if (parsedStmt) {
    const todayUtc = new Date(Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), todayDate.getUTCDate()));
    const ecaEnd = addDaysUtc(parsedStmt, 120);
    const fapEnd = addDaysUtc(parsedStmt, 240);
    const msPerDay = 86400000;
    const ecaDaysLeft = Math.ceil((ecaEnd.getTime() - todayUtc.getTime()) / msPerDay);
    const fapDaysLeft = Math.ceil((fapEnd.getTime() - todayUtc.getTime()) / msPerDay);
    windows = {
      statementDateFormatted: formatUtcDate(parsedStmt),
      ecaEndFormatted: formatUtcDate(ecaEnd),
      fapEndFormatted: formatUtcDate(fapEnd),
      ecaDaysLeft,
      fapDaysLeft,
      ecaActive: ecaDaysLeft >= 0,
      fapActive: fapDaysLeft >= 0
    };
  }

  let gfeCheck = null;
  if (gfeAmount !== null && billAmount > 0) {
    const diff = Math.round((billAmount - gfeAmount) * 100) / 100;
    gfeCheck = {
      gfeAmount,
      billAmount,
      difference: diff,
      qualifiesPpdr: diff >= 400
    };
  }

  return {
    fpl,
    income,
    billAmount,
    gfeAmount,
    fplPercent,
    tier,
    badge,
    headline,
    summary,
    windows,
    gfeCheck
  };
}

function cleanField(val, placeholder) {
  const s = typeof val === 'string' ? val.trim() : '';
  return s || placeholder;
}

function generateLetter(state = {}, assessment = null, todayDate = new Date()) {
  const data = assessment || assessEligibility(state, todayDate);
  const letterType = ['itemized', 'charity', 'nsa'].includes(state.letterType) ? state.letterType : 'itemized';
  const nsaMode = state.nsaMode === 'gfe' ? 'gfe' : 'surprise';

  const todayStr = formatUtcDate(new Date(Date.UTC(
    todayDate.getUTCFullYear(), todayDate.getUTCMonth(), todayDate.getUTCDate()
  )));
  const hospital = cleanField(state.hospitalName, '[Hospital / Provider Billing Department]');
  const patient = cleanField(state.patientName, '[Patient Full Name]');
  const account = cleanField(state.accountNumber, '[Account / Statement Number]');
  const serviceDate = state.serviceDate ? (formatUtcDate(parseIsoDate(state.serviceDate)) || state.serviceDate) : '[Date(s) of Service]';
  const billText = data.billAmount > 0 ? formatMoney(data.billAmount) : '[Total Billed Amount]';
  const incomeText = formatMoney(data.income);
  const fplBaseText = formatMoney(data.fpl.fpl100);
  const tierSentence = data.fplPercent <= 200
    ? 'which falls at or below 200% FPL (typical benchmark for 100% free care).'
    : data.fplPercent <= 400
      ? 'which typically qualifies for sliding-scale Financial Assistance and an Amounts Generally Billed (AGB) cap.'
      : 'and I request review under your Financial Assistance Policy, including any catastrophic hardship or AGB provisions.';

  const windowLines = data.windows
    ? [
        `First Post-Discharge Statement Date: ${data.windows.statementDateFormatted}`,
        `- 120-Day ECA Moratorium Through: ${data.windows.ecaEndFormatted} (26 CFR 1.501(r)-6)`,
        `- 240-Day FAP Application Window Through: ${data.windows.fapEndFormatted} (26 CFR 1.501(r)-1)`
      ].join('\n')
    : 'Note: Under 26 CFR 1.501(r)-6, Extraordinary Collection Actions (ECAs) are prohibited for at least 120 days from the first post-discharge billing statement, and the FAP application period remains open for at least 240 days.';

  if (letterType === 'itemized') {
    return [
      `Date: ${todayStr}`,
      `To: ${hospital} — Patient Financial Services / Billing Department`,
      `Patient: ${patient}`,
      `Account / Claim #: ${account}`,
      `Date(s) of Service: ${serviceDate}`,
      `Billed Balance: ${billText}`,
      '',
      'RE: Formal Request for Itemized CPT/UB-04 Bill, Billing Hold, and IRC Section 501(r) Financial Assistance Information',
      '',
      'Dear Billing Manager,',
      '',
      'I am writing regarding the above-referenced medical bill. Before any payment arrangement or determination of responsibility, please provide the following within 30 days:',
      '',
      '1. Complete Itemized Statement: A full line-by-line itemized bill listing every charge with its corresponding CPT/HCPCS procedure code, ICD-10 diagnosis code, UB-04 revenue code, modifier, unit count, and separate facility vs. professional fee breakdown.',
      '2. IRC Section 501(r) Financial Assistance Policy (FAP): If your facility is a tax-exempt 501(c)(3) hospital, please send your plain-language FAP summary, complete Financial Assistance application, and your current Amounts Generally Billed (AGB) percentage and look-back methodology under 26 CFR 1.501(r)-5.',
      '3. Billing & Collections Hold: Please place this account on a formal billing and collections hold while the itemized bill is verified and Financial Assistance eligibility is evaluated.',
      '',
      windowLines,
      '',
      'Please send all requested records in writing to the mailing or portal address on file, and confirm receipt of this hold request.',
      '',
      'Sincerely,',
      '',
      patient
    ].join('\n');
  }

  if (letterType === 'charity') {
    return [
      `Date: ${todayStr}`,
      `To: ${hospital} — Financial Assistance / Charity Care Department`,
      `Patient: ${patient}`,
      `Account / Claim #: ${account}`,
      `Date(s) of Service: ${serviceDate}`,
      `Billed Balance: ${billText}`,
      '',
      'RE: Application & Request for IRC Section 501(r) Financial Assistance (Charity Care) and AGB Cap',
      '',
      'Dear Financial Assistance Team,',
      '',
      'I am formally requesting Financial Assistance (Charity Care) for the above-referenced hospital balance pursuant to Internal Revenue Code Section 501(r) and 26 CFR 1.501(r)-4 through 1.501(r)-6.',
      '',
      `Based on the ${data.fpl.year} HHS Federal Poverty Guidelines (${data.fpl.regionLabel}):`,
      `- Household Size: ${data.fpl.householdSize}`,
      `- Annual Gross Household Income: ${incomeText}`,
      `- 100% Federal Poverty Level Baseline: ${fplBaseText}`,
      `- Calculated Income Level: ${data.fplPercent}% FPL, ${tierSentence}`,
      '',
      'Specifically, I request that you:',
      '1. Review this account for a full charity care write-off or sliding-scale discount under your Financial Assistance Policy.',
      '2. Ensure that any remaining patient responsibility does not exceed Amounts Generally Billed (AGB) under 26 CFR 1.501(r)-5 (not gross chargemaster rates).',
      '3. Suspend and, if applicable, reverse any Extraordinary Collection Actions (ECAs), credit reporting, or third-party collection referrals while this application is processed under 26 CFR 1.501(r)-6.',
      '',
      windowLines,
      '',
      'Enclosed / Attached Supporting Documentation (check as included):',
      '[ ] Completed hospital Financial Assistance application form',
      '[ ] Most recent federal tax return (Form 1040) or recent pay stubs / income statement',
      '',
      'Please provide written confirmation of receipt and your written eligibility determination.',
      '',
      'Sincerely,',
      '',
      patient
    ].join('\n');
  }

  // No Surprises Act (NSA) Dispute Letter
  if (nsaMode === 'gfe') {
    const gfeText = data.gfeAmount !== null ? formatMoney(data.gfeAmount) : '[Good Faith Estimate Amount]';
    const diffText = data.gfeCheck ? formatMoney(Math.max(0, data.gfeCheck.difference)) : '[Overcharge Difference >= $400]';
    return [
      `Date: ${todayStr}`,
      `To: ${hospital} — Billing Compliance & Patient Disputes`,
      `Patient: ${patient}`,
      `Account / Claim #: ${account}`,
      `Date(s) of Service: ${serviceDate}`,
      `Good Faith Estimate (GFE): ${gfeText}`,
      `Final Billed Amount: ${billText}`,
      `Difference Over Estimate: ${diffText}`,
      '',
      'RE: No Surprises Act Dispute — Final Bill Exceeds Good Faith Estimate by $400 or More (45 CFR 149.610 / 149.620)',
      '',
      'Dear Billing Compliance Officer,',
      '',
      `I received care as an uninsured or self-pay patient and was provided (or entitled to) a written Good Faith Estimate (GFE) of ${gfeText}. The final bill of ${billText} exceeds the Good Faith Estimate by ${diffText}, which meets or exceeds the federal $400 dispute threshold under the No Surprises Act (45 CFR 149.620).`,
      '',
      'Please treat this letter as a formal request to:',
      '1. Adjust the billed balance down to the Good Faith Estimate amount, OR provide written documentation of unforeseen medically necessary items/services that could not reasonably have been expected when the estimate was issued.',
      '2. Suspend all billing due dates, late fees, interest, and collection referrals immediately. Under federal Patient-Provider Dispute Resolution (PPDR) rules, providers are prohibited from moving disputed bills to collections or assessing late fees while a timely dispute is pending.',
      '',
      'Note: Uninsured/self-pay patients have 120 calendar days from the initial bill date to initiate federal Patient-Provider Dispute Resolution (PPDR) with CMS if this matter is not resolved directly.',
      '',
      'Please respond in writing within 15 business days.',
      '',
      'Sincerely,',
      '',
      patient
    ].join('\n');
  }

  return [
    `Date: ${todayStr}`,
    `To: ${hospital} — Billing Compliance & Patient Disputes`,
    `Patient: ${patient}`,
    `Account / Claim #: ${account}`,
    `Date(s) of Service: ${serviceDate}`,
    `Billed Balance: ${billText}`,
    '',
    'RE: Formal Dispute of Prohibited Out-of-Network Balance Bill Under the Federal No Surprises Act (45 CFR 149.410 / 149.420)',
    '',
    'Dear Billing Compliance Officer,',
    '',
    'I am formally disputing the above-referenced bill under the federal No Surprises Act (Public Law 116-260; 45 CFR 149.410 and 149.420).',
    '',
    'The care billed falls under federal surprise-billing protections because it involved:',
    '[ ] Emergency services (including post-stabilization care), OR',
    '[ ] Non-emergency services delivered by an out-of-network provider at an in-network hospital or ambulatory surgical center without valid, timely written notice and voluntary consent.',
    '',
    'Under the No Surprises Act, I cannot be balance-billed for out-of-network charges beyond my health plan’s standard in-network cost-sharing (copayment, coinsurance, or deductible). Please:',
    '1. Immediately re-process or withdraw any balance-billing portion exceeding my in-network cost-sharing amount.',
    '2. Place this account on an administrative hold and refrain from collections or credit reporting during review.',
    '3. Provide a corrected statement showing only verified in-network cost-sharing or confirm submission to the federal Independent Dispute Resolution (IDR) process with my insurer.',
    '',
    'If this balance bill is not corrected, I intend to file a complaint with the CMS No Surprises Help Desk (1-800-985-3059) and relevant state regulators.',
    '',
    'Sincerely,',
    '',
    patient
  ].join('\n');
}

const ShieldCore = {
  FPL_TABLES,
  computeFpl,
  assessEligibility,
  generateLetter,
  formatMoney
};

if (typeof module !== 'undefined') module.exports = ShieldCore;
if (typeof window !== 'undefined') window.ShieldCore = ShieldCore;
