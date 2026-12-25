# Pomp! uusiksi: toteutusprompti

Tämä on ohje Claude Codelle. Sami käynnistää työn `pomp`-kansiossa komennolla:

> Lue POMP-UUSIKSI.md ja toteuta se. Jos `uusi/TILA.md` on olemassa, jatka siitä mihin jäätiin.

**Tämä ohje kumoaa vanhat `CLAUDE.md`- ja `MAARITTELY.md`-tiedostot**, myös niiden "lukitut päätökset" ja "vaihe kerrallaan" -säännön.

---

## 1. Tehtävä

Rakenna Pomp! alusta: liikuntapeli, jota lapsi ohjaa koko keholla kameran edessä, kuva televisiossa. Kaikki vaihtuu: hahmo, maailma, äänet, minipelit, valikot ja liikkeentunnistuksen logiikka. Vanhasta versiosta 0.8.0 otetaan vain luvussa 11 luetellut osat.

**Onnistumisen mitta on yksi:** lapsi ymmärtää pelin 10 sekunnissa ilman selitystä, kokee että hahmo tottelee häntä, ja pyytää kierroksen jälkeen uudestaan. Ominaisuuksien määrä ei ole mitta. Neljä hyvää peliä voittaa kuusi keskinkertaista.

### Samin päätökset (25.12.2026)

| Asia | Päätös |
| --- | --- |
| Laite | **iPhone 17 ja televisio**: takakamera lapseen, kuva USB-C–HDMI-johdolla. Läppäri on kehitystä ja varalla pelaamista varten. |
| Pelaaja | **5-vuotias**, yksi kerrallaan. Ei lue. |
| Ohjeet | **Puhe, nuolet ja Pompun oma esimerkki.** Teksti on korkeintaan koriste. |
| Hahmo ja maailma | Pomppu ja pomppulinna, hyväksytty (`suunnitelma/`) |
| Mikä vanhassa petti | **Hahmo ei totellut tai tuli perässä, ja kalibrointi takkusi.** Nämä kaksi korjataan ensin, ja ne ratkaisevat koko projektin. |
| Pelit | Kuplapaukku, Muottiseinä, Limaloikka, Koppari |

---

## 2. Miksi vanha ei toiminut

Vanha versio ajettiin ja mitattiin 25.12.2026. Nämä ovat syitä, joita uusi versio ei saa toistaa.

| # | Havainto | Seuraus |
| --- | --- | --- |
| 1 | Kuusi peliä rakennettiin simulaattorilla. Simulaattorin "lapsi" on virheetön ja viiveetön. Oikean lapsen liikkeistä ei ole yhtään tallennetta eikä kirjattua tulosta tavoitteesta 9/10. | Peli toimi testissä, ei olohuoneessa. |
| 2 | Tunnistuslogiikka lisää omaa viivettä (taulukko alla). Päälle tulevat kamera, tunnistus (iPhonella mitattu 43 ms) ja television viive. Kokonaisuus on arviolta 200–450 ms. Koodi ei mittaa eikä hyvitä sitä missään. | Osumaa verrataan kohteen paikkaan *nyt*, vaikka lapsi reagoi kuvaan, joka on jo vanha. Hedelmä ehtii siinä ajassa liikkua arviolta yli osuma-alueensa verran. |
| 3 | Osuma lasketaan 3D-hahmon kädestä. Hahmolla on eri mittasuhteet kuin lapsella, ja mukana on epätarkka syvyyssuunta. | Käsi ei ole siellä, missä lapsi tuntee sen olevan. |
| 4 | Hahmo vie noin 35 % ruudun korkeudesta, on kuvattu takaa ja on vihreä vihreässä metsässä. Muottiseinässä hahmo peittää aukon, johon sen pitäisi sopia. | Lapsi ei näe kolmen metrin päästä, mitä tapahtuu. |
| 5 | Kalibrointi vaatii 3 s liikkumattomuutta ja nollautuu yhdestä huojahduksesta. Testissä se ei valmistunut koskaan, kun huojunta oli 0,2 hartialeveyttä (noin 5–6 cm). | Lapsi jää jumiin ennen peliä. |
| 6 | Kolme tyyliä sekaisin: maalattu kartta, neonpolku ja lelumetsä. Valikossa on yhä vanha nalle. Äänet ovat syntetisaattorin piippauksia. | Tuntuu keskeneräiseltä. |
| 7 | Ohjeet nojaavat tekstiin ja oikea/vasen-sanoihin. | Viisivuotias ei tiedä, mitä pitää tehdä. |
| 8 | Elämät loppuvat nopeasti: paikallaan seisova menetti Juoksijassa kaksi kolmesta noin 11 sekunnissa. | Ensikokemus on epäonnistuminen. |

**Vanhan liikelogiikan mitattu oma viive** (30 kuvaa/s, simuloitu kohina, aika liikkeen alusta tapahtumaan, ilman kameraa, tunnistusta ja näyttöä):

| Liike | Mediaani | Huomio |
| --- | --- | --- |
| Hyppy, noin 11 cm | 158 ms | noin 8 cm hyppy ei tunnistu lähes koskaan |
| Hyppy, noin 17 cm | 104 ms | |
| Kyykky | 229–272 ms | matala kyykky (0,5 hartialeveyttä) ei tunnistu |
| Sivuaskel | 145–183 ms | lyhyt askel (0,8 hartialeveyttä) jopa yli 600 ms |

---

## 3. Periaatteet

Kun kaksi asiaa on ristiriidassa, listassa ylempi voittaa.

1. **Hahmo tottelee.** Lapsen käsi ja Pompun hanska ovat ruudulla samassa kohdassa, aina.
2. **Viive on fakta, joka hyvitetään.** Mitään ei suunnitella olettaen, että viivettä ei ole.
3. **Jos on epäselvää, osuiko lapsi, hän osui.**
4. **Epäonnistuminen on yhtä hauskaa kuin onnistuminen.** Ei elämiä, ei "hävisit", ei moittivia ääniä.
5. **Todelliset liikkeet ratkaisevat.** Simulaattori kelpaa kehitykseen, mutta mikään ei ole valmis ennen tallenteita ja oikeaa testiä.
6. **Yksi peli kerrallaan hauskaksi.** Seuraavaa ei aloiteta ennen kuin edellinen läpäisee portin (luku 10).
7. **Yksi tyyli kaikkialla.**
8. **Viisivuotias ymmärtää kaiken ilman lukemista** ja ilman sanoja oikea ja vasen.

---

## 4. Tekniikka

- **Tavallisia JavaScript-moduuleja, ei käännösvaihetta.** Peli toimii suoraan GitHub Pagesissa. Tiedostojen alkuun `// @ts-check` ja JSDoc-tyypit, jotta virheet löytyvät koneellisesti.
- **Kaikki kirjastot ja mallit omassa `vendor/`-kansiossa**, tarkka versio kirjattuna. Ei CDN:ää eikä Google Fontsia pelin aikana. Ensilatauksen jälkeen peli toimii ilman verkkoa (service worker).
- **three.js** piirtoon.
- **MediaPipe Pose Landmarker** tunnistukseen. Vanha käyttää versiota 0.10.14. Vertaa sitä uusimpaan versioon, joka on ollut julkaistuna vähintään kaksi viikkoa, ja valitse mittaamalla nopeus ja vakaus iPhonella.
- **Tunnistus omassa säikeessä.** Piirto 60 kuvaa/s ei saa koskaan odottaa sitä.
- **Yksityisyys:** kameran kuvaa ei tallenneta eikä lähetetä. GitHub-repo on julkinen, joten **liiketallenteet (`tallenteet/`) lisätään `.gitignore`-tiedostoon ennen kuin ensimmäinenkään tehdään.**

### iPhone ja televisio

- **Laajakulma:** kokeile takakameran ultralaajaa linssiä. Safari antaa kameroille nimet luvan jälkeen, ja linssi valitaan `deviceId`-tunnisteella. Tunnista nimi sekä suomeksi että englanniksi. Laajakulmalla koko lapsi mahtuu kuvaan lähempää, mikä ratkaisee ahtaan olohuoneen ongelman. Vertaa tarkkuutta ja viivettä tavalliseen linssiin ja valitse mittaamalla. Jos linssi ei aukea, käytä oletuskameraa.
- **Vain johto, ei AirPlayta**, koska langaton peilaus lisää viivettä. Ohjaa asennuksessa myös laturi kiinni, jos sovittimessa on paikka.
- **Kuvasuhde:** puhelimen näyttö on leveämpi kuin TV, joten peilattuun kuvaan tulee reunapalkit. Pidä kaikki tärkeä keskellä 16:9-alueella ja tarkista lovi ja reunat.
- **Koti-valikon kuvake:** peli toimii koko ruudulla ilman Safarin palkkeja. Kameralupa ja ääni testataan nimenomaan tässä tilassa.
- **Lämpö:** 15 minuutin yhtäjaksoinen peli ei saa pudottaa tahtia. Jos puhelin kuumenee, kevennä ensin maisemaa, viimeisenä tunnistusta.
- **Ääni** kuuluu televisiosta, ja sen viive voi olla eri kuin kuvan.

### Rakenne

```
uusi/                  uusi peli (vanha jää ennalleen, kunnes vaihto tehdään)
  index.html  main.js  asetukset.js
  ydin/      kamera, tunnistus, liike, viive, osumat, kello, tallennin
  hahmo/     Pomppu
  maailma/   pomppulinna, valot, tehosteet, kamera
  aani/      soitin, musiikki, puhe
  kayttoliittyma/
  pelit/     kuplapaukku, muottiseina, limaloikka, koppari
  vendor/    assets/   LAHTEET.md
  TILA.md    missä mennään (luku 12)
testit/      automaattiset testit, botit
tallenteet/  lapsen liikkeet pisteinä, EI GitHubiin
```

---

## 5. Liike ja viive (tärkein osa)

### 5.1 Pelitaso on kaksiulotteinen

Kaikki pelilogiikka tapahtuu yhdessä pystytasossa Pompun kohdalla. 3D on vain ulkoasua. **MediaPipen syvyysarvoa ei käytetä osumiin eikä hahmon käsien paikkaan.**

Lapsen kehosta pelitasoon: mittayksikkö on vartalon pituus (hartiat–lantio) ja hartialeveys yhdistettynä vakaaksi arvoksi. Käsien ulottuma skaalataan niin, että lapsi ylettyy mukavasti ruudun reunojen lähelle ja pään yläpuolelle.

### 5.2 Peilikuva, kaikissa peleissä

Pomppu katsoo lasta. Lapsen oikea käsi on ruudun oikealla. Poikkeuksia ei ole.

### 5.3 Viiveen mittaus ja hyvitys

1. **Rytmitesti** asennuksessa (aikuinen, kerran per laite ja TV): rengas sulkeutuu tasaiseen tahtiin musiikin kanssa, ja aikuinen lyö kädet yhteen kahdeksan kertaa. Poikkeavat lyönnit hylätään, ja mediaanista saadaan **kokonaisviive L**. Oletus 250 ms, sallittu väli 80–500 ms. Arvo tallentuu laitteelle, ja sitä voi säätää asetuksissa. Testi tehdään kahdesti: ensin pelkällä kuvalla, sitten pelkällä äänellä. Näin kuvan ja äänen viiveet saadaan erikseen.
2. **Kohteiden liike on ajan funktio** `paikka(t)`, ei ruutu kerrallaan kertyvä. Näin menneen paikan voi laskea aina tarkasti.
3. **Osuma:** kun asento saapuu hetkellä `t`, käden kulkemaa reittiä verrataan kohteen paikkaan hetkellä `t − L`, ja lisäksi sallitaan ±150 ms. Osuma, jos reitti käy osuma-alueella missä tahansa tuossa ikkunassa.
4. **Ennakointi piirrossa:** hanskan paikkaa viedään eteenpäin nopeuden suuntaan enintään 80 ms. Ennakointi vaimenee, kun liike hidastuu, jotta hanska ei heilahda yli.
5. **Televisio:** asennus kehottaa kytkemään TV:n pelitilan päälle ja selittää miksi.

### 5.4 Kaksi signaalia samasta kehosta

- **Nopea** osumiin ja tapahtumiin: kevyt suodatus.
- **Pehmeä** hahmon piirtoon: One Euro -suodin.

### 5.5 Liikkeet

| Liike | Tapa |
| --- | --- |
| Sivuttaisliike | Jatkuva, ei kaistoja eikä kynnyksiä |
| Kädet | Jatkuva paikka. Nopeutta ei koskaan vaadita. |
| Hyppy | Lantion **ja** hartioiden yhteinen nopeus ylös, ei pelkkä korkeus. Toimii ilman nilkkoja. |
| Kyykky | Pään ja hartioiden korkeus suhteessa seisomakorkeuteen. Ei vähimmäiskestoa. |
| Asento | Raajojen suunnat kuvatasossa, jokainen raaja arvioidaan erikseen |

Tavoite: hypyn oma viive mediaanina enintään 100 ms (15 cm hyppy) ja kyykyn 130 ms, eikä vääriä tapahtumia tule enempää kuin yksi minuutissa. Jos tavoite ei täyty tallenteilla, kerro mitattu tulos ja muuta peliä sietämään se. Älä piilota asiaa.

### 5.6 Kalibrointi, jota lapsi ei huomaa

- Peli alkaa: **"Vilkuta Pompulle!"** Vilkutuksen aikana mitat kerätään mediaanina liikkuvasta ikkunasta.
- Edistyminen ei koskaan nollaudu, enintään pysähtyy. Valmis viimeistään 4 sekunnissa siitä, kun ylävartalo näkyy, myös kun lapsi heiluu, kääntyilee tai pomppii.
- **Testi:** tallenteissa on vähintään viisi levotonta aloitusta. Kaikkien pitää onnistua.
- Mitat tarkentuvat pelin aikana.
- **Jos jalat eivät näy**, siirrytään puolivartalotilaan. Pomppu liikuttaa jalkojaan itse, ja peleistä valitaan muunnelmat, jotka eivät vaadi jalkoja. Peli ei koskaan estä pelaamista tämän vuoksi.

### 5.7 Muut ihmiset kuvassa

Pelaaja lukitaan vilkutuksesta. Kuvasta rajataan pelaajan ympäristö ennen tunnistusta: tämä estää hyppäämisen sisaruksen tai vanhemman kehoon ja parantaa tarkkuutta kaukaa. Jos pelaaja katoaa yli 1,5 sekunniksi, peli pysähtyy lempeästi ja jatkuu itsestään, kun hän palaa.

---

## 6. Hahmo: Pomppu

Katso `suunnitelma/konsepti.png`, `suunnitelma/raajat.png` ja `suunnitelma/konsepti.html` (`?huone=kupla`, `muotti`, `lima`, `koppari` tai `raajat&n=0`–`5`). HTML-tiedoston hahmokoodi kelpaa lähtökohdaksi, mutta se on kuva, ei valmis hahmo.

- **Munanmuotoinen kumipallo**, pää ja vartalo samaa kappaletta. Koralli, vaalea vatsa, isot silmät, keltaiset hanskat ja kengät. Päässä keltainen ilmaventtiili, joka on myös hatun paikka.
- **Kädet ja jalat ovat venyvää kumia.** Tämä on tekninen ratkaisu, ei koriste: hanska asetetaan täsmälleen osumakohtaan, ja käsivarsi venyy perässä. Hahmon ja lapsen mittasuhteiden ero ei enää siirrä kättä väärään paikkaan.
- **Mittasuhteet on testattu ääriasennoilla** (`suunnitelma/raajat.png`): kädet ylhäällä, sivuilla ja vatsan edessä, potku, kyykky ja yhdellä jalalla seisominen. Ensimmäisessä luonnoksessa jalat olivat liian lyhyet, joten vartaloa hoikennettiin ja jalkoja pidennettiin. Käytä `konsepti.html`-tiedoston mittoja (`mitat`).
- **Venymisen säännöt:** käsivarsi ohenee venyessään ja löystyy mutkalle, kun käsi on lähellä. Vartalon edessä käsi siirtyy lähemmäs kameraa, jotta se ei uppoa vatsaan. Jalka venyy enintään puolitoistakertaiseksi, ja tukijalka pysyy lattiassa.
- **Yläreuna:** kädet täysin ylhäällä jäävät kuvan sisään. Rajaa käsien korkeus tai loitonna kameraa.
- **Koko:** Pomppu on seistessään vähintään 55 % ruudun korkeudesta. Kädet mahtuvat kuvaan myös ylös nostettuina.
- **Tehdään koodilla**, ei Blenderillä: vartalo pyörähdyspintana, raajat putkina, jotka lasketaan joka ruudulla (geometriaa päivitetään, ei luoda uudelleen).
- **Eloisuus:** litistyminen ja venyminen jousella, hengitys, silmänräpäys, silmät seuraavat lähintä kohdetta. Ilmeet: ilo, jännitys, yllätys, litistynyt, ylpeä. Huulisynkkaa ei tarvita.
- **Hatut:** 12 yksinkertaista hattua palkinnoiksi (luku 9).

---

## 7. Maailma ja ulkoasu

**Pomppulinna.** Kaikki on puhallettua, kiiltävää vinyyliä: putkia, renkaita, palloja, saumoja. Jokainen peli on linnan eri huone, jolla on oma väripari.

| Huone | Seinät | Kohteet |
| --- | --- | --- |
| Kuplapaukku | syvänsininen `#0B2F7A` / `#113D96` | kirkkaat kuplat, keltaiset tähdet |
| Muottiseinä | violetti `#371A86` / `#45249F` | tumma turkoosi seinä `#0B7F78` / `#0F958B`, valkoinen reunus |
| Limaloikka | tumma violetti `#2C1568` / `#3A2085`, limanvihreä lattia `#6FDC3A` | pinkki–valkoinen rulla |
| Koppari | tumma petrooli `#044A4C` / `#075C5C` | kirjavat rantapallot |

Pomppu: koralli `#FF6A45`, hanskat `#FFD23F`. **Korallia ei käytetä missään muualla**, jotta hahmo erottuu aina.

- **Kolme kerrosta:** tausta on tummempi ja rauhallinen, Pomppu kirkkain, kohteissa valkoinen reunus. Testi: harmaasävykuvasta 200 pikselin levyisenä erottaa heti Pompun ja seuraavan kohteen. Aja testi aina, kun värejä muutetaan. Konseptin ensimmäinen versio kaatui siihen, koska kirkas sininen ja koralli ovat harmaana sama sävy. Siksi seinät ovat tummia.
- **Kevyt toteutus:** kiiltävä materiaali vain Pompulle ja tärkeimmille kohteille. Seinät ja lattia matcap-materiaalilla. Tavoite alle 80 piirtokutsua ja alle 100 000 kolmiota.
- **Laatutaso** valitaan alussa, ei kesken pelin.
- **Mehukkuus:** jokainen osuma saa samalla hetkellä äänen, litistyksen, purskeen ja pienen kameran nytkähdyksen. Pysäytysruutu 40–70 ms isoissa osumissa. Vilkkuvia koko ruudun välähdyksiä ei käytetä.
- **Kirjasin:** Titan One, mukana paketissa. Varmista ä, ö ja å.
- **Teksti:** vain aikuisen näkymissä. Pelissä käytetään nuolia, kuvia ja numeroita. Pisteet näkyvät myös täyttyvänä tähtirivinä, koska isot luvut eivät sano viisivuotiaalle mitään.
- **Nuolet:** isoja, valkoisia, paksulla tummalla reunalla. Nuoli syntyy siihen kohtaan, johon kehon pitää mennä, ja liikkuu liikkeen suuntaan. Vain yksi ohje kerrallaan.

---

## 8. Äänet

Vanhat oskillaattoriäänet hylätään.

- **Tehosteet:** oikeita äänitteitä vapaista CC0-paketeista (esimerkiksi Kenneyn Interface Sounds, Impact Sounds ja Music Jingles). Tarkista lisenssi lähteestä ja kirjaa jokainen tiedosto `LAHTEET.md`:hen. Kerrosta 2–3 ääntä osumaa kohti ja vaihtele sävelkorkeutta, jotta toisto ei puuduta. Peräkkäiset osumat nousevat sävelasteikkoa.
- **Äänimaailma on kumia:** pomp, boing, viuh, pihinä, naksu. Pelin nimi kuuluu jokaisesta isosta osumasta.
- **Musiikki:** neljä CC0-kappaletta tai -luuppia, 110–125 iskua minuutissa, yksi per huone. Vain kappaleita, joiden lisenssi on yksiselitteinen. Ehdota Samille 2–3 vaihtoehtoa kuhunkin huoneeseen.
- **Rytmi:** pelien kohteet syntyvät musiikin iskuille. Ajoitus lasketaan äänikellosta, ei ruudunpäivityksestä.
- **Puhe on pelin pääohje, ei lisuke.** Pomppu puhuu itse, noin 40 lyhyttä repliikkiä.
  - Ohje on 1–3 sanaa ja kuuluu **ennen** liikettä: "Hyppää!", "Kyykkyyn!", "Kädet ylös!", "Poksauta kuplat!".
  - Ei koskaan "oikea" tai "vasen". Suunnan näyttää nuoli, ja puhe sanoo "tänne!".
  - Kehuja vähintään kymmenen erilaista. Epäonnistumiselle hassuja reaktioita ("Hupsis!", "Litistyin!").
  - Jos lapsi ei tee mitään 4 sekuntiin, Pomppu näyttää liikkeen ja toistaa ohjeen eri sanoin.
  - Ohjeet aikaistetaan mitatulla äänen viiveellä.
  - **Äänitys:** tee sivu `tyokalut/aanita.html`, jolla Sami lukee repliikit kerralla. Ääntä nostetaan hieman, jotta siitä tulee Pompun ääni. Repo on julkinen, joten käytä aikuisen ääntä.
  - Siihen asti ja varalla puhelimen oma suomenkielinen puhe. Jos kumpaakaan ei ole, peli on silti ymmärrettävä nuolista ja esimerkistä.
- **Tasot:** puhe > osumat > musiikki. Musiikki vaimenee puheen ajaksi.

---

## 9. Kulku ja pelit

### Kulku

1. **Aloitus:** yksi iso nappi. Aikuinen painaa.
2. **Vilkuta Pompulle.** Kalibrointi tapahtuu huomaamatta.
3. **Valinta:** ruudulla enintään kolme isoa ovea: **Pomp-kierros** (oletus, kaikki neljä peliä peräkkäin ilman valikoita), **Yksi peli** ja **Hatut**. Yksittäisen pelin valinnassa näkyy kaksi peliä kerrallaan ja ovi seuraaviin. Valinta: käsi ovelle 0,8 s. Ovet ovat hartioiden korkeudella, kukin vähintään 22 % ruudun leveydestä.
4. **Peli:** 40 s. Alussa Pomppu näyttää liikkeen ja sanoo sen ääneen. Peli alkaa vasta, kun lapsi on tehnyt liikkeen kerran itse.
5. **Palkinto:** pisteet, yksi hauska tilasto ("37 hyppyä!") ja kapseliautomaatti, josta saa hatun. Uusi peli alkaa 6 sekunnissa, ellei lapsi valitse muuta.

Kaikki toimii myös hiirellä, kosketuksella ja näppäimillä. Aikuisen asetukset avataan vain napilla.

### Yhteiset säännöt

- Ei elämiä. Ei pistevähennyksiä.
- **Vaikeus mukautuu** niin, että noin 85 % yrityksistä onnistuu. Jos kaksi yritystä peräkkäin epäonnistuu, seuraava on varmasti helppo.
- Jokainen kohde ilmoittaa itsestään vähintään **2 s** ennen kuin siihen pitää reagoida. Alaraja vaikeimmillaankin 1,4 s.
- **Yksi uhka tai ohje kerrallaan.** Kahta eri liikettä ei vaadita yhtä aikaa.
- Viisivuotiaan hyppy on matala ja kyykky vajaa. Molempien pitää kelvata.
- Viimeiset 8 sekuntia ovat loppuhuipennus, jossa kaikki onnistuu helposti.

### 9.1 Kuplapaukku (tehdään ensin)

- **Idea:** kuplia nousee joka puolelta. Koske, niin ne pamahtavat. Kädet, jalat ja pää kelpaavat.
- **Osuma:** pelkkä kosketus, nopeutta ei vaadita. Osuma-alue on näkyvää kuplaa 30 % isompi.
- **Vaihtelu:** tähtikupla räjäyttää naapurit, jättikupla vaatii molemmat kädet, matala kupla potkaistaan, kultainen on korkealla.
- **Huipennus:** kuplasuihku.
- **Miksi ensin:** se sietää viivettä parhaiten ja paljastaa heti, tuntuuko ohjaus hyvältä.

### 9.2 Muottiseinä

- **Idea:** seinä tulee takaa kohti Pomppua. Siinä on asennon muotoinen aukko.
- **Näkyvyys:** kuvataan edestä, ja aukon valkoinen reunus näkyy koko ajan Pompun ympärillä.
- **Palaute raajoittain:** hanska tai kenkä hehkuu, kun juuri se on paikallaan. Lapsi näkee, mikä puuttuu.
- **Arviointi:** paras yhtenäinen 0,3 s viimeisen 1,5 sekunnin aikana.
- **Asennot:** aluksi helpot (kädet ylös, tähti, lentokone), sitten hassut (robotti, puu, banaani). Yhdellä jalalla seisominen on harvinainen lisä, ja siihen riittää jalan nosto hetkeksi. Puolivartalotilassa vain käsiasentoja.
- **Epäonnistuminen:** Pomppu litistyy pannukakuksi, pihisee ja poksahtaa takaisin muotoonsa.

### 9.3 Limaloikka

- **Idea:** rulla vierii takaa kohti. Hyppää yli. Korkealta tuleva puomi väistetään kyykkyyn.
- **Rytmi:** lattian putket syttyvät järjestyksessä musiikin tahtiin, *pum, pum, pum, HOP*, ja Pomppu laskee ääneen. Lapsi ennakoi rytmistä, jolloin viive ei ratkaise.
- **Ikkuna:** ±400 ms iskusta viiveen hyvityksen jälkeen. Pompun loikka on aina iso ja komea.
- **Epäonnistuminen:** Pomppu pyörähtää rullan mukana ja saa limaa päähänsä.

### 9.4 Koppari

- **Idea:** rantapalloja lentää kohti. Rengas näyttää, mihin pallo tulee, ja kutistuu saapumishetkeen.
- **Osuma:** hanska renkaan alueella ±350 ms saapumisesta. Nuoli osoittaa Pompun hanskasta renkaaseen. Pallo tarttuu hanskaan ja lentää koriin.
- **Vaihtelu:** pallot vuorotellen eri puolilta, jättipallo kahdella kädellä, matala pallo jalalla.
- **Epäonnistuminen:** pallo kimpoaa Pompun päästä.

**Ei tehdä nyt:** kaksinpeli, tanssipeli, verkkotulokset, vanhat Labyrintti, Keilailu ja Juoksija.

---

## 10. Testaus ja portit

### Mitä rakennetaan ennen pelejä

1. **Tallennin.** Ruutu ohjaa ("Hyppää… NYT!"), joten oikeat vastaukset kirjautuvat itsestään. Tallentaa vain nivelpisteet ja ajat, ei kuvaa.
2. **Toisto.** Tallenteet ajetaan liikelogiikan läpi komennolla `node --test`. Tulos: osumaprosentti, väärät tapahtumat ja viive liikkeittäin.
3. **Likainen simulaattori.** Oletuksena kohinaa, 30 kuvaa/s, 300 ms viive, katkoja ja hetkittäin väärin tunnistettuja raajoja. Virheetöntä tilaa ei ole.
4. **Botit pelitasapainoon:** *hidas* (reaktio 800 ms, laiska käsi, matala hyppy), *tavallinen* ja *paikallaan seisova*. Kaikki saavat kuvan viiveellä.

### Portit

| Portti | Vaatimus |
| --- | --- |
| Liike | Tallenteilla vähintään 95 % hypyistä ja kyykyistä, luvun 5.5 viiveet, enintään yksi väärä tapahtuma minuutissa |
| Tottelevaisuus | Kokonaisviive mitattuna ja kirjattuna TV:n kanssa. Hanska on lepotilassa enintään 5 % ruudun korkeudesta siitä, missä lapsen käsi on kuvattuna. Vähintään viisi levotonta aloitusta kalibroituu alle 4 sekunnissa. |
| Reiluus | Hidas botti onnistuu vähintään 70 %, tavallinen 85 %. Paikallaan seisova ei näe yhtään moittivaa ruutua. |
| Teho | iPhonella TV:hen kytkettynä 60 kuvaa/s ja vähintään 25 tunnistusta/s 15 minuutin ajan. Läppärillä riittää, että peli on pelattava. |
| Ulkoasu | Kuvakaappaukset joka pelistä alussa, keskellä ja lopussa. Erillinen arvioija-agentti, joka ei ole nähnyt koodia, vastaa kuvasta: missä pelaaja on, mitä pitää tehdä, mikä on seuraava uhka. Jos vastaus on väärin, korjataan. |
| Hauskuus | Vain ihminen voi arvioida, ks. pysähdykset |

Raportoi luvut sellaisina kuin ne ovat. Älä löysennä testiä, jotta se menee läpi.

---

## 11. Vaiheet

Etene itsenäisesti. **Pysähdy vain kohdissa 🛑**, koska ne vaativat ihmisen kehon tai silmät. Muissa kohdissa tee päätös, kirjaa se ja jatka.

| Vaihe | Sisältö |
| --- | --- |
| 0. Pohja | Merkitse vanha versio git-tunnisteella `vanha-0.8.0`. Korvaa `CLAUDE.md` uudella, enintään 60 rivin ohjeella. Siirrä vanha `MAARITTELY.md` kansioon `vanha/`. Luo `uusi/`, `vendor/`, `.gitignore` ja `TILA.md`. |
| 1. Putki | Kamera → tunnistus → liike → viive. Rytmitesti, tallennin, toisto, likainen simulaattori. Hahmon tilalla pelkät pallot käsien kohdalla. |
| 🛑 **A** | **Sami tekee rytmitestin ja tallenteet:** iPhonella televisioon kytkettynä, lapsi ja aikuinen, noin 3 min kumpikin. Lapsen tallennus on leikki, jossa puhe ohjaa. Mukana levottomia aloituksia ja molemmat linssit. Sami kertoo myös, tuntuvatko ruudun pallot seuraavan käsiä. Anna tarkka ohje ja linkki. |
| 2. Liikeportti | Säädä logiikka tallenteilla, kunnes portti täyttyy. |
| 3. Pomppu ja linna | Hahmo ja yksi huone. Peilitila ilman peliä: Pomppu matkii, ja kaikesta kuuluu ääni. Jos tämä ei tunnu tottelevalta, palataan vaiheeseen 2. |
| 4. Kuplapaukku | Täysin valmis: äänet, tehosteet, vaikeus, huipennus, nuolet ja puheohjeet. Äänityssivu on valmis, ja jos Sami ei ole vielä äänittänyt, käytetään puhelimen omaa puhetta. |
| 🛑 **B** | **Lapsi pelaa.** Kysy Samilta: ymmärsikö ilman selitystä, tottelikö hahmo, pyysikö uudestaan? Jos jokin on "ei", korjaa ennen kuin jatkat. Tämä on koko projektin tärkein kohta. |
| 5. Kulku | Aloitus, ovet, palkinto, hatut, asetukset, loput repliikit. |
| 6–8. | Muottiseinä, Limaloikka, Koppari. Jokainen läpäisee portit ennen seuraavaa. |
| 🛑 **C** | **Koko Pomp-kierros lapsen kanssa** televisiosta. |
| 9. Vaihto | Korjaukset, uusi peli etusivulle, vanha pois, lyhyt `OHJE.md` Samille. |

### Mitä vanhasta saa käyttää

- `engine/camera.js`: kameran avaus ja virheilmoitukset, näytön hereilläpito
- `engine/poseworker.js` ja `pose.js`: säie, One Euro -suodin, peilaus
- `engine/motion.js`: juoksuaskelten laskenta, jos sitä tarvitaan
- `tyokalut/selaintesti.mjs`: selaintestin runko
- Logon nimi "Pomp!", ei kuvaa

Kaikki muu kirjoitetaan uudelleen.

---

## 12. Työtapa

- **`uusi/TILA.md`** pidetään ajan tasalla joka vaiheen lopussa: mitä on tehty, mitatut luvut, tehdyt päätökset, seuraava askel. Työ jatkuu uudessa istunnossa pelkästään tämän tiedoston varassa.
- **Tee commit** jokaisesta toimivasta kokonaisuudesta.
- **GitHubiin viedään vain Samin luvalla.** Pyydä lupa kohdissa A, B ja C, koska iPhone tarvitsee https-osoitteen. Uusi peli julkaistaan polkuun `/uusi/`, jolloin vanha toimii sen rinnalla.
- **Sami ei ole kehittäjä.** Kirjoita suomeksi, lyhyesti ja selkokielellä. Perustele tekniset päätökset yhdellä lauseella. Windows-ohjeisiin sekä graafinen että PowerShell-tapa.
- **Säätöarvot** tiedostoon `asetukset.js`, selitys jokaiselle.
- **Pidä yksinkertaisena.** Jos jokin osa paisuu, ehdota karsimista ennen kuin rakennat lisää.
- **Kerro vastoinkäymiset heti.** Jos perusoletus osoittautuu vääräksi, esimerkiksi tunnistus ei riitä iPhonella, pysähdy ja ehdota vaihtoehtoa.
- Testaa selaimella vain yksi ikkuna kerrallaan: viisi rinnakkaista on jumittanut koneen.

## 13. Valmis, kun

- [ ] 5-vuotias pelaa Pomp-kierroksen alusta loppuun ilman aikuisen apua, kun aikuinen on käynnistänyt pelin.
- [ ] Hän pyytää uudestaan.
- [ ] Kaikki luvun 10 portit täyttyvät iPhonella ja TV:llä, ja luvut ovat `TILA.md`:ssä.
- [ ] Peli käynnistyy ilman verkkoyhteyttä ensilatauksen jälkeen.
- [ ] `LAHTEET.md` kattaa jokaisen äänen, musiikin, kirjasimen ja kirjaston.
- [ ] Repossa ei ole yhtään liiketallennetta lapsesta.
