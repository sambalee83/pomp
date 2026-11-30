// Tallennus selaimen localStorageen: ennätykset ja vanhempien asetukset. Ei mitään lähetetä minnekään.
const AVAIN = 'pomp.v1';

export class Storage {
  constructor(cfg) {
    this.cfg = cfg;
    this.data = { ennatykset: {}, asetukset: {}, laite: {} };
    try {
      const s = JSON.parse(localStorage.getItem(AVAIN) || 'null');
      if (s && typeof s === 'object') this.data = { ennatykset: s.ennatykset || {}, asetukset: s.asetukset || {}, laite: s.laite || {} };
    } catch (e) { /* localStorage ei käytössä: toimitaan muistissa */ }
  }
  tallenna() { try { localStorage.setItem(AVAIN, JSON.stringify(this.data)); } catch (e) { /* ei haittaa */ } }

  ennatys(id) { return Number(this.data.ennatykset[id]) || 0; }
  tallennaEnnatys(id, pisteet) {
    if (pisteet > this.ennatys(id)) { this.data.ennatykset[id] = pisteet; this.tallenna(); }
  }
  asetukset() { return { ...this.cfg.asetukset, ...this.data.asetukset }; }
  tallennaAsetukset(obj) { this.data.asetukset = { ...this.data.asetukset, ...obj }; this.tallenna(); }

  // Tällä laitteella toimivaksi todettu tunnistusmalli ('lite' / 'full'), ettei hidasta mallia kokeilla joka kerta
  laiteMalli() { return this.data.laite.malli || null; }
  tallennaLaiteMalli(malli) { this.data.laite.malli = malli; this.tallenna(); }
}
