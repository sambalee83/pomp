// @ts-check
// Vaihe 1: liikeputken mittaus kohtaa A varten. Kamera -> tunnistus -> liike -> viive.
// Hahmon tilalla ovat pallot käsien ja pään kohdalla. Pomppu tulee vaiheessa 3.
import { ASETUKSET as A } from './asetukset.js';
import * as kamera from './ydin/kamera.js';
import { Tunnistus } from './ydin/tunnistus.js';
import { Liike, ruudulle, P } from './ydin/liike.js';
import { LyontiTunnistin, laskeViive, ennakko } from './ydin/viive.js';
import { Tallennin, leikki } from './ydin/tallennin.js';
import { mediaani, rajaa } from './ydin/suodin.js';
import * as muisti from './ydin/muisti.js';
import { Aani } from './aani/aani.js';

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const video = /** @type {HTMLVideoElement} */ ($('kamera')), lava = /** @type {HTMLCanvasElement} */ ($('lava')), ruutu = $('ruutu');
const g = /** @type {CanvasRenderingContext2D} */ (lava.getContext('2d'));
const aani = new Aani(), parametrit = new URLSearchParams(location.search);

/** @type {any} */ let tunnistus = null;                 // Tunnistus, tai simulaattori kun osoitteessa on ?sim=1
/** @type {Liike} */ let liike = new Liike(A);
/** @typedef {{piirra:(nyt:number)=>void, tulos?:(r:import('./ydin/tunnistus.js').Tulos)=>void, loppu?:()=>void}} Nakyma */
/** @type {Nakyma|null} */ let nakyma = null;
/** @type {import('./ydin/tunnistus.js').Tulos|null} */ let viimeisin = null;
/** @type {import('./ydin/kamera.js').Linssi[]} */ let linssit = [];
let linssi = { nimi: '–', id: '' }, naytaKuva = false;
/** @type {{tunnistukset:number[], ms:number[], kuvat:number[]}} */ const laskuri = { tunnistukset: [], ms: [], kuvat: [] };

const valinta = () => muisti.lue().tunnistus || { kirjasto: A.tunnistus.kirjasto, malli: A.tunnistus.malli };

// ---------- Putki ----------

/** @param {{kirjasto:string, malli:string}} v */
async function kaynnistaTunnistus(v) {
  tunnistus?.lopeta();
  if (parametrit.has('sim')) {
    const { SimTunnistus } = await import(/* @vite-ignore */ new URL('../testit/selainsim.js', import.meta.url).href);
    tunnistus = new SimTunnistus(A);
  } else tunnistus = new Tunnistus(A, v);
  await tunnistus.kaynnista();
  tunnistus.kunTulos = tulos;
  tunnistus.kunVirhe = (/** @type {string} */ v2) => { console.error('Tunnistus:', v2); };
  tunnistus.seuraa(video);
}

/** @param {import('./ydin/tunnistus.js').Tulos} r */
function tulos(r) {
  viimeisin = r;
  const nyt = performance.now();
  laskuri.tunnistukset.push(nyt); laskuri.ms.push(r.ms);
  if (laskuri.ms.length > 60) laskuri.ms.shift();
  liike.paivita(r.k, r.t, r.suhde);
  if (nakyma?.tulos) nakyma.tulos(r);
  for (const e of liike.tapahtumat()) {
    if (e.tyyppi === 'valmis' || e.tyyppi === 'palasi') tunnistus.lukitse();
    else if (e.tyyppi === 'poissa') tunnistus.vapauta();
    tapahtuma(e.tyyppi, nyt);
  }
}

function aloitaAlusta() { liike = new Liike(A); tunnistus.vapauta(); huiput.vasen = huiput.oikea = 0; }

// ---------- Piirto. Yksikkö on ruudun korkeus, origo alareunan keskellä. ----------

let W = 0, H = 0;
function koko() {
  const d = Math.min(devicePixelRatio || 1, 2);
  lava.width = Math.round(innerWidth * d); lava.height = Math.round(innerHeight * d); W = lava.width; H = lava.height;
}
addEventListener('resize', koko); koko();
const X = (/** @type {number} */ x) => W / 2 + x * H, Y = (/** @type {number} */ y) => H - y * H;

/** @param {number} x @param {number} y @param {number} r @param {string} vari @param {number} [reuna] */
function ympyra(x, y, r, vari, reuna = 0.008) {
  g.beginPath(); g.arc(X(x), Y(y), Math.max(0, r * H), 0, 7); g.fillStyle = vari; g.fill();
  if (reuna) { g.lineWidth = reuna * H; g.strokeStyle = '#fff'; g.stroke(); }
}
/** @param {string} t @param {number} x @param {number} y @param {number} k korkeus @param {string} [vari] */
function teksti(t, x, y, k, vari = '#fff') {
  g.font = `800 ${k * H}px ui-rounded, "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = k * H * 0.16; g.lineJoin = 'round'; g.strokeStyle = '#2A1147'; g.strokeText(t, X(x), Y(y)); g.fillStyle = vari; g.fillText(t, X(x), Y(y));
}

const huiput = { vasen: 0, oikea: 0 }, piirretty = { vasen: { x: 0, y: 0 }, oikea: { x: 0, y: 0 } };
let viimePiirto = 0;
/** @type {{tyyppi:string, t:number}[]} */ let valahdykset = [];

/** @param {string} tyyppi @param {number} nyt */
function tapahtuma(tyyppi, nyt) {
  valahdykset.push({ tyyppi, t: nyt });
  if (!nakyma || nakyma === rytmiNakyma) return;
  if (tyyppi === 'hyppy') aani.napsu(nyt, 660, 0.18); else if (tyyppi === 'kyykky') aani.napsu(nyt, 220, 0.18); else if (tyyppi === 'valmis') aani.napsu(nyt, 990, 0.3);
}

/** Pallot käsien, pään ja vartalon kohdalla. Hanskan paikka viedään hieman liikkeen edelle. @param {number} nyt */
function pallot(nyt) {
  const dt = Math.min(0.05, (nyt - viimePiirto) / 1000); viimePiirto = nyt;
  if (liike.vaihe !== 'valmis') {
    teksti('👋', 0, 0.55, 0.3);
    g.beginPath(); g.arc(X(0), Y(0.55), 0.24 * H, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * liike.kalibrointi.edistyminen); g.lineWidth = 0.03 * H; g.strokeStyle = '#FFD23F'; g.stroke();
    return;
  }
  const keho = ruudulle({ x: liike.x, y: liike.korkeus - 0.4 }, A), paa = ruudulle(liike.paa.pehmea, A);
  g.globalAlpha = liike.lasna ? 1 : 0.35;
  ympyra(keho.x, keho.y, 0.11, '#113D96'); ympyra(paa.x, paa.y, 0.075, '#FFFFFF');
  for (const puoli of /** @type {const} */ (['vasen', 'oikea'])) {
    const k = liike.kadet[puoli], v = Math.hypot(k.nopeus.x, k.nopeus.y);
    huiput[puoli] = Math.max(v, huiput[puoli] * Math.exp(-dt * 4));
    const e = ennakko(k.nopeus, huiput[puoli], viimeisin ? nyt - viimeisin.t : 0, A) / 1000;
    const kohta = ruudulle({ x: k.pehmea.x + k.nopeus.x * e, y: k.pehmea.y + k.nopeus.y * e }, A), q = piirretty[puoli], s = 1 - Math.exp(-dt / 0.02);
    q.x += (kohta.x - q.x) * s; q.y += (kohta.y - q.y) * s;
    ympyra(q.x, q.y, 0.06, k.nakyy ? '#FFD23F' : '#9A8640');
    const j = ruudulle(liike.jalat[puoli].pehmea, A);
    if (!liike.puolivartalo) ympyra(j.x, Math.max(0.03, j.y), 0.035, '#FFD23F');
  }
  g.globalAlpha = 1;
  valahdykset = valahdykset.filter((q) => nyt - q.t < 500);
  for (const q of valahdykset) {
    const kuva = q.tyyppi === 'hyppy' ? '⬆️' : q.tyyppi === 'kyykky' ? '⬇️' : '';
    if (kuva) { g.globalAlpha = 1 - (nyt - q.t) / 500; teksti(kuva, -0.72, 0.8, 0.16); g.globalAlpha = 1; }
  }
}

/** Kamerakuva peilattuna ja tunnistetut kädet sen päällä: näkee, osuuko tunnistus oikeaan kohtaan. */
function kamerakuva() {
  if (!naytaKuva || !video.videoWidth) return;
  const s = Math.max(W / video.videoWidth, H / video.videoHeight), w = video.videoWidth * s, h = video.videoHeight * s, x0 = (W - w) / 2, y0 = (H - h) / 2;
  g.save(); g.translate(W, 0); g.scale(-1, 1); g.globalAlpha = 0.75; g.drawImage(video, x0, y0, w, h); g.restore();
  const k = viimeisin?.k; if (!k) return;
  for (const i of [P.RANNE_V, P.RANNE_O, P.OLKA_V, P.OLKA_O, P.LANTIO_V, P.LANTIO_O, P.NILKKA_V, P.NILKKA_O]) {
    if (k[i * 3 + 2] < 0.5) continue;
    g.beginPath(); g.arc(x0 + (1 - k[i * 3]) * w, y0 + k[i * 3 + 1] * h, 0.014 * H, 0, 7); g.fillStyle = '#7FF0E4'; g.fill();
  }
}

/** @param {number} nyt */
function ruudunpaivitys(nyt) {
  requestAnimationFrame(ruudunpaivitys);
  if (!nakyma) return;
  laskuri.kuvat.push(nyt);
  g.fillStyle = '#0B2F7A'; g.fillRect(0, 0, W, H);
  kamerakuva();
  nakyma.piirra(performance.now());
}
requestAnimationFrame(ruudunpaivitys);

const sekunnissa = (/** @type {number[]} */ a) => { const n = performance.now(); while (a.length && n - a[0] > 1000) a.shift(); return a.length; };
setInterval(() => {
  if (!nakyma) return;
  const L = muisti.lue().rytmi;
  $('mittarit').textContent = `piirto ${sekunnissa(laskuri.kuvat)}/s  tunnistus ${sekunnissa(laskuri.tunnistukset)}/s  ${Math.round(mediaani(laskuri.ms) || 0)} ms ${tunnistus.kiihdytys}\n${linssi.nimi}  ${video.videoWidth}×${video.videoHeight}${L?.kuva ? '  viive ' + L.kuva.viive + ' ms' : ''}`;
}, 500);

// ---------- Näkymät ----------

/** @param {string} html @param {Record<string, () => void>} [napit] */
function nayta(html, napit = {}) {
  nakyma?.loppu?.(); nakyma = null; g.clearRect(0, 0, W, H);
  for (const id of ['takaisin', 'kuva', 'mittarit']) $(id).hidden = true;
  ruutu.innerHTML = html;
  for (const [id, f] of Object.entries(napit)) { const b = ruutu.querySelector('#' + id); if (b) b.addEventListener('click', () => { aani.avaa(); f(); }); }
}
/** @param {Nakyma} n */
function lavalle(n) {
  nayta(''); aloitaAlusta(); laskuri.kuvat = []; laskuri.tunnistukset = [];
  nakyma = n; $('takaisin').hidden = false; $('kuva').hidden = false; $('mittarit').hidden = false;
}
$('takaisin').onclick = () => { window.speechSynthesis?.cancel(); koti(); };
$('kuva').onclick = () => { naytaKuva = !naytaKuva; $('kuva').setAttribute('aria-pressed', String(naytaKuva)); };

const suojaa = (/** @type {string} */ s) => s.replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
/** @param {unknown} e */
const virhe = (e) => nayta(`<div class="keski"><h2>Ei onnistunut</h2><p>${suojaa(e instanceof Error ? e.message : String(e))}</p><button id="uudestaan">Yritä uudelleen</button></div>`, { uudestaan: () => location.reload() });

function alku() {
  nayta(`<div class="keski"><h1>Pomp!</h1><p>Mittaukset ennen peliä. Aseta puhelin telineeseen vaakaan, takakamera pelaajaan päin.</p>
    <button id="aloita" class="iso">Aloita</button><p class="pieni">Versio ${A.versio}. Kameran kuvaa ei tallenneta eikä lähetetä.</p></div>`, { aloita: kaynnista });
}

async function kaynnista() {
  nayta('<div class="keski"><h2>Käynnistetään kameraa ja tunnistusta…</h2><p class="pieni">Ensimmäisellä kerralla lataus voi kestää puoli minuuttia.</p></div>');
  try {
    if (!parametrit.has('sim')) {
      linssi = await kamera.avaa(video, A, null);
      linssit = await kamera.linssit();
      const muistettu = muisti.lue().linssi, haluttu = linssit.find((l) => l.nimi === muistettu) || linssit.find((l) => l.laji === 'laaja');
      if (haluttu && haluttu.nimi !== linssi.nimi) linssi = await kamera.avaa(video, A, haluttu.id);
      kamera.pidaHereilla();
    }
    await kaynnistaTunnistus(valinta());
    await koti();
  } catch (e) { console.error(e); virhe(e); }
}

async function koti() {
  const m = muisti.lue(), t = await muisti.tallenteet().catch(() => []), r = m.rytmi;
  const merkki = (/** @type {any} */ x) => (x ? '✅' : '▫️'), montako = (/** @type {string} */ k) => t.filter((q) => q.kuka === k).length;
  const kohta = (/** @type {any} */ ok, /** @type {string} */ otsikko, /** @type {string} */ kuvaus, /** @type {string} */ napit) => `<div class="kohta"><span class="merkki">${merkki(ok)}</span><div><b>${otsikko}</b><span class="pieni">${kuvaus}</span></div><div class="rivi">${napit}</div></div>`;
  nayta(`<div class="lista"><h2>Mittaukset</h2>
    ${kohta(true, 'Linssi', suojaa(linssi.nimi), linssit.filter((l) => l.laji === 'laaja' || l.laji === 'tavallinen').map((l) => `<button class="hillitty linssi" data-id="${suojaa(l.id)}" aria-pressed="${l.nimi === linssi.nimi}">${l.laji === 'laaja' ? 'Laajakulma' : 'Tavallinen'}</button>`).join(''))}
    ${kohta(m.nopeus, '1. Nopeustesti', m.tunnistus ? `Valittu: ${m.tunnistus.kirjasto}, ${m.tunnistus.malli}` : 'Seiso kuvassa noin minuutti', '<button id="nopeus">Aloita</button>')}
    ${kohta(m.pallot, '2. Pallot', 'Seuraavatko pallot käsiäsi?', '<button id="pallot">Aloita</button>')}
    ${kohta(r?.kuva && r?.aani, '3. Rytmitesti', r ? `Kuva ${r.kuva?.viive ?? '–'} ms, ääni ${r.aani?.viive ?? '–'} ms` : 'Aikuinen lyö kädet yhteen tahdissa', '<button id="rytmi">Aloita</button>')}
    ${kohta(montako('lapsi') && montako('aikuinen'), '4. Leikki', `Tallenteita: lapsi ${montako('lapsi')}, aikuinen ${montako('aikuinen')}. Kesto noin 3 min.`, '<button id="lapsi">Lapsi</button><button id="aikuinen">Aikuinen</button>')}
    ${kohta(m.viety, '5. Vie tulokset', 'Vain nivelpisteet ja ajat, ei kuvaa', '<button id="vie">Vie</button>')}
    <p class="pieni">Versio ${A.versio} <button id="tyhjenna" class="hillitty">Poista tallenteet</button></p></div>`, {
    nopeus: nopeustesti, pallot: () => { lavalle({ piirra: pallot, loppu: () => muisti.kirjoita({ pallot: true }) }); aani.puhu('Vilkuta!'); },
    rytmi: () => rytmitesti('kuva'), lapsi: () => tallenna('lapsi'), aikuinen: () => tallenna('aikuinen'), vie,
    tyhjenna: async () => { if (confirm('Poistetaanko tallenteet tästä puhelimesta?')) { await muisti.poistaTallenteet(); muisti.kirjoita({ viety: false }); koti(); } },
  });
  for (const b of ruutu.querySelectorAll('.linssi')) b.addEventListener('click', async () => {
    try { linssi = await kamera.avaa(video, A, /** @type {HTMLElement} */ (b).dataset.id || null); muisti.kirjoita({ linssi: linssi.nimi }); koti(); } catch (e) { virhe(e); }
  });
}

// 1. Nopeustesti: kaikki kirjasto- ja malliyhdistelmät samalla laitteella ja samalla kuvalla
async function nopeustesti() {
  /** @type {{kirjasto:string, malli:string, kiihdytys:string, ms:number, sekunnissa:number, naki:number, tarina:number|null}[]} */ const rivit = [];
  try {
    for (const kirjasto of ['mediapipe-0.10.14', 'mediapipe-1.3.0']) for (const malli of ['lite', 'full']) {
      nayta(`<div class="keski"><h2>Nopeustesti ${rivit.length + 1}/4</h2><p>Seiso kuvassa paikallasi, koko keho näkyvissä.</p></div>`);
      await kaynnistaTunnistus({ kirjasto, malli });
      /** @type {import('./ydin/tunnistus.js').Tulos[]} */ const r = [];
      await new Promise((q) => setTimeout(q, 1500));                   // ensimmäiset kuvat ovat aina hitaita
      tunnistus.kunTulos = (/** @type {any} */ q) => r.push(q);
      const t0 = performance.now(); await new Promise((q) => setTimeout(q, 6000));
      const naki = r.filter((q) => q.k), apu = new Liike(A);
      // Tärinä: kuinka paljon ranteet hyppivät kuvasta toiseen (mediaani, % vartalon pituudesta)
      const erot = [];
      for (let i = 2; i < naki.length; i++) for (const j of [P.RANNE_V, P.RANNE_O]) {
        const y = (/** @type {number} */ n) => /** @type {number[]} */ (naki[n].k)[j * 3 + 1], m = apu.mittaa(naki[i].k, 0, naki[i].suhde);
        if (m) erot.push(Math.abs(y(i) - 2 * y(i - 1) + y(i - 2)) / m.u * 100);
      }
      rivit.push({ kirjasto, malli, kiihdytys: tunnistus.kiihdytys, ms: Math.round(mediaani(r.map((q) => q.ms))), sekunnissa: Math.round(r.length / (performance.now() - t0) * 10000) / 10,
        naki: Math.round(100 * naki.length / Math.max(1, r.length)), tarina: erot.length ? Math.round(mediaani(erot) * 10) / 10 : null });
    }
    // Riittävän nopeista vakain. Jos mikään ei yllä 25 tunnistukseen sekunnissa, nopein.
    const riittavat = rivit.filter((q) => q.sekunnissa >= 25 && q.naki > 80);
    const paras = riittavat.length ? riittavat.reduce((a, b) => ((b.tarina ?? 99) < (a.tarina ?? 99) ? b : a)) : rivit.reduce((a, b) => (b.sekunnissa > a.sekunnissa ? b : a));
    muisti.kirjoita({ nopeus: { linssi: linssi.nimi, rivit }, tunnistus: { kirjasto: paras.kirjasto, malli: paras.malli } });
    await kaynnistaTunnistus(paras);
    nayta(`<div class="keski"><h2>Nopeustesti valmis</h2><table><tr><th>Versio ja malli</th><th>ms</th><th>/s</th><th>näki %</th><th>tärinä</th></tr>
      ${rivit.map((q) => `<tr class="${q === paras ? 'valittu' : ''}"><td>${q.kirjasto.replace('mediapipe-', '')} ${q.malli} ${q.kiihdytys}</td><td>${q.ms}</td><td>${q.sekunnissa}</td><td>${q.naki}</td><td>${q.tarina ?? '–'}</td></tr>`).join('')}</table>
      <button id="jatka" class="iso">Jatka</button></div>`, { jatka: koti });
  } catch (e) { console.error(e); virhe(e); }
}

// 3. Rytmitesti
/** @type {Nakyma|null} */ let rytmiNakyma = null;
/** @type {number[]} */ let rytmiIskut = [];   // meneillään olevan testin iskut (selaintestiä varten)
/** @param {'kuva'|'aani'} laji */
function rytmitesti(laji) {
  const r = A.rytmitesti, tunnistin = new LyontiTunnistin();
  /** @type {number[]} */ const lyonnit = [];
  /** @type {number[]} */ let iskut = [];
  let ajastettu = 0, valmis = false; rytmiIskut = [];
  const paatos = () => {
    if (valmis) return; valmis = true;
    const v = laskeViive(lyonnit.filter((t) => t > iskut[r.esi] - 200), iskut, A);
    if (v.viive !== null) { const vanha = muisti.lue(); muisti.kirjoita({ rytmi: { ...vanha.rytmi, [laji]: v }, rytmiloki: [...(vanha.rytmiloki || []), { laji, linssi: linssi.nimi, ...v }] }); }
    const nimi = laji === 'kuva' ? 'Kuvan' : 'Äänen';
    nayta(v.viive === null
      ? `<div class="keski"><h2>Ei saatu varmaa tulosta</h2><p>Kelvollisia lyöntejä ${v.hyvaksytty}, tarvitaan ${r.lyonteja}. Lyö kädet yhteen selvästi rinnan edessä ja vie ne välissä kauas toisistaan.</p><button id="uusi" class="iso">Uudestaan</button><button id="koti" class="hillitty">Takaisin</button></div>`
      : `<div class="keski"><h2>${nimi} viive ${v.viive} ms</h2><p>Hajonta ${v.hajonta} ms, lyöntejä ${v.hyvaksytty}.</p><button id="seuraava" class="iso">${laji === 'kuva' ? 'Sitten pelkkä ääni' : 'Valmis'}</button><button id="uusi" class="hillitty">Uudestaan</button></div>`,
    { uusi: () => rytmitesti(laji), koti, seuraava: () => (laji === 'kuva' ? rytmitesti('aani') : koti()) });
  };
  const n = {
    tulos: (/** @type {import('./ydin/tunnistus.js').Tulos} */ q) => {
      if (!q.k || liike.vaihe !== 'valmis') return;
      if (!iskut.length) { const t0 = performance.now() + 1500; iskut = Array.from({ length: r.enintaan }, (_, i) => t0 + i * r.jakso); rytmiIskut = iskut; }
      const dx = (q.k[P.RANNE_V * 3] - q.k[P.RANNE_O * 3]) * q.suhde, dy = q.k[P.RANNE_V * 3 + 1] - q.k[P.RANNE_O * 3 + 1];
      const l = tunnistin.lisaa(Math.hypot(dx, dy) / liike.U, q.t);
      if (l !== null) { lyonnit.push(l); if (lyonnit.filter((t) => t > iskut[r.esi] - 200).length >= r.lyonteja + 3) paatos(); }
    },
    piirra: (/** @type {number} */ nyt) => {
      if (liike.vaihe !== 'valmis') { pallot(nyt); return; }
      if (!iskut.length) return;
      if (nyt > iskut[iskut.length - 1] + 900) { paatos(); return; }
      if (laji === 'aani') {
        while (ajastettu < iskut.length && iskut[ajastettu] < nyt + 400) aani.napsu(iskut[ajastettu++], 1200, 0.05);
        teksti('👂', 0, 0.58, 0.34);
      } else {
        const i = iskut.findIndex((t) => t > nyt), e = i < 0 ? 1 : (iskut[i] - nyt) / r.jakso, osui = i !== 0 && e > 0.88;
        ympyra(0, 0.58, 0.13, osui ? '#FFD23F' : '#113D96', 0.014);
        g.beginPath(); g.arc(X(0), Y(0.58), (0.13 + 0.27 * Math.min(1, e)) * H, 0, 7); g.lineWidth = 0.02 * H; g.strokeStyle = '#fff'; g.stroke();
      }
      const kelpaa = lyonnit.filter((t) => t > iskut[r.esi] - 200).length;
      teksti(nyt < iskut[r.esi] - 500 ? (laji === 'kuva' ? 'Katso rengasta' : 'Kuuntele') : '👏 '.repeat(Math.min(kelpaa, r.lyonteja)).trim() || 'Lyö kädet yhteen tahdissa', 0, 0.12, 0.07);
    },
  };
  lavalle(n); rytmiNakyma = n;
  $('kuva').hidden = true; naytaKuva = false;
}

// 4. Leikki: ruutu ja puhe ohjaavat, oikeat vastaukset kirjautuvat itsestään
/** @param {'lapsi'|'aikuinen'} kuka */
function tallenna(kuka) {
  const v = valinta(), T = new Tallennin({ kuka, linssi: linssi.nimi, laite: navigator.userAgent, kirjasto: v.kirjasto, malli: v.malli });
  const pika = parametrit.has('sim') ? Number(parametrit.get('pika')) || 1 : 1;   // kehitys: nopeutettu leikki
  const vaiheet = leikki().map((q) => ({ ...q, kesto: q.kesto / pika, nyt: q.nyt / pika })), yht = vaiheet.reduce((s, q) => s + q.kesto, 0);
  let i = -1, alkoi = 0, kulunut = 0, sanoi = false, loppu = false, poksahti = 0;
  const lopeta = async () => {
    loppu = true; nayta('<div class="keski"><h2>Tallennetaan…</h2></div>');
    let ok = true; try { await muisti.talleta(T.tallenne); muisti.kirjoita({ viety: false }); } catch (e) { console.error(e); ok = false; }
    aani.puhu('Hienoa! Se oli siinä.');
    nayta(`<div class="keski"><h1>🎉</h1><h2>${ok ? 'Tallenne on puhelimen muistissa' : 'Tallennus ei onnistunut'}</h2><button id="jatka" class="iso">Jatka</button></div>`, { jatka: koti });
  };
  const seuraava = (/** @type {number} */ nyt) => {
    if (i >= 0) kulunut += vaiheet[i].kesto;
    if (++i >= vaiheet.length) { lopeta(); return; }
    const q = vaiheet[i]; alkoi = nyt; sanoi = false; poksahti = 0;
    T.merkitse(q, nyt + q.nyt); aani.puhu(q.puhe.split('…')[0]);
  };
  lavalle({
    tulos: (r) => {
      if (i >= 0 && !loppu) T.kehys(r.t, r.ms, r.k, r.suhde);
      const q = vaiheet[i];
      if (q?.laji === 'kosketa' && !poksahti && liike.vaihe === 'valmis') for (const k of [liike.kadet.vasen, liike.kadet.oikea]) {
        const p = ruudulle(k.nopea, A);
        if (Math.hypot(p.x - (q.x ?? 0), p.y - (q.y ?? 0)) < 0.17) { poksahti = performance.now(); aani.napsu(poksahti, 880, 0.2); break; }
      }
    },
    piirra: (nyt) => {
      if (loppu) return;
      if (i < 0 || nyt - alkoi >= vaiheet[i].kesto) { seuraava(nyt); if (loppu) return; }
      const q = vaiheet[i], t = nyt - alkoi;
      if (q.laji !== 'poistu' && q.laji !== 'aloitus') pallot(nyt);
      if (q.laji === 'askel') ympyra((q.x ?? 0) * 0.5, 0.05, 0.09, '#6FDC3A', 0.012);
      if (q.laji === 'kosketa') {
        const e = poksahti ? (nyt - poksahti) / 250 : 0;
        if (e < 1) { g.globalAlpha = 1 - e; ympyra(q.x ?? 0, q.y ?? 0, 0.1 * (1 + e), '#7FF0E4', 0.012); g.globalAlpha = 1; }
      } else {
        const pumppu = q.nyt ? (t < q.nyt ? 0.6 + 0.4 * t / q.nyt : 1.35 - 0.35 * Math.min(1, (t - q.nyt) / 300)) : 1 + 0.06 * Math.sin(nyt / 160);
        if (!q.nyt || t < q.nyt + 900) teksti(q.kuva, q.laji === 'poistu' || q.laji === 'aloitus' ? 0 : 0.68, 0.72, 0.26 * pumppu);
      }
      if (q.nyt && !sanoi && t >= q.nyt) { sanoi = true; const osa = q.puhe.split('…')[1]; if (osa) { aani.napsu(nyt, 1000, 0.12); aani.puhu(osa); } }
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, H - 0.012 * H, W, 0.012 * H);
      g.fillStyle = '#FFD23F'; g.fillRect(0, H - 0.012 * H, W * rajaa((kulunut + t) / yht, 0, 1), 0.012 * H);
    },
  });
}

// 5. Tulokset yhteen tiedostoon, jonka aikuinen itse siirtää tietokoneelle
async function vie() {
  const tallenteet = await muisti.tallenteet(), m = muisti.lue();
  if (!tallenteet.length && !m.rytmi && !m.nopeus) { alert('Ei vielä tuloksia.'); return; }
  const sisalto = JSON.stringify({ tyyppi: 'pomp-tallenne', versio: A.versio, naytto: `${screen.width}x${screen.height}`, mittaukset: m, tallenteet });
  const tiedosto = new File([sisalto], `pomp-tallenne-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [tiedosto] }) && matchMedia('(pointer: coarse)').matches) await navigator.share({ files: [tiedosto] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(tiedosto); a.download = tiedosto.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    muisti.kirjoita({ viety: true }); koti();
  } catch (e) { if (!(e instanceof Error && e.name === 'AbortError')) virhe(e); }
}

alku();
Object.assign(window, { pomp: { A, get liike() { return liike; }, get tunnistus() { return tunnistus; }, get viimeisin() { return viimeisin; }, get iskut() { return rytmiIskut; }, muisti } });
