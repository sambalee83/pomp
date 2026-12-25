// @ts-check
// Vaiheen 1 äänet: rytmitestin napsu, merkkiäänet ja puhelimen oma suomenkielinen puhe. Varsinaiset äänet tehdään vaiheessa 4.

export class Aani {
  constructor() {
    /** @type {AudioContext|null} */ this.c = null;
    /** @type {SpeechSynthesisVoice|null} */ this.suomi = null;
    const hae = () => { this.suomi = window.speechSynthesis?.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase().startsWith('fi')) || null; };
    hae(); window.speechSynthesis?.addEventListener?.('voiceschanged', hae);
  }
  /** Kutsutaan napin painalluksesta: iPhone sallii äänen vasta silloin. */
  async avaa() {
    if (!this.c) {
      this.c = new AudioContext({ latencyHint: 'interactive' });
      if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); }
    }
    if (this.c.state !== 'running') await this.c.resume().catch(() => {});
  }
  /** Lyhyt ääni annetulla hetkellä (performance.now-kellossa). @param {number} hetki @param {number} taajuus @param {number} kesto s */
  napsu(hetki = performance.now(), taajuus = 1200, kesto = 0.06) {
    const c = this.c; if (!c) return;
    const t = Math.max(c.currentTime, c.currentTime + (hetki - performance.now()) / 1000), o = c.createOscillator(), g = c.createGain();
    o.frequency.value = taajuus; o.type = 'triangle';
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + kesto);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + kesto + 0.02);
  }
  /** Puhuu vain suomeksi: jos suomenkielistä ääntä ei ole, ollaan hiljaa. @param {string} teksti */
  puhu(teksti) {
    if (!this.suomi) return;
    if (window.speechSynthesis.speaking) window.speechSynthesis.cancel();   // turha peruutus voi iPhonella niellä seuraavan repliikin
    const u = new SpeechSynthesisUtterance(teksti); u.voice = this.suomi; u.lang = 'fi-FI'; u.rate = 1.05; u.pitch = 1.3;
    window.speechSynthesis.speak(u);
  }
}
