// Testipeli kierroksen rungon kokeiluun (ei valikossa): ?sim=1&peli=testipeli
// Hyppy = osuma, kyykky = virhe (vie elämän), sivuaskel = huti. Ei omaa grafiikkaa.
export default class Testipeli {
  static id = 'testipeli';
  static nimi = 'Testipeli';
  static kuvake = '🧪';
  constructor(ctx) { this.ctx = ctx; }
  start() {}
  update() {}
  onEvent(e) {
    const r = this.ctx.round, a = this.ctx.avatar;
    if (e.type === 'jump') r.osuma(10, { paikka: a.headTop, puoli: 'oikea' });
    else if (e.type === 'squat') r.virhe({ paikka: a.headTop });
    else if (e.type === 'lane') r.huti();
  }
  dispose() {}
}
