// Pomp! – kaikki säädettävät arvot ovat tässä tiedostossa.
// Muuta lukua, tallenna ja lataa sivu uudelleen. Muuhun koodiin ei tarvitse koskea.
//
// "S" = lapsen hartialeveys kuvassa. Lähes kaikki rajat ovat S:n kerrannaisia,
// joten ne toimivat samalla tavalla riippumatta siitä, kuinka kaukana kamerasta lapsi seisoo.
// Esimerkki: hyppy.kynnys 0.30 = lantion pitää nousta 30 % hartialeveydestä (noin 8–9 cm).

export const CONFIG = {
  versio: '0.2.2 (vaihe 1b: 3D-testikenttä)', // näkyy aloitusruudun alareunassa. Nosta aina kun muutat jotain.

  kamera: {
    oletus: 'environment', // 'environment' = takakamera, 'user' = etukamera
    leveys: 1280,
    korkeus: 720,
    fps: 30,
  },

  malli: {
    // MediaPipe-kirjasto, kiinnitetty tarkkaan versioon
    kirjasto: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',
    tyyppi: 'auto', // 'auto' = puhelimella lite, läppärillä full · 'lite' = nopea · 'full' = tarkempi
    erillinenSaie: true,  // tunnistus omassa säikeessä, jotta piirto ei odota sitä. false = vanha tapa (jos säie ei toimi)
    saieAikaraja: 60,     // s: jos säie ei käynnisty tässä ajassa, käytetään vanhaa tapaa
    tunnistusLeveys: 640, // px: kameran kuva pienennetään tähän leveyteen ennen tunnistusta (kevyempi siirtää)
    vaihdaLiteen: 5, // s: jos full-malli ei pysy tavoitevauhdissa (testi.tunnistusTavoite) näin kauan, vaihdetaan liteen
    tiedostot: {
      lite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
      full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
    },
    kiihdytys: 'GPU', // 'GPU' tai 'CPU'. Jos GPU ei käynnisty, peli vaihtaa itse CPU:hun.
    maxFps: 30,       // kuinka monta kertaa sekunnissa asento tunnistetaan (pienempi = kevyempi)
    luottamus: 0.5,   // 0–1, kuinka varma mallin pitää olla että kuvassa on ihminen
  },

  // Piirron laatu. Peli laskee laatua itse, jos ruudunpäivitys putoaa (ei nosta takaisin kesken pelin).
  laatu: {
    maxDpr: 2,        // piirtotarkkuuden katto (näytön pikselitiheys). Laske 1:een, jos puhelin hidastelee.
    minDpr: 1,        // tätä alemmas ei lasketa automaattisesti
    varjot: true,     // hahmon varjo lattiassa
    varjoKoko: 1024,  // varjon tarkkuus (512 = kevyempi)
    alaraja: 45,      // fps: jos piirto on tätä hitaampi...
    odotus: 3,        // ...näin monta sekuntia, laatua lasketaan pykälä
  },

  // Kierros: sama kaikille peleille
  kierros: {
    kesto: 75,                   // s, kierroksen pituus (vanhempien asetuksista voi muuttaa)
    elamat: 3,                   // sydämiä kierroksen alussa ja jokaisen Jatka-valinnan jälkeen
    laskuri: 3,                  // s, 3-2-1 ennen alkua
    comboRajat: [5, 10, 20],     // peräkkäisiä osumia...
    comboKertoimet: [2, 3, 5],   // ...joilla pistekerroin nousee
  },

  // Pelit valikossa tässä järjestyksessä (tiedosto games/<id>.js)
  pelit: ['juoksija', 'hedelma', 'seina', 'maalivahti'],

  // Eleohjaus valikoissa: lapsen käden paikka (S kalibroidusta lantiosta) -> ruudun reunat
  valikko: {
    kasiLeveys: 2.2,  // S: käsi näin kaukana sivulla = ruudun reuna
    kasiYla: -3.8,    // S: käsi näin korkealla (lantiosta ylös) = ruudun yläreuna
    kasiAla: 0.6,     // S: käsi näin alhaalla = ruudun alareuna
    valintaAika: 1.5, // s, käsi painikkeen päällä = valinta
  },

  // Vanhempien asetusten oletukset (tallentuvat selaimeen)
  asetukset: {
    kierroksenPituus: 75, vaikeus: 'normaali', automaattiJuoksu: true, aanet: true, puhe: true,
  },

  // Testikentän tehomittari: vihreä kun tavoite täyttyy, punainen kun ei
  testi: {
    tunnistusTavoite: 20, // tunnistuksia sekunnissa (vähintään)
    piirtoTavoite: 50,    // kuvaa sekunnissa (vähintään)
  },

  // Pisteiden pehmennys (One Euro -suodin): poistaa tärinän, mutta päästää nopeat liikkeet läpi.
  pehmennys: {
    minCutoff: 1.2,    // pienempi = rauhallisempi hahmo paikallaan, mutta hieman enemmän viivettä
    beta: 10,          // suurempi = nopeat liikkeet seuraavat tarkemmin
    dCutoff: 1.0,
    nakyvyysRaja: 0.5, // tätä epävarmemmat pisteet jätetään huomiotta
  },

  kalibrointi: {
    kestoMs: 3000,     // kuinka kauan pitää seistä paikallaan
    vakausRaja: 0.18,  // sallittu huojunta, S:n kerrannaisena
    minKoko: 0.30,     // lapsen korkeus (nenä–nilkat) vähintään 30 % kuvan korkeudesta, muuten "tule lähemmäs"
    maxKoko: 0.72,     // ...ja enintään 72 %, muuten "astu kauemmas" (hypylle ja käsille jää tilaa)
    keskiAlue: 0.15,   // kuinka kaukana kuvan keskeltä saa seistä (osuus kuvan leveydestä)
  },

  // Lantion perustason hidas seuranta: korjaa sen, että lapsi siirtyy vähitellen lähemmäs tai kauemmas.
  perustaso: {
    lepoAlue: 0.2,          // tämän sisällä (S) lantio tulkitaan "seisoo normaalisti"
    hidasTau: 2.5,          // s, kuinka nopeasti perustaso seuraa seisovaa lasta
    jumiMs: 1200,           // jos lantio jää rajojen väliin näin pitkäksi aikaa paikalleen, perustaso korjataan
    jumiAlue: 0.15,         // S, tämän sisällä pysyvä lantio = paikallaan
    nopeaTau: 0.3,          // s, korjauksen nopeus
    mukautuvaMittakaava: true, // S päivittyy vartalon pituuden mukaan, jos lapsi siirtyy lähemmäs tai kauemmas
  },

  hyppy: {
    kynnys: 0.30,         // lantion nousu perustasosta (S). Pienennä, jos hypyt eivät tunnistu.
    paluu: 0.12,          // tämän alle palattua hyppy on ohi
    vaadiNilkat: true,    // vaaditaanko että myös nilkat nousevat (estää vääriä hyppyjä)
    nilkkaNousu: 0.10,    // kuinka paljon nilkkojen pitää nousta (S)
    maxKestoMs: 1200,     // jos "hyppy" kestää pidempään, se ei ollut hyppy vaan perustaso oli väärä
    taukoMs: 150,         // lyhin aika kahden hypyn välillä
    laskeutumisSuojaMs: 400, // laskeutumisen niiaus ei saa näkyä kyykkynä
  },

  kyykky: {
    kynnys: 0.50,   // lantion lasku perustasosta (S)
    paluu: 0.30,
    minKestoMs: 200,
  },

  kaista: {
    raja: 0.80,       // sivuaskel: lantion siirtymä keskeltä (S)
    hystereesi: 0.30, // takaisin keskelle palataan vasta, kun siirtymä on alle raja - hystereesi
  },

  juoksu: {
    askelKynnys: 0.15,  // jalkojen korkeusero (S), joka lasketaan askeleeksi. Pienennä, jos juoksu ei tunnistu.
    laskeutuminen: 0.35, // jalan pitää laskeutua alle tämän osuuden kynnyksestä, ennen kuin sen seuraava askel lasketaan
    polviKerroin: 1.6,  // jos nilkat eivät näy, käytetään polvia ja kerrotaan tällä
    ikkunaMs: 2000,     // askeltahti lasketaan näin pitkältä ajalta
    pysahdysMs: 1000,   // jos askelta ei tule tässä ajassa, juoksu on loppunut
    minTahti: 1.5,      // askelta/s, tästä alkaen "juoksee"
    maxTahti: 4.0,      // askelta/s, täysi vauhti
    minNopeus: 0.35,    // vauhti (0–1) heti kun juoksu alkaa
    nopeusTau: 0.4,     // s, vauhdin pehmennys (suurempi = tasaisempi, mutta reagoi hitaammin)
  },

  kadet: {
    kammenJatke: 0.35,  // käden osumapiste = ranne + tämä osuus kyynärvarresta eteenpäin (kämmenen keskelle)
    viiltoNopeus: 2.0,  // S/s, tätä nopeampi liike on viipalointi
    ylhaallaRaja: 0.30, // ranne näin paljon (S) nenän yläpuolella = käsi ylhäällä
  },

  eleet: {
    taukoMs: 2000, // molemmat kädet ylhäällä näin kauan = tauko
  },

  lasnaolo: {
    poissaMs: 1000, // jos hartiat tai lantio eivät näy näin kauan, pelaaja on poissa
  },

  // 3D-hahmo: Nappinalle (tehty skriptillä tyokalut/nalle_malli.py)
  hahmo: {
    tiedosto: 'assets/nalle.glb',
    korkeus: 1.6,             // hahmon korkeus pelimaailmassa (m). Suurempi = isompi ruudulla, liikkeet näkyvät paremmin.
    seurantaNopeus: 22,       // nivelten pehmennys: suurempi = tiukempi seuranta, pienempi = pehmeämpi
    syvyys: 0.7,              // 0–1, kuinka paljon kameran suuntaista liikettä (kädet eteen) näytetään
    nojaus: 0.35,             // 0–1, kuinka paljon lantio kallistuu ylävartalon mukana
    askelS: 1.3,              // lapsen sivuaskel (S), joka siirtää hahmoa yhden kaistan verran
    hyppyKerroin: 2.0,        // hyppy näyttää näin monta kertaa korkeammalta kuin lapsen hyppy
    hyppyKorkeus: 0.45,       // m: jokainen tunnistettu hyppy on vähintään näin korkea loikka
    hyppyKesto: 0.45,         // s: loikan kesto
    hyppyPolvet: 0.30,        // 0–1, kuinka paljon jalat koukistuvat ilmassa (osuus loikan korkeudesta)
    kyykkyKerroin: 2.2,       // kyykky näyttää näin monta kertaa syvemmältä kuin lapsen kyykky
    maxKyykky: 0.65,          // 0–1, syvin kyykky osuutena jalan pituudesta
    polvetUlos: 0.6,          // kyykyssä polvet menevät eteen ja näin paljon sivuille (näkyy takaa)
    kumarrus: 35,             // astetta: syvässä kyykyssä ylävartalo kumartuu näin paljon eteen
    kumarrusPaa: 15,          // astetta: pää painuu lisäksi näin paljon
    venytys: 0.14,            // hypyn venymis- ja laskeutumisen litistymisvoimakkuus (0 = pois)
    venytysPalautuminen: 7,   // kuinka nopeasti hahmo palautuu normaalimuotoon
    hantaKulma: 18,           // hännän heilunta asteina (juostessa kaksinkertainen)
    hantaNopeus: 7,           // heiluntoja sekunnissa (rad/s)
    korvaJousto: 0.10,        // korvien heilahdus hypyissä
  },

  // 3D-kamera hahmon takana, olan yli
  kamera3d: {
    taakse: 3.2,        // m hahmon takana
    korkeus: 2.0,       // m lattiasta
    alas: 15,           // astetta alaspäin
    kuvakulma: 50,      // pystysuuntainen kuvakulma, astetta
    seuraaSivulle: 0.5, // 0–1, kuinka paljon kamera seuraa hahmon sivuttaisliikettä
    edesta: { taakse: 3.4, korkeus: 1.5, alas: 6 }, // Seinä tulee: kamera nallen edessä (kuva peilattu)
  },

  // Testikentän maailma
  maailma: {
    kaistaLeveys: 0.9,  // m
    polunPituus: 90,    // m
    sumuAlku: 8,        // m: tästä alkaen kaukaiset asiat häivytetään
    sumuLoppu: 45,
    juoksuNopeus: 7,    // m/s täydellä juoksuvauhdilla (polun viivat liikkuvat)
    taivas: '#1D1147', horisontti: '#5B3FC4', polku: '#2A1B6E', reuna: '#3DE0B0',
    kaistaHimmea: 0.12, // kaistan värin peittävyys (0–1), kun lapsi ei ole sillä kaistalla
    kaistaKirkas: 0.42, // ...ja kun on
    // Valot: voimakkuus ja väri. Päävalo tulee kameran puolelta, reunavalo edestä (hahmo erottuu taustasta).
    valot: {
      taivas: 1.6, taivasVari: '#D9D2FF', maaVari: '#2A1B6E',
      paa: 2.2, paaVari: '#FFF4E0',
      reuna: 2.6, reunaVari: '#8FE9FF',
    },
  },

  // Oikea ja vasen: samat värit joka paikassa
  varit: {
    oikea: '#FF4057',
    vasen: '#2D8CFF',
    keltainen: '#FFC93C',
    tumma: '#3A2156',
  },
};
