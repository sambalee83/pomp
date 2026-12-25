// Selaimen simulaattori kehitykseen (?sim=1): likainen lapsi kameran tilalla. tila(t) voidaan vaihtaa testistä: pomp.tunnistus.tila = (t) => ({...})
import { Lapsi } from './simulaattori.mjs';

export class SimTunnistus {
  constructor() { this.l = new Lapsi({ siemen: 1 }); this.kiihdytys = 'sim'; this.kunTulos = null; this.tila = (t) => ({ oikea: [0.18 + 0.12 * Math.sin(t / 90), 0.25] }); }
  async kaynnista() {}
  seuraa() {
    this.ajastin = setInterval(() => {
      const t = performance.now(), k = this.l.kehys(this.tila(t));
      if (k !== undefined) setTimeout(() => this.kunTulos?.({ t: t + this.l.viive / 2, ms: 40, k, suhde: this.l.suhde }), this.l.viive / 2);
    }, 1000 / 30);
  }
  lukitse() {} vapauta() {} seis() { clearInterval(this.ajastin); } lopeta() { this.seis(); }
}
