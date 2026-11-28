// Kierroksen runko: 3-2-1-laskuri, ajastin, elämät, jatkaminen, pisteet, combo ja tilastot.
// Sama kaikille peleille. Peli kertoo vain mitä tapahtui (osuma / huti / virhe), runko hoitaa loput.
// Rajapinta peleille: ks. games/README.md

export class Round {
  // ctx: { cfg, ui, audio, storage, motion, world, avatar, asetukset }
  constructor(ctx) {
    this.ctx = ctx;
    this.tila = 'ei';      // 'ei' | 'laskuri' | 'peli' | 'tauko' | 'jatko' | 'loppu'
    this.game = null;
  }

  // Aloittaa uuden kierroksen pelillä GameClass. onLoppu(tulos) kutsutaan yhteenvedon jälkeen valinnan mukaan.
  begin(GameClass, onLoppu) {
    const c = this.ctx, K = c.cfg.kierros;
    this.GameClass = GameClass; this.onLoppu = onLoppu;
    this.kesto = c.asetukset.kierroksenPituus || K.kesto;
    this.aika = 0; this.pisteet = 0; this.combo = 0; this.maxCombo = 0;
    this.maxElamat = K.elamat; this.elamat = K.elamat; this.jatkot = 0;
    this.tilasto = { osumat: 0, hudit: 0, virheet: 0, oikea: 0, vasen: 0 };
    const m = c.motion.state.counters;
    this.alku = { hypyt: m.jumps, kyykyt: m.squats, askeleet: m.steps };
    this.liikeaika = 0;
    this.game = new GameClass(this.peliCtx());
    this.laskuri = K.laskuri; this.edellinenLuku = 0;
    this.tila = 'laskuri';
    c.ui.hud(this.hudTiedot());
  }

  peliCtx() {
    const c = this.ctx;
    return { ...c, round: this, THREE: c.THREE, scene: c.world.content };
  }

  // 0 alussa -> 1 lopussa. Pelit nostavat vaikeutta tämän mukaan.
  get vaikeus() { return Math.min(1, this.aika / this.kesto); }
  get kerroin() {
    const K = this.ctx.cfg.kierros;
    let k = 1;
    K.comboRajat.forEach((raja, i) => { if (this.combo >= raja) k = K.comboKertoimet[i]; });
    return k;
  }

  // --- Pelin kutsumat ---
  // paikka: THREE.Vector3 (maailma) tai null, puoli: 'oikea' | 'vasen' | undefined
  osuma(pisteet = 1, { paikka = null, puoli } = {}) {
    if (this.tila !== 'peli') return;
    const ennen = this.kerroin;
    this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    const saatu = pisteet * this.kerroin;
    this.pisteet += saatu; this.tilasto.osumat++;
    if (puoli === 'oikea' || puoli === 'vasen') this.tilasto[puoli]++;
    const c = this.ctx;
    c.audio.soita('osuma');
    if (this.kerroin > ennen) { c.audio.soita('combo'); c.ui.comboNousi(this.kerroin); }
    this.popup('+' + saatu, paikka, puoli);
  }
  huti() {
    if (this.tila !== 'peli') return;
    this.combo = 0; this.tilasto.hudit++;
  }
  virhe({ paikka = null } = {}) {
    if (this.tila !== 'peli') return;
    const c = this.ctx;
    this.combo = 0; this.tilasto.virheet++;
    this.elamat = Math.max(0, this.elamat - 1);
    c.audio.soita('virhe'); c.ui.elamaMeni(this.elamat);
    if (paikka) this.popup('−1 ♥', paikka, 'virhe');
    if (this.elamat === 0) this.loppuivatElamat();
  }
  popup(teksti, paikka, savy) {
    const c = this.ctx;
    const p = paikka ? c.world.project(paikka, window.innerWidth, window.innerHeight) : { x: window.innerWidth / 2, y: window.innerHeight * 0.4 };
    c.ui.popup(teksti, p.x, p.y, savy);
  }

  // --- Kulku ---
  loppuivatElamat() {
    this.tila = 'jatko';
    this.ctx.audio.puhu('Elämät loppuivat. Jatketaanko?');
    this.ctx.ui.jatko(() => this.jatka(), () => this.lopeta());
  }
  jatka() {
    this.elamat = this.maxElamat; this.combo = 0; this.jatkot++;
    this.tila = 'peli';
    this.ctx.ui.hud(this.hudTiedot());
  }
  tauko(paalla) {
    if (paalla && this.tila === 'peli') { this.tila = 'tauko'; this.ctx.ui.tauko(true, () => this.tauko(false), () => this.valikkoon(), this.ctx.kalibroi); }
    else if (!paalla && this.tila === 'tauko') { this.tila = 'peli'; this.ctx.ui.tauko(false); }
  }
  lopeta() {
    const c = this.ctx, m = c.motion.state.counters, id = this.GameClass.id;
    this.tila = 'loppu';
    const vanha = c.storage.ennatys(id);
    const uusi = this.pisteet > vanha;
    if (uusi) c.storage.tallennaEnnatys(id, this.pisteet);
    const tulos = {
      peli: id, nimi: this.GameClass.nimi, pisteet: this.pisteet, ennatys: Math.max(vanha, this.pisteet), uusiEnnatys: uusi,
      tahdet: this.tahdet(), maxCombo: this.maxCombo, ...this.tilasto,
      hypyt: m.jumps - this.alku.hypyt, kyykyt: m.squats - this.alku.kyykyt, askeleet: m.steps - this.alku.askeleet,
      liikeaika: Math.round(this.liikeaika),
    };
    c.audio.soita(uusi ? 'ennatys' : 'voitto');
    c.ui.yhteenveto(tulos, () => this.uudelleen(), () => this.valikkoon());
  }
  // 1–3 tähteä osumaprosentin mukaan. Aina vähintään yksi: yhteenveto on positiivinen.
  tahdet() {
    const t = this.tilasto, yht = t.osumat + t.hudit + t.virheet;
    const p = yht ? t.osumat / yht : 1;
    return p >= 0.8 ? 3 : p >= 0.5 ? 2 : 1;
  }
  uudelleen() { this.sulje(); this.begin(this.GameClass, this.onLoppu); }
  valikkoon() { this.sulje(); this.tila = 'ei'; if (this.onLoppu) this.onLoppu(); }
  sulje() { if (this.game) { this.game.dispose(); this.game = null; } this.ctx.ui.piilotaKierros(); }

  // events: motion.takeEvents() tältä ruudulta
  update(dt, events) {
    const c = this.ctx;
    if (this.tila === 'laskuri') {
      this.laskuri -= dt;
      const n = Math.ceil(this.laskuri);
      if (n !== this.edellinenLuku) {
        this.edellinenLuku = n;
        if (n > 0) { c.ui.laskuri(String(n)); c.audio.soita('laskuri'); }
        else { c.ui.laskuri('Nyt!'); c.audio.soita('go'); }
      }
      if (this.laskuri <= 0) { this.tila = 'peli'; this.game.start(); }
      return;
    }
    if (this.tila !== 'peli') return;
    for (const e of events) this.game.onEvent(e);
    this.aika += dt;
    if (c.motion.state.present) this.liikeaika += dt;
    this.game.update(dt, this.aika);
    c.ui.hud(this.hudTiedot());
    if (this.aika >= this.kesto && this.tila === 'peli') this.lopeta();
  }

  hudTiedot() {
    return { pisteet: this.pisteet, elamat: this.elamat, maxElamat: this.maxElamat,
      jaljella: Math.max(0, this.kesto - this.aika), kesto: this.kesto, combo: this.combo, kerroin: this.kerroin };
  }
}
