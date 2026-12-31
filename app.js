'use strict';

const el = id => document.getElementById(id);
const STORAGE_KEY = 'us-medbill-shield.state.v1';
const PUBLIC_URL = 'https://peterkuo.github.io/us-medbill-shield/';

const dialog = document.querySelector('dialog');
const toast = el('toast');
let toastTimer = 0;

function showToast(message, durationMs = 2000, actionLabel = '', onAction = null) {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.replaceChildren();
  const span = document.createElement('span');
  span.textContent = String(message ?? '');
  toast.append(span);
  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = actionLabel;
    btn.onclick = () => {
      hideToast();
      onAction();
    };
    toast.append(btn);
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(hideToast, durationMs);
}

function hideToast() {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.classList.remove('show');
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}

function defaultState() {
  return {
    schemaVersion: 1,
    region: 'contiguous',
    fplYear: 2026,
    householdSize: 1,
    income: '28000',
    billAmount: '4850',
    statementDate: '',
    letterType: 'itemized',
    nsaMode: 'surprise',
    gfeAmount: '',
    hospitalName: '',
    accountNumber: '',
    serviceDate: '',
    patientName: ''
  };
}

function loadState() {
  const base = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base;
    return {
      ...base,
      region: ['contiguous', 'alaska', 'hawaii'].includes(parsed.region) ? parsed.region : base.region,
      fplYear: Number(parsed.fplYear) === 2025 ? 2025 : 2026,
      householdSize: Math.min(20, Math.max(1, Math.round(Number(parsed.householdSize) || 1))),
      income: typeof parsed.income === 'string' || typeof parsed.income === 'number' ? String(parsed.income) : base.income,
      billAmount: typeof parsed.billAmount === 'string' || typeof parsed.billAmount === 'number' ? String(parsed.billAmount) : base.billAmount,
      statementDate: typeof parsed.statementDate === 'string' ? parsed.statementDate : '',
      letterType: ['itemized', 'charity', 'nsa'].includes(parsed.letterType) ? parsed.letterType : base.letterType,
      nsaMode: parsed.nsaMode === 'gfe' ? 'gfe' : 'surprise',
      gfeAmount: typeof parsed.gfeAmount === 'string' || typeof parsed.gfeAmount === 'number' ? String(parsed.gfeAmount) : '',
      hospitalName: typeof parsed.hospitalName === 'string' ? parsed.hospitalName : '',
      accountNumber: typeof parsed.accountNumber === 'string' ? parsed.accountNumber : '',
      serviceDate: typeof parsed.serviceDate === 'string' ? parsed.serviceDate : '',
      patientName: typeof parsed.patientName === 'string' ? parsed.patientName : ''
    };
  } catch {
    return base;
  }
}

function saveState(nextState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch {}
}

let state = loadState();
let undoSnapshot = null;

function applyShellTranslations() {
  const code = 'en';
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  el('version').textContent = typeof RELEASE === 'string' ? RELEASE : 'v001';
  el('help').setAttribute('aria-label', t.help);
  el('close').setAttribute('aria-label', t.close);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'us-medbill-shield', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
}

function syncInputsFromState() {
  el('regionSelect').value = state.region;
  el('hhValue').textContent = String(state.householdSize);
  el('incomeInput').value = state.income;
  el('billInput').value = state.billAmount;
  el('stmtDateInput').value = state.statementDate;
  el('gfeInput').value = state.gfeAmount;
  el('hospitalInput').value = state.hospitalName;
  el('accountInput').value = state.accountNumber;
  el('serviceDateInput').value = state.serviceDate;
  el('patientInput').value = state.patientName;

  el('year2026').classList.toggle('is-active', state.fplYear === 2026);
  el('year2025').classList.toggle('is-active', state.fplYear === 2025);

  for (const [btnId, type] of [['tabItemized', 'itemized'], ['tabCharity', 'charity'], ['tabNsa', 'nsa']]) {
    const active = state.letterType === type;
    el(btnId).classList.toggle('is-active', active);
    el(btnId).setAttribute('aria-selected', active ? 'true' : 'false');
  }

  el('nsaSubBox').hidden = state.letterType !== 'nsa';
  el('nsaSurprise').classList.toggle('is-active', state.nsaMode === 'surprise');
  el('nsaGfe').classList.toggle('is-active', state.nsaMode === 'gfe');
  el('gfeRow').hidden = state.letterType !== 'nsa' || state.nsaMode !== 'gfe';
}

function render() {
  const assessment = ShieldCore.assessEligibility(state);
  const card = el('resultCard');
  card.dataset.tier = assessment.tier;
  el('tierBadge').textContent = assessment.badge;
  el('fplPercent').textContent = assessment.fplPercent + '% FPL';
  el('fpl100Value').textContent = ShieldCore.formatMoney(assessment.fpl.fpl100);
  el('fpl200Value').textContent = ShieldCore.formatMoney(assessment.fpl.fpl200);
  el('fpl300Value').textContent = ShieldCore.formatMoney(assessment.fpl.fpl300);
  el('fpl400Value').textContent = ShieldCore.formatMoney(assessment.fpl.fpl400);
  el('resultHeadline').textContent = assessment.headline;
  el('resultSummary').textContent = assessment.summary;

  if (assessment.windows) {
    const ecaTag = assessment.windows.ecaActive
      ? `${assessment.windows.ecaEndFormatted} (${assessment.windows.ecaDaysLeft}d left)`
      : `${assessment.windows.ecaEndFormatted} (ended)`;
    const fapTag = assessment.windows.fapActive
      ? `${assessment.windows.fapEndFormatted} (${assessment.windows.fapDaysLeft}d left)`
      : `${assessment.windows.fapEndFormatted} (ended)`;
    el('ecaDeadline').textContent = ecaTag;
    el('fapDeadline').textContent = fapTag;
  } else {
    el('ecaDeadline').textContent = 'Enter bill date above';
    el('fapDeadline').textContent = 'Enter bill date above';
  }

  const gfeStatus = el('gfeStatus');
  if (assessment.gfeCheck) {
    const diff = assessment.gfeCheck.difference;
    gfeStatus.textContent = assessment.gfeCheck.qualifiesPpdr
      ? `+${ShieldCore.formatMoney(diff)} (>= $400 PPDR eligible)`
      : diff > 0
        ? `+${ShieldCore.formatMoney(diff)} (< $400 threshold)`
        : 'Within estimate';
  } else {
    gfeStatus.textContent = '';
  }

  el('letterPreview').value = ShieldCore.generateLetter(state, assessment);
  saveState(state);
}

function updateField(patch) {
  state = { ...state, ...patch };
  render();
}

el('regionSelect').onchange = e => updateField({ region: e.target.value });
el('year2026').onclick = () => {
  state.fplYear = 2026;
  syncInputsFromState();
  render();
};
el('year2025').onclick = () => {
  state.fplYear = 2025;
  syncInputsFromState();
  render();
};

el('hhMinus').onclick = () => {
  state.householdSize = Math.max(1, state.householdSize - 1);
  syncInputsFromState();
  render();
};
el('hhPlus').onclick = () => {
  state.householdSize = Math.min(20, state.householdSize + 1);
  syncInputsFromState();
  render();
};

el('incomeInput').oninput = e => updateField({ income: e.target.value });
el('billInput').oninput = e => updateField({ billAmount: e.target.value });
el('stmtDateInput').oninput = e => updateField({ statementDate: e.target.value });
el('gfeInput').oninput = e => updateField({ gfeAmount: e.target.value });
el('hospitalInput').oninput = e => updateField({ hospitalName: e.target.value });
el('accountInput').oninput = e => updateField({ accountNumber: e.target.value });
el('serviceDateInput').oninput = e => updateField({ serviceDate: e.target.value });
el('patientInput').oninput = e => updateField({ patientName: e.target.value });

for (const [btnId, type] of [['tabItemized', 'itemized'], ['tabCharity', 'charity'], ['tabNsa', 'nsa']]) {
  el(btnId).onclick = () => {
    state.letterType = type;
    syncInputsFromState();
    render();
  };
}

el('nsaSurprise').onclick = () => {
  state.nsaMode = 'surprise';
  syncInputsFromState();
  render();
};
el('nsaGfe').onclick = () => {
  state.nsaMode = 'gfe';
  syncInputsFromState();
  render();
};

el('loadExample').onclick = () => {
  const today = new Date();
  const stmt = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 14));
  const svc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 28));
  const iso = d => d.toISOString().slice(0, 10);
  state = {
    ...defaultState(),
    region: 'contiguous',
    fplYear: 2026,
    householdSize: 3,
    income: '46000',
    billAmount: '6420',
    statementDate: iso(stmt),
    serviceDate: iso(svc),
    hospitalName: 'Mercy General Nonprofit Medical Center',
    accountNumber: 'ACCT-8841209',
    patientName: 'Jordan Taylor',
    gfeAmount: '1850'
  };
  syncInputsFromState();
  render();
  showToast('Sample case loaded (168% FPL, 3-person household)');
};

el('clearAll').onclick = () => {
  undoSnapshot = { ...state };
  state = {
    ...defaultState(),
    income: '',
    billAmount: ''
  };
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  syncInputsFromState();
  render();
  showToast('Inputs cleared', 4500, 'Undo', () => {
    if (!undoSnapshot) return;
    state = undoSnapshot;
    undoSnapshot = null;
    syncInputsFromState();
    render();
    showToast('Restored previous inputs');
  });
};

async function copyTextSafe(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  try {
    const area = el('letterPreview');
    area.focus();
    area.select();
    return document.execCommand('copy');
  } catch {
    return false;
  }
}

el('copyLetter').onclick = async () => {
  const text = el('letterPreview').value;
  const ok = await copyTextSafe(text);
  showToast(ok ? 'Letter copied to clipboard' : 'Select and copy the letter text above');
};

el('downloadTxt').onclick = () => {
  const text = el('letterPreview').value;
  const blob = new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', `hospital-dispute-${state.letterType}.txt`);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Downloaded .txt letter locally');
};

el('printLetter').onclick = () => {
  window.print();
};

el('shareTool').onclick = async () => {
  const shareUrl = location.protocol === 'https:' ? location.origin + location.pathname : PUBLIC_URL;
  const summary = `Hospital Bill 501(r) Shield — Check US nonprofit hospital Charity Care eligibility (FPL) & generate CPT / No Surprises Act dispute letters locally: ${shareUrl}`;
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Hospital Bill 501(r) Shield',
        text: 'Check US hospital 501(r) Charity Care eligibility & generate CPT / No Surprises Act dispute letters (100% local).',
        url: shareUrl
      });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  const ok = await copyTextSafe(summary);
  showToast(ok ? 'Tool link & summary copied (no personal data)' : 'Share link ready: ' + shareUrl);
};

el('help').onclick = () => dialog.showModal();
document.addEventListener('keydown', event => {
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const tag = document.activeElement?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !dialog.open) {
      dialog.showModal();
    }
  }
});

// Global error fallback so an unexpected exception never leaves a silent dead screen.
window.addEventListener('error', () => {
  showToast('Unexpected error occurred — tap Clear to reset', 4000);
});

applyShellTranslations();
syncInputsFromState();
render();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
