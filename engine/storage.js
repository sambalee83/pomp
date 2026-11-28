// Tallennus selaimen localStorageen: ennätykset ja vanhempien asetukset. Ei mitään lähetetä minnekään.
const AVAIN = 'pomp.v1';

export class Storage {
  constructor(cfg) {
    this.cfg = cfg;
    this.data = { ennatykset: {}, asetukset: {} };
    try {
      const s = JSON.parse(localStorage.getItem(AVAIN) || 'null');
      if (s && typeof s === 'object') this.data = { ennatykset: s.ennatykset || {}, asetukset: s.asetukset || {} };
    } catch (e) { /* localStorage ei käytössä: toimitaan muistissa */ }
  }
  tallenna() { try { localStorage.setItem(AVAIN, JSON.stringify(this.data)); } catch (e) { /* ei haittaa */ } }

  ennatys(id) { return Number(this.data.ennatykset[id]) || 0; }
  tallennaEnnatys(id, pisteet) {
    if (pisteet > this.ennatys(id)) { this.data.ennatykset[id] = pisteet; this.tallenna(); }
  }
  asetukset() { return { ...this.cfg.asetukset, ...this.data.asetukset }; }
  tallennaAsetukset(obj) { this.data.asetukset = { ...this.data.asetukset, ...obj }; this.tallenna(); }
}
