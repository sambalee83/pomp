// Käyttöliittymä (DOM): valikko, HUD, laskuri, yhteenveto, jatko, tauko, asetukset, kädet ja eleillä valinta.
// Tyylit: engine/ui.css. Rajapinta: games/README.md. update() liikuttaa vain kursoreita ja täyttöpalkkeja.

import { CONFIG } from '../config.js';

export const ASETUKSET = CONFIG.kayttoliittyma; // säätöarvot: config.js

const VAHENNETTY = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
// Animaatio vain jos liike sallittu (Web Animations: vain transform/opacity)
const anim = (e, kf, opt) => (!VAHENNETTY && e.animate ? e.animate(kf, opt) : null);

// Puinen 4-reikäinen nappi (pistekuvake)
const NAPPI = '<svg class="nappi-kuva" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#E9A64B" stroke="#8A4B14" stroke-width="2.5"/><circle cx="16" cy="16" r="10" fill="none" stroke="#B8702A" stroke-width="1.6"/><g fill="#5B2E0A"><circle cx="12" cy="12" r="1.9"/><circle cx="20" cy="12" r="1.9"/><circle cx="12" cy="20" r="1.9"/><circle cx="20" cy="20" r="1.9"/></g></svg>';
const SYDAN = '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M16 28S2 19 2 10.5C2 6 5.5 3 9.2 3c3 0 5.2 1.8 6.8 4.2C17.6 4.8 19.8 3 22.8 3 26.5 3 30 6 30 10.5 30 19 16 28 16 28z" fill="currentColor" stroke="#5B1020" stroke-width="2.2" stroke-linejoin="round"/><path d="M8 9.5c.6-1.8 2-2.6 3.6-2.6" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/></svg>';
const TASSU = (vari) => '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="' + vari + '" stroke="#fff" stroke-width="3" stroke-linejoin="round"><ellipse cx="24" cy="31" rx="13" ry="11"/><circle cx="9" cy="21" r="5.5"/><circle cx="18" cy="11" r="5.5"/><circle cx="30" cy="11" r="5.5"/><circle cx="39" cy="21" r="5.5"/></g></svg>';
const TAHTI = '<svg viewBox="0 0 48 46" aria-hidden="true"><path d="M24 3l6.2 13.300 14.500 1.800-10.700 10 2.800 14.400L24 35.200 11.200 42.500 14 28.100 3.300 18.100l14.500-1.800z" fill="currentColor" stroke="#7A4A08" stroke-width="3" stroke-linejoin="round"/></svg>';

// Kartan maisema: vesi, saari, kukkulat, puut, pilvet ja ommeltu polku (viewBox 1600x900, kartta on aina 16:9)
const KARTTA_SVG = '<svg class="maisema" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">' +
  '<defs><linearGradient id="vesi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe0e8"/><stop offset="1" stop-color="#2aa7c4"/></linearGradient>' +
  '<linearGradient id="nurmi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd45a"/><stop offset="1" stop-color="#4fa83d"/></linearGradient></defs>' +
  '<rect width="1600" height="900" fill="url(#vesi)"/>' +
  '<g fill="#fff" opacity=".18"><ellipse cx="200" cy="820" rx="120" ry="14"/><ellipse cx="1380" cy="850" rx="160" ry="14"/><ellipse cx="800" cy="880" rx="140" ry="10"/></g>' +
  '<path d="M90 520C60 360 250 200 470 190 640 100 980 90 1180 180 1440 220 1560 380 1520 560 1490 740 1200 820 960 810 700 860 400 830 230 770 140 730 105 610 90 520z" fill="#f3e3b0"/>' +
  '<path d="M125 520C105 380 270 240 480 225 650 135 980 125 1170 215 1400 250 1520 390 1480 550 1450 715 1190 785 960 775 710 825 420 795 260 735 170 700 140 600 125 520z" fill="url(#nurmi)"/>' +
  '<g fill="#6cbc47"><ellipse cx="380" cy="330" rx="170" ry="80"/><ellipse cx="900" cy="250" rx="220" ry="90"/><ellipse cx="1320" cy="400" rx="150" ry="80"/><ellipse cx="640" cy="730" rx="200" ry="50"/></g>' +
  '<g fill="#3f8f35"><circle cx="230" cy="470" r="40"/><circle cx="1420" cy="570" r="44"/><circle cx="480" cy="700" r="34"/><circle cx="1120" cy="710" r="38"/><circle cx="740" cy="215" r="30"/><circle cx="280" cy="640" r="30"/><circle cx="1230" cy="290" r="34"/></g>' +
  '<g fill="#7a4a22"><rect x="224" y="500" width="12" height="22"/><rect x="1414" y="600" width="12" height="22"/><rect x="474" y="728" width="12" height="20"/><rect x="1114" y="740" width="12" height="20"/><rect x="274" y="666" width="12" height="18"/></g>' +
  '<path d="%POLKU%" fill="none" stroke="#c99a5b" stroke-width="46" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>' +
  '<path d="%POLKU%" fill="none" stroke="#fff4d6" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 20"/>' +
  '<g class="pilvet" fill="#fff" opacity=".95"><g class="pilvi p1"><ellipse cx="260" cy="110" rx="90" ry="34"/><ellipse cx="320" cy="88" rx="60" ry="32"/><ellipse cx="205" cy="96" rx="46" ry="26"/></g>' +
  '<g class="pilvi p2"><ellipse cx="1350" cy="90" rx="100" ry="34"/><ellipse cx="1400" cy="66" rx="56" ry="30"/><ellipse cx="1290" cy="76" rx="48" ry="26"/></g></g></svg>';

const VIHJE_VARI = { left: 'vasen', right: 'oikea', hold: 'ok', done: 'ok' }; // muut: huomio (keltainen)

// Puinen painike eleillä valittavaksi (.taytto = viipymisen täyttöpalkki)
const puu = (id, sisalto, luokka = '') => '<button class="puu ' + luokka + '" data-id="' + id + '"><span class="taytto"></span><span class="sisalto">' + sisalto + '</span></button>';
const nappiSis = (kuva, nimi) => '<span class="kuva">' + kuva + '</span><span class="pnimi">' + nimi + '</span>';

export class UI {
  constructor(cfg, { audio, storage }) {
    this.cfg = cfg; this.audio = audio; this.storage = storage;
    this.napit = [];                            // aktiiviset eleillä valittavat painikkeet [{e, fn, rect, p, taytto}]
    this.dwell = { oikea: null, vasen: null };  // käden tila: {nappi, t}
    this.mittaAika = 0; this.vihjeAika = 0; this.edHud = {};
    this.juuri = el('div'); this.juuri.id = 'ui';
    this.rakenna();
    document.body.appendChild(this.juuri);
    window.addEventListener('resize', () => { this.mittaAika = 0; });
    const as = document.getElementById('btnAsetukset');
    if (as) as.addEventListener('click', () => { this.audio.avaa(); this.asetukset(); });
  }

  // ---------- Rakenne ----------
  rakenna() {
    this.hudEl = el('div', 'hud');
    this.sydamet = el('div', 'sydamet');
    this.aikaPalkki = el('div', 'aika', '<div class="aika-taytto"></div><span class="aika-luku"></span>');
    this.pisteEl = el('div', 'pisteet', NAPPI + '<b>0</b>');
    this.comboEl = el('div', 'comboMerkki'); this.comboEl.hidden = true;
    this.hudEl.append(this.sydamet, this.aikaPalkki, this.pisteEl, this.comboEl);
    this.aikaTaytto = this.aikaPalkki.firstChild; this.aikaLuku = this.aikaPalkki.lastChild; this.pisteLuku = this.pisteEl.querySelector('b');
    this.hudEl.hidden = true;
    this.laskuriEl = el('div', 'laskuri'); this.laskuriEl.hidden = true;
    this.vihjeEl = el('div', 'vihje', '<span class="vihje-teksti"></span><i class="vihje-palkki"><i></i></i>'); this.vihjeEl.hidden = true;
    this.vihjeTeksti = this.vihjeEl.firstChild; this.vihjePalkki = this.vihjeEl.querySelector('i i');
    this.vinjetti = el('div', 'vinjetti');
    this.comboPurske = el('div', 'comboPurske'); this.comboPurske.hidden = true;
    this.popupit = []; this.popupI = 0;
    for (let i = 0; i < ASETUKSET.popupMaara; i++) { const p = el('div', 'popup'); p.hidden = true; this.popupit.push(p); }
    this.ruutu = el('div', 'ruutu'); this.ruutu.hidden = true; // valikko / jatko / yhteenveto / tauko / asetukset
    this.kasiEl = { oikea: el('div', 'kasi', TASSU('#FF4057')), vasen: el('div', 'kasi', TASSU('#2D8CFF')) };
    for (const k of Object.values(this.kasiEl)) k.hidden = true;
    this.juuri.append(this.hudEl, this.laskuriEl, this.vihjeEl, this.vinjetti, this.comboPurske, ...this.popupit, this.ruutu, this.kasiEl.oikea, this.kasiEl.vasen);
  }

  // ---------- Ruudut ----------
  nayta(luokka, html) {
    this.ruutu.className = 'ruutu ' + luokka; this.ruutu.innerHTML = html; this.ruutu.hidden = false; this.napit = []; this.nollaaKadet();
    return this.ruutu;
  }
  piilotaRuutu() { this.ruutu.hidden = true; this.ruutu.innerHTML = ''; this.napit = []; this.nollaaKadet(); }
  // Rekisteröi painikkeen: eleellä (viipyminen) ja klikkauksella/kosketuksella
  rekisteroi(e, fn) {
    const nappi = { e, fn, rect: null, p: 0, taytto: e.querySelector('.taytto') };
    this.napit.push(nappi);
    e.addEventListener('click', (ev) => { ev.stopPropagation(); this.laukaise(nappi); });
    this.mittaAika = 0;
  }
  laukaise(nappi) {
    if (!this.napit.includes(nappi)) return;
    this.audio.soita('valinta');
    this.napit = []; this.nollaaKadet();
    anim(nappi.e, [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 220 });
    nappi.fn();
  }
  nollaaKadet() { this.dwell.oikea = this.dwell.vasen = null; }

  valikko(pelit, onValinta) {
    this.piilotaKierros(); this.vihjeEl.hidden = true; this.audio.musiikki(false);
    const n = pelit.length, R = ASETUKSET.valikkoRivit;
    const pos = pelit.map((_, i) => ({ x: n > 1 ? 15 + i * (70 / (n - 1)) : 50, y: R[i % R.length] }));
    let d = '';
    pos.forEach((p, i) => {
      const X = p.x * 16, Y = p.y * 9;
      if (i === 0) { d += 'M' + X + ' ' + Y; return; }
      const q = pos[i - 1], x0 = q.x * 16, y0 = q.y * 9;
      d += ' C' + (x0 + (X - x0) * 0.55) + ' ' + y0 + ' ' + (x0 + (X - x0) * 0.45) + ' ' + Y + ' ' + X + ' ' + Y;
    });
    const tiilet = pelit.map((p, i) => '<div class="tiili" style="left:' + pos[i].x + '%;top:' + pos[i].y + '%">' +
      puu(p.id, '<span class="nro">' + (i + 1) + '</span><span class="kuva">' + p.kuvake + '</span><span class="pnimi">' + p.nimi + '</span>' +
        '<span class="paras">' + NAPPI + '<b>' + (p.ennatys || 0) + '</b></span>', 'tiilinappi') + '</div>').join('');
    const r = this.nayta('valikko', '<div class="kartta">' + KARTTA_SVG.split('%POLKU%').join(d) +
      '<div class="otsikkotaulu"><span>Pomp!</span></div>' + tiilet + '</div>');
    r.querySelectorAll('.puu').forEach((b) => this.rekisteroi(b, () => onValinta(b.dataset.id)));
  }

  // Kalibroinnin vihje: savy = tilakoodi (none/feet/near/far/left/right/still/hold/done)
  vihje(teksti, savy, edistys) {
    this.vihjeAika = ASETUKSET.vihjeViive;
    const v = this.vihjeEl, h = this.edHud;
    if (v.hidden) v.hidden = false;
    if (h.vt !== teksti) { this.vihjeTeksti.textContent = teksti; h.vt = teksti; }
    const vari = VIHJE_VARI[savy] || 'huom';
    if (h.vv !== vari) { v.dataset.vari = vari; h.vv = vari; }
    this.vihjePalkki.style.transform = 'scaleX(' + Math.max(0, Math.min(1, edistys || 0)) + ')';
  }

  hud(t) {
    const h = this.edHud;
    if (this.hudEl.hidden) { this.hudEl.hidden = false; this.vihjeEl.hidden = true; }
    if (h.maxE !== t.maxElamat) {
      h.maxE = t.maxElamat; h.el = null;
      this.sydamet.innerHTML = Array.from({ length: t.maxElamat }, () => '<span class="sydan">' + SYDAN + '</span>').join('');
    }
    if (h.el !== t.elamat) { [...this.sydamet.children].forEach((s, i) => s.classList.toggle('meni', i >= t.elamat)); h.el = t.elamat; }
    const pist = Math.round(t.pisteet);
    if (h.p !== pist) {
      this.pisteLuku.textContent = pist;
      if (h.p !== undefined && pist > h.p) anim(this.pisteEl, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 220 });
      h.p = pist;
    }
    const s = Math.ceil(t.jaljella);
    if (h.s !== s) { this.aikaLuku.textContent = s; h.s = s; this.aikaPalkki.classList.toggle('loppu', t.jaljella <= ASETUKSET.loppuHuomioAika); }
    this.aikaTaytto.style.transform = 'scaleX(' + (t.kesto ? Math.max(0, Math.min(1, t.jaljella / t.kesto)) : 0) + ')';
    if (h.k !== t.kerroin) {
      h.k = t.kerroin; this.comboEl.hidden = !(t.kerroin > 1); this.comboEl.textContent = '×' + t.kerroin;
      if (t.kerroin > 1) anim(this.comboEl, [{ transform: 'scale(1.5) rotate(-8deg)' }, { transform: 'scale(1) rotate(0)' }], { duration: 300, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    }
  }

  laskuri(teksti) {
    const e = this.laskuriEl; e.hidden = false; e.textContent = teksti;
    const nyt = teksti === 'Nyt!'; e.classList.toggle('nyt', nyt);
    const kesto = nyt ? ASETUKSET.nytKesto : ASETUKSET.laskuriKesto;
    anim(e, [{ transform: 'translate(-50%,-50%) scale(0.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: kesto, fill: 'forwards' });
    clearTimeout(this.laskuriT); this.laskuriT = setTimeout(() => { e.hidden = true; }, kesto);
  }

  comboNousi(k) {
    const e = this.comboPurske; e.hidden = false; e.textContent = '×' + k + '!';
    anim(e, [{ transform: 'translate(-50%,-50%) scale(0.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1, offset: 0.3 },
      { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }], { duration: 800 });
    clearTimeout(this.purskeT); this.purskeT = setTimeout(() => { e.hidden = true; }, 800);
  }

  elamaMeni(jaljella) {
    const s = this.sydamet.children[jaljella];
    if (s) anim(s, [{ transform: 'translateX(0)' }, { transform: 'translateX(-9px) rotate(-10deg)' }, { transform: 'translateX(9px) rotate(10deg)' },
      { transform: 'translateX(-6px)' }, { transform: 'translateX(0)' }], { duration: 450 });
    anim(this.vinjetti, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 500 });
  }

  popup(teksti, x, y, savy) {
    const p = this.popupit[this.popupI++ % this.popupit.length];
    p.textContent = teksti; p.hidden = false; p.dataset.savy = savy || '';
    const T = (yy, s) => 'translate3d(' + x + 'px,' + yy + 'px,0) translate(-50%,-50%) scale(' + s + ')';
    p.style.transform = T(y, 1);
    clearTimeout(p._t); p._t = setTimeout(() => { p.hidden = true; }, ASETUKSET.popupKesto);
    anim(p, [{ transform: T(y, 0.5), opacity: 0 }, { transform: T(y - 20, 1.2), opacity: 1, offset: 0.2 }, { transform: T(y - ASETUKSET.popupNousu, 1), opacity: 0 }],
      { duration: ASETUKSET.popupKesto, easing: 'ease-out' });
  }

  jatko(onJatka, onLopeta) {
    this.hudEl.classList.add('himmea');
    this.nayta('jatko', '<div class="taulu"><div class="otsikko">Hyvin meni!</div><div class="sydamet iso">' +
      '<span class="sydan">' + SYDAN + '</span><span class="sydan">' + SYDAN + '</span><span class="sydan">' + SYDAN + '</span></div>' +
      '<p class="alaotsikko">Jatketaanko samasta kohdasta?</p><div class="napit">' +
      puu('jatka', nappiSis('▶', 'Jatka'), 'iso') + puu('lopeta', nappiSis('■', 'Lopeta'), 'iso toinen') + '</div></div>');
    const b = this.ruutu.querySelectorAll('.puu');
    this.rekisteroi(b[0], () => { this.hudEl.classList.remove('himmea'); this.piilotaRuutu(); onJatka(); });
    this.rekisteroi(b[1], () => { this.hudEl.classList.remove('himmea'); onLopeta(); });
  }

  // Tauko: jatko eleellä (kädet ylös) tai painikkeesta, myös hiirellä ja kosketuksella
  tauko(paalla, onJatka, onValikko, onKalibroi) {
    if (!paalla) { this.piilotaRuutu(); return; }
    this.nayta('tauko', '<div class="taulu"><div class="iso-kuva">✋✋</div><div class="otsikko">Tauko</div><p class="alaotsikko">Nosta kädet ylös jatkaaksesi</p>' +
      '<div class="napit">' + puu('jatka', nappiSis('▶', 'Jatka'), 'iso') + puu('valikko', nappiSis('⌂', 'Valikko'), 'iso toinen') +
      (onKalibroi ? puu('kalibroi', nappiSis('🧍', 'Uusi pelaaja'), 'iso toinen') : '') + '</div></div>');
    const b = this.ruutu.querySelectorAll('.puu');
    if (onJatka) this.rekisteroi(b[0], onJatka);
    if (onValikko) this.rekisteroi(b[1], onValikko);
    if (onKalibroi) this.rekisteroi(b[2], onKalibroi);
  }

  yhteenveto(t, onUudelleen, onValikko) {
    this.hudEl.hidden = true;
    const aika = t.liikeaika >= 60 ? Math.floor(t.liikeaika / 60) + ' min ' + (t.liikeaika % 60) + ' s' : t.liikeaika + ' s';
    const tahdet = Array.from({ length: 3 }, (_, i) => '<span class="tahti' + (i < t.tahdet ? ' on' : '') + '" style="--i:' + i + '">' + TAHTI + '</span>').join('');
    const rivi = (k, v, l) => '<div class="tilasto"><span class="tk">' + k + '</span><b>' + v + '</b><small>' + l + '</small></div>';
    this.nayta('yhteenveto', '<div class="taulu leve"><div class="otsikko">' + (t.uusiEnnatys ? 'Uusi ennätys!' : 'Hienoa!') + '</div>' +
      '<div class="tahdet">' + tahdet + '</div>' +
      '<div class="tulos">' + NAPPI + '<b>' + Math.round(t.pisteet) + '</b></div>' +
      (t.uusiEnnatys ? '' : '<p class="alaotsikko">Ennätys ' + Math.round(t.ennatys) + '</p>') +
      '<div class="tilastot">' + rivi('🦘', t.hypyt, 'hyppyä') + rivi('⬇️', t.kyykyt, 'kyykkyä') + rivi('👣', t.askeleet, 'askelta') + rivi('⏱️', aika, 'liikettä') +
      '<div class="tilasto kadet"><span class="tk">' + TASSU('#FF4057') + '</span><b>' + (t.oikea || 0) + '</b><span class="tk">' + TASSU('#2D8CFF') + '</span><b>' + (t.vasen || 0) + '</b></div></div>' +
      '<div class="napit">' + puu('uusi', nappiSis('↻', 'Uudelleen'), 'iso') + puu('valikko', nappiSis('⌂', 'Valikko'), 'iso toinen') + '</div></div>');
    if (t.uusiEnnatys) this.konfetti();
    const b = this.ruutu.querySelectorAll('.puu');
    this.rekisteroi(b[0], () => { this.piilotaRuutu(); onUudelleen(); });
    this.rekisteroi(b[1], () => { this.piilotaRuutu(); onValikko(); });
  }

  konfetti() {
    if (VAHENNETTY) return;
    const vs = ['#FF4057', '#2D8CFF', '#FFC93C', '#3DE0B0', '#FF9A2E'], k = el('div', 'konfetti');
    for (let i = 0; i < ASETUKSET.konfettiMaara; i++) {
      const c = el('i'); c.style.background = vs[i % vs.length]; c.style.left = (Math.random() * 100) + '%'; k.appendChild(c);
      c.animate([{ transform: 'translate3d(0,-10vh,0) rotate(0)' }, { transform: 'translate3d(' + (Math.random() * 20 - 10) + 'vw,110vh,0) rotate(' + (Math.random() * 720 - 360) + 'deg)' }],
        { duration: ASETUKSET.konfettiKesto * (0.7 + Math.random() * 0.6), delay: Math.random() * 500, fill: 'forwards', easing: 'ease-in' });
    }
    this.ruutu.appendChild(k); setTimeout(() => k.remove(), ASETUKSET.konfettiKesto * 1.6);
  }

  // Vanhempien asetukset (kosketus tai hiiri), tallentuu heti. onSulje: kutsutaan Valmis-painikkeesta.
  asetukset(onSulje) {
    const a = this.storage.asetukset();
    const ryhma = (avain, otsikko, arvot, nayt) => '<div class="rivi"><span class="rl">' + otsikko + '</span><div class="valinnat" data-avain="' + avain + '">' +
      arvot.map((v) => '<button data-v="' + v + '"' + (a[avain] === v ? ' class="on"' : '') + '>' + nayt(v) + '</button>').join('') + '</div></div>';
    const kytkin = (avain, otsikko) => ryhma(avain, otsikko, [true, false], (v) => (v ? 'Päällä' : 'Pois'));
    const O = ASETUKSET.asetusValinnat;
    const r = this.nayta('asetukset', '<div class="taulu"><div class="otsikko">⚙ Asetukset</div>' +
      ryhma('kierroksenPituus', '⏱ Kierros', O.kierroksenPituus, (v) => v + ' s') +
      ryhma('vaikeus', '💪 Vaikeus', O.vaikeus, (v) => v[0].toUpperCase() + v.slice(1)) +
      kytkin('automaattiJuoksu', '🏃 Auto-juoksu') + kytkin('aanet', '🔊 Äänet') + kytkin('puhe', '🗣 Puhe') +
      '<div class="napit"><button class="puu iso" data-id="sulje"><span class="sisalto">' + nappiSis('✓', 'Valmis') + '</span></button></div></div>');
    r.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.id === 'sulje') { this.piilotaRuutu(); if (onSulje) onSulje(); return; }
      const g = b.parentElement; if (!g.dataset.avain) return;
      const v = b.dataset.v;
      this.storage.tallennaAsetukset({ [g.dataset.avain]: g.dataset.avain === 'kierroksenPituus' ? Number(v) : v === 'true' ? true : v === 'false' ? false : v });
      g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      this.audio.soita('napsu');
    });
  }

  piilotaKierros() {
    this.hudEl.hidden = true; this.hudEl.classList.remove('himmea'); this.laskuriEl.hidden = true; this.comboPurske.hidden = true;
    this.popupit.forEach((p) => { p.hidden = true; });
    const k = this.ruutu.classList;
    if (!k.contains('valikko') && !k.contains('asetukset')) this.piilotaRuutu();
    this.edHud = {};
  }
  piilotaKaikki() { this.piilotaKierros(); this.piilotaRuutu(); this.vihjeEl.hidden = true; for (const k of Object.values(this.kasiEl)) k.hidden = true; }

  // ---------- Joka ruutu: kädet ja viipyminen (vain transformit ja täyttöpalkit) ----------
  update(dt, kadet) {
    if (this.vihjeAika > 0) { this.vihjeAika -= dt; if (this.vihjeAika <= 0) this.vihjeEl.hidden = true; }
    if (!this.napit.length || this.ruutu.classList.contains('asetukset')) {
      for (const k of Object.values(this.kasiEl)) if (!k.hidden) k.hidden = true;
      return;
    }
    this.mittaAika -= dt;
    if (this.mittaAika <= 0) { this.mittaAika = ASETUKSET.mittaVali; for (const n of this.napit) n.rect = n.e.getBoundingClientRect(); }
    const nakyy = { oikea: false, vasen: false }, osuma = new Map(), m = ASETUKSET.osumaAla;
    for (const k of kadet || []) {
      const e = this.kasiEl[k.puoli]; if (!e || !k.nakyy) continue;
      nakyy[k.puoli] = true;
      if (e.hidden) e.hidden = false;
      e.style.transform = 'translate3d(' + (k.x | 0) + 'px,' + (k.y | 0) + 'px,0) translate(-50%,-50%)';
      const n = this.napit.find((b) => b.rect && k.x > b.rect.left - m && k.x < b.rect.right + m && k.y > b.rect.top - m && k.y < b.rect.bottom + m);
      let d = this.dwell[k.puoli];
      if (!n) { this.dwell[k.puoli] = null; continue; }
      if (!d || d.nappi !== n) { d = this.dwell[k.puoli] = { nappi: n, t: 0 }; this.audio.soita('hover'); }
      d.t += dt;
      osuma.set(n, Math.max(osuma.get(n) || 0, d.t / this.cfg.valikko.valintaAika));
    }
    for (const p of ['oikea', 'vasen']) if (!nakyy[p]) { this.dwell[p] = null; if (!this.kasiEl[p].hidden) this.kasiEl[p].hidden = true; }
    let valittu = null;
    for (const n of this.napit) {
      const p = Math.min(1, osuma.get(n) || 0);
      if (p !== n.p) { n.p = p; if (n.taytto) n.taytto.style.transform = 'scaleX(' + p + ')'; n.e.classList.toggle('kohdalla', p > 0); }
      if (p >= 1 && !valittu) valittu = n;
    }
    if (valittu) this.laukaise(valittu);
  }
}
