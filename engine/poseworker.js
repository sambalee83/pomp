// Asennon tunnistus erillisessä säikeessä (Web Worker).
// Pääsäie lähettää kameran kuvan, tämä palauttaa pisteet. Näin piirto ei joudu odottamaan tunnistusta.
// Tavallinen (ei moduuli-) worker, koska MediaPipe lataa omat osansa importScripts-komennolla.

let landmarker = null;

self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      self.exports = {};                                   // MediaPipen CommonJS-versio kirjoittaa tähän
      // CDN antaa .cjs-tiedostolle väärän tiedostotyypin, jota selain ei suostu ajamaan suoraan.
      // Haetaan teksti ja ajetaan se oikealla tyypillä.
      const res = await fetch(m.kirjasto + '/vision_bundle.cjs');
      if (!res.ok) throw new Error('MediaPipen lataus epäonnistui (' + res.status + ')');
      const url = URL.createObjectURL(new Blob([await res.text()], { type: 'text/javascript' }));
      importScripts(url);
      URL.revokeObjectURL(url);
      const vision = self.exports;
      const fileset = await vision.FilesetResolver.forVisionTasks(m.kirjasto + '/wasm');
      const make = (d) => vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: m.malli, delegate: d },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: m.luottamus,
        minPosePresenceConfidence: m.luottamus,
        minTrackingConfidence: m.luottamus,
      });
      let used = m.delegate;
      try { landmarker = await make(used); }
      catch (err) {
        if (used !== 'GPU') throw err;
        used = 'CPU';                                       // GPU ei käynnistynyt tällä laitteella
        landmarker = await make(used);
      }
      self.postMessage({ type: 'ready', delegate: used });
    } else if (m.type === 'detect') {
      const t0 = performance.now();
      const r = landmarker.detectForVideo(m.bitmap, m.t);
      m.bitmap.close();
      const ok = r && r.landmarks && r.landmarks[0];
      self.postMessage({
        type: 'result', t: m.t, ms: performance.now() - t0,
        landmarks: ok ? r.landmarks[0] : null,
        world: ok && r.worldLandmarks ? r.worldLandmarks[0] : null,
      });
    } else if (m.type === 'close') {
      if (landmarker) landmarker.close();
      self.close();
    }
  } catch (err) {
    if (m.bitmap) try { m.bitmap.close(); } catch (e2) { /* jo suljettu */ }
    self.postMessage({ type: 'error', stage: m.type, message: String(err && err.message || err) });
  }
};
