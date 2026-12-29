import { session, role, canSeeMoney, isAdmin } from '../auth.js';
import { list, getSettings, onChange } from '../db.js';
import { esc, icon } from '../ui.js';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function render({ root }) {
  const draw = () => {
    const s = getSettings(), p = session.profile;
    const boms = list('boms').filter(b => (b.lines || []).length);
    const steps = [
      { t: 'Add your materials', d: 'Every raw ingredient you buy, such as cardamom or red chilli.', ok: list('materials').length > 0, to: 'masters/materials', n: list('materials').length },
      { t: 'Add your products', d: 'Chicken masala, mutton masala, biriyani masala and so on.', ok: list('products').length > 0, to: 'masters/products', n: list('products').length },
      { t: 'Build each bill of materials', d: 'Which materials, in grams, make one standard batch.', ok: boms.length > 0 && boms.length >= list('products').length && list('products').length > 0, to: 'masters/bom', n: boms.length },
      { t: 'Add vendors and customers', d: 'Who you buy from, who grinds for you, and who you sell to.', ok: list('vendors').length > 0 && list('customers').length > 0, to: 'masters/vendors', n: list('vendors').length + list('customers').length, hide: role() === 'viewer' },
      { t: 'Set opening balances', d: 'Cash and bank balances as on 1 January 2027.', ok: list('accounts').some(a => Number(a.openingBalance)), to: 'masters/accounts', hide: role() === 'viewer' },
      { t: 'Fill in company details', d: 'Address, phone and FSSAI number appear on every invoice.', ok: !!(s.fssai && s.address), to: 'settings', hide: !isAdmin() }
    ].filter(x => !x.hide);
    const done = steps.filter(x => x.ok).length, pct = Math.round(done / steps.length * 100);
    const mods = [
      ['cart', 'Purchase', 'Record bills and pay vendors', 'purchase', canSeeMoney()],
      ['box', 'Stock', 'Quantities, rates and price history', 'stock', true],
      ['factory', 'Production', 'Issue materials and record batches', 'production', true],
      ['receipt', 'Sales & invoices', 'Invoice pockets and receive payments', 'sales', canSeeMoney()],
      ['wallet', 'Cash & expenses', 'Balances, cash flow and payables', 'cash', canSeeMoney()],
      ['chart', 'Reports', 'Profit, income, expenses and stock value', 'reports', canSeeMoney()]
    ].filter(m => m[4]);
    root.innerHTML = `<p class="hello">${greeting()}, ${esc((p.name || '').split(' ')[0] || 'there')}.${done < steps.length ? ' A few things to set up before your first entry.' : ' Everything is set up.'}</p>
    <div class="grid2">
      <section class="panel"><div class="panel-h"><div><h3>Getting started</h3><div class="bar" style="width:220px"><i style="width:${pct}%"></i></div></div><span class="chip ${done === steps.length ? 'ok' : 'gold'}" style="margin-left:auto">${done} of ${steps.length} done</span></div>
        <ol class="steps">${steps.map((x, i) => `<li class="${x.ok ? 'done' : ''}"><span class="n">${x.ok ? icon('check', 15) : i + 1}</span><div><b>${esc(x.t)}</b><small>${esc(x.d)}${x.n ? ` ${x.n} added.` : ''}</small></div><a class="btn sm go" href="#/${x.to}">${x.ok ? 'Review' : 'Start'}</a></li>`).join('')}</ol></section>
      <section class="panel"><div class="panel-h"><h3>Work areas</h3></div><div class="panel-b mods">${mods.map(m => `<a class="mod dim" href="#/${m[3]}"><span class="ico">${icon(m[0])}</span><div><b>${esc(m[1])}</b><small>${esc(m[2])}</small></div></a>`).join('')}</div></section>
    </div>`;
  };
  draw();
  const offs = ['materials', 'products', 'boms', 'vendors', 'customers', 'accounts', 'settings'].map(n => onChange(n, draw));
  return () => offs.forEach(f => f());
}
