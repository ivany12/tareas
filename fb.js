/* Shivo's Tareas · conexión con Firebase (un solo lugar para versiones y helpers). Módulo ES. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, getDoc, getDocFromServer, getDocs, setDoc, updateDoc, onSnapshot, query, where, limit, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const LOCAL = window.TAREAS_LOCAL || 'shivos';
const app = initializeApp(window.FIREBASE_CONFIG);
const auth = getAuth(app);
// Caché local persistente: si se cae el wifi, la tablet sigue anotando y sube todo al volver.
let db;
try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (e) { db = initializeFirestore(app, {}); }

const local = () => doc(db, 'tareas', LOCAL);
const path = p => doc(db, 'tareas', LOCAL, ...p.split('/'));

/* Mismo contrato que usa la app: doc(p).set/update/get/onSnapshot y collection(c).where().limit().get() */
export function makeDb() {
  return {
    doc(p) {
      const r = path(p);
      const isEv = p.startsWith('ev/');
      return {
        set: d => setDoc(r, isEv ? Object.assign({}, d, { st: serverTimestamp() }) : d),
        // update = fusión profunda: sumar una tarea al mapa "runs" no pisa las demás
        update: d => setDoc(r, d, { merge: true }),
        get: () => getDoc(r).then(s => ({ exists: s.exists(), data: () => s.data(), metadata: s.metadata })),
        onSnapshot: (ok, err) => onSnapshot(r, { includeMetadataChanges: true }, s => ok({ exists: s.exists(), data: () => s.data(), metadata: s.metadata }), err)
      };
    },
    collection(c) {
      const parts = [];
      const api = {
        where(f, o, v) { parts.push(where(f, o, v)); return api; },
        limit(n) { parts.push(limit(n)); return api; },
        get: () => getDocs(query(collection(db, 'tareas', LOCAL, c), ...parts)).then(s => ({ docs: s.docs.map(x => ({ id: x.id, data: () => x.data() })), forEach: f => s.docs.forEach(x => f({ id: x.id, data: () => x.data() })) }))
      };
      return api;
    }
  };
}

/* Hora del servidor: se escribe un sello del servidor y se lee de vuelta. */
export async function ping() {
  const u = auth.currentUser; if (!u) throw new Error('no-user');
  const r = path('clock/' + u.uid);
  const t0 = performance.now();
  await setDoc(r, { t: serverTimestamp() });
  const s = await getDocFromServer(r);
  const t1 = performance.now();
  return { ms: s.data().t.toMillis(), t0, t1 };
}

/* Local (documento tareas/{local}): dueño + cuentas con acceso */
export const localDoc = () => getDoc(local()).then(s => s.exists() ? s.data() : null);
export const setStaff = list => updateDoc(local(), { staff: list });
export async function createLocal(owner, seed) {
  await setDoc(local(), { owner, staff: [owner], name: (seed && seed.local) || "SHIVO'S", createdAt: serverTimestamp() });
  await setDoc(path('config/main'), seed);
}

/* Fotos de evidencia: un documento por foto, solo se agregan */
export const putPhoto = (id, d, by) => setDoc(path('fotos/' + id), { d, by: by || '', st: serverTimestamp() }).catch(e => console.warn('foto', e && e.code));
export const photo = id => getDoc(path('fotos/' + id)).then(s => s.exists() ? s.data().d : null);

/* Sesión de Google */
getRedirectResult(auth).catch(() => { });
export function login() {
  const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, p).catch(e => { if (/popup-blocked|cancelled-popup|operation-not-supported/.test(e.code)) return signInWithRedirect(auth, p); });
}
export const onUser = cb => onAuthStateChanged(auth, cb);
export const logout = () => signOut(auth).then(() => location.reload());
