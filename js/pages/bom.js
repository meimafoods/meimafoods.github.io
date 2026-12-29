// Bill of materials: one per product. Stored at boms/{productId} = { productId, batchSizeG, lines:[{materialId, qtyG}], active }
import { list, byId, save, setActive, onChange } from '../db.js';
import { canWrite, isAdmin } from '../auth.js';
import { esc, icon, openModal, confirmBox, toast, byName, num, readFields, emptyState, $, $$ } from '../ui.js';

const sumG = lines => lines.reduce((t, l) => t + (Number(l.qtyG) || 0), 0);
const matName = id => (byId('materials', id) || {}).name || 'Removed material';

export function renderBom(box) {
  const writable = isAdmin();

  function draw() {
    const prods = list('products').slice().sort(byName);
    const boms = new Map(list('boms').map(b => [b.id, b]));
    if (!prods.length) { box.innerHTML = `<section class="panel">${emptyState('layers', 'Add a product first', 'A bill of materials belongs to a product.', `<a class="btn primary" href="#/masters/products">Go to products</a>`)}</section>`; return; }
    box.innerHTML = `<section class="panel"><div class="panel-h"><div><h3>Bill of materials</h3><div class="muted" style="font-size:13.5px">What goes into one standard batch of each masala, in grams.</div></div></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Product</th><th class="num">Standard batch</th><th class="num">Materials</th><th>Check</th><th></th></tr></thead><tbody>` +
      prods.map(p => {
        const b = boms.get(p.id), lines = (b && b.lines) || [];
        if (!b || !lines.length) return `<tr><td><b>${esc(p.name)}</b></td><td class="num muted">—</td><td class="num muted">—</td><td><span class="chip warn">No BOM yet</span></td><td class="act">${writable ? `<button class="btn sm primary" data-new="${esc(p.id)}">${icon('plus', 15)}Create BOM</button>` : ''}</td></tr>`;
        const d = (Number(b.batchSizeG) || 0) - sumG(lines);
        return `<tr><td><b>${esc(p.name)}</b></td><td class="num">${num(b.batchSizeG, 0)} g</td><td class="num">${lines.length}</td>
          <td>${d === 0 ? `<span class="chip ok">${icon('check', 13)}Adds up</span>` : `<span class="chip warn">${num(Math.abs(d), 1)} g ${d > 0 ? 'short' : 'over'}</span>`}</td>
          <td class="act"><button class="btn sm" data-view="${esc(p.id)}">${writable ? 'Edit' : 'View'}</button>${writable ? `<button class="icon-btn danger" data-rm="${esc(p.id)}" title="Remove BOM" aria-label="Remove BOM for ${esc(p.name)}">${icon('trash')}</button>` : ''}</td></tr>`;
      }).join('') + `</tbody></table></div></section>`;
    $$('[data-new]', box).forEach(b => b.onclick = () => editor(b.dataset.new));
    $$('[data-view]', box).forEach(b => b.onclick = () => editor(b.dataset.view));
    $$('[data-rm]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmBox({ title: 'Remove this BOM?', message: 'Past batches keep the quantities they used. You can create the BOM again later.', okLabel: 'Remove', danger: true });
      if (ok) { await setActive('boms', b.dataset.rm, false); toast('BOM removed'); }
    });
  }

  function editor(productId) {
    const prod = byId('products', productId), existing = byId('boms', productId);
    const st = { batchSizeG: existing && existing.active !== false ? existing.batchSizeG : '', lines: existing && existing.active !== false && existing.lines ? existing.lines.map(l => ({ ...l })) : [{ materialId: '', qtyG: '' }] };
    const mats = () => list('materials').slice().sort(byName);
    const m = openModal({
      title: `${writable ? 'Bill of materials' : 'View BOM'}: ${prod.name}`, wide: true,
      body: '<div id="ed"></div>',
      footer: writable ? '<button class="btn ghost" data-c>Cancel</button><button class="btn primary" data-s>Save BOM</button>' : '<button class="btn" data-c>Close</button>'
    });
    const ed = $('#ed', m.el);

    function drawEd() {
      const dis = writable ? '' : 'disabled';
      ed.innerHTML = `<div class="bom-top"><label class="fld"><span class="lbl">Product</span><input value="${esc(prod.name)}" disabled></label>
        <label class="fld"><span class="lbl">Standard batch size <span style="color:var(--red-500)">*</span></span><div class="affix has-suf"><input id="f_batch" type="number" step="any" min="1" value="${esc(st.batchSizeG)}" placeholder="e.g. 5000" ${dis}><span class="suf">g</span></div>
        <small class="help">The total weight of one batch before grinding.</small></label></div>
        <div class="tbl-wrap"><table class="tbl bom-lines"><thead><tr><th>Material</th><th class="num">In batch (g)</th><th class="num">Per 1 kg (g)</th><th class="num">Share</th><th></th></tr></thead><tbody>` +
        st.lines.map((l, i) => `<tr><td><select data-m="${i}" ${dis}><option value="">Choose material…</option>${mats().map(x => `<option value="${esc(x.id)}" ${x.id === l.materialId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}${l.materialId && !byId('materials', l.materialId) ? `<option value="${esc(l.materialId)}" selected>Removed material</option>` : ''}</select></td>
          <td><input data-q="${i}" type="number" step="any" min="0" value="${esc(l.qtyG)}" style="width:110px;text-align:right" ${dis}></td><td class="num" id="k${i}"></td><td class="num" id="p${i}"></td>
          <td class="act">${writable ? `<button class="icon-btn danger" data-x="${i}" aria-label="Remove line">${icon('x', 16)}</button>` : ''}</td></tr>`).join('') +
        `</tbody><tfoot><tr><td>Total</td><td class="num" id="tt"></td><td class="num" id="t1"></td><td class="num" id="tp"></td><td></td></tr></tfoot></table></div>
        ${writable ? `<div style="display:flex;gap:8px;margin-top:10px"><button class="btn sm" id="al">${icon('plus', 15)}Add material</button><button class="btn sm ghost" id="sb" title="Set the batch size to the total of the materials">Use total as batch size</button></div>` : ''}
        <div class="check" id="chk"></div><div class="form-err" id="er" hidden style="margin-top:12px"></div>`;
      $$('[data-m]', ed).forEach(s => s.onchange = () => { st.lines[s.dataset.m].materialId = s.value; });
      $$('[data-q]', ed).forEach(i => i.oninput = () => { st.lines[i.dataset.q].qtyG = i.value; calc(); });
      $$('[data-x]', ed).forEach(b => b.onclick = () => { st.lines.splice(b.dataset.x, 1); if (!st.lines.length) st.lines.push({ materialId: '', qtyG: '' }); drawEd(); });
      const al = $('#al', ed); if (al) al.onclick = () => { st.lines.push({ materialId: '', qtyG: '' }); drawEd(); const s = $$('[data-m]', ed).pop(); if (s) s.focus(); };
      const sb = $('#sb', ed); if (sb) sb.onclick = () => { st.batchSizeG = sumG(st.lines); $('#f_batch', ed).value = st.batchSizeG; calc(); };
      $('#f_batch', ed).oninput = e => { st.batchSizeG = e.target.value; calc(); };
      calc();
    }

    function calc() {
      const tot = sumG(st.lines), b = Number(st.batchSizeG) || 0, d = b - tot;
      st.lines.forEach((l, i) => {
        $('#k' + i, ed).textContent = tot ? num((Number(l.qtyG) || 0) / tot * 1000, 1) : '';
        $('#p' + i, ed).textContent = tot ? num((Number(l.qtyG) || 0) / tot * 100, 1) + '%' : '';
      });
      $('#tt', ed).textContent = num(tot, 1); $('#t1', ed).textContent = tot ? '1,000' : ''; $('#tp', ed).textContent = tot ? '100%' : '';
      $('#chk', ed).innerHTML = !b ? '' : d === 0
        ? `<span class="chip ok">${icon('check', 13)}Adds up to ${num(b, 0)} g</span>`
        : `<span class="chip warn">${icon('alert', 13)}${num(Math.abs(d), 1)} g ${d > 0 ? 'short of' : 'over'} the ${num(b, 0)} g batch size</span>`;
    }

    drawEd();
    $('[data-c]', m.el).onclick = () => m.close();
    const sv = $('[data-s]', m.el);
    if (sv) sv.onclick = async () => {
      const er = $('#er', ed); er.hidden = true;
      const fail = t => { er.textContent = t; er.hidden = false; };
      const batch = Number(st.batchSizeG);
      if (!(batch > 0)) return fail('Enter the standard batch size in grams.');
      const lines = st.lines.filter(l => l.materialId || l.qtyG !== '');
      if (!lines.length) return fail('Add at least one material.');
      if (lines.some(l => !l.materialId || !(Number(l.qtyG) > 0))) return fail('Every line needs a material and a quantity above zero.');
      if (new Set(lines.map(l => l.materialId)).size !== lines.length) return fail('A material is listed twice. Combine the quantities into one line.');
      sv.disabled = true; sv.textContent = 'Saving…';
      try {
        await save('boms', productId, { productId, batchSizeG: batch, lines: lines.map(l => ({ materialId: l.materialId, qtyG: Number(l.qtyG) })), active: true });
        toast('BOM saved'); m.close();
      } catch (e) { fail(e.message || 'Could not save.'); sv.disabled = false; sv.textContent = 'Save BOM'; }
    };
  }

  draw();
  const offs = ['boms', 'products', 'materials'].map(n => onChange(n, draw));
  return () => offs.forEach(f => f());
}
