import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCalculatorEngine } from './calculator-kit/runtime/engine.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

const calc = require(path.join(root, 'calc.js'));
const shell = require(path.join(root, 'calc-shell.js'));
const descriptor = require(path.join(root, 'calc-descriptor.js'));
const descriptorJson = JSON.parse(read('tools/calculator-kit/descriptor.json'));
const oracles = JSON.parse(read('tools/oracles/index.json'));
const { messages } = require(path.join(root, 'locales.js'));

const BASE_DEFAULTS = Object.fromEntries(descriptor.inputs.map(f => [f.id, String(f.default)]));

test('R219 test scope is versioned, linked and confirmed', () => {
  const profile = JSON.parse(read('tools/test-profile.json'));
  assert.equal(profile.status, 'confirmed');
  assert.equal(profile.checkedVersion, 'v004');
  assert.ok(Array.isArray(profile.tasks) && profile.tasks.length >= 1);
  assert.match(read('docs/HANDOFF.md'), /test-profile\.json/);
  validateDirectoryNames(JSON.parse(read('tools/directory-names.json')));
});

test('HTML invariants, zero inline styles, mobile first-screen 3 metrics, manual copy box, and SHA-256 CSP offline bundle', () => {
  const html = read('index.html');
  assert.match(html, /<html\b[^>]*\blang="en"[^>]*\bdata-region="US"/);
  assert.doesNotMatch(html, /\sstyle="/);
  assert.match(html, /<dialog\b[^>]*\bid="aboutDialog"[^>]*\baria-labelledby="aboutTitle"/);
  assert.match(html, /id="msExcessVal"/);
  assert.match(html, /id="msPpdrVal"/);
  assert.match(html, /id="msFplVal"/);
  assert.match(html, /id="manualCopyBox"/);
  const offline = read('offline.html');
  assert.match(offline, /Content-Security-Policy/);
  assert.match(offline, /sha256-/);
  assert.doesNotMatch(offline, /unsafe-inline/i);
  assert.deepStrictEqual(descriptor, descriptorJson);
});

test('Trilingual en + es + zh-TW dictionary completeness (including update & recovery keys)', () => {
  const enKeys = Object.keys(messages.en).sort();
  const esKeys = Object.keys(messages.es).sort();
  const zhKeys = Object.keys(messages['zh-TW']).sort();
  assert.deepStrictEqual(esKeys, enKeys);
  assert.deepStrictEqual(zhKeys, enKeys);
  const html = read('index.html');
  for (const [, field] of html.matchAll(/data-text="([^"]+)"/g)) {
    assert.ok(messages.en[field], `Missing en.${field}`);
    assert.ok(messages.es[field], `Missing es.${field}`);
    assert.ok(messages['zh-TW'][field], `Missing zh-TW.${field}`);
  }
  for (const k of ['checking', 'latest', 'updated', 'updateFailed', 'conflictNotice', 'corruptNotice', 'clearFailedNotice', 'clearCorruptOnly', 'manualCopyLabel']) {
    assert.ok(messages.en[k] && messages.es[k] && messages['zh-TW'][k], `missing key ${k}`);
  }
});

test('T2-MEDIUM statutory regression guards: $400 GFE cliff, 120-day PPDR cutoff, $25 admin fee, & OON balance-billing ban', () => {
  const below400 = calc.computeUsMedbillShield({ ...BASE_DEFAULTS, gfeAmountUsd: '1000.00', actualBillUsd: '1399.99', daysSinceOriginalBill: '30' }, { evaluationDate: '2026-06-01' });
  assert.equal(below400.ok, true);
  assert.equal(below400.meets400Threshold, false);
  assert.equal(below400.ppdrEligible, false);

  const exact400 = calc.computeUsMedbillShield({ ...BASE_DEFAULTS, gfeAmountUsd: '1000.00', actualBillUsd: '1400.00', daysSinceOriginalBill: '30' }, { evaluationDate: '2026-06-01' });
  assert.equal(exact400.ok, true);
  assert.equal(exact400.meets400Threshold, true);
  assert.equal(exact400.ppdrEligible, true);
  assert.equal(exact400.ppdrAdminFeeUsd, 2500);
  assert.equal(exact400.ppdrUpfrontFeeDueUsd, 2500);

  const day120 = calc.computeUsMedbillShield({ ...BASE_DEFAULTS, gfeAmountUsd: '1000.00', actualBillUsd: '2000.00', daysSinceOriginalBill: '120' }, { evaluationDate: '2026-06-01' });
  assert.equal(day120.ok, true);
  assert.equal(day120.within120Days, true);
  assert.equal(day120.ppdrEligible, true);
  assert.equal(day120.ppdrDaysRemaining, 0);

  const day121 = calc.computeUsMedbillShield({ ...BASE_DEFAULTS, gfeAmountUsd: '1000.00', actualBillUsd: '2000.00', daysSinceOriginalBill: '121' }, { evaluationDate: '2026-06-01' });
  assert.equal(day121.ok, true);
  assert.equal(day121.meets400Threshold, true);
  assert.equal(day121.within120Days, false);
  assert.equal(day121.ppdrEligible, false);
  assert.equal(day121.ppdrAdminFeeUsd, 2500);
  assert.equal(day121.ppdrUpfrontFeeDueUsd, 0);

  const oon = calc.computeUsMedbillShield({ ...BASE_DEFAULTS, billingScenario: 'oon_emergency', actualBillUsd: '8500.00' }, { evaluationDate: '2026-06-01' });
  assert.equal(oon.ok, true);
  assert.equal(oon.balanceBillProtected, true);
  assert.equal(oon.ppdrEligible, false);
});

test('All 34 independent-hand-calculation Oracles match BOTH computeUsMedbillShield AND native descriptor engine', () => {
  const engine = createCalculatorEngine(descriptor);
  assert.ok(oracles.cases.length >= 34);
  for (const c of oracles.cases) {
    assert.equal(c.origin, 'independent-hand-calculation');
    const opt = { evaluationDate: c.evaluationDate };
    const a = calc.computeUsMedbillShield(c.input, opt);
    assert.equal(a.ok, true, `calc.js failed on ${c.id}: ${a.reason}`);
    const bRes = engine.evaluate(c.input, opt);
    assert.ok(bRes && bRes.snapshot && bRes.snapshot.outputs, `descriptor engine failed on ${c.id}`);
    const b = bRes.snapshot.outputs;
    for (const [k, exp] of Object.entries(c.expected)) {
      if (typeof exp === 'number') {
        assert.strictEqual(typeof a[k], 'number', `calc.js type mismatch ${c.id}.${k} (got ${typeof a[k]})`);
        assert.strictEqual(a[k], exp, `calc.js mismatch ${c.id}.${k}`);
        assert.strictEqual(Number(b[k]), exp, `descriptor mismatch ${c.id}.${k}`);
      } else {
        assert.strictEqual(a[k], exp, `calc.js mismatch ${c.id}.${k}`);
        assert.strictEqual(b[k], exp, `descriptor mismatch ${c.id}.${k}`);
      }
    }
  }
});

test('Dual-layer input validation rejects malformed dates, out-of-window dates, grouped/3-decimal USD, invalid days/household, and invalid enums', () => {
  const engine = createCalculatorEngine(descriptor);

  const badCases = [
    [{ ...BASE_DEFAULTS, gfeAmountUsd: '-1.00' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, gfeAmountUsd: '1,000.00' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, gfeAmountUsd: '1000.123' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, actualBillUsd: '-1.00' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, actualBillUsd: '10000000.01' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, actualBillUsd: '1,500.00' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, daysSinceOriginalBill: '-1' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, daysSinceOriginalBill: '3651' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, daysSinceOriginalBill: '30.5' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, billingScenario: 'dental' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, usRegion: 'puerto_rico' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, householdSize: '0' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, householdSize: '21' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, annualIncomeUsd: '-1.00' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS, annualIncomeUsd: '28,000.00' }, '2026-06-01'],
    [{ ...BASE_DEFAULTS }, '2026-02-30'],
    [{ ...BASE_DEFAULTS }, '2021-12-31'],
    [{ ...BASE_DEFAULTS }, '2027-01-01']
  ];

  for (const [inp, dt] of badCases) {
    assert.equal(calc.computeUsMedbillShield(inp, { evaluationDate: dt }).ok, false, `calc.js should reject ${JSON.stringify(inp)} @ ${dt}`);
    assert.equal(engine.evaluate(inp, { evaluationDate: dt }).actionsAllowed, false, `native engine should reject ${JSON.stringify(inp)} @ ${dt}`);
  }
});

test('Shell CSV formula-injection guard, clean share URL, and V2 storage opt-in/clear invariants', () => {
  assert.equal(shell.escapeCsvCell('=1+1'), `"'=1+1"`);
  assert.equal(shell.escapeCsvCell('+SUM(A1)'), `"'+SUM(A1)"`);
  assert.equal(shell.getCleanShareUrl('us-medbill-shield', { protocol: 'file:', origin: 'null', pathname: '/x' }), 'https://peterkuo.github.io/us-medbill-shield/');
  assert.equal(shell.getCleanShareUrl('us-medbill-shield', { protocol: 'https:', origin: 'https://example.test', pathname: '/us-medbill-shield/' }), 'https://example.test/us-medbill-shield/');
  assert.equal(calc.isValidStateV2(null), false);
  assert.equal(calc.isValidStateV2({ ...BASE_DEFAULTS, billingScenario: 'invalid' }), false);
  assert.equal(calc.isValidStateV2(BASE_DEFAULTS), true);
  assert.equal(Object.keys(calc.PRESETS).length, 4);
  for (const [k, p] of Object.entries(calc.PRESETS)) {
    assert.equal(calc.computeUsMedbillShield(p).ok, true, `Preset ${k} must evaluate cleanly`);
  }
});
