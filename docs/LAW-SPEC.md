# LAW-SPEC: US Federal No Surprises Act — Good Faith Estimate & PPDR Dispute (`us-medbill-shield`)

## 1. Metadata & Effective Window
- **App Slug**: `us-medbill-shield`
- **Jurisdiction**: United States (US — Centers for Medicare & Medicaid Services / CMS & HHS / IRS)
- **Statute / Scheme**: No Surprises Act (Consolidated Appropriations Act 2021; 45 CFR §149.410, §149.420, §149.610, §149.620) — Good Faith Estimate (GFE) $400 Patient-Provider Dispute Resolution (PPDR) Threshold, 120-Day Window, & $25 Admin Fee; plus ACA IRC §501(r) / 26 CFR §1.501(r) Nonprofit Hospital Charity Care (2026 HHS Poverty Guidelines, 120-Day ECA Moratorium, 240-Day FAP Window)
- **Active Law Window**: `2022-01-01` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: USD ($); exact integer cents with `HALF_UP` rounding (`r2`).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Centers for Medicare & Medicaid Services (CMS) | No Surprises Act — Good Faith Estimates & Patient-Provider Dispute Resolution ($400 Threshold, 120 Calendar Days, $25 Fee) | https://www.cms.gov/medical-bill-rights/help/dispute-a-bill |
| S2 | Centers for Medicare & Medicaid Services (CMS) | Understand Your Rights Against Surprise Medical Bills (Emergency & Out-of-Network Protections, 45 CFR §149) | https://www.cms.gov/medical-bill-rights |
| S3 | U.S. Department of Health and Human Services (ASPE) | 2026 HHS Federal Poverty Guidelines (48 Contiguous States & D.C., Alaska, Hawaii) | https://aspe.hhs.gov/topics/poverty-economic-mobility/poverty-guidelines |
| S4 | Internal Revenue Service (IRS) | Financial Assistance Policy & Emergency Medical Care Policy — Section 501(r)(4)–(6) (120-Day ECA / 240-Day FAP) | https://www.irs.gov/charities-non-profits/financial-assistance-policy-and-emergency-medical-care-policy-section-501r4 |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `gfeAmountUsd` | money (USD) | `0.00..10000000.00` | `1000.00` | Expected charges listed on provider's written Good Faith Estimate (uninsured/self-pay). Ungrouped, `<= 2` decimal places. |
| `actualBillUsd` | money (USD) | `0.00..10000000.00` | `1500.00` | Final billed amount from that same provider or facility. Ungrouped, `<= 2` decimal places. |
| `daysSinceOriginalBill` | integer | `0..3650` | `30` | Calendar days elapsed since original bill date (`<= 120` required for PPDR and 501(r) ECA moratorium; `<= 240` for 501(r) FAP). |
| `billingScenario` | enum | `self_pay_gfe`, `oon_emergency`, `oon_in_network_facility` | `self_pay_gfe` | Federal No Surprises Act protection pathway (self-pay GFE PPDR vs. insured OON emergency / in-network facility balance-billing ban). |
| `usRegion` | enum | `contiguous`, `alaska`, `hawaii` | `contiguous` | 2026 HHS Federal Poverty Guidelines region for ACA §501(r) Charity Care check. |
| `householdSize` | integer | `1..20` | `1` | Household size for 2026 HHS FPL calculation. |
| `annualIncomeUsd` | money (USD) | `0.00..10000000.00` | `28000.00` | Annual gross household income in USD for 2026 HHS FPL ratio. |

### 3.2 Core Statutory Constants (No Surprises Act / CMS & 2026 HHS / IRS, S1–S4)
1. **PPDR Eligibility Threshold (S1)**: `actualBillUsd - gfeAmountUsd >= $400.00` (`>= 40000` cents, evaluated per provider/facility for uninsured/self-pay patients).
2. **Dispute Filing Window (S1)**: **`120 calendar days`** from original bill date (`daysSinceOriginalBill <= 120`).
3. **PPDR Administrative Fee (S1)**: **`$25.00`** (`2500` cents; non-refundable CMS initiation fee, credited back to the patient's bill if the patient prevails in PPDR).
4. **Insured OON Balance-Billing Ban (S2)**: Emergency services (`45 CFR §149.410`) and non-emergency OON providers at in-network facilities without valid notice/consent (`45 CFR §149.420`) cannot balance-bill insured patients beyond in-network cost-sharing (resolved via insurer IDR rather than patient PPDR).
5. **2026 HHS FPL & ACA §501(r) (S3, S4)**:
   - Contiguous 48 States & D.C.: `$15,960` for 1 person + `$5,680` per additional person.
   - Alaska: `$19,950` for 1 person + `$7,100` per additional person.
   - Hawaii: `$18,360` for 1 person + `$6,530` per additional person.
   - Charity Care benchmarks: Tier 1 `<= 200% FPL`, Tier 2 `<= 300% FPL`, Tier 3 `<= 400% FPL`, Tier 4 `> 400% FPL`.
   - Statutory windows: `120-day` ECA moratorium (`26 CFR §1.501(r)-6`) and `240-day` FAP application period (`26 CFR §1.501(r)-1`).

### 3.3 Exact Calculation Algorithm
```text
excessOverGfeUsd = round2(actualBillUsd - gfeAmountUsd)
disputableOverchargeUsd = max(0, excessOverGfeUsd)
meets400Threshold = (excessOverGfeUsd >= 400.00)
within120Days = (daysSinceOriginalBill <= 120)
isSelfPayGfe = (billingScenario == 'self_pay_gfe')
balanceBillProtected = not isSelfPayGfe
ppdrEligible = isSelfPayGfe and meets400Threshold and within120Days
ppdrDaysRemaining = max(0, 120 - daysSinceOriginalBill)
ppdrAdminFeeUsd = 25.00
ppdrUpfrontFeeDueUsd = 25.00 if ppdrEligible else 0.00
potentialPpdrSavingsUsd = disputableOverchargeUsd if ppdrEligible else 0.00

fpl100Usd = regionBase + (householdSize - 1) * regionIncrement
fpl200Usd = 2 * fpl100Usd; fpl300Usd = 3 * fpl100Usd; fpl400Usd = 4 * fpl100Usd
fplBps = roundHalfUp(annualIncomeUsd * 10000 / fpl100Usd)
charityTierCode = 1 if income <= fpl200 else (2 if income <= fpl300 else (3 if income <= fpl400 else 4))
ecaMoratoriumActive = (daysSinceOriginalBill <= 120)
fapWindowActive = (daysSinceOriginalBill <= 240)
fapDaysRemaining = max(0, 240 - daysSinceOriginalBill)
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (GFE $1,000, Bill $1,400 exact +$400, Day 30 -> PPDR eligible = true)**: `gfeAmountUsd=1000, actualBillUsd=1400, daysSinceOriginalBill=30, excessOverGfeUsd=400, ppdrEligible=true` (S1).
2. **Case 2 (GFE $1,000, Bill $1,399 = +$399 < $400 -> PPDR eligible = false)**: `gfeAmountUsd=1000, actualBillUsd=1399, daysSinceOriginalBill=30, ppdrEligible=false` (S1).
3. **Case 3 (GFE $1,000, Bill $2,000, Day 121 > 120-day limit -> PPDR eligible = false)**: `gfeAmountUsd=1000, actualBillUsd=2000, daysSinceOriginalBill=121, ppdrEligible=false` (S1).
4. **Case 4 (GFE $1,000, Bill $2,000, Day 120 exact -> PPDR eligible = true)**: `gfeAmountUsd=1000, actualBillUsd=2000, daysSinceOriginalBill=120, ppdrEligible=true` (S1).
5. **Case 5 (Federal PPDR initiation administrative fee = $25)**: `ppdrAdminFeeUsd=25` (S1).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified US Federal No Surprises Act GFE $400 PPDR threshold, 120-day dispute window, and $25 admin fee across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | codex-law-backfill | `implementation-bug` | R0 runtime audit found MISMATCH (MED): shield-core.js checks >=$400 GFE threshold (Cases 1-2) but omits 120-day PPDR cutoff (Case 3) and $25 PPDR admin fee (Case 5). | S1, S2 |
| 2027-01-01 | antigravity-t2-upgrade | `verified-enacted-in-force` | Upgraded us-medbill-shield (v004) to calculator-kit v1.2 single-source-of-truth descriptor implementing >=$400 GFE threshold, <=120-day PPDR cutoff, $25 PPDR admin fee, OON balance-billing ban, and 2026 HHS FPL 501(r) tiers across 34 independent hand-calculated Oracles; promoted to R0-VERIFIED. | S1, S2, S3, S4 |
