// Shared UI helpers: escaping, formatting, icons, modal, toast, form builder.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const INR = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = n => '₹' + INR.format(Number(n) || 0);
export const num = (n, dp = 3) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: dp });
export const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const fmtDate = iso => {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return isNaN(d) ? iso : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
export const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'en', { sensitivity: 'base' });

const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11l2-8H6"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  factory: '<path d="M3 21V10l6 4v-4l6 4V6h4v15z"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  wallet: '<path d="M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M3 7l2-3h12"/><circle cx="16.5" cy="13.5" r="1"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14c2.2.6 3.5 2.6 3.5 6"/>',
  logout: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  restore: '<path d="M3 12a9 9 0 109-9 9 9 0 00-7 3.5M3 4v4h4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h0"/>'
};
export const icon = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

export function toast(msg, type = 'ok') {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast' + (type === 'err' ? ' err' : '');
  t.innerHTML = `${icon(type === 'err' ? 'alert' : 'check', 17)}<span>${esc(msg)}</span>`;
  box.appendChild(t);
  setTimeout(() => t.remove(), type === 'err' ? 6000 : 3200);
}

export function openModal({ title, body = '', footer = '', wide = false, onClose }) {
  const el = document.createElement('div');
  el.className = 'modal-bg';
  el.innerHTML = `<div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-h"><h3>${esc(title)}</h3><button class="icon-btn" data-x aria-label="Close">${icon('x')}</button></div>
    <div class="modal-b">${body}</div>${footer ? `<div class="modal-f">${footer}</div>` : ''}</div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  let closed = false;
  const onKey = e => { if (e.key === 'Escape') close(); };
  function close() {
    if (closed) return; closed = true;
    document.removeEventListener('keydown', onKey);
    el.classList.remove('in'); setTimeout(() => el.remove(), 160);
    if (onClose) onClose();
  }
  document.addEventListener('keydown', onKey);
  el.addEventListener('mousedown', e => { if (e.target === el) close(); });
  $('[data-x]', el).onclick = close;
  return { el, close, body: $('.modal-b', el), footer: $('.modal-f', el) };
}

export function confirmBox({ title, message, okLabel = 'Confirm', danger = false }) {
  return new Promise(res => {
    const m = openModal({
      title, body: `<p style="margin:0;color:var(--ink-2)">${esc(message)}</p>`,
      footer: `<button class="btn ghost" data-c>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(okLabel)}</button>`,
      onClose: () => res(false)
    });
    $('[data-c]', m.el).onclick = () => m.close();
    $('[data-ok]', m.el).onclick = () => { res(true); m.close(); };
  });
}

function fieldHtml(f, v) {
  const id = 'f_' + f.key, req = f.required ? ' <span style="color:var(--red-500)">*</span>' : '';
  const help = f.help ? `<small class="help">${esc(f.help)}</small>` : '';
  const cls = 'fld' + (f.full ? ' full' : '');
  if (f.type === 'checkbox') return `<label class="${cls} switch"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}><span><b>${esc(f.label)}</b>${f.help ? `<br><small class="help">${esc(f.help)}</small>` : ''}</span></label>`;
  let input;
  if (f.type === 'select') {
    input = `<select id="${id}" ${f.disabled ? 'disabled' : ''}>${(f.options || []).map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(v ?? f.default ?? '') ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  } else if (f.type === 'textarea') {
    input = `<textarea id="${id}" placeholder="${esc(f.placeholder || '')}">${esc(v ?? '')}</textarea>`;
  } else {
    const t = f.type === 'number' ? 'number' : (f.type || 'text');
    const val = v ?? f.default ?? '';
    input = `<input id="${id}" type="${t}" ${f.type === 'number' ? `step="${f.step || 'any'}" inputmode="decimal"` : ''} ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} placeholder="${esc(f.placeholder || '')}" value="${esc(val)}" ${f.autocomplete ? `autocomplete="${f.autocomplete}"` : ''} ${f.disabled ? 'disabled' : ''}>`;
    if (f.prefix || f.suffix) input = `<div class="affix ${f.prefix ? 'has-pre' : ''} ${f.suffix ? 'has-suf' : ''}">${f.prefix ? `<span class="pre">${esc(f.prefix)}</span>` : ''}${input}${f.suffix ? `<span class="suf">${esc(f.suffix)}</span>` : ''}</div>`;
  }
  return `<div class="${cls}"><label class="lbl" for="${id}">${esc(f.label)}${req}</label>${input}${help}</div>`;
}

/** Reads and validates the fields of a form container. Returns {values} or {error}. */
export function readFields(fields, root) {
  const values = {};
  for (const f of fields) {
    const el = $('#f_' + f.key, root);
    if (!el) continue;
    let v;
    if (f.type === 'checkbox') v = el.checked;
    else if (f.type === 'number') v = el.value === '' ? null : Number(el.value);
    else v = el.value.trim();
    if (f.required && (v === '' || v === null)) return { error: `${f.label} is required.` };
    if (f.type === 'number' && v !== null) {
      if (isNaN(v)) return { error: `${f.label} must be a number.` };
      if (f.min != null && v < f.min) return { error: `${f.label} must be at least ${f.min}.` };
      if (f.max != null && v > f.max) return { error: `${f.label} must be at most ${f.max}.` };
    }
    values[f.key] = v;
  }
  return { values };
}

export function openForm({ title, fields, values = {}, submitLabel = 'Save', onSave, wide = false }) {
  const m = openModal({
    title, wide,
    body: `<form class="form-grid" novalidate>${fields.map(f => fieldHtml(f, values[f.key])).join('')}<div class="form-err" hidden></div></form>`,
    footer: `<button type="button" class="btn ghost" data-c>Cancel</button><button type="button" class="btn primary" data-s>${esc(submitLabel)}</button>`
  });
  const form = $('form', m.el), errEl = $('.form-err', m.el), btn = $('[data-s]', m.el);
  const fail = msg => { errEl.textContent = msg; errEl.hidden = false; };
  async function submit() {
    errEl.hidden = true;
    const r = readFields(fields, m.el);
    if (r.error) return fail(r.error);
    btn.disabled = true; const label = btn.textContent; btn.textContent = 'Saving…';
    try { await onSave(r.values); m.close(); }
    catch (e) { fail(e.message || 'Could not save. Please try again.'); btn.disabled = false; btn.textContent = label; }
  }
  $('[data-c]', m.el).onclick = () => m.close();
  btn.onclick = submit;
  form.addEventListener('submit', e => { e.preventDefault(); submit(); });
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); submit(); } });
  const first = $('input:not([type=checkbox]):not([disabled]),select', form); if (first) first.focus();
  return m;
}

export const emptyState = (iconName, title, text, action = '') =>
  `<div class="empty">${icon(iconName, 38)}<b>${esc(title)}</b><div>${esc(text)}</div>${action ? `<div style="margin-top:14px">${action}</div>` : ''}</div>`;
