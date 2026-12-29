// Data layer. Each collection is streamed once and kept in memory, so pages render instantly
// and every change (yours or a teammate's) appears live without reloading.
import { db, collection, doc, setDoc, getDoc, onSnapshot, serverTimestamp } from './firebase.js';
import { session } from './auth.js';

const stores = {};

export function watch(name) {
  if (stores[name]) return stores[name].ready;
  const s = stores[name] = { items: [], map: new Map(), subs: new Set(), ready: null };
  s.ready = new Promise((resolve, reject) => {
    let first = true;
    onSnapshot(collection(db, name), snap => {
      s.map = new Map(snap.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
      s.items = [...s.map.values()];
      s.subs.forEach(fn => fn());
      if (first) { first = false; resolve(); }
    }, err => {
      delete stores[name];
      if (first) { first = false; reject(err); } else console.error(err);
    });
  });
  return s.ready;
}

export const list = (name, { all = false } = {}) => ((stores[name] && stores[name].items) || []).filter(x => all || x.active !== false);
export const byId = (name, id) => stores[name] && stores[name].map.get(id);
export const onChange = (name, fn) => {
  const s = stores[name]; if (!s) return () => {};
  s.subs.add(fn); return () => s.subs.delete(fn);
};

const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** Create or update a document. Returns its id. */
export async function save(name, id, data) {
  const uid = session.user ? session.user.uid : null;
  const ref = id ? doc(db, name, id) : doc(collection(db, name));
  const exists = id ? !!byId(name, id) : false;
  await setDoc(ref, clean({
    ...data,
    updatedAt: serverTimestamp(), updatedBy: uid,
    ...(exists ? {} : { createdAt: serverTimestamp(), createdBy: uid })
  }), { merge: true });
  return ref.id;
}

export const setActive = (name, id, active) => save(name, id, { active });
export const readOnce = async (name, id) => { const s = await getDoc(doc(db, name, id)); return s.exists() ? { id: s.id, ...s.data() } : null; };

export const DEFAULT_SETTINGS = {
  companyName: 'Meima Foods', tagline: 'The true aroma in every dish', address: '', phone: '', email: '',
  fssai: '', gstEnabled: false, gstin: '', invoicePrefix: 'MEI', defaultMarginPercent: 10, defaultPocketSizeG: 300
};
export const getSettings = () => ({ ...DEFAULT_SETTINGS, ...(byId('settings', 'main') || {}) });
