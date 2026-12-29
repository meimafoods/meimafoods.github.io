import { list, save, setActive, getSettings, onChange } from '../db.js';
import { canWrite } from '../auth.js';
import { esc, icon, openForm, confirmBox, toast, emptyState, byName, num, money } from '../ui.js';
import { renderBom } from './bom.js';

const T = (v, d = '—') => (v === undefined || v === null || v === '' ? d : esc(v));

const TABS = [
  { id: 'materials', label: 'Materials', coll: 'materials', one: 'material', ic: 'box',
    blurb: 'Every raw ingredient you buy and keep in stock.',
    cols: [{ l: 'Material', r: x => `<b>${esc(x.name)}</b>` }, { l: 'Warn below', cls: 'num', r: x => x.minStockKg ? num(x.minStockKg) + ' kg' : '—' }, { l: 'Notes', r: x => T(x.notes) }],
    fields: () => [
      { key: 'name', label: 'Material name', required: true, full: true, placeholder: 'e.g. Cardamom (Elakkai)' },
      { key: 'minStockKg', label: 'Warn when stock falls below', type: 'number', min: 0, suffix: 'kg', help: 'Leave blank for no warning.' },
      { key: 'notes', label: 'Notes', type: 'textarea', full: true }] },
  { id: 'products', label: 'Products', coll: 'products', one: 'product', ic: 'layers',
    blurb: 'The masalas you sell. Each one gets its own bill of materials.',
    cols: [{ l: 'Product', r: x => `<b>${esc(x.name)}</b>` }, { l: 'Pocket', cls: 'num', r: x => x.pocketSizeG ? num(x.pocketSizeG, 0) + ' g' : '—' }, { l: 'HSN', r: x => T(x.hsn) }, { l: 'GST', cls: 'num', r: x => x.taxPercent ? x.taxPercent + '%' : '—' }],
    fields: () => [
      { key: 'name', label: 'Product name', required: true, full: true, placeholder: 'e.g. Chicken Masala' },
      { key: 'pocketSizeG', label: 'Pocket size', type: 'number', min: 1, suffix: 'g', default: getSettings().defaultPocketSizeG, required: true },
      { key: 'hsn', label: 'HSN code', help: 'Needed only when GST is switched on.' },
      { key: 'taxPercent', label: 'GST rate', type: 'number', min: 0, max: 100, suffix: '%', default: 0, help: 'Used on invoices only when GST is on in Settings.' }] },
  { id: 'bom', label: 'Bill of materials', custom: true, blurb: '' },
  { id: 'vendors', label: 'Vendors', coll: 'vendors', one: 'vendor', ic: 'cart',
    blurb: 'People you buy from or pay for work, such as the grinder and the courier.',
    cols: [{ l: 'Vendor', r: x => `<b>${esc(x.name)}</b>` }, { l: 'Type', r: x => `<span class="chip">${esc(x.type || 'Raw material')}</span>` }, { l: 'Phone', r: x => T(x.phone) }, { l: 'Address', r: x => T(x.address) }],
    fields: () => [
      { key: 'name', label: 'Vendor name', required: true, full: true },
      { key: 'type', label: 'What they provide', type: 'select', options: [['Raw material', 'Raw materials'], ['Grinder', 'Grinding and packing'], ['Courier', 'Courier'], ['Other', 'Other']], default: 'Raw material' },
      { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'address', label: 'Address', type: 'textarea', full: true }] },
  { id: 'customers', label: 'Customers', coll: 'customers', one: 'customer', ic: 'users',
    blurb: 'Shops you sell to. Each has its own profit margin on invoices.',
    cols: [{ l: 'Customer', r: x => `<b>${esc(x.name)}</b>` }, { l: 'Margin', cls: 'num', r: x => (x.marginPercent ?? getSettings().defaultMarginPercent) + '%' }, { l: 'Phone', r: x => T(x.phone) }, { l: 'GSTIN', r: x => T(x.gstin) }],
    fields: () => [
      { key: 'name', label: 'Customer name', required: true, full: true },
      { key: 'marginPercent', label: 'Profit margin on cost', type: 'number', min: 0, suffix: '%', default: getSettings().defaultMarginPercent, required: true, help: 'Invoice rate = cost plus this margin.' },
      { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'gstin', label: 'GSTIN', help: 'Optional until GST is switched on.' },
      { key: 'address', label: 'Billing address', type: 'textarea', full: true }] },
  { id: 'accounts', label: 'Accounts', coll: 'accounts', one: 'account', ic: 'wallet',
    blurb: 'Where your money sits: cash in hand, bank, UPI.',
    cols: [{ l: 'Account', r: x => `<b>${esc(x.name)}</b>` }, { l: 'Type', r: x => T(x.type) }, { l: 'Opening balance', cls: 'num', r: x => money(x.openingBalance) }],
    fields: () => [
      { key: 'name', label: 'Account name', required: true, full: true, placeholder: 'e.g. Cash, HDFC Bank' },
      { key: 'type', label: 'Type', type: 'select', options: [['Cash', 'Cash'], ['Bank', 'Bank'], ['UPI', 'UPI'], ['Other', 'Other']], default: 'Cash' },
      { key: 'openingBalance', label: 'Balance on 1 Jan 2027', type: 'number', prefix: '₹', default: 0, required: true, help: 'Cash flow starts from this amount.' }] },
  { id: 'chargeTypes', label: 'Charge types', coll: 'chargeTypes', one: 'charge type', ic: 'receipt',
    blurb: 'Costs you add to a batch after grinding, such as grinding, packing and courier.',
    cols: [{ l: 'Charge type', r: x => `<b>${esc(x.name)}</b>` }],
    fields: () => [{ key: 'name', label: 'Charge type', required: true, full: true, placeholder: 'e.g. Labels' }] }
];

export function render({ root, params }) {
  const tab = TABS.find(t => t.id === params[0]) || TABS[0];
  let q = '', showOff = false;
  const stop = [];
  const tabs = `<div class="tabs" role="tablist">${TABS.map(t => `<a class="tab ${t.id === tab.id ? 'on' : ''}" href="#/masters/${t.id}" role="tab">${esc(t.label)}</a>`).join('')}</div>`;

  if (tab.custom) { root.innerHTML = tabs + '<div id="body"></div>'; return renderBom(root.querySelector('#body')); }

  const writable = canWrite(tab.coll);
  root.innerHTML = tabs + `<section class="panel"><div class="panel-h"><div><h3>${esc(tab.label)}</h3><div class="muted" style="font-size:13.5px">${esc(tab.blurb)}</div></div>
    <div class="tools"><div class="search">${icon('search', 16)}<input type="search" id="q" placeholder="Search ${esc(tab.label.toLowerCase())}" aria-label="Search"></div>
    <label class="switch" style="padding:0"><input type="checkbox" id="off"><span class="muted" style="font-size:13.5px">Show removed</span></label>
    ${writable ? `<button class="btn primary" id="add">${icon('plus', 16)}Add ${esc(tab.one)}</button>` : ''}</div></div>
    <div class="tbl-wrap" id="tbl"></div></section>${writable ? '' : '<p class="muted" style="font-size:13.5px;margin-top:10px">Only an administrator can change this list.</p>'}`;

  const dupe = (name, id) => list(tab.coll, { all: true }).some(x => x.id !== id && x.active !== false && String(x.name).trim().toLowerCase() === name.trim().toLowerCase());

  function draw() {
    let rows = list(tab.coll, { all: showOff }).slice().sort(byName);
    if (q) rows = rows.filter(x => JSON.stringify(Object.values(x)).toLowerCase().includes(q));
    const box = root.querySelector('#tbl');
    if (!rows.length) {
      box.innerHTML = emptyState(tab.ic, q ? 'No matches' : `No ${tab.label.toLowerCase()} yet`, q ? 'Try a different spelling.' : `Add your first ${tab.one} to get started.`,
        !q && writable ? `<button class="btn primary" data-add>${icon('plus', 16)}Add ${esc(tab.one)}</button>` : '');
    } else {
      box.innerHTML = `<table class="tbl"><thead><tr>${tab.cols.map(c => `<th class="${c.cls || ''}">${esc(c.l)}</th>`).join('')}<th></th></tr></thead><tbody>` +
        rows.map(x => `<tr class="${x.active === false ? 'off' : ''}">${tab.cols.map(c => `<td class="${c.cls || ''}">${c.r(x)}</td>`).join('')}<td class="act">${
          !writable ? '' : x.active === false
            ? `<button class="btn sm" data-re="${esc(x.id)}">${icon('restore', 15)}Restore</button>`
            : `<button class="icon-btn" data-e="${esc(x.id)}" title="Edit" aria-label="Edit ${esc(x.name)}">${icon('edit')}</button><button class="icon-btn danger" data-d="${esc(x.id)}" title="Remove" aria-label="Remove ${esc(x.name)}">${icon('trash')}</button>`}</td></tr>`).join('') + '</tbody></table>';
    }
    box.querySelectorAll('[data-e]').forEach(b => b.onclick = () => edit(rows.find(r => r.id === b.dataset.e)));
    box.querySelectorAll('[data-d]').forEach(b => b.onclick = () => remove(rows.find(r => r.id === b.dataset.d)));
    box.querySelectorAll('[data-re]').forEach(b => b.onclick = async () => { await setActive(tab.coll, b.dataset.re, true); toast('Restored'); });
    const a = box.querySelector('[data-add]'); if (a) a.onclick = () => edit(null);
  }

  function edit(row) {
    openForm({
      title: row ? `Edit ${tab.one}` : `Add ${tab.one}`, fields: tab.fields(), values: row || {},
      onSave: async v => {
        if (dupe(v.name, row && row.id)) throw new Error(`A ${tab.one} named “${v.name}” already exists.`);
        await save(tab.coll, row && row.id, { ...v, active: true });
        toast(row ? 'Changes saved' : `${tab.one.charAt(0).toUpperCase() + tab.one.slice(1)} added`);
      }
    });
  }

  async function remove(row) {
    if (!row) return;
    const ok = await confirmBox({ title: `Remove ${row.name}?`, message: 'It disappears from lists, but past records that used it stay intact. You can restore it later.', okLabel: 'Remove', danger: true });
    if (ok) { await setActive(tab.coll, row.id, false); toast('Removed'); }
  }

  root.querySelector('#q').oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); };
  root.querySelector('#off').onchange = e => { showOff = e.target.checked; draw(); };
  const add = root.querySelector('#add'); if (add) add.onclick = () => edit(null);
  stop.push(onChange(tab.coll, draw));
  draw();
  return () => stop.forEach(f => f());
}
