// Botit pelitasapainoon: näkevät ruudun viiveellä kuten oikea lapsi, reagoivat ja liikuttavat kättä rajallisella vauhdilla.
import { Lapsi, satunnainen } from './simulaattori.mjs';

export const BOTIT = {
  hidas: { reaktio: 800, vauhti: 1.6, tarkkuus: 0.16, hyppy: 0.08 },      // ms, U/s, U, m
  tavallinen: { reaktio: 450, vauhti: 3.2, tarkkuus: 0.1, hyppy: 0.13 },
  paikallaan: { reaktio: Infinity, vauhti: 0, tarkkuus: 0, hyppy: 0 },
};

/** Käsi, joka tavoittelee kohdetta. paikka(t) = kohde kehon koordinaateissa (U) tai null.
 * Botti näkee kohteen paikan hetkellä t − naytonViive ja lähtee liikkeelle reaktioajan jälkeen. */
export class Kasi {
  constructor(botti, siemen = 1, naytonViive = 150) {
    this.b = botti; this.r = satunnainen(siemen); this.nv = naytonViive;
    this.x = 0.65; this.y = -0.95; this.nahty = null; this.virhe = [0, 0];
  }
  askel(t, dt, paikka) {
    const p = paikka(t - this.nv);
    if (!p) this.nahty = null;
    else if (this.nahty === null) { this.nahty = t; this.virhe = [this.r.normaali() * this.b.tarkkuus, this.r.normaali() * this.b.tarkkuus]; }
    const m = p && t - this.nahty >= this.b.reaktio ? { x: p.x + this.virhe[0], y: p.y + this.virhe[1] } : { x: this.x, y: this.y };
    const e = Math.hypot(m.x - this.x, m.y - this.y), s = e ? Math.min(1, this.b.vauhti * dt / e) : 0;
    this.x += (m.x - this.x) * s; this.y += (m.y - this.y) * s;
  }
}

/** Kehonpisteet, kun bottilapsen oikea käsi on annetussa kohdassa (U, olkapäiden korkeudella origo). */
export const kasiPisteiksi = (lapsi, kasi) => lapsi.kehys({ oikea: [(kasi.x - 0.36) * 0.33, kasi.y * 0.33] });
export { Lapsi };
