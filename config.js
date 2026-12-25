// Pomp! – kaikki säädettävät arvot ovat tässä tiedostossa.
// Muuta lukua, tallenna ja lataa sivu uudelleen. Muuhun koodiin ei tarvitse koskea.
//
// "S" = lapsen hartialeveys kuvassa. Lähes kaikki rajat ovat S:n kerrannaisia,
// joten ne toimivat samalla tavalla riippumatta siitä, kuinka kaukana kamerasta lapsi seisoo.
// Esimerkki: hyppy.kynnys 0.30 = lantion pitää nousta 30 % hartialeveydestä (noin 8–9 cm).

export const CONFIG = {
  versio: '0.8.1 (joulu)', // näkyy aloitusruudun alareunassa. Nosta aina kun muutat jotain.

  kamera: {
    oletus: 'environment', // 'environment' = takakamera, 'user' = etukamera
    leveys: 1280,     // puhelimella: kuvan koko
    korkeus: 720,
    fps: 30,          // puhelimella (kevyempi, ei kuumene)
    leveysTietokone: 640, // tietokoneella: pienempi kuva = kamera antaa sen nopeammin ja 60 kuvaa/s onnistuu useammin.
    korkeusTietokone: 360, // Tunnistus pienentää kuvan joka tapauksessa (malli.tunnistusLeveys), joten tarkkuus ei kärsi.
    fpsTietokone: 60, // tietokoneella: kuvaa sekunnissa. 60 = uusi kuva 17 ms välein (30:llä 33 ms). Jos kone on hidas, laske 30:een.
  },

  malli: {
    // MediaPipe-kirjasto, kiinnitetty tarkkaan versioon
    kirjasto: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',
    tyyppi: 'auto', // 'auto' = puhelimella lite, läppärillä full · 'lite' = nopea · 'full' = tarkempi
    erillinenSaie: true,  // tunnistus omassa säikeessä, jotta piirto ei odota sitä. false = vanha tapa (jos säie ei toimi)
    saieAikaraja: 60,     // s: jos säie ei käynnisty tässä ajassa, käytetään vanhaa tapaa
    tunnistusLeveys: 640, // px: kameran kuva pienennetään tähän leveyteen ennen tunnistusta (kevyempi siirtää)
    vaihdaLiteen: 5, // s: jos full-malli ei pysy tavoitevauhdissa (testi.tunnistusTavoite) näin kauan, vaihdetaan liteen
    liteRajaMs: 30,  // ms: ...tai jos yksi full-tunnistus kestää tätä kauemmin (lite on noin puolet nopeampi)
    tiedostot: {
      lite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
      full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
    },
    kiihdytys: 'GPU', // 'GPU' tai 'CPU'. Jos GPU ei käynnisty, peli vaihtaa itse CPU:hun.
    maxFps: 30,       // puhelimella: kuinka monta kertaa sekunnissa asento tunnistetaan (pienempi = kevyempi)
    maxFpsTietokone: 60, // tietokoneella: sama. Hidas kone ei pysy tässä, mutta se ei haittaa: aina tunnistetaan uusin kuva.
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
  pelit: ['juoksija', 'hedelma', 'seina', 'maalivahti', 'labyrintti', 'keilailu'],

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
    joulu: true, // tonttulakki ja kaulahuivi hahmolle. Tammikuussa false (tai pelin asetuksista Joulu: Pois).
  },

  // Testikentän tehomittari: vihreä kun tavoite täyttyy, punainen kun ei
  testi: {
    tunnistusTavoite: 20, // tunnistuksia sekunnissa (vähintään)
    piirtoTavoite: 50,    // kuvaa sekunnissa (vähintään)
  },

  // Pisteiden pehmennys (One Euro -suodin): poistaa tärinän, mutta päästää nopeat liikkeet läpi.
  pehmennys: {
    minCutoff: 1.5,    // pienempi = rauhallisempi hahmo paikallaan, mutta hieman enemmän viivettä (oli 1.2)
    beta: 15,          // suurempi = nopeat liikkeet seuraavat tarkemmin, vähemmän viivettä (oli 10)
    dCutoff: 1.0,
    nakyvyysRaja: 0.5, // tätä epävarmemmat pisteet jätetään huomiotta
  },

  kalibrointi: {
    kestoMs: 3000,     // kuinka kauan pitää seistä paikallaan
    vakausRaja: 0.18,  // sallittu huojunta, S:n kerrannaisena
    minKoko: 0.30,     // lapsen korkeus (nenä–nilkat) vähintään 30 % kuvan korkeudesta, muuten "tule lähemmäs"
    maxKoko: 0.72,     // ...ja enintään 72 %, muuten "astu kauemmas" (hypylle ja käsille jää tilaa)
    keskiAlue: 0.15,   // kuinka kaukana kuvan keskeltä saa seistä (osuus kuvan leveydestä)
    // "Ohita"-painike: jos lasta ei näy kuvassa, käytetään näitä oletusmittoja (osuuksina kuvan korkeudesta,
    // tavallinen 6–8-vuotias 2–3 m päässä). Lantion perustaso ja mittakaava tarkentuvat itsestään pelin aikana.
    oletus: {
      S: 0.12,        // hartialeveys
      T: 0.15,        // hartioista lantioon
      hipY: 0.45,     // lantion korkeus kuvan yläreunasta
      bodyH: 0.48,    // nenästä nilkkoihin
      polvi: 0.13,    // polvi lantion alapuolella
      nilkka: 0.26,   // nilkka lantion alapuolella
    },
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
    minKestoMs: 120, // ms: kuinka kauan kyykyssä pitää olla, ennen kuin se lasketaan (oli 200). Suurenna, jos tulee vääriä kyykkyjä.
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

  // 3D-hahmo: Naksu (tehty skriptillä tyokalut/naksu_malli.py)
  hahmo: {
    tiedosto: 'assets/naksu.glb',
    korkeus: 1.6,             // hahmon korkeus pelimaailmassa (m). Suurempi = isompi ruudulla, liikkeet näkyvät paremmin.
    seurantaNopeus: 45,       // nivelten pehmennys: suurempi = tiukempi seuranta (vähemmän viivettä), pienempi = pehmeämpi. Oli 34. Jos nalle tärisee, laske.
    syvyys: 0.7,              // 0–1, kuinka paljon kameran suuntaista liikettä (kädet eteen) näytetään
    nojaus: 0.35,             // 0–1, kuinka paljon lantio kallistuu ylävartalon mukana
    askelS: 1.3,              // lapsen sivuaskel (S), joka siirtää hahmoa yhden kaistan verran
    hyppyKerroin: 2.0,        // hyppy näyttää näin monta kertaa korkeammalta kuin lapsen hyppy
    hyppyKorkeus: 0.45,       // m: jokainen tunnistettu hyppy on vähintään näin korkea loikka
    hyppyKesto: 0.45,         // s: loikan kesto
    hyppyNousu: 0.25,         // 0–1: osuus loikasta, jonka aikana noustaan huipulle (pieni = nopea ponnistus, nalle ehtii aidan yli myöhäisestäkin hypystä)
    hyppyPolvet: 0.30,        // 0–1, kuinka paljon jalat koukistuvat ilmassa (osuus loikan korkeudesta)
    kyykkyKerroin: 2.2,       // kyykky näyttää näin monta kertaa syvemmältä kuin lapsen kyykky
    maxKyykky: 0.65,          // 0–1, syvin kyykky osuutena jalan pituudesta
    polvetUlos: 0.6,          // kyykyssä polvet menevät eteen ja näin paljon sivuille (näkyy takaa)
    kumarrus: 35,             // astetta: syvässä kyykyssä ylävartalo kumartuu näin paljon eteen
    kumarrusPaa: 15,          // astetta: pää painuu lisäksi näin paljon
    venytys: 0.14,            // hypyn venymis- ja laskeutumisen litistymisvoimakkuus (0 = pois)
    venytysPalautuminen: 7,   // kuinka nopeasti hahmo palautuu normaalimuotoon
    hanta: false,             // näytetäänkö häntä (Naksulla ei ole häntää, luu on silti luurangossa)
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
    edesta: { taakse: 3.4, korkeus: 1.5, alas: 6 }, // kamera nallen edessä, kuva peilattu (ei tällä hetkellä käytössä)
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

  // ===== Pelien ja moottorin osien omat säätöarvot =====

  // ---------- Äänet (engine/audio.js) ----------
  aanet: {
    paaAani: 0.5,        // äänenvoimakkuus 0–1
    musiikkiAani: 0.07,  // taustamusiikin voimakkuus (hiljainen)
    musiikkiTahti: 0.55, // s, aika musiikin nuottien välillä
    puheNopeus: 0.95,    // puheen nopeus (1 = normaali)
    puheKorkeus: 1.1,    // puheen korkeus (lapsiystävällinen, hieman korkea)
  },

  // ---------- Valikot, HUD ja ponnahdukset (engine/ui.js) ----------
  kayttoliittyma: {
    osumaAla: 14,          // px, kuinka paljon painikkeen aluetta laajennetaan käden osumatestissä
    painallusNakyy: 300,   // ms, kuinka kauan painettu nappi näkyy painettuna (värinvaihto)
    mittaVali: 0.4,        // s, väli jolla painikkeiden paikat mitataan uudelleen (animaatioiden jälkeen)
    vihjeViive: 0.6,       // s, vihje piilotetaan, jos sitä ei päivitetä tämän ajan sisällä
    popupMaara: 8,         // popup-tekstien kierrätysmäärä
    popupKesto: 900,       // ms
    popupNousu: 90,        // px, kuinka ylös popup nousee
    laskuriKesto: 900,     // ms, numeron animaatio
    nytKesto: 700,         // ms, "Nyt!"-tekstin animaatio
    loppuHuomioAika: 10,   // s, ajastinpalkki muuttuu punertavaksi tämän jälkeen
    konfettiMaara: 28,     // kappaletta uuden ennätyksen konfetissa
    konfettiKesto: 2200,   // ms
    karttaPaikat: [[29.8, 68.5], [43.5, 56.5], [54.1, 46.8], [75.2, 20.5], [24, 36], [72, 70]], // %, pelien kivet kartalla (x, y) pelien järjestyksessä, kartta = assets/ui/kartta.webp
    asetusValinnat: {      // vanhempien asetusvalinnat
      kierroksenPituus: [60, 75, 90],
      vaikeus: ['helppo', 'normaali', 'vaikea'],
    },
  },

  // ---------- Pelien maailma: metsä, polku, aukio, kenttä (engine/environment.js) ----------
  ymparisto: {
    // Värit (lämmin, iloinen, "käsityö")
    varit: {
      ruoho: '#7CC74B', ruohoVaalea: '#A2DB62', ruohoTumma: '#5FAE3F',
      kukkaA: '#FFFFFF', kukkaB: '#FFD84A',
      polku: '#EBD3A2', polunReuna: '#D4AE74', ommel: '#A8703C',
      lehvaAla: '#3F9A47', lehvaYla: '#86D056',
      kuusiAla: '#2A8A55', kuusiYla: '#56BE72',
      runko: '#8A5A34', runkoVaalea: '#A97646',
      kiviAla: '#A39B8D', kiviYla: '#CFC8BA',
      sieniHattu: '#EA4A3C', sieniVarsi: '#FFF1D8',
      nappi: '#D99A52', nappiYla: '#F0BE78', nappiReika: '#6E4020',
      pilviYla: '#FFFFFF', pilviAla: '#D2E6F6',
      kukkulat: ['#6CC25C', '#5BB059', '#85CE66'],
      maali: '#FFFFFF', huopa: '#F5DCA8', huopaOmmel: '#B6783F',
      kentta: ['#74C247', '#86D057'], kentanViiva: '#FFFFFF',
    },
    // Polku (Juoksija)
    polku: {
      leveys: 3.4,          // m, koko polku reunoineen (kaistat 3 x 0,9 m + reunat)
      kaistaLeveys: 0.9,    // m (sama kuin config maailma.kaistaLeveys)
      edessa: 85,           // m nallen edessä näkyvä pituus (sumu piilottaa lopun)
      takana: 6,            // m nallen takana: tähän asti maisema liikkuu ennen kierrätystä
      kaistaTinttiAlpha: 0.5, // sininen/punainen sävy polun päällä (0–1): hillitty mutta selvä
      laattaPituus: 2.4,    // m, polun kuvion toistoväli (ommelkatkot)
    },
    ruohoLaatta: 6,         // m, ruohotekstuurin toistoväli
    // Kokonaismäärät tyypeittäin (kolmioita ~35 000 alle, piirtokutsuja ~12)
    tyypit: {
      polku: {
        taivasYla: '#4FB0F2', horisontti: '#D9F0F0', sumuAlku: 16, sumuLoppu: 78,
        valot: { taivas: '#CFEAFF', maa: '#9AB05A', ymparisto: 1.9, aurinko: 2.2, aurinkoVari: '#FFE6B0', reuna: 1.0, reunaVari: '#FFF2D0' },
        maarat: { pyoreaPuu: 26, kuusi: 20, pensas: 34, kivi: 16, sieni: 14, nappi: 7, kukkula: 12, pilvi: 9 },
        puuX: [3.4, 20],    // m sivulle polun keskeltä (kaistat pidetään tyhjinä)
        pensasX: [2.3, 6.5], kiviX: [2.4, 9], sieniX: [2.2, 5], nappiX: [2.8, 7],
        kukkulaKulma: 100,  // astetta eteen päin kumpaankin suuntaan
      },
      aukio: {
        taivasYla: '#4FB0F2', horisontti: '#D9F0F0', sumuAlku: 18, sumuLoppu: 85,
        valot: { taivas: '#CFEAFF', maa: '#9AB05A', ymparisto: 1.9, aurinko: 2.2, aurinkoVari: '#FFE6B0', reuna: 1.0, reunaVari: '#FFF2D0' },
        maarat: { pyoreaPuu: 28, kuusi: 20, pensas: 30, kivi: 12, sieni: 14, nappi: 6, kukkula: 12, pilvi: 9 },
        huopaSade: 3.6,     // m, tikattu huopamatto nallen alla
        puuR: [10, 24], pensasR: [6.5, 13], kiviR: [4.8, 11], sieniR: [3.9, 7.5], nappiR: [4.4, 9],
        kukkulaKulma: 180,
      },
      kentta: {
        taivasYla: '#4FB0F2', horisontti: '#D9F0F0', sumuAlku: 18, sumuLoppu: 85,
        valot: { taivas: '#CFEAFF', maa: '#9AB05A', ymparisto: 2.2, aurinko: 2.3, aurinkoVari: '#FFE6B0', reuna: 1.0, reunaVari: '#FFF2D0' },
        maarat: { pyoreaPuu: 26, kuusi: 18, pensas: 34, kivi: 8, sieni: 10, nappi: 4, kukkula: 12, pilvi: 9 },
        kentanLeveys: 9, kentanPituus: 18, kentanTakaraja: 3, // m; z = +3 ... -15
        maaliZ: 0.8, maaliLeveys: 3.2, maaliKorkeus: 2.0, maaliSyvyys: 0.7, maaliTakaKorkeus: 0.9,
        verkkoRuutu: 0.2,  // m, verkon silmäkoko
        verkkoPeitto: 0.3, // 0–1, verkon näkyvyys (pieni = nalle näkyy verkon läpi selvästi)
        puuX: [7.5, 22], pensasX: [5.2, 5.7], kiviX: [6.5, 14], sieniX: [5.9, 8.5], nappiX: [6.4, 9.5],
        kukkulaKulma: 180,
      },
      rata: {   // Keilailu: puut sivuilla ja takana, ei kenttää eikä maalia (rata tulee pelistä)
        taivasYla: '#4FB0F2', horisontti: '#D9F0F0', sumuAlku: 18, sumuLoppu: 85,
        valot: { taivas: '#CFEAFF', maa: '#9AB05A', ymparisto: 2.2, aurinko: 2.3, aurinkoVari: '#FFE6B0', reuna: 1.0, reunaVari: '#FFF2D0' },
        maarat: { pyoreaPuu: 26, kuusi: 18, pensas: 34, kivi: 8, sieni: 10, nappi: 4, kukkula: 12, pilvi: 9 },
        puuX: [7.5, 22], pensasX: [5.2, 5.7], kiviX: [6.5, 14], sieniX: [5.9, 8.5], nappiX: [6.4, 9.5],
        kukkulaKulma: 180,
      },
    },
    // Taivas ja pilvet
    taivasSade: 120,        // m, taivaskupu
    pilviNopeus: 0.6,       // m/s, pilvien ajelehtiminen
    pilviKorkeus: [8, 14],  // m
    pilviEtaisyys: [42, 85],
    pilviKoko: [1.0, 2.0],
    kukkulaSade: [58, 82], kukkulaKoko: [15, 28], kukkulaKorkeus: [5, 9],
    // Puiden koot (kerroin perusmuotoon: pyöreä puu ~4,4 m, kuusi ~5 m)
    puuKoko: [0.8, 1.5], pensasKoko: [0.8, 1.5], kiviKoko: [0.6, 1.8], sieniKoko: [0.9, 1.7], nappiKoko: [0.9, 1.6],
    varianssi: 0.18,        // yksittäisten esineiden värisävyn vaihtelu (0 = kaikki samanvärisiä)
    siemen: 11,             // satunnaisluvun siemen (sama maisema joka kerta)
  },

  // ---------- Juoksija (games/juoksija.js) ----------
  juoksija: {
    // Vauhti (m/s). Perusvauhti nousee kierroksen aikana vaikeuden mukana.
    kamera: { taakse: 4.3, korkeus: 2.3, alas: 10 }, // m / m / astetta: kauempaa = nalle pienempi, vähemmän alas = nalle alempana ruudulla
    hyppyKorkeus: 1.3,         // m: nallen loikka Juoksijassa (aita on 0,62 m, joten jalat menevät reippaasti yli). Oli 0,95.
    hyppyKesto: 0.8,           // s: loikan kesto Juoksijassa (pidempi = leijuu aidan yli). Oli 0,7.
    vauhtiAlku: 6.0, vauhtiLoppu: 8.5,
    turboKerroin: 0.55,        // juoksu paikallaan: vauhti kasvaa näin paljon (0,55 = +55 %)
    turboPehmennys: 4,         // kuinka nopeasti turbo kytkeytyy (1/s)
    turboPisteLisa: 1,         // lisäpiste napista, kun turbo on päällä
    turboRaja: 0.3,            // turbon taso, jonka yli lisäpiste ja magneettivaikutus
    turboKuvakulma: 9,         // asteen kuvakulman potku turbossa (nopeuden tuntu)
    juoksuVauhtiKerroin: 1.3,  // jos automaattijuoksu on pois: vauhti = perus * tämä * juoksu (0–1)
    // Kaistat ja kaukana näkyminen
    kaistaX: [-0.9, 0, 0.9],
    syntyEtaisyys: 62,         // m: näin kaukana uutta sisältöä luodaan (sumu piilottaa)
    poistoZ: 3.0,              // m: tämän jälkeen (kameran kohdalla) olio poistetaan
    alkuMatka: 20,             // m: ensimmäinen sisältö on näin kaukana
    // Esteet
    esteVali: 15,              // m: vähintään näin pitkä tauko esteen jälkeen
    kivi2Raja: 0.3,            // vaikeus, jonka jälkeen kahden kiven rivejä
    palkkiRaja: 0.12,          // vaikeus, jonka jälkeen roikkuvia palkkeja
    osumaSyvyys: 0.35,         // m: esteen puolikas paksuus törmäyksessä
    osumaLeveys: 0.3,          // m: nallen puolikas paksuus
    kiviLeveys: 0.62,          // m: kiven ja nallen keskipisteiden raja sivusuunnassa
    kiviHyppyKorkeus: 0.4,     // m: näin korkealta kiven yli pääsee
    ilmassaKorkeus: 0.1,       // m: tätä korkeammalla = ilmassa (aita ohitettu)
    liikeAnteeksi: 0.15,       // s: hypyn/kyykyn alku- ja loppuhetken armo
    suoja: 1.5,                // s: törmäyksen jälkeinen suoja-aika
    kompastusKesto: 0.75,      // s
    kompastusKallistus: 0.45,  // rad: nalle kallistuu taakse
    kompastusHorjunta: 0.3,    // rad
    // Napit
    nappiVali: 1.3,            // m: nappien väli jonossa
    nappiKorkeus: 0.8,         // m: tavallinen nappi
    nappiKorkeaY: 1.9,         // m: korkea nappi (kurota tai hypätä)
    nappiSade: 0.55,           // m: käden osuma-alue
    vartaloSade: 0.45,         // m: matalan napin keruu kehosta
    nappiPisteet: 1, nappiSivuPisteet: 2,
    timanttiKorkeus: 1.5,      // m: tätä korkeammalla olevat kerättävät ovat timantteja (hypyn tai kurotuksen takana)
    timanttiPisteet: 3,        // pisteet timantista
    timanttiKipinat: 14,       // kipinöitä timantin keräämisestä
    ylitysPisteet: 1,          // pisteet aidan tai palkin onnistuneesta ylityksestä
    ylitysKipinat: 16,         // tähtipurske ylityksestä
    hiukkasia: 90,             // hiukkasten enimmäismäärä (purskeet)
    sivuX: 0.85,               // m: sivunappien etäisyys nallen kaistasta
    // Lisävoimat
    voimaVali: 130,            // m: näin usein lisävoima
    magneettiAika: 7, kilpiAika: 12,
    magneettiMatka: 14,        // m: näin kauas eteen magneetti vetää nappeja
    magneettiVeto: 6,          // vedon voimakkuus (1/s)
    // Puhe (opettaa oikean ja vasemman)
    puheRaja: 0.6,             // vaikeus, jonka jälkeen kaistapuhe loppuu
    puheEtu: 2.6,              // s ennen estettä
    puheTauko: 3.2,            // s: vähintään näin pitkä väli puheiden välillä
    sivuPuheTodennakoisyys: 0.7,
    // Väriä
    varit: {
      vasen: '#2D8CFF', oikea: '#FF4057', nappi: '#FFB347',
      merkkiAita: '#FFB020', merkkiPalkki: '#B866FF', merkkiKivi: '#FF4057',
      kilpi: '#7FD6FF', magneetti: '#FF3B4E',
      timanttiYla: '#B9FFF0', timanttiAla: '#22C7A9', timanttiHohde: '#0E5A4C', // minttu, ei sekoitu siniseen (vasen)
      timanttiKipina: 0xB9FFF0, ylitysKipina: 0xFFC93C,
    },
    merkkiLeveys: 0.85, merkkiPituus: 2.2,
    viivat: 26,                // nopeusviivojen määrä
    viivaPituus: 3,
  },

  // ---------- Hedelmäsamurai (games/hedelma.js) ----------
  hedelma: {
    maailma: 'aukio',               // ympäristön tyyppi (engine/environment.js)
    kamera: { tila: 'edesta', taakse: 3.6, korkeus: 1.75, alas: 6 }, // kamera hahmon EDESSÄ, kuva peilikuvana (tila 'takaa' = vanha). m / m / astetta
    // Miekka oikeassa kädessä (vasen käsi viipaloi tavalliseen tapaan)
    miekka: {
      kaytossa: true,
      kasi: 'oikea',                // 'oikea' tai 'vasen'
      teraPituus: 0.62,             // m
      teraLeveys: 0.075, teraPaksuus: 0.02, // m
      kahvaPituus: 0.17, kahvaPaksuus: 0.022, vasteLeveys: 0.17, // m
      kahvaKohta: 0.07,             // m: kahvan keskikohta ranteesta käden suuntaan (nyrkin kohta)
      syvyysOsuus: 0.25,            // 0–1: kuinka paljon käden kameran suuntaista osoitusta terä seuraa (pieni = terä näkyy aina koko pituudeltaan)
      pystyRaja: 0.12,              // m: jos kyynärvarsi näyttää ruudulla tätä lyhyemmältä (osoittaa kameraan), terä kääntyy pystyyn
      kaantoNopeus: 25,             // 1/s: terän suunnan pehmennys (suurempi = tiukempi)
      lisaSade: 0.12,               // m: osuma-anteliaisuus terän ympärillä (terä itse on jo pitkä)
      syvyysLisa: 0.25,             // m: terä saa osua hieman kauempaa syvyyssuunnassa kuin käsi
      nopeusKerroin: 1.6,           // kärki liikkuu kättä nopeammin: viipaloinnin nopeusraja kerrotaan tällä
      hehku: 0.35,                  // terän hohde (0 = ei hohdetta)
      varit: { tera: 0xE8F4FF, kahva: 0x6B3A1E, vaste: 0xFFC83A, hehku: 0x7FD8FF },
    },
    kokoKerroin: 1.3,               // kaikkien hedelmien koko (TV 3 m päästä: isot ja selkeät)
    // Osuma: käsi viipaloi, kun se liikkuu tarpeeksi nopeasti hedelmän lähellä
    osuma: {
      lisaSade: 0.2,                // m, anteliaisuus hedelmän säteen päälle
      syvyys: 0.75,                 // m, kuinka kaukana (Z) käden tasosta hedelmä saa olla
      minNopeus: 1.6,               // m/s, käden maailmanopeus, jolla liike lasketaan viipaloinniksi (tai motion: slashing)
      maxNopeus: 30,                // m/s, tätä nopeampi on tunnistuksen hyppy, ei viipalointia
      viuhAika: 0.25,               // s, viuh-äänen vähimmäisväli
    },
    // Mihin hedelmä lennätetään (huipun paikka). x suhteessa nallen paikkaan.
    tahtain: {
      xMax: 1.05,                   // m, sivuttaisraja nallesta (kädet ylettyvät ~0,9–1,1)
      yMin: 1.0, yMax: 1.95,        // m, huipun korkeus
      zKadesta: -0.3,               // m, huipun Z suhteessa käsien Z:aan (negatiivinen = eteenpäin)
      zHajonta: 0.12,               // m
      nalleEsto: 0.5,               // m, tämän sisällä keskellä huippu pidetään yli nallen pään (nalle ei peitä)
      nalleYla: 1.85,               // m
      erillaan: 0.55,               // m, yhtä aikaa huipulle tulevat hedelmät ovat vähintään näin kaukana toisistaan
    },
    // Lentoradat
    lento: {
      huippuAlku: 1.2, huippuLoppu: 0.9,   // s, aika laukaisusta huippuun (helpolla pitkä, lopussa lyhyempi)
      huippuHajonta: 0.12,                 // s
      sivuX: [2.0, 2.8],                   // m, sivulta tulevan lähtöpaikka nallesta
      syvyysKerroin: 1.3,                  // syvyydestä tulevat ovat hitaampia (huippuaika kertaa tämä)
      syvyysZ: [-3.6, -2.8],               // m, syvyydestä tulevan lähtö-Z
      maxZ: 3.0,                           // m, tämän taakse lentänyt hedelmä poistetaan (hudiksi)
      pyoriminen: 4,                       // rad/s, hedelmän pyöriminen
    },
    // Hedelmien jako: tyyppi arvotaan painojen mukaan
    lajit: {
      meloni:     { r: 0.24, kpl: 4, paino: 2, mehu: 0xFF3B55 },
      appelsiini: { r: 0.14, kpl: 5, paino: 3, mehu: 0xFF9A1F },
      omena:      { r: 0.13, kpl: 5, paino: 3, mehu: 0xE6F58C },
      banaani:    { r: 0.20, kpl: 4, paino: 2, mehu: 0xFFF0A0 },
      kulta:      { r: 0.22, kpl: 2, paino: 0, mehu: 0xFFD84A, koko: 1.3 },
      pommi:      { r: 0.15, kpl: 4, paino: 0, mehu: 0x2A2E48 },
    },
    // Syöttö: milloin ja montako hedelmää
    syotto: {
      valiAlku: 1.5, valiLoppu: 0.75,      // s, hedelmäryhmien väli kierroksen alussa / lopussa
      yhtaikaaAlku: 3, yhtaikaaLoppu: 6,   // montako hedelmää saa olla yhtä aikaa ilmassa
      ryhmaTodLoppu: 0.55,                 // todennäköisyys, että ryhmässä on 2 hedelmää (lopussa; alussa 0)
      kolmeTod: 0.2,                       // todennäköisyys 3 hedelmän ryhmälle, kun vaikeus > 0.55
      ryhmaVali: 0.22,                     // s, ryhmän hedelmien väli
      alkuViive: 0.6,                      // s, ensimmäinen hedelmä
    },
    pommit: {
      alkaen: 5,                           // s, ennen tätä ei pommeja
      todAlku: 0.05, todLoppu: 0.22,       // todennäköisyys, että laukaisu on pommi
      max: 2,                              // montako pommia saa olla ilmassa
      kipinaTahti: 40,                     // kipinää/s sulakkeesta
      sulakeX: 0.055, sulakeY: 0.30,       // m, sulakkeen kärki pommin keskipisteestä (ennen kokoa)
    },
    kulta: { vali: [14, 20], ensimmainen: 9, huippuKerroin: 1.25 }, // s, kultaisen hedelmän väli
    // Oikea/vasen-merkintä
    merkki: {
      vali: [6, 9],                        // s, merkityn hedelmän väli
      bonus: 2,                            // lisäpisteet, kun viipaloi oikealla kädellä
      rengasKoko: 1.5,                     // renkaan koko hedelmän sädettä kohti
    },
    pisteet: { perus: 1, kulta: 10, vetoAika: 0.4 }, // veto: monta hedelmää 0,4 s sisällä -> +1, +2 ...
    vaikeusKerroin: { helppo: 0.8, normaali: 1, vaikea: 1.25 }, // kertoo syöttötahdin
    // Tehosteet
    tehoste: {
      ilmaantuminen: 0.28,                 // s, hedelmän skaalautuminen sisään
      heilahdus: 0.3,                      // squash/stretch-voimakkuus laukaisussa
      erkaantuminen: 1.1,                  // m/s, puolikkaiden erkanemisnopeus
      puolikasPaino: 9, puolikasElo: 1.6,  // m/s², s
      mehuMaara: 14, mehuNopeus: 3.2, mehuKoko: 0.05, mehuElo: 0.6,
      vanaPisteita: 10, vanaElo: 0.22, vanaLeveys: 0.09, // viiltojälki
      kulmaPaino: 9.8,                     // hiukkasten painovoima
    },
    varit: { vanaOikea: 0xFF4057, vanaVasen: 0x2D8CFF, varjo: 0x000000 },
  },

  // ---------- Seinä tulee (games/seina.js) ----------
  seina: {
    // --- Seinän liike ja tempo ---
    kamera: { taakse: 3.6, korkeus: 1.9, alas: 9 }, // m / m / astetta: nallen takana, hieman matalammalla, jotta koko aukko näkyy
    nalleNakyvyys: 0.4,       // 0–1: nallen peittävyys seinän tullessa (pieni = aukko näkyy nallen läpi paremmin)
    nakyvyysNopeus: 5,        // 1/s: kuinka nopeasti nalle haalistuu ja palaa
    alkuEtaisyys: 8,          // m: kuinka kaukaa nallen edestä seinä lähtee
    tulonAikaAlku: 6.0,       // s: kuinka kauan seinä tulee perille kierroksen alussa (hidas)
    tulonAikaLoppu: 3.2,      // s: sama kierroksen lopussa (round.vaikeus = 1)
    ratkaisuZ: 0.2,           // m: seinän etureuna tässä z:ssa = arviointihetki (nalle seisoo z = 0)
    taukoAlku: 1.3,           // s: tauko seinien välillä kierroksen alussa
    taukoLoppu: 0.7,          // s: sama lopussa
    ensimmainenTauko: 0.8,    // s: tauko ennen ensimmäistä seinää
    uppoaZ: -1.0,             // m: seinä uppoaa lattiaan, kun se on mennyt näin pitkälle nallen ohi (ennen kameraa)
    uppoamisMatka: 1.2,       // m: kuinka pitkällä matkalla seinä painuu kokonaan piiloon
    tarinaAmpl: 0.03,         // m: seinän jyrinä (tärinän voimakkuus perillä)
    // --- Arviointi ---
    toleranssi: { helppo: 1.3, normaali: 1.0, vaikea: 0.8 },  // kulmatoleranssin kerroin asetuksen mukaan
    vaikeusKiristys: 0.2,     // 0–1: kuinka paljon toleranssi kapenee kierroksen aikana (0.2 = max -20 %)
    kasiPieninPituus: 0.12,   // m: lyhyempi (kuvatasossa) käsi tai jalka ei kelpaa (osoittaa kameraan)
    jalkaNosto: 0.2,          // m: flamingossa nallen nostetun jalan pitää olla näin paljon toista ylempänä...
    jalkaNostoS: 0.45,        // ...tai lapsen nostetun jalan näin paljon toista ylempänä (S = hartialeveys, 0,45 S ≈ 12 cm). Pienennä, jos ei tunnistu.
    tayttoAika: 0.45,         // s: kuinka kauan täsmäämistä tarvitaan, että mittari täyttyy
    tyhjennysAika: 0.7,       // s: kuinka nopeasti mittari tyhjenee, kun asento ei täsmää
    riittava: 0.4,            // 0–1: mittarin arvo, joka riittää läpipääsyyn (anteeksiantava, jos asento oli hetken oikein)
    pisteet: 10,              // pisteet läpäisystä
    // --- Aukon muoto (m, nallen mittasuhteisiin lisättävä "heitto", jotta nalle mahtuu selvästi) ---
    kasiLeveys: 0.30, jalkaLeveys: 0.38, vartaloLeveys: 0.56, paaSade: 0.32,
    paaYlos: 0.12,            // m: pään keskipiste hahmon pää-luun yläpuolella
    reunus: 0.08,             // m: aukon vaalea reunus
    // --- Seinän ulkonäkö ---
    seinaLeveys: 3.4, seinaKorkeus: 2.7, kuvaPxMetri: 300,   // m, m, tekstuurin tarkkuus
    seinaSyvyys: 0.3,         // m: toisen kerroksen etäisyys (antaa paksuuden tunteen aukon läpi katsottaessa)
    palaKorkeus: 0.34, palaLeveys: 0.68,                    // m: paikkapalojen koko
    varit: ['#FF4057', '#2D8CFF', '#FFC83A', '#3CC46A', '#FF8A2A', '#A65CF0'],  // kirkkaat lelun värit
    sauma: '#4B2A12', ommel: 'rgba(255,255,255,0.75)', reunusVari: '#FFF4D6',
    kehysVari: '#C8742C', kehysPaksuus: 0.2,
    takaVari: '#7A6A5A',      // takakerroksen sävy
    // --- Hehku ja tehosteet ---
    hehkuVari: '#3CFF6E', hehkuVoima: 0.55,                 // nallen vihreä hehku täsmätessä
    rengasSade: 0.85,         // m: lattiarengas nallen alla
    hiukkasia: 48, hiukkasKoko: 0.16,                       // konfetti
    // --- Työntö (kun asento ei täsmää) ---
    tyontoMax: 1.8,           // m: kuinka pitkälle seinä työntää nallea taaksepäin kameraa kohti
    tyontoKallistus: 0.55,    // rad: nalle kallistuu selälleen
    palautusNopeus: 6,        // 1/s: nalle palaa paikalleen
    // --- Tekstit ---
    kehut: ['Hienoa!', 'Mahtavaa!', 'Upeaa!', 'Jee!'],
    hups: 'Hups!',
  },

  // ---------- Maalivahti (games/maalivahti.js) ----------
  maalivahti: {
    maailma: 'kentta',              // ympäristön tyyppi (engine/environment.js)
    kamera: { taakse: 4.1, korkeus: 2.9, alas: 18 }, // m / m / astetta: maalin yläpuolelta, verkko ei peitä nallea
    pallo: {
      sade: 0.16,                   // m, pallon koko (TV 3 m päästä: iso ja selkeä)
      maara: 4,                     // montako palloa voi olla yhtä aikaa (pooli)
      painovoima: 9.8,              // m/s², kaarevat lennot
    },
    // Torjunta: kuinka lähellä pallon pitää käydä
    torjunta: {
      kasiSade: 0.30,               // m, käden ympärillä (pallon säteen päälle)
      jalkaSade: 0.24,              // m, jalan ympärillä
      vartaloSade: 0.24,            // m, vartalo (nilkoista rintaan) torjuu myös
      vartaloYla: 1.25,             // m, vartalon yläraja
      tasoAlku: -0.8, tasoLoppu: 0.45, // m (Z), tällä matkalla torjunta lasketaan (nalle seisoo z = 0)
      liikeUlottuma: 0.85,          // m, kyykky/hyppy torjuu pallon, joka tulee näin lähelle nallea sivusuunnassa
      liikeIkkuna: 0.6,             // s, kyykky/hyppy saa olla alkanut näin paljon ennen palloa
    },
    maali: { z: 0.8, puoliLeveys: 1.55, korkeus: 1.95 }, // m, sama kuin maailman maali (environment.js kentta)
    // Lähtö ja lento
    lento: {
      lahtoZ: -13,                  // m, mistä pallo potkaistaan
      lahtoX: 2.2,                  // m, lähtöpaikan sivuttaishajonta
      aikaAlku: 1.55, aikaLoppu: 1.0, // s, lentoaika nallen kohdalle (alussa hidas, lopussa nopeampi)
      ennakkoAlku: 1.2, ennakkoLoppu: 0.75, // s, kuinka kauan rengas ja pallo näkyvät ennen potkua
      vierintaKerroin: 1.15,        // matala pallo vierii hieman hitaammin
      syvyysLoppu: 3.2,             // m, maalin takana pallo pysähtyy verkkoon
    },
    // Pallotyypit: paino = todennäköisyys, alkaen = sekuntia kierroksen alusta
    tyypit: {
      kasi:   { paino: 6, alkaen: 0,  yMin: 0.75, yMax: 1.55 }, // käsillä torjuttava
      matala: { paino: 2, alkaen: 8,  y: 0.17 },                 // vierii maata pitkin: kyykky tai jalka
      korkea: { paino: 2, alkaen: 14, yMin: 1.65, yMax: 1.8 },   // rimaa hipova: hyppy tai kädet ylös
    },
    // Kuinka kauas sivulle pallo tähdätään (maalin keskeltä)
    tahtain: {
      xAlku: 0.75, xLoppu: 1.3,     // m, suurin sivupoikkeama alussa / lopussa (lopussa pitää astua sivulle)
      xMin: 0.2,                    // m, ei aivan suoraan nalleen
    },
    // Syöttö
    syotto: {
      alkuViive: 1.0,               // s, ensimmäinen pallo
      valiAlku: 2.6, valiLoppu: 1.35, // s, pallojen väli alussa / lopussa
      kaksiAlkaen: 0.5,             // vaikeus (0–1), josta alkaen voi tulla kaksi palloa peräkkäin
      kaksiTod: 0.35,               // todennäköisyys parille
      pariVali: 0.85,               // s, parin pallojen väli
    },
    // Oikea/vasen: osa palloista merkitään ja puhutaan ääneen
    merkki: { vali: [6, 9], bonus: 2, keskiRaja: 0.18 }, // s / lisäpisteet oikealla kädellä / m: tätä keskemmällä keltainen
    puheVali: 5,                    // s, "Kyykky!" / "Hyppää!" -puheen vähimmäisväli
    pisteet: { perus: 1, liike: 2 },// liike = kyykyllä tai hypyllä torjuttu
    vaikeusKerroin: { helppo: 0.8, normaali: 1, vaikea: 1.2 }, // kertoo pallojen tahdin ja vauhdin
    // Tehosteet
    tehoste: {
      ilmaantuminen: 0.3,           // s, pallo pomppaa näkyviin lähtöpaikalle
      rengasKoko: 1.9,              // renkaan koko pallon sädettä kohti (kun pallo on perillä)
      rengasAlku: 2.2,              // rengas on aluksi näin monta kertaa isompi ja kutistuu
      rengasZ: -0.5,                // m, renkaan paikka nallen edessä (nalle ei peitä sitä)
      nuoliKorkeus: 0.32,           // m, nuolen etäisyys renkaasta (matala ↓ / korkea ↑)
      torjuntaVauhti: 5,            // m/s, torjuttu pallo kimpoaa takaisin
      torjuntaNousu: 3.2,           // m/s ylöspäin
      haivytys: 1.1,                // s, torjuttu pallo häviää
      tahtiMaara: 16, tahtiNopeus: 3.5, tahtiKoko: 0.05, tahtiElo: 0.6,
      polyMaara: 8,                 // pölypilvi potkussa
    },
    varit: {
      pallo: 0xFFFFFF, laikku: 0x3A2156, varjo: 0x000000,
      tahti: 0xFFC93C, verkko: 0xF4F8FF, poly: 0xD8C9A8,
    },
  },

  // ---------- Keilailu (games/keilailu.js) ----------
  keilailu: {
    kamera: { taakse: 3.0, korkeus: 2.0, alas: 10 },   // m / m / astetta: Naksun takana radan alussa
    zoom: { taakse: 3.0, korkeus: 2.4, alas: 8, kuvakulma: 22, nopeus: 2.0 }, // pallon vieriessä kamera zoomaa keiloihin (kuvakulma pienenee)
    rata: {
      leveys: 1.7, pituus: 12,  // m: radan leveys ja matka heittoviivalta etummaiseen keilaan (oikea rata 1,05 m × 18 m, tässä lyhyempi ja leveämpi, jotta näkyy hyvin)
      alku: 2.5,                // m: rata alkaa näin paljon Naksun takaa
      takaosa: 1.8,             // m: keilojen takana oleva kuoppa
      kouru: 0.32, reunaLeveys: 0.18, reunaKorkeus: 0.14, seinaKorkeus: 1.3, // m
      heittoviiva: -0.8,        // m: pallo lähtee tästä (z)
      nuoletZ: -4.5,            // m: tähtäysnuolet radalla
    },
    keilat: {
      korkeus: 0.62,            // m (oikea keila 0,38 m: tässä isompi)
      sade: 0.1,                // m: törmäyssäde
      valiX: 0.44, valiZ: 0.38, // m: keilojen välit sivusuunnassa ja rivien välillä
      kaatoNopeus: 0.5,         // m/s: tätä kovempi isku kaataa keilan (heikompi vain heiluttaa)
      kaatumisAika: 0.35,       // s
      profiili: [[0, 0], [0.1, 0], [0.15, 0.1], [0.18, 0.25], [0.16, 0.4], [0.1, 0.55], [0.075, 0.65], [0.09, 0.77], [0.1, 0.86], [0.075, 0.96], [0, 1]], // [säde, korkeus] osuutena keilan korkeudesta
      raidat: [[0.6, 0.64], [0.69, 0.73]], // punaiset raidat (korkeusosuudet)
    },
    pallo: { sade: 0.17, minNopeus: 5, maxNopeus: 12 }, // m, m/s: heikoin ja kovin heitto
    heitto: {
      alaRaja: 0.05,            // S: käden pitää käydä näin alhaalla (lantion tasolla tai alempana) ennen heittoa
      vapautusY: -0.45,         // S: pallo lähtee, kun nouseva käsi ohittaa tämän korkeuden (negatiivinen = lantion yläpuolella)
      minNousu: 2.2,            // S/s: käden nousunopeus, joka lasketaan heitoksi (hitaampi nosto ei heitä)
      taysiNousu: 7,            // S/s: tällä nousunopeudella pallo lähtee täysillä
      maxNousuAika: 0.9,        // s: alhaalta vapautukseen saa kulua enintään näin kauan
      suuntaKerroin: 3,         // astetta per S/s: käden sivuttaisliike heittohetkellä kääntää suuntaa
      maxKulma: 6,              // astetta: suurin suunnan poikkeama
      paikkaKerroin: 0.55,      // Naksun sivuttaispaikka (m) kerrottuna tällä = pallon lähtöpaikka radalla
    },
    fysiikka: {
      alaAskeleet: 4,           // laskenta-askelta per ruutu (tarkempi törmäys)
      palloKitka: 0.4, keilaKitka: 2.5, // m/s²: hidastuvuus
      palloMassa: 4,            // pallo on näin monta kertaa keilaa painavampi
      jousto: 0.9,              // 0–1: törmäysten kimmoisuus
      kaatunutUlottuma: 1.8,    // kaatunut keila ylettyy näin paljon kauemmas (makaa lattialla)
      puskuriJousto: 0.6,       // 0–1: puskurista kimpoamisen voimakkuus
    },
    puskuritHelpolla: true,     // helpolla tasolla radan reunoilla puskurit (ei kourupalloja)
    laskentaAika: 3.0,          // s: kuinka kauan keilojen annetaan kaatua pallon jälkeen (enintään)
    minLaskenta: 1.0,           // s: vähintään näin kauan ennen laskentaa
    nostoAika: 1.0,             // s: keilojen nosto ja uusien asettelu
    pisteet: { keila: 1, kaato: 10, paikko: 5 }, // per kaatunut keila, lisäpisteet kaadosta (kaikki 1. heitolla) ja paikosta (kaikki 2. heitolla)
    puhe: { ohje: 'Heilauta kättä alakautta ja heitä!', ohjeKertoja: 2, kaato: 'Kaato!', paikko: 'Paikko!' },
    varit: {
      puu: '#E8B77A', puuVaalea: '#F0C78C', viiva: '#C0392B', nuoli: '#8E4BE0', // radan kuva
      kouru: 0x5A4A6A, reuna: 0x8A5A34, kuoppa: 0x2A2238, seina: 0x3B2A5A, seinaReuna: 0xFFC83A, puskuri: 0xFF8A2A,
      keila: 0xFFFFFF, keilaRaita: 0xFF4057, pallo: 0x2D8CFF, palloKiilto: 0x8CC8FF, palloReika: 0x1A1A2A,
      konfetti: [0xFF4057, 0x2D8CFF, 0xFFC83A, 0x3CC46A],
    },
  },

  // ---------- Labyrintti (games/labyrintti.js) ----------
  labyrintti: {
    kamera: { taakse: 2.8, korkeus: 4.6, alas: 47 }, // m / m / astetta: jyrkästi ylhäältä, jotta takana oleva aita ei peitä Naksua
    koko: { alku: [4, 4], kasvu: 1, max: [8, 8] }, // ruutuja (leveys, syvyys): ensimmäinen labyrintti, kasvu per löydetty aarre, suurin
    ruutu: 3.0,               // m: käytävän ruudun koko
    aitaKorkeus: 1.5,         // m: pensasaidan korkeus (Naksu on 1,6 m)
    aitaPaksuus: 0.5,         // m
    silmukat: 0.12,           // 0–1: ylimääräiset aukot (enemmän = useampi reitti, helpompi)
    nopeus: { auto: 1.7, kavely: 3.0 }, // m/s: itsestään kulku (asetus Auto-juoksu) / kävely paikallaan täysillä
    suoraanKavely: 0.15,      // 0–1: risteyksessä tämä kävelyvauhti riittää "suoraan"-valintaan
    kaantoAika: 0.45,         // s: 90 asteen käännös
    alkuViive: 1.0,           // s: kuinka kauan seistään lähdössä
    umpikujaAika: 2.5,        // s: umpikujassa käännytään itsestään ympäri (hyppy kääntää heti)
    napit: { osuus: 0.35, pisteet: 1 }, // osuus ruuduista, joissa on kerättävä nappi
    maali: { pisteet: 10, juhlaAika: 2.2, pilariKorkeus: 9, pilariNakyvyys: 0.35 }, // aarre: pisteet, juhla ennen uutta labyrinttia (s), valopilari
    nuoli: { etaisyys: 1.0, korkeus: 0.06 }, // m: suuntanuolet risteyksessä
    sumu: [14, 40],           // m: sumun alku ja loppu
    kartta: {                 // pieni kartta vasemmassa alakulmassa
      koko: 230, reuna: 24,   // px
      tausta: 'rgba(255,244,214,0.92)', reunus: '#8A5A34', seina: '#2F7D3A', kayty: '#FFD98A',
      nappi: '#B5743A', aarre: '#FFB300', naksu: '#2BB39B',
    },
    puhe: { risteys: 'Mihin mennään?', umpikuja: 'Umpikuja! Hyppää, niin käännytään.', maali: 'Löysit aarteen!', maxKertoja: 3 },
    varit: {
      taivas: '#8FD3FF', horisontti: '#D8F1FF', ruoho: '#7CC45A', polku: '#E9D3A1',
      aitaAla: '#2E7A36', aitaYla: '#5DBB4C', nappi: '#FFE3B0', nappiReika: '#6E4020',
      arkku: '#A0612B', arkkuKansi: '#C47A35', kulta: '#FFC83A',
      nuoliSuoraan: '#FFC83A', nuoliTaakse: '#B8B8B8',
      konfetti: [0xFF4057, 0x2D8CFF, 0xFFC83A, 0x3CC46A], nappiPurske: 0xFFE3B0,
    },
  },
};
