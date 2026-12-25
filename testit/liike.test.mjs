// Aja: node --test testit/*.test.mjs
// Simulaattorin rajat ovat samat kuin POMP-UUSIKSI.md luvussa 5.5 ja 10. Oikeat tallenteet testataan, kun niitä on kansiossa tallenteet/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ASETUKSET as A } from '../uusi/asetukset.js';
import { Liike } from '../uusi/ydin/liike.js';
import { mediaani } from '../uusi/ydin/suodin.js';
import { tallenne, Lapsi, hypynKorkeus } from './simulaattori.mjs';
import { arvioi, rivi, tallenteet } from './arvio.mjs';

function portti(nimi, tulokset) {
  for (const r of tulokset) console.log(rivi(nimi, r));
  const sum = (f) => tulokset.reduce((s, r) => s + f(r), 0);
  for (const [laji, raja] of [['hyppy', 100], ['kyykky', 130]]) {
    const osuus = sum((r) => r[laji].osui) / sum((r) => r[laji].kaskyja - r[laji].tekematta), viive = mediaani(tulokset.map((r) => r[laji].viive));
    assert.ok(osuus >= 0.95, `${laji}: ${(osuus * 100).toFixed(1)} % (vaaditaan 95)`);
    assert.ok(viive <= raja, `${laji}: viive ${viive} ms (enintään ${raja})`);
  }
  const vaaria = sum((r) => r.vaaria) / tulokset.length;
  assert.ok(vaaria <= 1, `vääriä ${vaaria.toFixed(1)}/min (enintään 1)`);
  for (const r of tulokset) for (const a of r.aloitukset) assert.ok(a.valmis !== null && a.valmis < 4000, 'kalibrointi: ' + a.valmis);
}

test('likainen simulaattori: lapsi', () => portti('lapsi', [1, 2, 3].map((siemen) => arvioi(tallenne({ siemen })))));
test('likainen simulaattori: aikuinen kauempaa', () => portti('aikuinen', [arvioi(tallenne({ siemen: 11, koko: 1.5, kuvaM: 3.2 }))]));

const oikeat = tallenteet();
test('oikeat tallenteet', { skip: oikeat.length ? false : 'ei tallenteita vielä (kohta A)' }, () => {
  for (const { nimi, T } of oikeat) portti(nimi, [arvioi(T)]);
});

function aja(L, lapsi, tila, t0, t1) {
  const tap = [];
  for (let t = t0; t < t1; t += 1000 / lapsi.fps) { const k = lapsi.kehys(tila((t - t0) / 1000)); if (k !== undefined) { L.paivita(k, t, lapsi.suhde); tap.push(...L.tapahtumat().map((e) => e.tyyppi)); } }
  return tap;
}

test('käsien nosto, nyökkäys ja varpaille nousu eivät ole hyppy tai kyykky', () => {
  const L = new Liike(A), l = new Lapsi({ siemen: 4 });
  aja(L, l, () => ({}), 0, 4000);
  const tap = aja(L, l, (s) => ({ oikea: [0.05, -0.33 + 0.7 * Math.abs(Math.sin(s * 5))], vasen: [0.05, -0.33 + 0.7 * Math.abs(Math.sin(s * 5))], y: 0.04 * Math.abs(Math.sin(s * 2)), kumarrus: 0.25 * Math.sin(s * 2) }), 4000, 24000);
  assert.deepEqual(tap.filter((e) => e === 'hyppy' || e === 'kyykky'), []);
});

test('kyykystä nousu ei ole hyppy, ja perättäiset hypyt tunnistuvat kaikki', () => {
  const L = new Liike(A), l = new Lapsi({ siemen: 6, katkoja: 0 });
  aja(L, l, () => ({}), 0, 4000);
  const kyykyt = aja(L, l, (s) => ({ kyykky: 0.2 * Math.max(0, Math.sin(s * 3)) ** 2 }), 4000, 14000);
  assert.ok(!kyykyt.includes('hyppy'));
  assert.equal(kyykyt.filter((e) => e === 'kyykky').length, 5);
  aja(L, l, () => ({}), 14000, 15000);
  const hypyt = aja(L, l, (s) => { const y = hypynKorkeus((s % 0.9) - 0.4, 0.1, 0.04); return y >= 0 ? { y } : { kyykky: -y }; }, 15000, 24000);
  assert.ok(hypyt.filter((e) => e === 'hyppy').length >= 9, String(hypyt));
});

test('jalat eivät näy: puolivartalotila, hyppy toimii silti', () => {
  const L = new Liike(A), l = new Lapsi({ siemen: 7, jalatNakyy: false });
  aja(L, l, () => ({}), 0, 4000);
  assert.equal(L.vaihe, 'valmis'); assert.equal(L.puolivartalo, true);
  const tap = aja(L, l, (s) => ({ y: Math.max(0, hypynKorkeus(s - 0.5, 0.12)) }), 4000, 6000);
  assert.ok(tap.includes('hyppy'));
});

test('kadonnut pelaaja: peli pysähtyy ja jatkuu itsestään, vaikka etäisyys muuttuu', () => {
  const L = new Liike(A), l = new Lapsi({ siemen: 8 });
  aja(L, l, () => ({}), 0, 4000);
  assert.ok(aja(L, l, () => ({ poissa: true }), 4000, 7000).includes('poissa'));
  l.kuvaM = 2.1;
  const tap = aja(L, l, () => ({}), 7000, 9000);
  assert.ok(tap.includes('palasi')); assert.ok(!tap.includes('hyppy') && !tap.includes('kyykky')); assert.ok(L.lasna);
});

test('peilikuva: lapsen oikea käsi on ruudun oikealla, ja yksi harhakuva ei heilauta kättä', () => {
  const L = new Liike(A), l = new Lapsi({ siemen: 9, harhoja: 0, katkoja: 0, kohina: 0.001 });
  aja(L, l, () => ({ oikea: [0.3, 0] }), 0, 4000);
  assert.ok(L.kadet.oikea.nopea.x > 0.9 && L.kadet.vasen.nopea.x < 0);
  const ennen = L.kadet.oikea.nopea.x, k = l.kehys({ oikea: [-0.6, 0.6] });
  if (k) L.paivita(k, 4033, l.suhde);
  assert.ok(Math.abs(L.kadet.oikea.nopea.x - ennen) < 0.1);
});
