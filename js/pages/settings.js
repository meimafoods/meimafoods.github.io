import { getSettings, save } from '../db.js';
import { esc, readFields, toast, $ } from '../ui.js';

const F = [
  { sec: 'Company', items: [
    { key: 'companyName', label: 'Company name', required: true },
    { key: 'tagline', label: 'Tagline' },
    { key: 'phone', label: 'Phone', type: 'tel' },
    { key: 'email', label: 'Email', type: 'email' },
    { key: 'address', label: 'Address on invoices', type: 'textarea', full: true }] },
  { sec: 'Licences and tax', items: [
    { key: 'fssai', label: 'FSSAI licence number', help: 'Printed on every invoice.' },
    { key: 'gstEnabled', label: 'Charge GST on invoices', type: 'checkbox', help: 'Keep this off until you register. Turning it on adds GST columns and uses each product’s GST rate.', full: true },
    { key: 'gstin', label: 'Your GSTIN' }] },
  { sec: 'Billing defaults', items: [
    { key: 'invoicePrefix', label: 'Invoice number prefix', required: true, help: 'Numbers look like MEI-2027-0001.' },
    { key: 'defaultMarginPercent', label: 'Default profit margin', type: 'number', min: 0, suffix: '%', required: true, help: 'Used for new customers.' },
    { key: 'defaultPocketSizeG', label: 'Default pocket size', type: 'number', min: 1, suffix: 'g', required: true }] }
];

export function render({ root }) {
  const s = getSettings();
  root.innerHTML = `<form id="sf" novalidate>` + F.map(g => `<section class="panel" style="margin-bottom:16px"><div class="panel-h"><h3>${esc(g.sec)}</h3></div><div class="panel-b form-grid">${g.items.map(f => field(f, s[f.key])).join('')}</div></section>`).join('') +
    `<div class="form-err" id="er" hidden style="margin-bottom:12px"></div><button class="btn primary" id="sv" type="submit">Save settings</button></form>`;
  const all = F.flatMap(g => g.items);
  $('#sf', root).onsubmit = async e => {
    e.preventDefault();
    const er = $('#er', root); er.hidden = true;
    const r = readFields(all, root);
    if (r.error) { er.textContent = r.error; er.hidden = false; return; }
    const b = $('#sv', root); b.disabled = true; b.textContent = 'Saving…';
    try { await save('settings', 'main', r.values); toast('Settings saved'); }
    catch (x) { er.textContent = x.message || 'Could not save.'; er.hidden = false; }
    b.disabled = false; b.textContent = 'Save settings';
  };
}

function field(f, v) {
  const id = 'f_' + f.key, cls = 'fld' + (f.full ? ' full' : ''), help = f.help ? `<small class="help">${esc(f.help)}</small>` : '';
  if (f.type === 'checkbox') return `<label class="${cls} switch"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}><span><b>${esc(f.label)}</b><br><small class="help">${esc(f.help)}</small></span></label>`;
  if (f.type === 'textarea') return `<div class="${cls}"><label class="lbl" for="${id}">${esc(f.label)}</label><textarea id="${id}">${esc(v)}</textarea>${help}</div>`;
  const inp = `<input id="${id}" type="${f.type || 'text'}" ${f.type === 'number' ? `step="any" ${f.min != null ? `min="${f.min}"` : ''}` : ''} value="${esc(v)}">`;
  return `<div class="${cls}"><label class="lbl" for="${id}">${esc(f.label)}${f.required ? ' <span style="color:var(--red-500)">*</span>' : ''}</label>${f.suffix ? `<div class="affix has-suf">${inp}<span class="suf">${esc(f.suffix)}</span></div>` : inp}${help}</div>`;
}
