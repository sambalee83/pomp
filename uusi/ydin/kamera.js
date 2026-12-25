// @ts-check
// Kamera: linssin valinta, käynnistys ja näytön pitäminen hereillä. Kuvaa ei tallenneta eikä lähetetä.

/** @typedef {{id:string, nimi:string, laji:'laaja'|'tavallinen'|'etu'|'muu'}} Linssi */

/** iPhone nimeää linssit puhelimen kielellä, esim. "Back Ultra Wide Camera" tai "Ultralaajakulmainen takakamera". @param {string} nimi */
export function linssinLaji(nimi) {
  const n = nimi.toLowerCase(), taka = /back|rear|environment|taka/.test(n);
  if (/front|etu|facetime|user|desk view|työpöyt/.test(n)) return 'etu';
  if (/ultra/.test(n)) return 'laaja';
  // Yhdistelmäkamerat (Dual, Triple, kaksois-, kolmois-) ja telekamera eivät ole tavallinen linssi
  if (taka) return /dual|triple|tele|kaksois|kolmois/.test(n) ? 'muu' : 'tavallinen';
  return 'muu';
}

/** Linssit. Nimet näkyvät vasta, kun kameralupa on annettu. @returns {Promise<Linssi[]>} */
export async function linssit() {
  const l = await navigator.mediaDevices.enumerateDevices();
  return l.filter((d) => d.kind === 'videoinput').map((d) => ({ id: d.deviceId, nimi: d.label || 'Kamera', laji: linssinLaji(d.label || '') }));
}

/** @param {HTMLVideoElement} video */
export function sulje(video) {
  if (video.srcObject instanceof MediaStream) video.srcObject.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}

/** Avaa kameran. Ilman linssiä käytetään puhelimen takakameraa. Jos valittu linssi ei aukea, käytetään oletusta.
 * @param {HTMLVideoElement} video @param {typeof import('../asetukset.js').ASETUKSET} a @param {string|null} linssi deviceId
 * @param {number} [yrityksia] kamera voi olla hetken varattu edellisen sulkemisen jäljiltä
 * @returns {Promise<{nimi:string, id:string}>} */
export async function avaa(video, a, linssi = null, yrityksia = 4) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(window.isSecureContext ? 'Tämä selain ei tue kameraa.' : 'Kamera toimii vain https-osoitteessa.');
  }
  sulje(video);
  const k = a.kamera, koko = { width: { ideal: k.leveys }, height: { ideal: k.korkeus }, frameRate: { ideal: k.kuvaaSekunnissa } };
  /** @type {MediaStream} */ let virta;
  try {
    virta = await navigator.mediaDevices.getUserMedia({ audio: false, video: linssi ? { deviceId: { exact: linssi }, ...koko } : { facingMode: { ideal: 'environment' }, ...koko } });
  } catch (e) {
    const nimi = e instanceof Error ? e.name : '';
    if (nimi === 'NotReadableError' && yrityksia > 1) { await new Promise((q) => setTimeout(q, 500)); return avaa(video, a, linssi, yrityksia - 1); }
    if (linssi && nimi !== 'NotAllowedError') return avaa(video, a, null);
    if (nimi === 'NotAllowedError') throw new Error('Kameran käyttöä ei sallittu. Salli kamera selaimen asetuksista ja lataa sivu uudelleen.');
    if (nimi === 'NotFoundError') throw new Error('Kameraa ei löytynyt.');
    if (nimi === 'NotReadableError') throw new Error('Kamera on toisen ohjelman käytössä.');
    throw e;
  }
  video.srcObject = virta;
  await video.play();
  for (let i = 0; i < 100 && !video.videoWidth; i++) await new Promise((r) => setTimeout(r, 50));
  if (!video.videoWidth) throw new Error('Kamera käynnistyi, mutta kuvaa ei tullut.');
  const raita = virta.getVideoTracks()[0];
  return { nimi: raita.label, id: raita.getSettings().deviceId || '' };
}

/** Näyttö ei sammu pelin aikana. Lupa pitää pyytää uudelleen, kun sivulle palataan. */
export function pidaHereilla() {
  const pyyda = () => { navigator.wakeLock?.request('screen').catch(() => {}); };
  pyyda();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pyyda(); });
}
