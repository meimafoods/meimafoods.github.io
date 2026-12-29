// App shell: sign-in screens, sidebar, router.
import { configured } from './firebase.js';
import { session, onSession, login, logout, resetPassword, createFirstAdmin, friendlyAuthError, role, ROLES, isAdmin, canSeeMoney, watchList } from './auth.js';
import { watch, getSettings } from './db.js';
import { esc, $, $$, icon, toast, emptyState } from './ui.js';

const app = document.getElementById('app');
let setupErr = ''; // kept across redraws so a failed setup keeps its message
let busy = false; // true while the first-admin form is submitting, so sign-in events do not redraw it

/* ---------- navigation ---------- */
const NAV = [
  { group: 'Overview', items: [{ id: 'home', label: 'Dashboard', icon: 'home' }] },
  { group: 'Daily work', items: [
    { id: 'purchase', label: 'Purchase', icon: 'cart', money: true, soon: 'Record raw material bills with the rate you paid, and pay vendors in part or in full.' },
    { id: 'stock', label: 'Stock', icon: 'box', soon: 'Live raw material stock at weighted average rates, adjustments, and ingredient price history.' },
    { id: 'production', label: 'Production', icon: 'factory', soon: 'Issue BOM materials for one or more batches, then record grinder output, pockets and batch charges.' },
    { id: 'sales', label: 'Sales & invoices', icon: 'receipt', money: true, soon: 'Finished pockets, invoices at cost plus margin, PDF invoices and customer payments.' }
  ] },
  { group: 'Money', items: [
    { id: 'cash', label: 'Cash & expenses', icon: 'wallet', money: true, soon: 'Account balances, cash flow with running balance, what you owe and other expenses.' },
    { id: 'reports', label: 'Reports', icon: 'chart', money: true, soon: 'Profit and loss, income, expense, stock value and batch reports.' }
  ] },
  { group: 'Setup', items: [
    { id: 'masters', label: 'Masters', icon: 'layers' },
    { id: 'settings', label: 'Settings', icon: 'sliders', admin: true },
    { id: 'users', label: 'Team', icon: 'users', admin: true }
  ] }
];
const TITLES = { home: ['Dashboard', ''], masters: ['Masters', 'Materials, products, bills of materials, vendors and customers'], settings: ['Settings', 'Company details, FSSAI, GST and billing defaults'], users: ['Team', 'Who can sign in and what they can do'] };

const PAGES = {
  home: () => import('./pages/home.js'),
  masters: () => import('./pages/masters.js'),
  settings: () => import('./pages/settings.js'),
  users: () => import('./pages/users.js')
};

/* ---------- boot ---------- */
if (!configured) renderConfigHelp();
else {
  app.innerHTML = `<div class="splash"><img src="assets/logo-mark.png" alt="MeiMa"></div>`;
  window.addEventListener('hashchange', route);
  onSession(async (state, err) => {
    if (busy) return;
    if (state === 'ready') return startApp();
    if (state === 'out') return location.hash === '#/setup' ? renderSetup(false) : renderLogin();
    if (state === 'noprofile') return renderSetup(true);
    if (state === 'disabled') return renderBlocked('Your access has been switched off', 'Ask the administrator to turn your login back on.');
    renderBlocked('Could not load your profile', friendlyAuthError(err));
  });
}

function renderConfigHelp() {
  app.innerHTML = `<div class="auth-form" style="min-height:100vh"><div class="auth-card"><img class="mobile-logo" style="display:block" src="assets/logo-mark.png" alt="MeiMa">
    <h1>Connect Firebase</h1><p class="muted">Open <b>js/firebase-config.js</b> and paste your Firebase web app config, then reload this page. Step 5 of SETUP.md shows where to find it.</p></div></div>`;
}

/* ---------- auth screens ---------- */
function authLayout(inner) {
  app.innerHTML = `<div class="auth"><section class="auth-brand"><div><img src="assets/logo-mark.png" alt="MeiMa"><p class="tagline">The true aroma in every dish</p><h2>Every batch, bill and rupee in one place.</h2>
    <p>Purchases, production, stock, invoices and cash for Meima Foods, working together.</p></div><small style="color:#86a08b">Meima Foods operations</small></section>
    <section class="auth-form"><div class="auth-card"><img class="mobile-logo" src="assets/logo-mark.png" alt="MeiMa">${inner}</div></section></div>`;
}

function renderLogin() {
  authLayout(`<h1>Sign in</h1><p class="muted" style="margin:0">Use the email and password your administrator gave you.</p>
    <form id="lf" novalidate>
      <label class="fld"><span class="lbl">Email</span><input id="em" type="email" autocomplete="username" required></label>
      <label class="fld"><span class="lbl">Password</span><input id="pw" type="password" autocomplete="current-password" required></label>
      <div class="form-err" id="er" hidden></div>
      <button class="btn primary" id="go" type="submit">Sign in</button>
    </form>
    <div class="alt"><a href="#" id="fp">Forgot password?</a></div>`);
  const er = $('#er');
  const show = m => { er.textContent = m; er.hidden = false; };
  $('#em').focus();
  $('#lf').onsubmit = async e => {
    e.preventDefault(); er.hidden = true;
    const email = $('#em').value, pw = $('#pw').value;
    if (!email || !pw) return show('Enter your email and password.');
    const b = $('#go'); b.disabled = true; b.textContent = 'Signing in…';
    try { await login(email, pw); } catch (x) { show(friendlyAuthError(x)); b.disabled = false; b.textContent = 'Sign in'; }
  };
  $('#fp').onclick = async e => {
    e.preventDefault(); er.hidden = true;
    const email = $('#em').value;
    if (!email) return show('Type your email above first, then choose Forgot password.');
    try { await resetPassword(email); toast('Password reset email sent. Check your inbox.'); } catch (x) { show(friendlyAuthError(x)); }
  };
}

function renderSetup(signedIn) {
  authLayout(`<h1>Set up your system</h1><p class="muted" style="margin:0">${signedIn
    ? 'You are signed in, but there is no profile for you yet. If this is a brand new system, finish setup to become its administrator.'
    : 'Create the first administrator. This only works once, on a brand new system.'}</p>
    <form id="sf" novalidate>
      <label class="fld"><span class="lbl">Your name</span><input id="sn" autocomplete="name"></label>
      ${signedIn ? '' : `<label class="fld"><span class="lbl">Email</span><input id="se" type="email" autocomplete="username"></label>
      <label class="fld"><span class="lbl">Password</span><input id="sp" type="password" autocomplete="new-password"><small class="help">At least 6 characters.</small></label>`}
      <div class="form-err" id="er" hidden></div>
      <button class="btn primary" id="go" type="submit">Create administrator</button>
    </form>
    <div class="alt">${signedIn ? '<a href="#" id="so">Sign out</a>' : '<a href="#/" id="bk">Back to sign in</a>'}</div>`);
  const er = $('#er'); const show = m => { er.textContent = m; er.hidden = false; };
  $('#sn').focus();
  if (setupErr) show(setupErr);
  if ($('#so')) $('#so').onclick = e => { e.preventDefault(); logout(); };
  if ($('#bk')) $('#bk').onclick = e => { e.preventDefault(); location.hash = ''; renderLogin(); };
  $('#sf').onsubmit = async e => {
    e.preventDefault(); er.hidden = true; setupErr = '';
    const name = $('#sn').value.trim(), email = signedIn ? '' : $('#se').value, password = signedIn ? '' : $('#sp').value;
    if (!name) return show('Enter your name.');
    if (!signedIn && (!email || password.length < 6)) return show('Enter an email and a password of at least 6 characters.');
    const b = $('#go'); b.disabled = true; b.textContent = 'Creating…';
    busy = true;
    try {
      await createFirstAdmin({ name, email, password });
      location.hash = '#/'; location.reload();
    } catch (x) {
      const denied = x && (x.code === 'permission-denied' || /permission/i.test(x.message || ''));
      setupErr = denied ? 'Setup is already complete on this system. Ask your administrator to create your login.' : friendlyAuthError(x);
      if (!signedIn) { try { await logout(); } catch (_) {} } // leave no half-made account signed in
      busy = false;
      renderSetup(signedIn);
    }
  };
}

function renderBlocked(title, text) {
  authLayout(`<h1>${esc(title)}</h1><p class="muted">${esc(text)}</p><button class="btn" id="so">Sign out</button>`);
  $('#so').onclick = () => logout();
}

/* ---------- shell ---------- */
let current = null, cleanup = null;

async function startApp() {
  try { await Promise.all(watchList().map(watch)); }
  catch (e) { return renderBlocked('Could not load your data', friendlyAuthError(e)); }
  const p = session.profile;
  const visible = NAV.map(g => ({ ...g, items: g.items.filter(i => !(i.admin && !isAdmin()) && !(i.money && !canSeeMoney())) })).filter(g => g.items.length);
  app.innerHTML = `<div class="app" id="shell">
    <aside class="side" id="side"><div class="brand"><img src="assets/logo-mark.png" alt="MeiMa"><small>${esc(getSettings().companyName)}</small></div>
      <nav>${visible.map(g => `<div class="grp">${esc(g.group)}</div>` + g.items.map(i => `<a class="nav-a" href="#/${i.id}" data-id="${i.id}">${icon(i.icon)}<span>${esc(i.label)}</span>${i.soon ? '<span class="soon">soon</span>' : ''}</a>`).join('')).join('')}</nav>
      <div class="me"><div class="avatar">${esc((p.name || p.email || '?').trim().charAt(0).toUpperCase())}</div><div><b>${esc(p.name || p.email)}</b><span>${esc(ROLES[p.role] || p.role)}</span></div>
        <button class="icon-btn" id="lo" title="Sign out" aria-label="Sign out">${icon('logout')}</button></div></aside>
    <div class="scrim" id="scrim"></div>
    <div class="main"><header class="top"><button class="icon-btn burger" id="burger" aria-label="Open menu">${icon('menu', 22)}</button>
      <div><h1 id="title"></h1><div class="sub" id="sub"></div></div><div class="top-actions" id="actions"></div></header>
      <main class="view" id="view"></main></div></div>`;
  $('#lo').onclick = () => logout();
  $('#burger').onclick = () => $('#shell').classList.add('open');
  $('#scrim').onclick = () => $('#shell').classList.remove('open');
  route();
}

export function soonOf(id) { for (const g of NAV) for (const i of g.items) if (i.id === id) return i; return null; }

async function route() {
  const shell = $('#shell'); if (!shell) return;
  const parts = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  const id = parts[0] || 'home', params = parts.slice(1);
  const item = soonOf(id);
  if (!item || (item.admin && !isAdmin()) || (item.money && !canSeeMoney())) { location.hash = '#/home'; return; }
  shell.classList.remove('open');
  $$('.nav-a').forEach(a => a.classList.toggle('on', a.dataset.id === id));
  const view = $('#view'), seq = current = Symbol();
  if (cleanup) { try { cleanup(); } catch (_) {} cleanup = null; }
  const [t, s] = TITLES[id] || [item.label, ''];
  $('#title').textContent = t; $('#sub').textContent = s; $('#actions').innerHTML = '';
  document.title = `${t} – Meima Foods`;
  view.innerHTML = '<div class="skel" style="width:40%"></div><div class="skel"></div><div class="skel" style="width:80%"></div>';
  try {
    if (!PAGES[id]) {
      view.innerHTML = `<div class="panel">${emptyState(item.icon, `${item.label} is coming next`, item.soon, `<a class="btn" href="#/home">Back to dashboard</a>`)}</div>`;
      return;
    }
    const mod = await PAGES[id]();
    if (seq !== current) return;
    view.innerHTML = '';
    const ctx = { root: view, params, setHeader: (a, b) => { $('#title').textContent = a; $('#sub').textContent = b || ''; }, setActions: html => { $('#actions').innerHTML = html; return $('#actions'); } };
    const out = await mod.render(ctx);
    if (seq === current && typeof out === 'function') cleanup = out; else if (typeof out === 'function') out();
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="panel">${emptyState('alert', 'This page could not load', e.message || 'Reload and try again.')}</div>`;
  }
}
