import { getSettings, save, list } from '../db.js';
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
    `<div class="form-err" id="er" hidden style="margin-bottom:12px"></div><button class="btn primary" id="sv" type="submit">Save settings</button></form>
    <section class="panel" style="margin-top:28px"><div class="panel-h"><div><h3>Import from your old sheet</h3><div class="muted" style="font-size:13.5px">Copies materials, products, bills of materials, vendors, customers, accounts and charge types from Meima_Core_DB. Names that already exist are skipped, so it is safe to run twice. Stock, purchases, batches and invoices are not copied.</div></div></div>
    <div class="panel-b"><button class="btn" id="imp">Import masters</button><div id="impr" class="muted" style="margin-top:12px;font-size:14px"></div></div></section>`;
  $('#imp', root).onclick = runImport;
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

const NAME_KEY = x => String(x || '').trim().toLowerCase();

async function runImport() {
  const btn = $('#imp'), out = $('#impr');
  btn.disabled = true; btn.textContent = 'Importing…'; out.textContent = '';
  try {
    const { DATA } = await import('../import-data.js');
    const ids = {}, made = {}, skipped = {};
    const ensure = async (coll, items, shape) => {
      ids[coll] = ids[coll] || new Map();
      for (const it of items) {
        const have = list(coll, { all: true }).find(x => NAME_KEY(x.name) === NAME_KEY(it.name)) || null;
        if (have) { ids[coll].set(NAME_KEY(it.name), have.id); skipped[coll] = (skipped[coll] || 0) + 1; continue; }
        const id = await save(coll, null, { ...shape(it), active: true });
        ids[coll].set(NAME_KEY(it.name), id); made[coll] = (made[coll] || 0) + 1;
      }
    };
    const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ''));
    await ensure('materials', DATA.materials, m => clean({ name: m.name, minStockKg: m.minStockKg }));
    await ensure('products', DATA.products, p => clean({ name: p.name, pocketSizeG: p.pocketSizeG }));
    await ensure('vendors', DATA.vendors, v => clean({ name: v.name, type: v.type, phone: v.phone, address: v.address }));
    await ensure('customers', DATA.customers, c => clean({ name: c.name, marginPercent: c.marginPercent, phone: c.phone, address: c.address, gstin: c.gstin }));
    await ensure('accounts', DATA.accounts, a => ({ name: a.name, type: a.type, openingBalance: a.openingBalance }));
    await ensure('chargeTypes', DATA.chargeTypes, c => ({ name: c.name }));
    for (const b of DATA.boms) {
      const pid = ids.products.get(NAME_KEY(b.product));
      const existing = list('boms').find(x => x.id === pid && (x.lines || []).length);
      if (existing) { skipped.boms = (skipped.boms || 0) + 1; continue; }
      const lines = b.lines.map(l => ({ materialId: ids.materials.get(NAME_KEY(l.material)), qtyG: l.qtyG }));
      if (!pid || lines.some(l => !l.materialId)) throw new Error('Could not match a material or product for the BOM of ' + b.product);
      await save('boms', pid, { productId: pid, batchSizeG: b.batchSizeG, lines, active: true });
      made.boms = (made.boms || 0) + 1;
    }
    const label = { materials: 'materials', products: 'products', boms: 'BOMs', vendors: 'vendors', customers: 'customers', accounts: 'accounts', chargeTypes: 'charge types' };
    const parts = Object.keys(label).map(k => `${made[k] || 0} ${label[k]}`).join(', ');
    const sk = Object.values(skipped).reduce((a, b) => a + b, 0);
    out.innerHTML = `<b style="color:var(--ink)">Done.</b> Added ${esc(parts)}.${sk ? ` Skipped ${sk} that already existed.` : ''}`;
    toast('Import finished');
  } catch (e) {
    out.textContent = 'Import stopped: ' + (e.message || e) + ' You can run it again; anything already added is skipped.';
  }
  btn.disabled = false; btn.textContent = 'Import masters';
}
