'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "us-medbill-shield",
  "revision": "1.2.0",
  "mode": "production",
  "templates": [
    "A",
    "B",
    "D"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "US",
    "jurisdiction": "United States (CMS — Federal No Surprises Act & IRS IRC §501(r) / 2026 HHS FPL)",
    "taxYear": 2026,
    "effectiveFrom": "2022-01-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-15",
    "authority": "Centers for Medicare & Medicaid Services (CMS), HHS ASPE, & IRS",
    "officialUrl": "https://www.cms.gov/medical-bill-rights/help/dispute-a-bill",
    "checkedAt": "2027-01-01",
    "timeZone": "America/New_York",
    "sources": [
      "CMS — No Surprises Act Good Faith Estimate (GFE) & Patient-Provider Dispute Resolution (PPDR): >= $400 overcharge threshold, 120-calendar-day filing window from initial bill, $25 administrative fee (credited back if patient prevails) (45 CFR §149.610, §149.620).",
      "CMS — Understand Your Rights Against Surprise Medical Bills: Out-of-network emergency services and non-emergency OON providers at in-network facilities cannot balance-bill insured patients beyond in-network cost-sharing (45 CFR §149.410, §149.420).",
      "HHS ASPE — 2026 Federal Poverty Guidelines (48 Contiguous States & D.C. $15,960 + $5,680/person; Alaska $19,950 + $7,100/person; Hawaii $18,360 + $6,530/person) and IRS IRC §501(r) / 26 CFR §1.501(r) (120-day ECA moratorium, 240-day FAP application window)."
    ],
    "exclusions": [
      "Does not substitute for formal legal advice, state-specific charity care mandates, or individual hospital Financial Assistance Policy (FAP) asset tests.",
      "Does not determine federal Independent Dispute Resolution (IDR) payment awards between insurers and out-of-network providers."
    ],
    "assumptions": [
      "All USD amounts are computed in exact integer cents (1 USD = 100 cents) with HALF_UP rounding to 2 decimal places.",
      "The $400 PPDR threshold and 120-calendar-day filing window apply per provider/facility for uninsured or self-pay patients with a written Good Faith Estimate."
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "ruleSets": [
    {
      "id": "us-medbill-shield-2026",
      "from": "2022-01-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "us2026"
    }
  ],
  "format": {
    "currency": "USD",
    "moneyDigits": 2,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "gfeAmountUsd",
      "type": "money",
      "min": "0",
      "max": "1000000000",
      "default": "1000.00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "actualBillUsd",
      "type": "money",
      "min": "0",
      "max": "1000000000",
      "default": "1500.00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "daysSinceOriginalBill",
      "type": "integer",
      "min": "0",
      "max": "3650",
      "default": "30",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "billingScenario",
      "type": "enum",
      "options": [
        "self_pay_gfe",
        "oon_emergency",
        "oon_in_network_facility"
      ],
      "default": "self_pay_gfe",
      "privacy": "private",
      "required": true
    },
    {
      "id": "usRegion",
      "type": "enum",
      "options": [
        "contiguous",
        "alaska",
        "hawaii"
      ],
      "default": "contiguous",
      "privacy": "private",
      "required": true
    },
    {
      "id": "householdSize",
      "type": "integer",
      "min": "1",
      "max": "20",
      "default": "1",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "annualIncomeUsd",
      "type": "money",
      "min": "0",
      "max": "1000000000",
      "default": "28000.00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    }
  ],
  "params": {
    "us2026": {
      "zero": "0",
      "one": "1",
      "two": "2",
      "three": "3",
      "four": "4",
      "tenThousand": "10000",
      "ppdrThresholdCents": "40000",
      "ppdrMaxDays": "120",
      "fapMaxDays": "240",
      "ppdrAdminFeeCents": "2500",
      "validScenarioTable": {
        "self_pay_gfe": "1",
        "oon_emergency": "1",
        "oon_in_network_facility": "1"
      },
      "isSelfPayTable": {
        "self_pay_gfe": "1",
        "oon_emergency": "0",
        "oon_in_network_facility": "0"
      },
      "validRegionTable": {
        "contiguous": "1",
        "alaska": "1",
        "hawaii": "1"
      },
      "fplBaseCentsTable": {
        "contiguous": "1596000",
        "alaska": "1995000",
        "hawaii": "1836000"
      },
      "fplIncCentsTable": {
        "contiguous": "568000",
        "alaska": "710000",
        "hawaii": "653000"
      }
    }
  },
  "nodes": [
    {
      "id": "guardGfe",
      "op": "round.clamp",
      "args": [
        "$in.gfeAmountUsd"
      ],
      "hardMin": "0",
      "hardMax": "1000000000",
      "errorField": "gfeAmountUsd"
    },
    {
      "id": "guardBill",
      "op": "round.clamp",
      "args": [
        "$in.actualBillUsd"
      ],
      "hardMin": "0",
      "hardMax": "1000000000",
      "errorField": "actualBillUsd"
    },
    {
      "id": "guardDays",
      "op": "round.clamp",
      "args": [
        "$in.daysSinceOriginalBill"
      ],
      "hardMin": "0",
      "hardMax": "3650",
      "errorField": "daysSinceOriginalBill"
    },
    {
      "id": "scenarioValidRaw",
      "op": "lookup.exact",
      "args": [
        "$p.validScenarioTable",
        "$in.billingScenario"
      ]
    },
    {
      "id": "guardScenario",
      "op": "round.clamp",
      "args": [
        "$n.scenarioValidRaw"
      ],
      "hardMin": "1",
      "hardMax": "1",
      "errorField": "billingScenario"
    },
    {
      "id": "regionValidRaw",
      "op": "lookup.exact",
      "args": [
        "$p.validRegionTable",
        "$in.usRegion"
      ]
    },
    {
      "id": "guardRegion",
      "op": "round.clamp",
      "args": [
        "$n.regionValidRaw"
      ],
      "hardMin": "1",
      "hardMax": "1",
      "errorField": "usRegion"
    },
    {
      "id": "guardHousehold",
      "op": "round.clamp",
      "args": [
        "$in.householdSize"
      ],
      "hardMin": "1",
      "hardMax": "20",
      "errorField": "householdSize"
    },
    {
      "id": "guardIncome",
      "op": "round.clamp",
      "args": [
        "$in.annualIncomeUsd"
      ],
      "hardMin": "0",
      "hardMax": "1000000000",
      "errorField": "annualIncomeUsd"
    },
    {
      "id": "zeroVal",
      "op": "math.add",
      "args": [
        "$p.zero",
        "$p.zero"
      ]
    },
    {
      "id": "excessOverGfeUsd",
      "op": "math.sub",
      "args": [
        "$in.actualBillUsd",
        "$in.gfeAmountUsd"
      ],
      "requires": [
        "$n.guardGfe",
        "$n.guardBill"
      ]
    },
    {
      "id": "excessIsPositive",
      "op": "logic.gt",
      "args": [
        "$n.excessOverGfeUsd",
        "$p.zero"
      ]
    },
    {
      "id": "disputableOverchargeUsd",
      "op": "logic.if",
      "args": [
        "$n.excessIsPositive",
        "$n.excessOverGfeUsd",
        "$n.zeroVal"
      ]
    },
    {
      "id": "meets400Threshold",
      "op": "logic.gte",
      "args": [
        "$n.excessOverGfeUsd",
        "$p.ppdrThresholdCents"
      ]
    },
    {
      "id": "within120Days",
      "op": "logic.lte",
      "args": [
        "$in.daysSinceOriginalBill",
        "$p.ppdrMaxDays"
      ],
      "requires": [
        "$n.guardDays"
      ]
    },
    {
      "id": "isSelfPayNum",
      "op": "lookup.exact",
      "args": [
        "$p.isSelfPayTable",
        "$in.billingScenario"
      ],
      "requires": [
        "$n.guardScenario"
      ]
    },
    {
      "id": "isSelfPayGfe",
      "op": "logic.eq",
      "args": [
        "$n.isSelfPayNum",
        "$p.one"
      ]
    },
    {
      "id": "balanceBillProtected",
      "op": "logic.not",
      "args": [
        "$n.isSelfPayGfe"
      ]
    },
    {
      "id": "meetsThresholdAndWindow",
      "op": "logic.and",
      "args": [
        "$n.meets400Threshold",
        "$n.within120Days"
      ]
    },
    {
      "id": "ppdrEligible",
      "op": "logic.and",
      "args": [
        "$n.isSelfPayGfe",
        "$n.meetsThresholdAndWindow"
      ]
    },
    {
      "id": "ppdrDaysDiff",
      "op": "math.sub",
      "args": [
        "$p.ppdrMaxDays",
        "$in.daysSinceOriginalBill"
      ],
      "requires": [
        "$n.guardDays"
      ]
    },
    {
      "id": "ppdrDaysPos",
      "op": "logic.gt",
      "args": [
        "$n.ppdrDaysDiff",
        "$p.zero"
      ]
    },
    {
      "id": "ppdrDaysRemaining",
      "op": "logic.if",
      "args": [
        "$n.ppdrDaysPos",
        "$n.ppdrDaysDiff",
        "$n.zeroVal"
      ]
    },
    {
      "id": "ppdrAdminFeeUsd",
      "op": "math.add",
      "args": [
        "$p.ppdrAdminFeeCents",
        "$p.zero"
      ],
      "requires": [
        "$n.guardBill"
      ]
    },
    {
      "id": "ppdrUpfrontFeeDueUsd",
      "op": "logic.if",
      "args": [
        "$n.ppdrEligible",
        "$n.ppdrAdminFeeUsd",
        "$n.zeroVal"
      ]
    },
    {
      "id": "potentialPpdrSavingsUsd",
      "op": "logic.if",
      "args": [
        "$n.ppdrEligible",
        "$n.disputableOverchargeUsd",
        "$n.zeroVal"
      ]
    },
    {
      "id": "fplBase",
      "op": "lookup.exact",
      "args": [
        "$p.fplBaseCentsTable",
        "$in.usRegion"
      ],
      "requires": [
        "$n.guardRegion"
      ]
    },
    {
      "id": "fplInc",
      "op": "lookup.exact",
      "args": [
        "$p.fplIncCentsTable",
        "$in.usRegion"
      ],
      "requires": [
        "$n.guardRegion"
      ]
    },
    {
      "id": "extraMembers",
      "op": "math.sub",
      "args": [
        "$in.householdSize",
        "$p.one"
      ],
      "requires": [
        "$n.guardHousehold"
      ]
    },
    {
      "id": "fplExtraCents",
      "op": "math.mul",
      "args": [
        "$n.extraMembers",
        "$n.fplInc"
      ]
    },
    {
      "id": "fpl100Usd",
      "op": "math.add",
      "args": [
        "$n.fplBase",
        "$n.fplExtraCents"
      ]
    },
    {
      "id": "fpl200Usd",
      "op": "math.mul",
      "args": [
        "$n.fpl100Usd",
        "$p.two"
      ]
    },
    {
      "id": "fpl300Usd",
      "op": "math.mul",
      "args": [
        "$n.fpl100Usd",
        "$p.three"
      ]
    },
    {
      "id": "fpl400Usd",
      "op": "math.mul",
      "args": [
        "$n.fpl100Usd",
        "$p.four"
      ]
    },
    {
      "id": "fplBps",
      "op": "math.mulDivRound",
      "args": [
        "$in.annualIncomeUsd",
        "$p.tenThousand",
        "$n.fpl100Usd"
      ],
      "requires": [
        "$n.guardIncome"
      ]
    },
    {
      "id": "isTier1",
      "op": "logic.lte",
      "args": [
        "$in.annualIncomeUsd",
        "$n.fpl200Usd"
      ],
      "requires": [
        "$n.guardIncome"
      ]
    },
    {
      "id": "isTier2",
      "op": "logic.lte",
      "args": [
        "$in.annualIncomeUsd",
        "$n.fpl300Usd"
      ],
      "requires": [
        "$n.guardIncome"
      ]
    },
    {
      "id": "isTier3",
      "op": "logic.lte",
      "args": [
        "$in.annualIncomeUsd",
        "$n.fpl400Usd"
      ],
      "requires": [
        "$n.guardIncome"
      ]
    },
    {
      "id": "tier3Or4",
      "op": "logic.if",
      "args": [
        "$n.isTier3",
        "$p.three",
        "$p.four"
      ]
    },
    {
      "id": "tier2To4",
      "op": "logic.if",
      "args": [
        "$n.isTier2",
        "$p.two",
        "$n.tier3Or4"
      ]
    },
    {
      "id": "charityTierRaw",
      "op": "logic.if",
      "args": [
        "$n.isTier1",
        "$p.one",
        "$n.tier2To4"
      ]
    },
    {
      "id": "charityTierCode",
      "op": "math.add",
      "args": [
        "$n.charityTierRaw",
        "$p.zero"
      ]
    },
    {
      "id": "ecaMoratoriumActive",
      "op": "logic.lte",
      "args": [
        "$in.daysSinceOriginalBill",
        "$p.ppdrMaxDays"
      ],
      "requires": [
        "$n.guardDays"
      ]
    },
    {
      "id": "fapWindowActive",
      "op": "logic.lte",
      "args": [
        "$in.daysSinceOriginalBill",
        "$p.fapMaxDays"
      ],
      "requires": [
        "$n.guardDays"
      ]
    },
    {
      "id": "fapDaysDiff",
      "op": "math.sub",
      "args": [
        "$p.fapMaxDays",
        "$in.daysSinceOriginalBill"
      ],
      "requires": [
        "$n.guardDays"
      ]
    },
    {
      "id": "fapDaysPos",
      "op": "logic.gt",
      "args": [
        "$n.fapDaysDiff",
        "$p.zero"
      ]
    },
    {
      "id": "fapDaysRemaining",
      "op": "logic.if",
      "args": [
        "$n.fapDaysPos",
        "$n.fapDaysDiff",
        "$n.zeroVal"
      ]
    }
  ],
  "outputs": [
    {
      "id": "excessOverGfeUsd",
      "ref": "$n.excessOverGfeUsd",
      "type": "money",
      "primary": true
    },
    {
      "id": "disputableOverchargeUsd",
      "ref": "$n.disputableOverchargeUsd",
      "type": "money",
      "primary": false
    },
    {
      "id": "meets400Threshold",
      "ref": "$n.meets400Threshold",
      "type": "boolean",
      "primary": false
    },
    {
      "id": "within120Days",
      "ref": "$n.within120Days",
      "type": "boolean",
      "primary": false
    },
    {
      "id": "balanceBillProtected",
      "ref": "$n.balanceBillProtected",
      "type": "boolean",
      "primary": false
    },
    {
      "id": "ppdrEligible",
      "ref": "$n.ppdrEligible",
      "type": "boolean",
      "primary": false
    },
    {
      "id": "ppdrDaysRemaining",
      "ref": "$n.ppdrDaysRemaining",
      "type": "integer",
      "primary": false
    },
    {
      "id": "ppdrAdminFeeUsd",
      "ref": "$n.ppdrAdminFeeUsd",
      "type": "money",
      "primary": false
    },
    {
      "id": "ppdrUpfrontFeeDueUsd",
      "ref": "$n.ppdrUpfrontFeeDueUsd",
      "type": "money",
      "primary": false
    },
    {
      "id": "potentialPpdrSavingsUsd",
      "ref": "$n.potentialPpdrSavingsUsd",
      "type": "money",
      "primary": false
    },
    {
      "id": "fpl100Usd",
      "ref": "$n.fpl100Usd",
      "type": "money",
      "primary": false
    },
    {
      "id": "fpl200Usd",
      "ref": "$n.fpl200Usd",
      "type": "money",
      "primary": false
    },
    {
      "id": "fpl300Usd",
      "ref": "$n.fpl300Usd",
      "type": "money",
      "primary": false
    },
    {
      "id": "fpl400Usd",
      "ref": "$n.fpl400Usd",
      "type": "money",
      "primary": false
    },
    {
      "id": "fplBps",
      "ref": "$n.fplBps",
      "type": "integer",
      "primary": false
    },
    {
      "id": "charityTierCode",
      "ref": "$n.charityTierCode",
      "type": "integer",
      "primary": false
    },
    {
      "id": "ecaMoratoriumActive",
      "ref": "$n.ecaMoratoriumActive",
      "type": "boolean",
      "primary": false
    },
    {
      "id": "fapWindowActive",
      "ref": "$n.fapWindowActive",
      "type": "boolean",
      "primary": false
    },
    {
      "id": "fapDaysRemaining",
      "ref": "$n.fapDaysRemaining",
      "type": "integer",
      "primary": false
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "advanced"
      },
      {
        "type": "kpi"
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ]
  },
  "oracles": {
    "file": "tools/oracles/index.json"
  },
  "acceptance": {
    "desktopMaxWidth": 1280,
    "mobileMinWidth": 360,
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ]
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
