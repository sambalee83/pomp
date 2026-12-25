// @ts-check
// Muisti tällä laitteella: mittaustulokset (localStorage) ja tallenteet (IndexedDB). Mitään ei lähetetä minnekään.
const AVAIN = 'pomp2';

/** @returns {Record<string, any>} */
export function lue() { try { return JSON.parse(localStorage.getItem(AVAIN) || '{}'); } catch { return {}; } }
/** @param {Record<string, any>} muutos */
export function kirjoita(muutos) { try { localStorage.setItem(AVAIN, JSON.stringify({ ...lue(), ...muutos })); } catch { /* yksityinen selaus */ } }

/** @param {IDBTransactionMode} tapa @param {(s:IDBObjectStore)=>IDBRequest} f @returns {Promise<any>} */
const kanta = (tapa, f) => new Promise((ok, ei) => {
  const a = indexedDB.open(AVAIN, 1);
  a.onupgradeneeded = () => a.result.createObjectStore('tallenteet', { autoIncrement: true });
  a.onerror = () => ei(a.error);
  a.onsuccess = () => {
    const tx = a.result.transaction('tallenteet', tapa), r = f(tx.objectStore('tallenteet'));
    tx.oncomplete = () => { a.result.close(); ok(r.result); }; tx.onerror = () => { a.result.close(); ei(tx.error); };
  };
});
/** @param {import('./tallennin.js').Tallenne} t */
export const talleta = (t) => kanta('readwrite', (s) => s.add(t));
/** @returns {Promise<import('./tallennin.js').Tallenne[]>} */
export const tallenteet = () => kanta('readonly', (s) => s.getAll());
export const poistaTallenteet = () => kanta('readwrite', (s) => s.clear());
