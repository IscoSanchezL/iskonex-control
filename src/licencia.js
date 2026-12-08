// Licencia por hotel: escribe y lee license/current en el proyecto de Firebase DEL HOTEL, con una segunda app de Firebase
// que entra con el Google del dueño (esa cuenta debe ser administrador del hotel: users/{uid} con rol admin; Hotelex solo deja cambiar la licencia al admin).
// La app secundaria se abre y se cierra en cada operación: no queda ninguna sesión del hotel guardada.
import { initializeApp, getApps, deleteApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { licenciaDe } from './modelo.js';
import { validarFicha } from './ficha.js';

async function conHotel(inst, fn) {
  const cfg = inst.firebase_config;
  if (!cfg) throw new Error('Este hotel no tiene la configuración web de Firebase. Péguela en su ficha.');
  const name = `hotel-${cfg.projectId}-${Date.now()}`;
  const app = getApps().find((a) => a.name === name) || initializeApp(cfg, name);
  try {
    const auth = getAuth(app);
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    const { user } = await signInWithPopup(auth, p); // primera instrucción tras el clic: el navegador permite la ventana
    if (!user.emailVerified || !user.email) throw new Error('La cuenta de Google no tiene el correo verificado.');
    return await fn(getFirestore(app), user.email.toLowerCase());
  } catch (e) {
    if (e?.code === 'permission-denied') throw new Error('El hotel rechazó la operación: su cuenta de Google debe ser administrador de ese hotel (rol admin) y el hotel debe tener las reglas de licencias de Hotelex publicadas.');
    if (e?.code === 'auth/popup-closed-by-user' || e?.code === 'auth/cancelled-popup-request') throw new Error('Cancelado.');
    if (e?.code === 'auth/unauthorized-domain') throw new Error('Autorice control.iskonex.com en los dominios de Auth del hotel.');
    throw e;
  } finally { try { await signOut(getAuth(app)); } catch { /* sin sesión */ } await deleteApp(app).catch(() => {}); }
}

/** Lee la licencia que tiene hoy el hotel (null si no hay documento). */
export const leerLicenciaHotel = (inst) => conHotel(inst, async (db) => { const s = await getDoc(doc(db, 'license', 'current')); return s.exists() ? s.data() : null; });
/** Escribe en el hotel la licencia de Control y la devuelve. */
export const aplicarLicenciaHotel = (inst) => conHotel(inst, async (db, email) => { const lic = licenciaDe(inst, email); validarFicha(lic); await setDoc(doc(db, 'license', 'current'), lic); return lic; });
