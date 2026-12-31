# LAW-SPEC: US Federal No Surprises Act — Good Faith Estimate & PPDR Dispute (`us-medbill-shield`)

## 1. Metadata & Effective Window
- **App Slug**: `us-medbill-shield`
- **Jurisdiction**: United States (US — Centers for Medicare & Medicaid Services / CMS)
- **Statute / Scheme**: No Surprises Act (Consolidated Appropriations Act 2021) — Good Faith Estimate (GFE) $400 Patient-Provider Dispute Resolution (PPDR) Threshold, 120-Day Window, & $25 Admin Fee
- **Active Law Window**: `2022-01-01` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: USD ($); rounded half-up to 2 decimal places (`r2`).
- **R0 Status**: `DRAFT`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Centers for Medicare & Medicaid Services (CMS) | No Surprises Act — Good Faith Estimates & Patient-Provider Dispute Resolution ($400 Threshold, 120 Calendar Days, $25 Fee) | https://www.cms.gov/medical-bill-rights/help/dispute-a-bill |
| S2 | Centers for Medicare & Medicaid Services (CMS) | Understand Your Rights Against Surprise Medical Bills (Emergency & Out-of-Network Protections) | https://www.cms.gov/medical-bill-rights |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `gfeAmountUsd` | number | `>= 0` | `1000` | Expected charges listed on provider's written Good Faith Estimate (self-pay/uninsured). |
| `actualBillUsd` | number | `>= 0` | `1500` | Final billed amount from that same provider or facility. |
| `daysSinceOriginalBill` | integer | `>= 0` | `30` | Calendar days elapsed since original bill date (`<= 120` required for PPDR). |

### 3.2 Core Statutory Constants (No Surprises Act / CMS, S1, S2)
1. **PPDR Eligibility Threshold**: `actualBillUsd - gfeAmountUsd >= $400.00` (evaluated per provider/facility).
2. **Dispute Filing Window**: **`120 calendar days`** from original bill date (`daysSinceOriginalBill <= 120`).
3. **PPDR Administrative Fee**: **`$25.00`** (non-refundable administrative fee to initiate federal PPDR; credited back if patient prevails).

### 3.3 Exact Calculation Algorithm
```text
excessOverGfeUsd = round2(actualBillUsd - gfeAmountUsd)
meets400Threshold = (excessOverGfeUsd >= 400)
within120Days = (daysSinceOriginalBill <= 120)
ppdrEligible = meets400Threshold and within120Days
ppdrAdminFeeUsd = 25
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (GFE $1,000, Bill $1,400 exact +$400, Day 30 -> PPDR eligible = true)**: `gfeAmountUsd=1000, actualBillUsd=1400, daysSinceOriginalBill=30, excessOverGfeUsd=400, ppdrEligible=true` (S1).
2. **Case 2 (GFE $1,000, Bill $1,399 = +$399 < $400 -> PPDR eligible = false)**: `gfeAmountUsd=1000, actualBillUsd=1399, daysSinceOriginalBill=30, ppdrEligible=false` (S1).
3. **Case 3 (GFE $1,000, Bill $2,000, Day 121 > 120-day limit -> PPDR eligible = false)**: `gfeAmountUsd=1000, actualBillUsd=2000, daysSinceOriginalBill=121, ppdrEligible=false` (S1).
4. **Case 4 (GFE $1,000, Bill $2,000, Day 120 exact -> PPDR eligible = true)**: `gfeAmountUsd=1000, actualBillUsd=2000, daysSinceOriginalBill=120, ppdrEligible=true` (S1).
5. **Case 5 (Federal PPDR initiation administrative fee = $25)**: `ppdrAdminFeeUsd=25` (S1).

## 5. Uncertainties & Open Questions
- Runtime audit (`MISMATCH`, `MED`): `shield-core.js` (lines 138-147) checks `actualBill - gfeAmount >= $400` (Cases 1-2 pass), but omits the 120-day PPDR filing cutoff in `gfeCheck.qualifiesPpdr` (Case 3 Day 121 stays true; lines 120-136 apply 120d to 501(r) ECA only) and omits the `$25` PPDR admin fee (Case 5).

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified US Federal No Surprises Act GFE $400 PPDR threshold, 120-day dispute window, and $25 admin fee across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | codex-law-backfill | `implementation-bug` | R0 runtime audit found MISMATCH (MED): shield-core.js checks >=$400 GFE threshold (Cases 1-2) but omits 120-day PPDR cutoff (Case 3) and $25 PPDR admin fee (Case 5). | S1, S2 |
