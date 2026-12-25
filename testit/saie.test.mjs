// Liikkeentunnistuksen säie käynnistyy iPhonen selaimilla. Säikeessä ei ole document-oliota, mutta MediaPipe kutsuu sitä,
// jos se luulee selainta vanhaksi Safariksi (esim. iPhonen Chrome). Testissä ovat oikea säie ja oikea MediaPipe-paketti.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const juuri = new URL('../uusi/', import.meta.url), IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
const SELAIMET = {
  Safari: IOS + 'Version/26.1 Mobile/15E148 Safari/604.1',
  Chrome: IOS + 'CriOS/143.0.0.0 Mobile/15E148 Safari/604.1',
  Kotivalikko: IOS + 'Mobile/15E148',
};

/** Käynnistää säikeen ja palauttaa virheen. Käynnistys päättyy aina siihen, että WebAssembly-osaa ei ladata. */
async function kaynnista(kirjasto, userAgent) {
  const viestit = [], g = { console, URL, Response, TextEncoder, TextDecoder, WebAssembly, performance, setTimeout, clearTimeout,
    navigator: { userAgent, platform: 'iPhone' }, location: { href: 'https://esimerkki.test/ydin/tunnistussaie.js', origin: 'https://esimerkki.test' },
    OffscreenCanvas: class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return null; } },
    XMLHttpRequest: class { open() {} }, fetch: async () => { throw new Error('LATAUS'); }, postMessage: (m) => viestit.push(m) };
  g.self = g; vm.createContext(g);
  g.importScripts = (u) => {
    if (!u.endsWith('vision_bundle.js')) throw new Error('LATAUS');
    vm.runInContext('(function(exports){' + fs.readFileSync(new URL('vendor/' + kirjasto + '/vision_bundle.js', juuri), 'utf8') + '\n})(self.exports)', g);
  };
  vm.runInContext(fs.readFileSync(new URL('ydin/tunnistussaie.js', juuri), 'utf8'), g);
  await g.onmessage({ data: { tyyppi: 'alku', kirjasto: 'https://esimerkki.test/vendor/' + kirjasto, malli: 'https://esimerkki.test/malli.task', kiihdytys: 'GPU', luottamus: 0.5 } });
  return viestit;
}

for (const kirjasto of ['mediapipe-0.10.14', 'mediapipe-1.3.0']) for (const [nimi, ua] of Object.entries(SELAIMET)) {
  test(`${kirjasto} ei tarvitse document-oliota: iPhone ${nimi}`, async () => {
    const v = await kaynnista(kirjasto, ua);
    assert.equal(v.length, 1);
    assert.match(v[0].viesti, /LATAUS/);       // pääsi selaintarkistuksen ohi latausvaiheeseen
  });
}
