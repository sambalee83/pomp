// Äänet koodilla (Web Audio): lyhyitä, pehmeitä ja iloisia. Ei ääniaineistoja. Ei koskaan heitä virhettä.
// Puhe: selaimen speechSynthesis, suomi.

import { CONFIG } from '../config.js';

export const ASETUKSET = CONFIG.aanet; // säätöarvot: config.js

// Sävelet (Hz)
const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, A5 = 880, D5 = 587.33;

export class Audio {
  constructor(cfg, getAsetukset) {
    this.cfg = cfg; this.get = getAsetukset || (() => ({}));
    this.ctx = null; this.master = null; this.kohina = null; this.musa = null;
  }

  // Kutsutaan ensimmäisessä kosketuksessa (selain vaatii käyttäjän eleen)
  avaa() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = ASETUKSET.paaAani;
        this.master.connect(this.ctx.destination);
        const n = this.ctx.sampleRate; const b = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        this.kohina = b;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { this.ctx = null; }
  }
  get paalla() { return !!this.ctx && this.get().aanet !== false; }

  // --- Rakennuspalikat ---
  // Sävel: taajuus f (liukuu arvoon f2), alku t, kesto d, voimakkuus v
  saveltaa(f, t, d, tyyppi = 'sine', v = 0.3, f2 = null) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = tyyppi; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + 0.03);
  }
  // Kohina suodattimen läpi (viuhahdus, tömähdys)
  puhalla(t, d, f, f2, v = 0.25, tyyppi = 'bandpass') {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.kohina; fl.type = tyyppi; fl.Q.value = 1.2;
    fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start(t); s.stop(t + d + 0.03);
  }
  arpeggio(nuotit, t, askel, d, tyyppi = 'triangle', v = 0.25) {
    nuotit.forEach((f, i) => this.saveltaa(f, t + i * askel, d, tyyppi, v));
  }

  // --- Äänet ---
  soita(nimi) {
    if (!this.paalla) return;
    try {
      const t = this.ctx.currentTime + 0.005;
      switch (nimi) {
        case 'osuma': this.saveltaa(660, t, 0.12, 'sine', 0.3, 990); this.saveltaa(990, t + 0.07, 0.14, 'triangle', 0.18); break;
        case 'viuh': case 'viuh_': this.puhalla(t, 0.28, 500, 2400, 0.3); break;
        case 'napsu': this.saveltaa(900, t, 0.06, 'triangle', 0.35, 300); this.puhalla(t, 0.04, 3000, 1500, 0.15); break;
        case 'combo': this.arpeggio([C5, E5, G5, C6], t, 0.06, 0.18); break;
        case 'virhe': this.saveltaa(380, t, 0.35, 'sine', 0.3, 130); this.saveltaa(190, t, 0.35, 'triangle', 0.12, 80); break;
        case 'laskuri': this.saveltaa(520, t, 0.18, 'sine', 0.3); break;
        case 'go': this.saveltaa(G5, t, 0.4, 'triangle', 0.25); this.saveltaa(C6, t, 0.4, 'sine', 0.25); break;
        case 'voitto': this.arpeggio([C5, E5, G5], t, 0.12, 0.25); this.saveltaa(C6, t + 0.38, 0.6, 'triangle', 0.25); this.saveltaa(G5, t + 0.38, 0.6, 'sine', 0.15); break;
        case 'ennatys': this.arpeggio([C5, E5, G5, C6, E5 * 2], t, 0.1, 0.3); this.arpeggio([G5, C6, E5 * 2], t + 0.6, 0.12, 0.7, 'sine', 0.2); this.puhalla(t + 0.55, 0.5, 4000, 8000, 0.05, 'highpass'); break;
        case 'valinta': this.saveltaa(E5, t, 0.1, 'sine', 0.3); this.saveltaa(A5, t + 0.07, 0.16, 'triangle', 0.25); break;
        case 'hover': this.saveltaa(1200, t, 0.05, 'sine', 0.08); break;
        case 'hyppy': this.saveltaa(300, t, 0.2, 'sine', 0.28, 720); break;
        case 'kyykky': this.saveltaa(500, t, 0.2, 'sine', 0.25, 240); break;
        case 'pomppu': this.saveltaa(220, t, 0.28, 'sine', 0.3, 520); this.saveltaa(520, t + 0.22, 0.2, 'sine', 0.18, 300); break;
        case 'torjunta': this.saveltaa(260, t, 0.15, 'triangle', 0.35, 120); this.puhalla(t, 0.12, 1500, 500, 0.25); break;
        case 'maali': this.arpeggio([C5, G5, C6], t, 0.07, 0.2); this.puhalla(t + 0.1, 0.5, 1500, 3500, 0.15); break;
        case 'seina': this.saveltaa(130, t, 0.35, 'sine', 0.4, 55); this.puhalla(t, 0.3, 600, 150, 0.3, 'lowpass'); break;
        default: break;
      }
    } catch (e) { /* ääni ei saa kaataa peliä */ }
  }

  // --- Puhe: vain suomalaisella äänellä. Jos sellaista ei ole, ollaan hiljaa (teksti näkyy ruudulla) ---
  // Suomalaiset äänet suosituimmasta alkaen: Natural (Noora ensin), sitten muut fi-äänet. Ei muita kieliä (fil-PH ei kelpaa).
  suomiAanet() {
    try {
      if (!this.aanet || !this.aanet.length) this.aanet = window.speechSynthesis.getVoices();
      const fi = this.aanet.filter((x) => /^fi([-_]|$)/i.test(x.lang));
      const pisteet = (x) => (/natural/i.test(x.name) ? 2 : 0) + (/noora/i.test(x.name) ? 1 : 0);
      return fi.sort((a, b) => pisteet(b) - pisteet(a));
    } catch (e) { return []; }
  }
  puhu(teksti) {
    try {
      if (this.get().puhe === false || !('speechSynthesis' in window)) return;
      const s = window.speechSynthesis;
      if (!this.aanetKuuntelu) { // äänet latautuvat usein asynkronisesti
        this.aanetKuuntelu = true;
        if (s.addEventListener) s.addEventListener('voiceschanged', () => { this.aanet = s.getVoices(); });
      }
      const aanet = this.suomiAanet();
      if (!aanet.length) return;
      const sano = (v, uusiYritys) => {
        const u = new SpeechSynthesisUtterance(teksti);
        u.lang = 'fi-FI'; u.voice = v; u.rate = ASETUKSET.puheNopeus; u.pitch = ASETUKSET.puheKorkeus;
        // verkkoääni voi epäonnistua ilman yhteyttä: yritä kerran paikallisella suomiäänellä
        u.onerror = () => { const l = aanet.find((x) => x.localService && x !== v); if (uusiYritys && l) sano(l, false); };
        s.speak(u);
      };
      s.cancel(); sano(aanet[0], true);
    } catch (e) { /* ei haittaa */ }
  }

  // --- Taustamusiikki: hiljainen pentatoninen kuvio ---
  musiikki(paalla) {
    clearInterval(this.musa); this.musa = null;
    if (!paalla) return;
    const sav = [C5, D5, E5, G5, A5, G5, E5, D5]; let i = 0;
    this.musa = setInterval(() => {
      if (!this.paalla) return;
      try {
        const t = this.ctx.currentTime + 0.02;
        this.saveltaa(sav[i % sav.length] / 2, t, 0.5, 'sine', ASETUKSET.musiikkiAani);
        if (i % 4 === 0) this.saveltaa(C5 / 4, t, 1.2, 'triangle', ASETUKSET.musiikkiAani * 0.8);
        i++;
      } catch (e) { /* ei haittaa */ }
    }, ASETUKSET.musiikkiTahti * 1000);
  }
}
