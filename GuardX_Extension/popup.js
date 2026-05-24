// popup.js — GuardX AI polished UI

const statusEl = () => document.getElementById('status');
const metaEl   = () => document.getElementById('meta');
const ringEl   = () => document.getElementById('ring');
const chipEl   = () => document.getElementById('chip');

function setChip(text, tone){
  const chip = chipEl();
  chip.textContent = text;
  chip.style.borderColor = 'var(--border)';
  chip.style.color = 'var(--muted)';
  if (tone === 'safe'){ chip.style.color = 'var(--safe)'; }
  if (tone === 'warn'){ chip.style.color = 'var(--warn)'; }
  if (tone === 'danger'){ chip.style.color = 'var(--danger)'; }
}

function setRing(pct, tone){
  const ring = ringEl();
  ring.style.setProperty('--p', String(Math.max(0, Math.min(100, pct))));
  let c = 'var(--accent)';
  if (tone === 'safe')   c = 'var(--safe)';
  if (tone === 'warn')   c = 'var(--warn)';
  if (tone === 'danger') c = 'var(--danger)';
  ring.style.setProperty('--c', c);
  ring.setAttribute('data-label', `${Math.round(pct)}%`);
}

function classify(score){
  if (score >= 0.8) return 'safe';
  if (score >= 0.4) return 'warn';
  return 'danger';
}

function applyState(score, meta, errorMsg){
  const s = statusEl();
  const m = metaEl();
  const cls = classify(score);
  const pct = Math.round(score * 100);

  // ring + chip tone
  setRing(pct, cls);
  setChip(
    cls === 'safe' ? 'SAFE' : cls === 'warn' ? 'CAUTION' : 'DANGER',
    cls === 'safe' ? 'safe' : cls === 'warn' ? 'warn' : 'danger'
  );

  // status block
  s.classList.remove('safe','warning','danger');
  if (errorMsg){
    s.className = 'danger';
    s.innerText = `ERROR: ${errorMsg}`;
  }else{
    if (cls === 'safe'){ s.className = 'safe';   s.innerText = `🟢 SAFE! Trust Score: ${pct}%`; }
    else if (cls === 'warn'){ s.className = 'warning'; s.innerText = `🟡 CAUTION! Trust Score: ${pct}% — Check links carefully.`; }
    else { s.className = 'danger'; s.innerText = `🔴 DANGER! Trust Score: ${pct}% — PHISHING/SPAM RISK!`; }
  }

  // meta line
  if (meta){
    const base = Number(meta.base ?? NaN);
    const pen  = Number(meta.avg_penalty ?? meta.penalty ?? 0);
    const links = Number(meta.links_checked ?? 0);
    const safeHost = meta.has_known_safe ? 'true' : 'false';
    const major = meta.hit_major ? 'true' : 'false';
    const urgency = meta.urgency ? 'true' : 'false';
    const baseTxt = isNaN(base) ? '' : `base: ${base.toFixed(2)} | `;
    m.textContent = `${baseTxt}penalty: ${pen.toFixed(2)} | links: ${links} | safeHost: ${safeHost} | major: ${major} | urgency: ${urgency}`;
  }else{
    m.textContent = '';
  }
}

// Scan buttons
function triggerScan(){
  const s = statusEl(); const m = metaEl();
  s.classList.remove('safe','warning','danger');
  s.innerText = 'Scanning content...';
  m.textContent = '';
  setChip('Scanning…');
  setRing(0, 'warn');

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs && tabs[0]) chrome.tabs.sendMessage(tabs[0].id, { action: 'request_scan' });
  });
}

document.getElementById('scanButton').addEventListener('click', triggerScan);
document.getElementById('rescanButton').addEventListener('click', triggerScan);

// Receive results
chrome.runtime.onMessage.addListener((request) => {
  if (request.action !== 'scan_result') return;
  const data = request.result || {};
  if (data.status === 'error'){
    applyState(0, null, data.message || 'Unknown error');
    return;
  }
  const score = Number(data.trust_score ?? 0);
  applyState(score, data.meta || null);
});
