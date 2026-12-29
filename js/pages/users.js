import { list, watch, save, onChange } from '../db.js';
import { session, ROLES, ROLE_HELP, createTeammate, resetPassword, friendlyAuthError } from '../auth.js';
import { esc, icon, openForm, confirmBox, toast, emptyState, byName } from '../ui.js';

const roleOpts = Object.entries(ROLES).map(([k, v]) => [k, `${v}: ${ROLE_HELP[k]}`]);

export async function render({ root, setActions }) {
  await watch('users');
  const bar = setActions(`<button class="btn primary" id="add">${icon('plus', 16)}Add person</button>`);
  bar.querySelector('#add').onclick = () => openForm({
    title: 'Add a team member', submitLabel: 'Create login',
    fields: [
      { key: 'name', label: 'Name', required: true, full: true },
      { key: 'email', label: 'Email', type: 'email', required: true, full: true, autocomplete: 'off' },
      { key: 'password', label: 'Temporary password', type: 'text', required: true, full: true, help: 'At least 6 characters. Tell them to change it using Forgot password on the sign-in screen.', autocomplete: 'off' },
      { key: 'role', label: 'Role', type: 'select', options: roleOpts, default: 'staff', full: true }],
    onSave: async v => {
      if (v.password.length < 6) throw new Error('The password needs at least 6 characters.');
      try { await createTeammate({ name: v.name, email: v.email, password: v.password, role: v.role }); }
      catch (e) { throw new Error(friendlyAuthError(e)); }
      toast(`${v.name} can now sign in`);
    }
  });

  function draw() {
    const rows = list('users', { all: true }).slice().sort(byName);
    root.innerHTML = `<section class="panel"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>` +
      rows.map(u => { const me = u.id === session.user.uid; return `<tr class="${u.active === false ? 'off' : ''}"><td><b>${esc(u.name || '')}</b>${me ? ' <span class="chip gold">You</span>' : ''}</td><td>${esc(u.email)}</td>
        <td><span class="chip ${u.role === 'admin' ? 'bad' : u.role === 'staff' ? 'ok' : ''}">${esc(ROLES[u.role] || u.role)}</span></td>
        <td>${u.active === false ? '<span class="chip">Switched off</span>' : '<span class="chip ok">Active</span>'}</td>
        <td class="act"><button class="icon-btn" data-e="${esc(u.id)}" title="Change role" aria-label="Edit ${esc(u.name)}">${icon('edit')}</button><button class="icon-btn" data-r="${esc(u.id)}" title="Send password reset email" aria-label="Reset password for ${esc(u.name)}">${icon('key')}</button></td></tr>`; }).join('') +
      `</tbody></table></div></section><p class="muted" style="font-size:13.5px;margin-top:10px">Switching someone off blocks them from the app straight away. Their past entries stay.</p>`;
    root.querySelectorAll('[data-e]').forEach(b => b.onclick = () => edit(rows.find(r => r.id === b.dataset.e)));
    root.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => {
      const u = rows.find(r => r.id === b.dataset.r);
      try { await resetPassword(u.email); toast(`Password reset email sent to ${u.email}`); } catch (e) { toast(friendlyAuthError(e), 'err'); }
    });
  }

  function edit(u) {
    const me = u.id === session.user.uid;
    openForm({
      title: `Edit ${u.name}`, values: u,
      fields: [{ key: 'name', label: 'Name', required: true, full: true },
        { key: 'role', label: 'Role', type: 'select', options: roleOpts, full: true, disabled: me, help: me ? 'You cannot change your own role.' : '' },
        ...(me ? [] : [{ key: 'active', label: 'Can sign in', type: 'checkbox', full: true, help: 'Turn off to block this person without deleting their history.' }])],
      onSave: async v => {
        const data = { name: v.name };
        if (!me) { data.role = v.role; data.active = v.active; }
        if (!me && u.role === 'admin' && (v.role !== 'admin' || !v.active) && list('users').filter(x => x.role === 'admin' && x.active !== false).length < 2) throw new Error('Keep at least one active administrator.');
        await save('users', u.id, data); toast('Saved');
      }
    });
  }

  draw();
  const off = onChange('users', draw);
  return () => off();
}
