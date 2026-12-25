// @ts-nocheck: säikeen ympäristö on eri kuin sivun, eikä tarkistin tunne MediaPipen pakettia.
// Tunnistus omassa säikeessä: piirto ei koskaan odota sitä. Tavallinen (ei moduuli-) säie, koska MediaPipe lataa osansa importScripts-komennolla.
/* global importScripts */

// Yksityisyys: MediaPipen uudet versiot lähettäisivät käyttötilastoja Googlelle. Täältä ei pääse mitään ulos:
// vain oman sivuston tiedostojen lukeminen on sallittu.
const oma = (u) => { const o = new URL(typeof u === 'string' || u instanceof URL ? u : u.url, self.location.href); return o.origin === self.location.origin || o.protocol === 'blob:' || o.protocol === 'data:'; };
let estetty = 0;
const haku = self.fetch.bind(self);
self.fetch = (u, o) => (oma(u) ? haku(u, o) : (estetty++, Promise.reject(new TypeError('Estetty: ulkoinen osoite'))));
const avaus = XMLHttpRequest.prototype.open;
XMLHttpRequest.prototype.open = function (m, u, ...loput) { if (!oma(u)) { estetty++; throw new TypeError('Estetty: ulkoinen osoite'); } return avaus.call(this, m, u, ...loput); };
if (self.navigator && 'sendBeacon' in self.navigator) self.navigator.sendBeacon = () => { estetty++; return false; };
self.WebSocket = undefined; self.EventSource = undefined;

let malli = null;
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.tyyppi === 'alku') {
      self.exports = {};                       // MediaPipen paketti kirjoittaa tähän
      importScripts(m.kirjasto + '/vision_bundle.js');
      const v = self.exports, osat = await v.FilesetResolver.forVisionTasks(m.kirjasto + '/wasm');
      // Kangas annetaan aina itse. Muuten MediaPipe päättelee selaimen nimestä, onko OffscreenCanvas käytössä, ja erehtyy
      // esim. iPhonen Chromessa: se kutsuu document-oliota, jota säikeessä ei ole.
      const tee = (kiihdytys) => v.PoseLandmarker.createFromOptions(osat, {
        canvas: new OffscreenCanvas(1, 1),
        baseOptions: { modelAssetPath: m.malli, delegate: kiihdytys }, runningMode: 'VIDEO', numPoses: 1,
        minPoseDetectionConfidence: m.luottamus, minPosePresenceConfidence: m.luottamus, minTrackingConfidence: m.luottamus,
      });
      let kiihdytys = m.kiihdytys;
      try { malli = await tee(kiihdytys); } catch (virhe) {
        if (kiihdytys !== 'GPU') throw virhe;
        kiihdytys = 'CPU'; malli = await tee(kiihdytys);
      }
      self.postMessage({ tyyppi: 'valmis', kiihdytys });
    } else if (m.tyyppi === 'kuva') {
      const t0 = performance.now(), r = malli.detectForVideo(m.kuva, m.t);
      m.kuva.close();
      const p = r && r.landmarks && r.landmarks[0];
      self.postMessage({ tyyppi: 'tulos', t: m.t, ms: performance.now() - t0, estetty, p: p ? p.map((q) => [q.x, q.y, q.visibility ?? 1]) : null });
    } else if (m.tyyppi === 'estotesti') {     // selaintesti: ulos ei pääse
      const ulos = await self.fetch('https://example.invalid/').then(() => 'pääsi', () => 'estetty');
      const ennen = estetty; if (malli) malli.close();                 // sulkeminen yrittää lähettää kertyneet tilastot
      await new Promise((r) => setTimeout(r, 300));
      self.postMessage({ tyyppi: 'esto', ulos, tilastot: estetty - ennen });
    }
  } catch (virhe) {
    if (m.kuva) try { m.kuva.close(); } catch { /* jo suljettu */ }
    self.postMessage({ tyyppi: 'virhe', viesti: String((virhe && virhe.message) || virhe) });
  }
};
