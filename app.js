'use strict';

(() => {
  const calc = globalThis.usMedbillShieldCalc;
  const shell = globalThis.calcKitShell;
  const desc = globalThis.CalculatorDescriptor;
  if (!calc || !shell || !desc) return;

  const { STORAGE_KEYS, PRESETS } = calc;
  const FIELD_IDS = (desc.inputs || []).map(f => f.id);
  const DEFAULT_STATE = Object.freeze(
    Object.fromEntries((desc.inputs || []).map(f => [f.id, String(f.default)]))
  );

  function createDefaultState() {
    return { ...DEFAULT_STATE };
  }

  const stateSchema = {
    isValidV2: raw => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
      for (const k of FIELD_IDS) {
        if (!Object.prototype.hasOwnProperty.call(raw, k)) return false;
        if (typeof raw[k] !== 'string') return false;
      }
      return calc.compute(raw).ok === true;
    },
    runtimeToV2: rt => Object.fromEntries(FIELD_IDS.map(k => [k, String(rt[k] ?? '')])),
    v2ToRuntime: v2 => Object.fromEntries(FIELD_IDS.map(k => [k, String(v2[k] ?? '')]))
  };

  const storage = shell.createStorageAdapter(STORAGE_KEYS, stateSchema);
  let currentLang = 'en';
  let runtime = createDefaultState();
  let drafts = {};
  let undoSnapshot = null;
  let undoTimer = null;
  let lastResult = null;

  function getDict() {
    const m = typeof messages !== 'undefined' ? messages : {};
    return m[currentLang] || m.en || {};
  }

  function formatUsdCents(cents, signedPlus = false) {
    const n = Number(cents);
    if (!Number.isFinite(n)) return '—';
    const neg = n < 0;
    const abs = Math.round(Math.abs(n));
    const whole = Math.floor(abs / 100);
    const rem = String(abs % 100).padStart(2, '0');
    const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const prefix = neg ? '-$' : (signedPlus && n > 0 ? '+$' : '$');
    return prefix + grouped + '.' + rem;
  }

  function formatBps(bps, decimals = 2) {
    const n = Number(bps);
    if (!Number.isFinite(n)) return '—';
    return (n / 100).toFixed(decimals) + '%';
  }

  function setLang(lang, persist = true) {
    currentLang = (lang === 'es' || lang === 'zh-TW') ? lang : 'en';
    document.documentElement.lang = currentLang;
    document.documentElement.dir = 'ltr';
    const sel = document.getElementById('langSelect');
    if (sel) sel.value = currentLang;
    if (persist) storage.safeSet(STORAGE_KEYS.lang, currentLang);
    const d = getDict();
    if (d.title) document.title = d.title;
    document.querySelectorAll('[data-text]').forEach(el => {
      const k = el.dataset.text;
      if (k && d[k]) el.textContent = d[k];
    });
    document.querySelectorAll('[data-title]').forEach(el => {
      const k = el.dataset.title;
      if (k && d[k]) el.title = d[k];
    });
    render();
  }

  function armUndo(prevRuntime, prevDrafts) {
    undoSnapshot = { runtime: { ...prevRuntime }, drafts: { ...prevDrafts } };
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { undoSnapshot = null; renderAlerts(); }, 8000);
  }

  function syncInputsToDom() {
    const st = storage.getState();
    FIELD_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      const val = Object.prototype.hasOwnProperty.call(drafts, id) ? drafts[id] : runtime[id];
      if (el.value !== String(val)) el.value = String(val);
      el.setAttribute('aria-invalid', Object.prototype.hasOwnProperty.call(drafts, id) ? 'true' : 'false');
    });

    const toggle = document.getElementById('saveToggle');
    if (toggle) toggle.checked = st.storageOptIn;
    const hasSavedControls = st.storageOptIn || st.storageCorruptError || st.conflictPending || st.clearFailedError;
    const clearBtn = document.getElementById('clearSavedBtn');
    const confirmBtn = document.getElementById('confirmClearBtn');
    const cancelBtn = document.getElementById('cancelClearBtn');
    if (clearBtn) clearBtn.hidden = !hasSavedControls || st.pendingClearConfirm;
    if (confirmBtn) confirmBtn.hidden = !hasSavedControls || !st.pendingClearConfirm;
    if (cancelBtn) cancelBtn.hidden = !hasSavedControls || !st.pendingClearConfirm;
  }

  function renderAlerts() {
    const host = document.getElementById('alertHost');
    if (!host) return;
    host.textContent = '';
    const d = getDict();
    const st = storage.getState();

    if (undoSnapshot) {
      const box = document.createElement('div');
      box.className = 'alert alert-warn';
      const p = document.createElement('span');
      p.textContent = d.undoNotice;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-sm';
      btn.textContent = d.undoBtn;
      btn.onclick = () => {
        if (!undoSnapshot) return;
        runtime = { ...undoSnapshot.runtime };
        drafts = { ...undoSnapshot.drafts };
        undoSnapshot = null;
        clearTimeout(undoTimer);
        if (storage.getState().storageOptIn && Object.keys(drafts).length === 0) {
          storage.writeStateV2(runtime, false);
        }
        render();
      };
      box.append(p, btn);
      host.appendChild(box);
    }

    if (st.clearFailedError) {
      const box = document.createElement('div');
      box.className = 'alert alert-danger';
      const p = document.createElement('span');
      p.textContent = d.clearFailedNotice;
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'btn-sm btn-danger';
      retryBtn.textContent = d.retryClear;
      retryBtn.onclick = () => { storage.clearAllAppStorage(); render(); };
      box.append(p, retryBtn);
      host.appendChild(box);
    }

    if (st.storageCorruptError) {
      const box = document.createElement('div');
      box.className = 'alert alert-danger';
      const p = document.createElement('span');
      p.textContent = d.corruptNotice;
      if (!st.pendingRecoverConfirm) {
        const startBtn = document.createElement('button');
        startBtn.type = 'button';
        startBtn.className = 'btn-sm';
        startBtn.textContent = d.recoverDefaults;
        startBtn.onclick = () => { storage.setPendingRecoverConfirm(true); renderAlerts(); };
        box.append(p, startBtn);
      } else {
        const clearOnlyBtn = document.createElement('button');
        clearOnlyBtn.type = 'button';
        clearOnlyBtn.className = 'btn-sm btn-danger';
        clearOnlyBtn.textContent = d.clearCorruptOnly;
        clearOnlyBtn.onclick = () => { storage.clearAllAppStorage(); render(); };
        const clearResetBtn = document.createElement('button');
        clearResetBtn.type = 'button';
        clearResetBtn.className = 'btn-sm btn-danger';
        clearResetBtn.textContent = d.resetInputsToo;
        clearResetBtn.onclick = () => {
          armUndo(runtime, drafts);
          if (storage.clearAllAppStorage()) {
            runtime = createDefaultState();
            drafts = {};
          }
          render();
        };
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn-sm';
        cancelBtn.textContent = d.cancelBtn;
        cancelBtn.onclick = () => { storage.setPendingRecoverConfirm(false); renderAlerts(); };
        box.append(p, clearOnlyBtn, clearResetBtn, cancelBtn);
      }
      host.appendChild(box);
    }

    if (st.conflictPending) {
      const box = document.createElement('div');
      box.className = 'alert alert-warn';
      const p = document.createElement('span');
      p.textContent = d.conflictNotice;
      const reloadBtn = document.createElement('button');
      reloadBtn.type = 'button';
      reloadBtn.className = 'btn-sm';
      reloadBtn.textContent = d.reloadLatest;
      reloadBtn.onclick = () => {
        const loaded = storage.reloadLatestFromStorage();
        if (loaded.ok) { runtime = loaded.runtime; drafts = {}; }
        render();
      };
      const overwriteBtn = document.createElement('button');
      overwriteBtn.type = 'button';
      overwriteBtn.className = 'btn-sm';
      overwriteBtn.textContent = d.overwriteSaved;
      overwriteBtn.onclick = () => {
        storage.clearConflict();
        storage.writeStateV2(runtime, true, true);
        render();
      };
      box.append(p, reloadBtn, overwriteBtn);
      host.appendChild(box);
    }
  }

  function render() {
    const mBox = document.getElementById('manualCopyBox');
    const mArea = document.getElementById('manualCopyArea');
    if (mBox) mBox.hidden = true;
    if (mArea) mArea.value = '';

    syncInputsToDom();
    renderAlerts();

    const d = getDict();
    const res = calc.evaluateRuntimeWithDrafts(runtime, drafts);
    lastResult = res;

    const statusEl = document.getElementById('statusBanner');
    const actionBtns = ['copyBtn', 'csvBtn', 'printBtn'].map(id => document.getElementById(id));
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const OUTPUT_IDS = [
      'msExcessVal', 'msPpdrVal', 'msFplVal',
      'kpiExcessVal', 'kpiPpdrVal', 'kpiFeeVal', 'kpiFplVal',
      'rowGfeVsBillVal', 'rowExcessVal', 'rowWindow120Val', 'rowPpdrStatusVal',
      'rowPpdrFeeVal', 'rowPpdrSavingsVal', 'rowOonBanVal',
      'rowFplBaseVal', 'rowFplPctVal', 'rowCharityTierVal', 'row501rWindowsVal'
    ];

    if (!res.ok) {
      if (res.errorField) {
        const badEl = document.getElementById(res.errorField);
        if (badEl) badEl.setAttribute('aria-invalid', 'true');
      }
      if (statusEl) {
        statusEl.className = 'status-banner status-danger';
        statusEl.textContent = d.errInvalidInput + (res.errorField ? ' (' + res.errorField + ')' : '');
      }
      OUTPUT_IDS.forEach(id => setText(id, '—'));
      actionBtns.forEach(b => { if (b) b.disabled = true; });
      return;
    }
    actionBtns.forEach(b => { if (b) b.disabled = false; });

    const tierMap = { 1: d.tier1Label, 2: d.tier2Label, 3: d.tier3Label, 4: d.tier4Label };
    const tierText = tierMap[res.charityTierCode] || d.tier4Label;

    let msPpdrText = d.msBelowFmt;
    let kpiPpdrText = d.ppdrNoBelow;
    let rowPpdrText = d.ppdrNoBelow;
    let bannerCls = 'status-warn';
    let bannerMsg = d.stPpdrBelow;

    if (res.balanceBillProtected) {
      msPpdrText = d.msOonFmt;
      kpiPpdrText = d.ppdrNoOon;
      rowPpdrText = d.ppdrNoOon;
      bannerCls = 'status-ok';
      bannerMsg = d.stOonBan;
    } else if (res.ppdrEligible) {
      msPpdrText = `${d.msEligibleFmt} (${res.ppdrDaysRemaining}d)`;
      kpiPpdrText = `${d.msEligibleFmt} (${res.ppdrDaysRemaining}d left)`;
      rowPpdrText = `${d.ppdrYes} (${res.ppdrDaysRemaining}d left)`;
      bannerCls = 'status-ok';
      bannerMsg = d.stPpdrEligible;
    } else if (res.meets400Threshold && !res.within120Days) {
      msPpdrText = d.msExpiredFmt;
      kpiPpdrText = d.ppdrNoExpired;
      rowPpdrText = d.ppdrNoExpired;
      bannerCls = 'status-danger';
      bannerMsg = d.stPpdrExpired;
    }

    setText('msExcessVal', formatUsdCents(res.excessOverGfeUsd, true));
    setText('msPpdrVal', msPpdrText);
    setText('msFplVal', `${formatBps(res.fplBps, 1)} (T${res.charityTierCode})`);

    setText('kpiExcessVal', formatUsdCents(res.excessOverGfeUsd, true));
    setText('kpiPpdrVal', kpiPpdrText);
    setText('kpiFeeVal', res.ppdrEligible
      ? `${formatUsdCents(res.ppdrUpfrontFeeDueUsd)} (${d.feeCredited})`
      : `${formatUsdCents(res.ppdrAdminFeeUsd)} (${d.feeStatutory})`);
    setText('kpiFplVal', `${formatBps(res.fplBps)} · T${res.charityTierCode}`);

    const gfeNum = Number(runtime.gfeAmountUsd) || 0;
    const billNum = Number(runtime.actualBillUsd) || 0;
    setText('rowGfeVsBillVal', `${formatUsdCents(Math.round(gfeNum * 100))} → ${formatUsdCents(Math.round(billNum * 100))}`);
    setText('rowExcessVal', `${formatUsdCents(res.excessOverGfeUsd, true)} · ${res.meets400Threshold ? d.thresholdMet : d.thresholdMissed}`);
    setText('rowWindow120Val', `Day ${runtime.daysSinceOriginalBill} / 120 · ${res.within120Days ? `${d.windowOpen} (${res.ppdrDaysRemaining}d)` : d.windowClosed}`);
    setText('rowPpdrStatusVal', rowPpdrText);
    setText('rowPpdrFeeVal', `${formatUsdCents(res.ppdrAdminFeeUsd)} · ${res.ppdrEligible ? d.feeCredited : d.feeStatutory}`);
    setText('rowPpdrSavingsVal', formatUsdCents(res.potentialPpdrSavingsUsd));
    setText('rowOonBanVal', res.balanceBillProtected ? d.oonProtected : d.oonNotApplied);
    setText('rowFplBaseVal', `${formatUsdCents(res.fpl100Usd)} / ${formatUsdCents(res.fpl200Usd)}`);
    setText('rowFplPctVal', `${formatBps(res.fplBps)} FPL`);
    setText('rowCharityTierVal', tierText);
    setText('row501rWindowsVal', `${res.ecaMoratoriumActive ? d.ecaActive : d.ecaEnded} · ${res.fapWindowActive ? `${d.fapActive} (${res.fapDaysRemaining}d)` : d.fapEnded}`);

    if (statusEl) {
      statusEl.className = 'status-banner ' + bannerCls;
      statusEl.textContent = bannerMsg;
    }
  }

  function showToast(text) {
    const el = document.getElementById('toastStatus');
    if (!el) return;
    el.textContent = text;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { el.textContent = ''; }, 3000);
  }

  function onFieldInput(id, raw) {
    const trimmed = String(raw).trim();
    const candidate = { ...runtime, ...drafts, [id]: trimmed };
    const check = calc.compute(candidate);
    if (check.ok) {
      drafts = {};
      runtime = candidate;
      storage.setDirty(true);
      if (storage.getState().storageOptIn) {
        storage.writeStateV2(runtime, false);
      }
    } else {
      drafts = { ...drafts, [id]: raw };
    }
    render();
  }

  function buildSummaryText() {
    if (!lastResult || !lastResult.ok) return '';
    const r = lastResult;
    const d = getDict();
    return [
      d.title,
      `${d.lblGfe}: $${runtime.gfeAmountUsd} | ${d.lblBill}: $${runtime.actualBillUsd} | ${d.lblDays}: ${runtime.daysSinceOriginalBill}`,
      `${d.kpiExcess}: ${formatUsdCents(r.excessOverGfeUsd, true)} | ${d.kpiPpdr}: ${r.ppdrEligible ? d.ppdrYes : (r.balanceBillProtected ? d.ppdrNoOon : (!r.within120Days ? d.ppdrNoExpired : d.ppdrNoBelow))} | ${d.kpiFee}: ${formatUsdCents(r.ppdrAdminFeeUsd)} | ${d.kpiFpl}: ${formatBps(r.fplBps)} (T${r.charityTierCode})`
    ].join('\n');
  }

  function exportCsv() {
    if (!lastResult || !lastResult.ok) return;
    const r = lastResult;
    const d = getDict();
    const colItem = currentLang === 'zh-TW' ? '項目' : (currentLang === 'es' ? 'Concepto' : 'Metric');
    const colVal = currentLang === 'zh-TW' ? '數值' : (currentLang === 'es' ? 'Valor' : 'Value');
    const rows = [
      [colItem, colVal],
      ['Rule Set', calc.LAW_META.ruleSetId],
      [d.lblGfe, runtime.gfeAmountUsd],
      [d.lblBill, runtime.actualBillUsd],
      [d.lblDays, runtime.daysSinceOriginalBill],
      [d.lblScenario, runtime.billingScenario],
      [d.lblRegion, runtime.usRegion],
      [d.lblHousehold, runtime.householdSize],
      [d.lblIncome, runtime.annualIncomeUsd],
      [d.rowExcess, formatUsdCents(r.excessOverGfeUsd, true)],
      [d.rowPpdrStatus, r.ppdrEligible ? 'true' : 'false'],
      [d.rowWindow120, r.within120Days ? `open (${r.ppdrDaysRemaining}d)` : 'closed'],
      [d.rowPpdrFee, formatUsdCents(r.ppdrAdminFeeUsd)],
      [d.rowPpdrSavings, formatUsdCents(r.potentialPpdrSavingsUsd)],
      [d.rowOonBan, r.balanceBillProtected ? 'true' : 'false'],
      [d.rowFplBase, `${formatUsdCents(r.fpl100Usd)} / ${formatUsdCents(r.fpl200Usd)}`],
      [d.rowFplPct, formatBps(r.fplBps)],
      [d.rowCharityTier, `Tier ${r.charityTierCode}`]
    ];
    shell.exportCsvFile('us-medbill-shield-2026.csv', rows);
    showToast(d.csvDone);
  }

  function boot() {
    const relEl = document.getElementById('activeVersion');
    if (relEl && typeof RELEASE === 'string') relEl.textContent = RELEASE;

    const savedLang = storage.safeGet(STORAGE_KEYS.lang);
    const initialLang = (savedLang.ok && (savedLang.value === 'en' || savedLang.value === 'es' || savedLang.value === 'zh-TW'))
      ? savedLang.value
      : 'en';

    const booted = storage.bootFromStorage();
    if (booted.restored && booted.runtime) runtime = booted.runtime;

    FIELD_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', e => onFieldInput(id, e.target.value));
        el.addEventListener('change', e => onFieldInput(id, e.target.value));
      }
    });

    document.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        if (!PRESETS[key]) return;
        armUndo(runtime, drafts);
        runtime = { ...createDefaultState(), ...PRESETS[key] };
        drafts = {};
        if (storage.getState().storageOptIn) storage.writeStateV2(runtime, false);
        render();
      });
    });

    document.getElementById('resetBtn')?.addEventListener('click', () => {
      armUndo(runtime, drafts);
      runtime = createDefaultState();
      drafts = {};
      if (storage.getState().storageOptIn) storage.writeStateV2(runtime, false);
      render();
    });

    document.getElementById('langSelect')?.addEventListener('change', e => setLang(e.target.value, true));

    document.getElementById('saveToggle')?.addEventListener('change', e => {
      if (e.target.checked) {
        if (storage.getState().storageCorruptError) { e.target.checked = false; render(); return; }
        storage.setPendingClearConfirm(false);
        storage.writeStateV2(runtime, true);
      } else {
        e.target.checked = true;
        storage.setPendingClearConfirm(true);
      }
      render();
    });

    document.getElementById('clearSavedBtn')?.addEventListener('click', () => {
      storage.setPendingClearConfirm(true);
      render();
    });
    document.getElementById('confirmClearBtn')?.addEventListener('click', () => {
      storage.clearAllAppStorage();
      render();
    });
    document.getElementById('cancelClearBtn')?.addEventListener('click', () => {
      storage.setPendingClearConfirm(false);
      render();
    });

    const mBox = document.getElementById('manualCopyBox');
    const mArea = document.getElementById('manualCopyArea');
    document.getElementById('closeManualCopyBtn')?.addEventListener('click', () => {
      if (mBox) mBox.hidden = true;
      if (mArea) mArea.value = '';
    });

    document.getElementById('copyBtn')?.addEventListener('click', async () => {
      const text = buildSummaryText();
      if (!text) return;
      const ok = await shell.copyTextWithFallback(text, mBox, mArea);
      showToast(ok ? getDict().copied : getDict().copyFailed);
    });

    document.getElementById('csvBtn')?.addEventListener('click', exportCsv);

    document.getElementById('shareBtn')?.addEventListener('click', async () => {
      const url = shell.getCleanShareUrl('us-medbill-shield', location);
      const ok = await shell.copyTextWithFallback(url, mBox, mArea);
      showToast(ok ? getDict().shared : getDict().copyFailed);
    });

    document.getElementById('printBtn')?.addEventListener('click', () => window.print());

    const dialog = document.getElementById('aboutDialog');
    document.getElementById('aboutBtn')?.addEventListener('click', () => dialog?.showModal?.());
    document.getElementById('closeAboutBtn')?.addEventListener('click', () => dialog?.close?.());

    window.addEventListener('storage', e => {
      if (storage.handleCrossTabStorageEvent(e)) render();
    });

    globalThis.webAppCanReload = () => {
      const st = storage.getState();
      return !st.dirtyUnsaved && !st.conflictPending && Object.keys(drafts).length === 0;
    };
    setLang(initialLang, false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* taione-share-result-v1 */
;(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  function getFields() {
    var form = document.querySelector('main form') || document.querySelector('form') || document.querySelector('main') || document.body;
    if (!form) return [];
    var out = [];
    var nodes = form.querySelectorAll('input, select');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el.id || el.id === 'langSelect' || el.id === 'manualCopyArea' || el.id === 'manualCopyInput') continue;
      if (el.type === 'hidden' || el.type === 'file' || el.type === 'button' || el.type === 'submit' || el.type === 'reset') continue;
      out.push(el);
    }
    return out;
  }
  function encodeState() {
    var fields = getFields();
    var obj = {};
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (el.type === 'checkbox') obj[el.id] = el.checked ? 1 : 0;
      else if (el.type === 'radio') { if (el.checked) obj[el.id] = 1; }
      else if (el.value !== '') obj[el.id] = el.value;
    }
    try { return encodeURIComponent(JSON.stringify(obj)); } catch (_) { return ''; }
  }
  function applyHashState() {
    var h = location.hash || '';
    if (h.indexOf('#s=') !== 0) return;
    var raw = h.slice(3);
    if (!raw || raw.length > 4096) return;
    var data;
    try { data = JSON.parse(decodeURIComponent(raw)); } catch (_) { return; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    var fields = getFields();
    var changed = false;
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (!Object.prototype.hasOwnProperty.call(data, el.id)) continue;
      var val = data[el.id];
      if (el.type === 'checkbox') {
        el.checked = Boolean(val);
        el.dispatchEvent(new Event('change', { bubbles: true }));
        changed = true;
      } else if (el.type === 'radio') {
        if (val) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); changed = true; }
      } else if (typeof val === 'string' || typeof val === 'number') {
        el.value = String(val);
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        changed = true;
      }
    }
    if (changed && typeof window.recalc === 'function') { try { window.recalc(); } catch (_) {} }
  }
  function buildSummary() {
    var lines = [document.title || 'TaiOne'];
    for (var i = 0; i < 4; i++) {
      var v = document.getElementById('kpi' + i + 'Val');
      if (!v) continue;
      var txt = (v.textContent || '').trim();
      if (!txt || txt === '—' || txt === '-') continue;
      var card = v.closest('.kpi, .kpi-card, .metric, div');
      var lblEl = card ? card.querySelector('.kpi-label, .label, dt, small, span') : null;
      var lbl = lblEl && lblEl !== v ? (lblEl.textContent || '').trim() : '';
      lines.push(lbl ? (lbl + ': ' + txt) : txt);
    }
    if (lines.length === 1) {
      var dts = document.querySelectorAll('main dt');
      for (var j = 0; j < Math.min(4, dts.length); j++) {
        var dd = dts[j].nextElementSibling;
        if (dd && dd.tagName === 'DD' && (dd.textContent || '').trim() && (dd.textContent || '').trim() !== '—') {
          lines.push((dts[j].textContent || '').trim() + ': ' + (dd.textContent || '').trim());
        }
      }
    }
    var isHttp = /^https?:$/.test(location.protocol);
    var url = '';
    if (isHttp) {
      var enc = encodeState();
      url = location.origin + location.pathname + (location.search || '') + (enc ? '#s=' + enc : '');
      lines.push(url);
    }
    return { title: document.title || 'TaiOne', text: lines.join('\n'), url: url };
  }
  function getMsg(key, fallback) {
    var lang = document.documentElement.lang || 'en';
    var M = (typeof messages === 'object' && messages) ? messages : (window.messages || null);
    if (M) {
      var d = M[lang] || M[lang.split('-')[0]] || M.en;
      if (d && d[key]) return d[key];
    }
    return fallback;
  }
  function initShareResult() {
    applyHashState();
    var btn = document.getElementById('shareResultBtn');
    if (!btn) return;
    var copyBtn = document.getElementById('copyBtn');
    if (copyBtn && typeof MutationObserver !== 'undefined') {
      btn.disabled = !!copyBtn.disabled;
      new MutationObserver(function () { btn.disabled = !!copyBtn.disabled; })
        .observe(copyBtn, { attributes: true, attributeFilter: ['disabled'] });
    }
    btn.addEventListener('click', function () {
      var payload = buildSummary();
      if (navigator.share) {
        var shareData = payload.url ? { title: payload.title, text: payload.text, url: payload.url } : { title: payload.title, text: payload.text };
        navigator.share(shareData).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          fallbackCopy(payload.text, btn);
        });
        return;
      }
      fallbackCopy(payload.text, btn);
    });
  }
  function fallbackCopy(text, btn) {
    var orig = btn.textContent;
    var okMsg = getMsg('shareCopied', 'Copied');
    var showOk = function () {
      btn.textContent = okMsg;
      setTimeout(function () { btn.textContent = getMsg('shareResult', orig); }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showOk).catch(function () { showManual(text); });
    } else {
      showManual(text);
    }
  }
  function showManual(text) {
    var box = document.getElementById('manualCopyBox');
    var area = document.getElementById('manualCopyArea') || document.getElementById('manualCopyInput');
    if (box && area) {
      area.value = text;
      box.hidden = false;
      area.focus();
      area.select();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(initShareResult, 0); });
  else setTimeout(initShareResult, 0);
})();
