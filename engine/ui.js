// Käyttöliittymä (DOM): valikko, HUD, laskuri, yhteenveto, jatko, tauko, asetukset, kädet ja eleillä valinta.
// Tyylit: engine/ui.css. Rajapinta: games/README.md. update() liikuttaa vain kursoreita ja täyttöpalkkeja.

import { CONFIG } from '../config.js';

export const ASETUKSET = CONFIG.kayttoliittyma; // säätöarvot: config.js

const VAHENNETTY = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
// Animaatio vain jos liike sallittu (Web Animations: vain transform/opacity)
const anim = (e, kf, opt) => (!VAHENNETTY && e.animate ? e.animate(kf, opt) : null);

// Kuvat (assets/ui, tehty kuvageneraattorilla ja tyokalut/kuvat_valmiiksi.py:llä). Sydän ja tähti ovat CSS-taustakuvia.
const KUVAT = 'assets/ui/';
const NAPPI = '<img class="nappi-kuva" src="' + KUVAT + 'kolikko.webp" alt="">';
const SYDAN = '';
const TASSU = (vari) => '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="' + vari + '" stroke="#fff" stroke-width="3" stroke-linejoin="round"><ellipse cx="24" cy="31" rx="13" ry="11"/><circle cx="9" cy="21" r="5.5"/><circle cx="18" cy="11" r="5.5"/><circle cx="30" cy="11" r="5.5"/><circle cx="39" cy="21" r="5.5"/></g></svg>';
const TAHTI = '';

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
    const P = ASETUKSET.karttaPaikat;
    const tiilet = pelit.map((p, i) => {
      const [x, y] = P[i % P.length];
      return '<div class="tiili" style="left:' + x + '%;top:' + y + '%">' +
        puu(p.id, '<span class="nro">' + (i + 1) + '</span><img class="ikoni" src="' + KUVAT + 'ikoni_' + p.id + '.webp" alt="" data-kuvake="' + (p.kuvake || '') + '">' +
          '<span class="pnimi">' + p.nimi + '</span><span class="paras">' + NAPPI + '<b>' + (p.ennatys || 0) + '</b></span>', 'tiilinappi') + '</div>';
    }).join('');
    const r = this.nayta('valikko', '<div class="kartta"><img class="maisema" src="' + KUVAT + 'kartta.webp" alt="">' +
      '<img class="logo-kuva otsikkologo" src="' + KUVAT + 'logo.webp" alt="Pomp!">' + tiilet + '</div>');
    r.querySelectorAll('.puu').forEach((b) => this.rekisteroi(b, () => onValinta(b.dataset.id)));
    // Jos pelin kuvaa ei vielä ole (uusi peli), näytetään sen emoji-kuvake
    r.querySelectorAll('img.ikoni').forEach((img) => img.addEventListener('error', () => {
      const e = document.createElement('span'); e.className = 'ikoni ikoni-emoji'; e.textContent = img.dataset.kuvake; img.replaceWith(e);
    }, { once: true }));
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
      kytkin('automaattiJuoksu', '🏃 Auto-juoksu') + kytkin('aanet', '🔊 Äänet') + kytkin('puhe', '🗣 Puhe') + kytkin('joulu', '🎅 Joulu') +
      '<div class="napit"><button class="puu iso" data-id="sulje"><span class="sisalto">' + nappiSis('✓', 'Valmis') + '</span></button></div></div>');
    r.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.id === 'sulje') { this.piilotaRuutu(); if (onSulje) onSulje(); return; }
      const g = b.parentElement; if (!g.dataset.avain) return;
      const v = b.dataset.v;
      this.storage.tallennaAsetukset({ [g.dataset.avain]: g.dataset.avain === 'kierroksenPituus' ? Number(v) : v === 'true' ? true : v === 'false' ? false : v });
      g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      this.audio.soita('napsu');
      if (this.onAsetus) this.onAsetus(this.storage.asetukset()); // main.js: heti näkyvät muutokset (jouluteema)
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
