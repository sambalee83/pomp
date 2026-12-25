// @ts-check
// Kaikki säätöarvot. Muuta lukua, tallenna ja lataa sivu uudelleen.
//
// U = lapsen vartalon pituus kuvassa (hartioista lantioon, 5-vuotiaalla noin 33 cm).
// Liikkeiden rajat ovat U:n kerrannaisia, joten ne toimivat eri etäisyyksillä ja eri kokoisilla pelaajilla.

export const ASETUKSET = {
  versio: '2.0.0-a2', // näkyy aloituksessa. Nosta, kun peli muuttuu.

  kamera: {
    leveys: 1280, korkeus: 720, // pikseliä. Tunnistus käyttää pienempää kuvaa, mutta rajaus hyötyy tarkkuudesta.
    kuvaaSekunnissa: 30,        // 60 lyhentäisi viivettä, mutta kuumentaa puhelinta
  },

  tunnistus: {
    kirjasto: 'mediapipe-0.10.14', // kansio vendor/. Vertailussa: 'mediapipe-1.3.0' (valitaan iPhonen nopeustestillä)
    malli: 'lite',                 // 'lite' = nopea, 'full' = tarkempi mutta hitaampi
    kiihdytys: 'GPU',              // jos GPU ei käynnisty, vaihdetaan itsestään CPU:hun
    kuvanSivu: 480,                // px: tunnistukselle lähetettävän kuvan pidempi sivu
    luottamus: 0.5,                // 0–1: kuinka varma mallin pitää olla, että kuvassa on ihminen
    aikaraja: 45,                  // s: jos tunnistus ei ole käynnistynyt tässä ajassa, kerrotaan virhe
    rajaus: {                      // kuvasta tunnistetaan vain pelaajan ympäristö (muut ihmiset jäävät pois)
      marginaaliX: 2.0,            // U: tilaa pelaajan sivuille (kädet ja askel)
      marginaaliY: 1.4,            // U: tilaa pään yläpuolelle ja jalkojen alle
      siirtoRaja: 0.12,            // osuus rajauksen koosta: pienempi muutos ei siirrä rajausta (siirto häiritsee tunnistusta)
    },
  },

  // Pisteiden pehmennys (One Euro): pienempi raja = vakaampi mutta hitaampi, suurempi nopeusapu = nopeat liikkeet läpi
  suodin: {
    nopea: { raja: 6.0, nopeusapu: 3.0 },  // osumiin ja tapahtumiin
    pehmea: { raja: 1.6, nopeusapu: 1.4 }, // hahmon piirtoon
    nakyvyys: 0.5,                         // 0–1: tätä epävarmempi piste tulkitaan piilossa olevaksi
    harhaHyppy: 0.9,                       // U: jos käsi siirtyy yhdessä kuvassa tätä enemmän, odotetaan seuraavaa kuvaa ennen kuin uskotaan
    pidaPiilossaMs: 300,                   // ms: piiloon jäänyt käsi pysyy paikallaan näin kauan, sitten se laskeutuu lepoon
  },

  kalibrointi: {
    vilkutusMs: 1200,     // ms: näin pian ollaan valmiita, jos lapsi vilkuttaa
    enintaanMs: 3000,     // ms: viimeistään näin kauan siitä, kun ylävartalo näkyi ensi kerran (portti: alle 4 s)
    vahintaanKuvia: 8,    // näin monta onnistunutta tunnistusta tarvitaan
    ikkunaMs: 2000,       // ms: mitat lasketaan tämän ajan mediaanista
    hartiaKerroin: 1.25,  // hartialeveys x tämä = vartalon pituus (käytetään, jos lapsi on kumarassa tai lantio ei näy)
  },

  perustaso: {
    lepo: 0.2,            // U: näin lähellä seisomakorkeutta perustaso tarkentuu hiljalleen
    tahti: 2.5,           // s: tarkentumisen hitaus
    paikallaan: 0.08,     // U: tätä pienempi liike on "paikallaan"
    ylosMs: 700,          // ms: jos ollaan näin kauan paikallaan liian korkealla, perustaso oli väärä
    alasMs: 3500,         // ms: sama alhaalla. Pidempi, koska kyykyssä saa odottaa.
  },

  hyppy: {
    nopeus: 1.8,          // U/s: hartioiden ja lantion yhteinen nousunopeus. 8 cm hypyssä noin 3,8, varpaille nousussa alle 1.
    molemmat: 0.9,        // U/s: sekä hartioiden että lantion pitää nousta vähintään näin nopeasti (käsien nosto ei ole hyppy)
    nousu: 0.07,          // U: ollaan jo näin paljon seisomakorkeuden yläpuolella (kyykystä nousu ei ole hyppy)
    ikkunaMs: 110,        // ms: nopeus lasketaan tältä ajalta
    katkosNousu: 0.2,     // U: jos tunnistus katkeaa hetkeksi ja keho on sen jälkeen näin paljon ylempänä, se oli hyppy
    laskeutunut: 0.06,    // U: tämän alla ollaan taas maassa
    enintaanMs: 900,      // ms: tätä pidempi "hyppy" on siirtymä, ei hyppy
    taukoMs: 200,         // ms: seuraava hyppy aikaisintaan näin pian laskeutumisesta
  },

  kyykky: {
    raja: 0.26,           // U: pää ja hartiat näin paljon seisomakorkeuden alapuolella (5-vuotiaalla noin 9 cm)
    ennakointiMs: 90,     // ms: laskeutumisnopeudesta ennakoidaan näin pitkälle
    vahintaan: 0.12,      // U: ennakoinnista huolimatta ollaan jo näin alhaalla
    loppu: 0.15,          // U: kyykky päättyy, kun ollaan tätä ylempänä
    laskeutumisSuojaMs: 350, // ms: hypystä laskeutumisen jousto ei ole kyykky
  },

  lasna: {
    poissaMs: 1500,       // ms: näin kauan kadoksissa -> peli pysähtyy lempeästi
    paluuKuvia: 8,        // näin monta kuvaa paluun jälkeen mitat on otettu uudelleen ja peli jatkuu
    vierasSiirto: 1.3,    // U: jos keho siirtyy yhdessä kuvassa tätä enemmän, tunnistus hyppäsi toiseen ihmiseen
  },

  // Kehosta ruudulle. Ruudun korkeus = 1.
  pelitaso: {
    leveysKerroin: 0.50,  // ruudun korkeutta / U: lapsen käsi suorana sivulla (noin 1,6 U) on lähellä 16:9-kuvan reunaa
    korkeusKerroin: 0.38, // sama ylöspäin: suorana ylhäällä oleva käsi jää kuvan sisään
    hartiaKorkeus: 0.47,  // hartioiden korkeus ruudun alareunasta
    kammen: 0.25,         // kämmen on näin paljon ranteesta eteenpäin (osuus kyynärvarresta)
  },

  viive: {
    oletus: 250, pienin: 80, suurin: 500, // ms
    osumaIkkuna: 150,     // ms: osuma kelpaa näin paljon ennen ja jälkeen
    ennakointi: 80,       // ms: hanskaa piirretään enintään näin paljon liikkeen edellä
  },

  rytmitesti: {
    jakso: 1000,          // ms: iskujen väli. Pidempi kuin suurin viive, jotta isku ja lyönti eivät sekoitu.
    esi: 4,               // iskuja, joita vain katsotaan tai kuunnellaan
    lyonteja: 8,          // hyväksyttyjä lyöntejä tarvitaan
    enintaan: 20,         // iskuja, minkä jälkeen testi loppuu joka tapauksessa
    poikkeama: 3,         // lyönti hylätään, jos se on näin monen tavallisen hajonnan päässä keskeltä
  },
};
