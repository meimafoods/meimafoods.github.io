// Sign-in, roles, first-admin setup and team management.
import {
  auth, db, firebaseConfig, initializeApp, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  createUserWithEmailAndPassword, sendPasswordResetEmail, doc, getDoc, setDoc, writeBatch, serverTimestamp
} from './firebase.js';

export const session = { user: null, profile: null };

export const ROLES = { admin: 'Admin', staff: 'Staff', viewer: 'Viewer' };
export const ROLE_HELP = {
  admin: 'Full access, including settings, masters and users.',
  staff: 'Can record purchases, production, sales and payments. Cannot change settings or users.',
  viewer: 'Can view stock, production and products only. No money or customer details.'
};
const WRITE = { materials: ['admin', 'staff'], vendors: ['admin', 'staff'] };
export const role = () => (session.profile && session.profile.role) || 'viewer';
export const isAdmin = () => role() === 'admin';
export const canWrite = coll => (WRITE[coll] || ['admin']).includes(role());
export const canSeeMoney = () => role() !== 'viewer';

/** Collections each role may read (matches firestore.rules). */
export const watchList = () => {
  const base = ['settings', 'materials', 'products', 'boms', 'chargeTypes'];
  return role() === 'viewer' ? base : [...base, 'vendors', 'customers', 'accounts'];
};

export function friendlyAuthError(e) {
  const c = (e && e.code) || '';
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].includes(c)) return 'Email or password is not correct.';
  if (c === 'auth/too-many-requests') return 'Too many attempts. Wait a few minutes and try again.';
  if (c === 'auth/network-request-failed') return 'No internet connection. Check your network and try again.';
  if (c === 'auth/email-already-in-use') return 'That email already has a login.';
  if (c === 'auth/weak-password') return 'Choose a password with at least 6 characters.';
  if (c === 'auth/operation-not-allowed') return 'Email and password sign-in is switched off. Turn it on under Authentication in the Firebase console.';
  if (c === 'permission-denied' || /permission/i.test((e && e.message) || '')) return 'Not allowed. The security rules may not be published yet, or your role does not permit this.';
  return (e && e.message) || 'Something went wrong. Please try again.';
}

/** cb(state, extra): 'out' | 'ready' | 'disabled' | 'noprofile' | 'error' */
export function onSession(cb) {
  onAuthStateChanged(auth, async u => {
    session.user = u; session.profile = null;
    if (!u) return cb('out');
    try {
      const s = await getDoc(doc(db, 'users', u.uid));
      if (!s.exists()) return cb('noprofile');
      session.profile = { id: u.uid, ...s.data() };
      cb(session.profile.active === false ? 'disabled' : 'ready');
    } catch (e) { console.error(e); cb('error', e); }
  });
}

export const login = (email, password) => signInWithEmailAndPassword(auth, email.trim(), password);
export const logout = () => signOut(auth);
export const resetPassword = email => sendPasswordResetEmail(auth, email.trim());

/** First-ever admin. Works once: the rules reject it after system/bootstrap exists. */
export async function createFirstAdmin({ name, email, password }) {
  let user = auth.currentUser;
  if (!user) user = (await createUserWithEmailAndPassword(auth, email.trim(), password)).user;
  const b = writeBatch(db);
  b.set(doc(db, 'users', user.uid), { name, email: user.email, role: 'admin', active: true, createdAt: serverTimestamp() });
  b.set(doc(db, 'system', 'bootstrap'), { by: user.uid, at: serverTimestamp() });
  await b.commit();
}

/** Admin adds a teammate without being signed out (uses a second, temporary app instance). */
export async function createTeammate({ name, email, password, role: r }) {
  const second = initializeApp(firebaseConfig, 'second-' + Date.now());
  const a2 = getAuth(second);
  try {
    const cred = await createUserWithEmailAndPassword(a2, email.trim(), password);
    await setDoc(doc(db, 'users', cred.user.uid), { name, email: cred.user.email, role: r, active: true, createdAt: serverTimestamp(), createdBy: session.user.uid });
    await signOut(a2);
  } catch (e) { try { await signOut(a2); } catch (_) {} throw e; }
}
