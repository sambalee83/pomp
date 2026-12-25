import test from 'node:test';
import assert from 'node:assert/strict';
import { ASETUKSET as A } from '../uusi/asetukset.js';
import { Liike, ruudulle } from '../uusi/ydin/liike.js';
import { osuuko } from '../uusi/ydin/osumat.js';
import { LyontiTunnistin, laskeViive, ennakko } from '../uusi/ydin/viive.js';
import { satunnainen } from './simulaattori.mjs';
import { BOTIT, Kasi, Lapsi, kasiPisteiksi } from './botit.mjs';

test('rytmitesti löytää viiveen, vaikka mukana on huteja ja väärin tunnistettuja lyöntejä', () => {
  for (const L of [100, 250, 430]) {
    const r = satunnainen(L), iskut = [], lyonnit = [], T = new LyontiTunnistin();
    for (let i = 0; i < 14; i++) iskut.push(5000 + i * A.rytmitesti.jakso);
    const omat = iskut.slice(4).map((t, i) => t + L + 25 * r.normaali() + (i === 3 ? 260 : 0));   // yksi lyönti myöhässä
    for (let t = 4000; t < 19500; t += 1000 / 30) {
      const e = Math.min(...omat.map((o) => Math.abs(t - o)));
      const l = T.lisaa(0.2 + 1.1 * Math.min(1, e / 220) + 0.02 * r.normaali(), t); if (l !== null) lyonnit.push(l);
    }
    const v = laskeViive(lyonnit, iskut, A);
    assert.ok(v.viive !== null && Math.abs(v.viive - L) < 30, `L=${L}: ${JSON.stringify(v)}`);
  }
});

test('rytmitesti ei keksi viivettä, jos lyönnit ovat miten sattuu', () => {
  const r = satunnainen(3), iskut = Array.from({ length: 20 }, (_, i) => i * 1000);
  assert.equal(laskeViive(Array.from({ length: 16 }, () => r() * 20000), iskut, A).viive, null);
});

// Kohteet syntyvät sinne, mihin pitää kurottaa, ei lepäävän käden päälle (sama sääntö peleihin).
// Kohde liikkuu, lapsi näkee sen vanhana ja liikkeestä tulee tieto myöhässä. Ajetaan oikean liikelogiikan läpi.
function peli(nimi, siemen, hyvitys) {
  const L = new Liike(A), l = new Lapsi({ siemen }), k = new Kasi(BOTIT[nimi], siemen), KETJU = 150; // kamera + tunnistus
  let osumia = 0, kohteita = 0, ed = null, kohde = null;
  const paikka = (t) => (kohde && t >= kohde.t0 ? { x: kohde.x + kohde.vx * (t - kohde.t0) / 1000, y: -0.35 + 0.3 * (t - kohde.t0) / 1000 } : null);
  const r = satunnainen(siemen + 50);
  for (let t = 0; t < 90000; t += 1000 / 30) {
    if (t > 4000 && (!kohde || t - kohde.t0 > 4000)) { kohteita++; kohde = { t0: t, x: r.vali(0.6, 1.1), vx: r.vali(-0.15, 0.35) }; }
    k.askel(t, 1 / 30, paikka);
    const p = kasiPisteiksi(l, k); if (p === undefined) continue;
    const tieto = t + KETJU; L.paivita(p, tieto, l.suhde);
    const h = L.kadet.oikea.nopea, nyt = { t: tieto, x: h.x, y: h.y };
    if (kohde && !kohde.osuttu && ed && L.vaihe === 'valmis' && osuuko(ed, nyt, paikka, 0.3, hyvitys ? 300 : 0, hyvitys ? A.viive.osumaIkkuna : 0)) { kohde.osuttu = true; osumia++; }
    ed = nyt;
  }
  return osumia / kohteita;
}

test('hidas botti osuu vähintään 70 %, tavallinen 85 %, paikallaan seisova ei juuri koskaan', () => {
  const t = Object.fromEntries(['hidas', 'tavallinen', 'paikallaan'].map((n) => [n, (peli(n, 1, true) + peli(n, 2, true)) / 2]));
  console.log('osumat viive hyvitettynä', t);
  // Paikallaan seisova saa osua vahingossa: simulaattorin harhakuva heilauttaa joskus kättä, ja epäselvä osuma on osuma.
  assert.ok(t.hidas >= 0.7 && t.tavallinen >= 0.85 && t.paikallaan <= 0.1, JSON.stringify(t));
});

test('ennakointi on enintään 80 ms ja vaimenee liikkeen pysähtyessä', () => {
  assert.equal(ennakko({ x: 0.1, y: 0 }, 5, 30, A), 0);
  assert.equal(ennakko({ x: 6, y: 0 }, 6, 100, A), 80);
  assert.ok(ennakko({ x: 1.5, y: 0 }, 6, 100, A) < 20);
});

test('suorana ylös ja sivulle ojennettu käsi mahtuu 16:9-kuvaan', () => {
  const ylos = ruudulle({ x: 0.36, y: 1.35 }, A), sivu = ruudulle({ x: 1.6, y: 0 }, A);
  assert.ok(ylos.y < 1 && ylos.y > 0.85, 'ylös ' + ylos.y); assert.ok(sivu.x < 16 / 18 && sivu.x > 0.7, 'sivu ' + sivu.x);
});
