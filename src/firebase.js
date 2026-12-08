// Conexión a Firebase (proyecto iskonex-control). La configuración la inyecta la compilación (scripts/build.mjs).
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, setDoc, collection, writeBatch, runTransaction, query, where, orderBy, limit } from 'firebase/firestore';

/* global __FIREBASE_CONFIG__, __EMULATOR__ */
const app = initializeApp(__FIREBASE_CONFIG__);
export const auth = getAuth(app);
export const db = getFirestore(app);
if (__EMULATOR__) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8086);
}
export const EMULATOR = __EMULATOR__;

export const loginGoogle = () => {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, p);
};
/** Solo en el emulador (pruebas): entra con una cuenta de Google falsa. */
export const loginEmulador = (email) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: `emu-${email}`, email, email_verified: true })));
export { signOut, onAuthStateChanged, doc, getDoc, getDocs, setDoc, collection, writeBatch, runTransaction, query, where, orderBy, limit };
