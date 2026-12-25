// Ajaa tallenteen liikelogiikan läpi ja mittaa sen: osumaprosentti, väärät tapahtumat ja logiikan oma viive.
// Sama arviointi oikeille tallenteille ja simulaattorille. Suora käyttö: node testit/arvio.mjs [tallenne.json ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASETUKSET } from '../uusi/asetukset.js';
import { Liike } from '../uusi/ydin/liike.js';
import { pisteet } from '../uusi/ydin/tallennin.js';
import { mediaani } from '../uusi/ydin/suodin.js';

const IKKUNA = 2000;            // ms käskystä: lapsi reagoi hitaasti
const PROSENTTI = (a, b) => (b ? Math.round(1000 * a / b) / 10 : null);

// Liikkeen todellinen alku jälkikäteen katsottuna (peli ei tiedä tätä): milloin korkeus viimeksi ylitti seisomatason ennen huippua
function alku(sarja, t0, t1, merkki) {
  const s = sarja.filter((q) => q.t >= t0 && q.t <= t1);
  if (s.length < 5) return null;
  const perus = mediaani(sarja.filter((q) => q.t >= t0 - 1200 && q.t < t0 + 150).map((q) => q.y));
  let h = 0; s.forEach((q, i) => { if ((q.y - perus) * merkki > (s[h].y - perus) * merkki) h = i; });
  const huippu = (s[h].y - perus) * merkki;
  if (huippu < 0.1) return null;                    // lapsi ei tehnyt liikettä
  const raja = merkki > 0 ? 0 : 0.03;
  for (let i = h; i > 0; i--) {
    const a = (s[i - 1].y - perus) * merkki, b = (s[i].y - perus) * merkki;
    if (a <= raja && b > raja) return { t: s[i - 1].t + (s[i].t - s[i - 1].t) * (raja - a) / (b - a), huippu };
  }
  return null;
}

export function arvioi(T, a = ASETUKSET) {
  const L = new Liike(a), tap = [], sarja = [];
  for (const k of T.kehykset) {
    const p = pisteet(k); L.paivita(p, k[0], T.suhde); tap.push(...L.tapahtumat());
    if (p && L.vaihe === 'valmis') { const m = L.mittaa(p, k[0], T.suhde); if (m) sarja.push({ t: k[0], y: (m.hartiat + m.lantio) / 2 / L.U }); }
  }
  const kaytetyt = new Set(), tulos = {};
  for (const [laji, merkki] of [['hyppy', 1], ['kyykky', -1]]) {
    const kaskyt = T.merkit.filter((m) => m.laji === laji), viiveet = []; let osui = 0, tekematta = 0;
    for (const m of kaskyt) {
      const tosi = alku(sarja, m.t - 300, m.t + IKKUNA, merkki);
      const e = tap.find((q) => q.tyyppi === laji && !kaytetyt.has(q) && q.t >= m.t - 300 && q.t <= m.t + IKKUNA);
      if (e) { kaytetyt.add(e); osui++; if (tosi) viiveet.push(e.t - tosi.t); } else if (!tosi) tekematta++;
    }
    tulos[laji] = { kaskyja: kaskyt.length, osui, tekematta, prosentti: PROSENTTI(osui, kaskyt.length - tekematta), viive: viiveet.length ? Math.round(mediaani(viiveet)) : null };
  }
  // Väärät tapahtumat lasketaan aloitusten jälkeen. Hypyn oma ponnistus ja laskeutuminen eivät ole virheitä, mutta ne näytetään.
  const hypyt = tap.filter((q) => q.tyyppi === 'hyppy');
  const ekaKasky = T.merkit.find((m) => !['poistu', 'aloitus'].includes(m.laji)), alkuT = ekaKasky ? ekaKasky.t - ekaKasky.nyt : 0;
  let vaarat = 0, ponnistukset = 0; const virheet = [];
  for (const q of tap) {
    if (!['hyppy', 'kyykky'].includes(q.tyyppi) || kaytetyt.has(q) || q.t < alkuT) continue;
    if (q.tyyppi === 'kyykky' && hypyt.some((h) => h.t - q.t > 0 && h.t - q.t < 600 || q.t - h.t > 0 && q.t - h.t < 900)) { ponnistukset++; continue; }
    vaarat++; virheet.push(`${q.tyyppi}@${Math.round(q.t / 100) / 10}s:${(T.merkit.findLast((m) => m.t - m.nyt <= q.t) || {}).laji}`);
  }
  const min = (T.kehykset.at(-1)[0] - alkuT) / 60000;
  tulos.vaaria = Math.round(10 * vaarat / min) / 10; tulos.virheet = virheet; tulos.ponnistukset = ponnistukset;
  // Jokainen levoton aloitus erikseen puhtaalta pöydältä. Aika siitä, kun ylävartalo näkyi ensi kerran.
  tulos.aloitukset = T.merkit.filter((m) => m.laji === 'aloitus').map((m) => {
    const K = new Liike(a); let eka = null, U = null, valmis = null;
    for (const k of T.kehykset) {
      if (k[0] < m.t || k[0] > m.t + m.kesto) continue;
      const p = pisteet(k); if (eka === null && K.mittaa(p, k[0], T.suhde)) eka = k[0];
      K.paivita(p, k[0], T.suhde);
      if (K.vaihe === 'valmis') { valmis = k[0] - eka; U = K.U; break; }
    }
    return { valmis, U };
  });
  const v = T.kehykset; tulos.kuvaaS = Math.round(10 * v.length / ((v.at(-1)[0] - v[0][0]) / 1000)) / 10;
  return tulos;
}

export function rivi(nimi, r) {
  const l = (x) => `${x.osui}/${x.kaskyja - x.tekematta} (${x.prosentti} %), viive ${x.viive} ms`;
  return `${nimi}\n  hyppy  ${l(r.hyppy)}\n  kyykky ${l(r.kyykky)}\n  vääriä ${r.vaaria}/min ${r.virheet.join(' ')}  (ponnistuskyykkyjä ${r.ponnistukset})\n  aloitukset ${r.aloitukset.map((x) => x.valmis ?? 'EI').join(' ')} ms, ${r.kuvaaS} kuvaa/s`;
}

const KANSIO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'tallenteet');
export const tallenteet = () => (fs.existsSync(KANSIO) ? fs.readdirSync(KANSIO).filter((f) => f.endsWith('.json')).map((f) => path.join(KANSIO, f)) : [])
  .flatMap((f) => { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return (j.tallenteet || [j]).map((T, i) => ({ nimi: `${path.basename(f)} #${i + 1} ${T.kuka} ${T.linssi}`, T })); });

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { tallenne } = await import('./simulaattori.mjs');
  const oikeat = tallenteet();
  for (const { nimi, T } of oikeat) console.log(rivi(nimi, arvioi(T)));
  if (!oikeat.length || process.argv.includes('--sim')) for (let s = 1; s <= 5; s++) console.log(rivi('SIMULAATTORI ' + s, arvioi(tallenne({ siemen: s, koko: s === 5 ? 1.5 : 1 }))));
}
