# Pomp! – määrittely

Päivitetty 15.11.2026. Tämä tiedosto on projektin yksi totuus. Jos jokin koodissa on ristiriidassa tämän kanssa, tämä voittaa — tai kerro ristiriidasta.

## Tavoite ja käyttötilanne

Selaimessa toimiva liikuntapeli 6–8-vuotiaalle, jossa lapsi ohjaa peliä koko keholla kameran edessä (Nex Playground -tyyli). Peli koostuu neljästä minipelistä yhteisen moottorin päällä.

- **Laitteet**: iPhone 17 (pääasiallinen) ja läppäri. Peli optimoidaan näille.
- **Näyttö**: puhelin USB-C–HDMI-adapterilla televisioon.
- **Kamera**: puhelin 2–3 m päässä telineessä, takakamera kohti lasta.
- **Tila**: koko keho mahtuu kuvaan, lapsella tilaa hypätä ja astua sivulle.
- **Yksityisyys**: kuva käsitellään vain puhelimessa. Mitään ei tallenneta eikä lähetetä verkkoon.

## Lukitut päätökset

| Päätös | Perustelu |
| --- | --- |
| Minipelikokoelma yhteisen moottorin päällä | Kamera, tunnistus, kalibrointi ja valikot tehdään kerran. Yksi rikkinäinen peli ei kaada muita. |
| Minipelit: Juoksija, Hedelmäsamurai, Seinä tulee, Maalivahti, Labyrintti, Keilailu | Toteutetaan vaiheittain. Labyrintti ja Keilailu lisätty 2.12.2026. |
| Lapsi näkyy hahmona takaapäin (olan yli), joka matkii liikkeitä. Poikkeus: Hedelmäsamurai kuvataan edestä peilikuvana (2.12.2026). | Esteet tulevat kohti, joten kamera on lapsen oma näkökulma: astuminen oikealle siirtää hahmoa oikealle. Hedelmäsamuraissa hedelmät lentävät hahmon ja katsojan välissä, joten edestä hahmo ei peitä niitä. Edestä kuvattuna kuva on aina peilattu (lapsen oikea = ruudun oikea). Kameran kuvaa ei näytetä pelin aikana. |
| Yksi tunnistusmalli (MediaPipe Pose Landmarker) | Antaa samasta laskennasta sekä kädet että jalat. Erillinen käsimalli tuplaisi puhelimen kuorman. |
| Juoksun tunnistus + valittava automaattinen eteneminen | Juoksu on vaikein tunnistaa luotettavasti. Automaattitila takaa, että Juoksija on pelattava. |
| Valikot käytetään eleillä, ja kaikki toimii myös napeilla | Puhelin on 3 m päässä, joten lapsi käyttää eleitä. Aikuinen voi ohjata kaikkea myös kosketuksella tai hiirellä (myös kalibroinnin ohitus ja tauko), esim. testatessa tai laittaessaan pelin päälle tietokoneella. Painettu nappi vaihtaa väriä. |
| Elämät + jatkaminen siitä mihin jäätiin | Elämät tuovat jännitystä, mutta lapsen ei koskaan tarvitse aloittaa alusta. Kun elämät loppuvat, voi jatkaa samasta kohdasta. Ks. "Elämät ja jatkaminen". |
| three.js (3D) kaikissa peleissä + vapaat CC0-grafiikat, äänet koodilla | Esteet ja kohteet tulevat syvyydestä kohti katsojaa, mikä vaatii aidon perspektiivin. Näytönohjain hoitaa piirron, joten prosessori jää tunnistukselle. |
| Käyttöliittymä suomeksi, kuvakkeet ja numerot tekstin sijaan | Lapsi ei välttämättä lue sujuvasti. |

## Tekninen arkkitehtuuri

Peli on staattinen verkkosivu (HTML + JavaScript), joka julkaistaan ilmaiseen HTTPS-palveluun. Palvelinta, tietokantaa tai kirjautumista ei tarvita.

### Tiedostorakenne

Pienet erilliset tiedostot yhden ison sijaan: kun muutetaan yhtä minipeliä, luetaan ja kirjoitetaan vain sen tiedosto.

```
index.html          aloitussivu, lataa muut
config.js           KAIKKI säädettävät raja-arvot yhdessä paikassa
main.js             sovelluksen kulku
engine/camera.js    kamera, takakamera oletuksena, vaihto
engine/pose.js      MediaPipe, pisteiden pehmennys
engine/poseworker.js tunnistus omassa säikeessä, jotta piirto ei odota sitä
engine/calibrate.js kalibrointi
engine/motion.js    hyppy, kyykky, sivuaskel, juoksu, kädet, eleet
engine/avatar.js    3D-hahmo: lataa valitun hahmon assets/-kansiosta ja liikuttaa luita
engine/scene3d.js   3D-näkymä: kamera, valot, polku ja kaistat, automaattinen laatutaso
engine/simulator.js näppäimistöllä ohjattava testipelaaja (?sim=1)
engine/debug.js     Mittarit-näkymä
engine/ui.js        elevalikko, tauko, ajastin, yhteenveto   (vaihe 2)
engine/audio.js     äänet Web Audiolla                       (vaihe 2)
engine/storage.js   ennätykset selaimen muistiin             (vaihe 2)
games/runner.js     Juoksija
games/fruit.js      Hedelmäsamurai
games/wall.js       Seinä tulee
games/goalie.js     Maalivahti
assets/naksu.glb    hahmo: Naksu
tyokalut/           hahmojen Blender-skriptit ja lähdetiedostot, ei osa peliä
```

### Keskeiset tekniset valinnat

- **MediaPipe Tasks Vision**, kiinnitetty tarkkaan versioon jsDelivristä. Malli valitaan automaattisesti: Lite puhelimella, Full läppärillä. config.js:ssä valinnan voi pakottaa. GPU-kiihdytys päälle, automaattinen vaihto CPU:hun jos GPU kaatuu.
- **Kamera**: getUserMedia, 1280×720, takakamera oletuksena. Tunnistetut pisteet käännetään vaakasuunnassa, jotta lapsen oikea käsi on ruudulla oikealla. Tämä on oikein takaapäin kuvatulle hahmolle, älä poista sitä.
- **Pehmennys**: One Euro -suodin, jotta hahmo ei tärise.
- **Piirtäminen**: three.js. Peli piirtää 60 fps, tunnistus 15–30 fps, väliarvot interpoloidaan.
- **Tunnistus omassa säikeessä** (Web Worker): yksi tunnistus kestää iPhonella noin 40 ms, ja samassa säikeessä se pysäyttäisi piirron joka kerta. Kuva pienennetään 640 pikselin levyiseksi ennen lähetystä. Jos säie ei käynnisty, peli käyttää vanhaa tapaa.
- **Näyttö ei sammu**: Wake Lock API + koko näytön tila.
- **Kaikki säätöarvot config.js:ssä** kommentoituna.
- **Debug-näkymä**: kameran kuva, luuranko ja mittarit raja-arvojen säätämiseen.

## Liikkeiden tunnistus

Kaikki raja-arvot suhteutetaan **hartialeveyteen (S)** pikseleinä. Näin tunnistus toimii samoin riippumatta etäisyydestä kameraan. Luvut ovat **lähtöarvoja**, jotka säädetään testaamalla.

| Liike | Tunnistus | Lähtöarvo |
| --- | --- | --- |
| Kalibrointi | Lapsi seisoo paikallaan, hartiat, lantio, polvet ja nilkat näkyvät. Tallennetaan lantion perustaso, keskikohta ja S. | 3 s vakaana |
| Hyppy | Lantio nousee perustason yläpuolelle ja molemmat nilkat nousevat samaan aikaan. | 0,30 · S |
| Kyykky | Lantio laskee perustason alapuolelle. | 0,50 · S, vähintään 200 ms |
| Sivuaskel / kaista | Lantion keskikohdan vaakasijainti. Hystereesi estää välkkymisen. | ± 0,80 · S |
| Juoksu paikallaan | Kumpikin jalka lasketaan erikseen, kun se nousee toista ylemmäs. Tarkkaa vuorottelua ei vaadita (epäsymmetrinen juoksu toimii). Tahti lasketaan saman jalan askelväleistä. Askeltahti määrää nopeuden. | 0,15 · S, vähintään 1,5 askelta/s |
| Käden piste | Ranteesta kyynärvarren suuntaan, jotta osumapiste on kämmenessä. | – |
| Keruu | Käden piste kohteen alueella, nopeutta ei vaadita. | säde 0,4 · S |
| Viipalointi | Käden piste kulkee kohteen läpi riittävällä nopeudella. | yli 2 · S / s |
| Valinta valikossa | Käsi painikkeen päällä, latausrengas täyttyy. | 1,5 s |
| Tauko | Molemmat ranteet pään yläpuolella. | 2 s |
| Pelaaja poissa | Hartiat tai lantio eivät näy. | 1 s → automaattinen tauko |

**Juoksun ja hypyn erottaminen** on tärkein kohta: hypyssä ja kyykyssä jalat liikkuvat yhdessä, joten korkeusero on nolla eikä vääriä askelia synny. Juoksussa jalat vuorottelevat.

**Lantion perustaso ja mittakaava seuraavat lasta hitaasti**, jos hän siirtyy lähemmäs tai kauemmas kesken pelin.

## Kamera ja näkyvyys

Pelin perusnäkymä on kolmas persoona hahmon takaa: esteet tulevat pakopisteestä kohti katsojaa. Tämä tekee liikkeestä aidon tuntuisen — sivusta kuvattuna sivuaskel näyttäisi pystyliikkeeltä eikä vastaisi sitä, mitä keho tekee.

**Kameran sijoittelu**: tavoite on, että hahmo näkyy kokonaan ruudun alaosassa, sen pää jää selvästi pakopisteen alapuolelle ja esteet ilmestyvät ruudun keskeltä. Este saapuu hahmon kohdalle vasta viimeisen puolen sekunnin aikana, kun päätös on jo tehty.

Testikentässä säädetyt arvot: hahmo 1,2 m korkea, kamera 3,2 m hahmon takana ja 2 m lattiasta, katse 15° alaspäin, kuvakulma 50°. Näillä hahmo näkyy kokonaan ruudun alaosassa, vie noin 35 % ruudun korkeudesta ja sen pää jää selvästi horisontin alapuolelle. Kameran paikka, katsekulma ja kuvakulma (montako astetta kamera näkee) ovat config.js:ssä, ja lopulliset arvot säädetään 3D-testikentässä silmällä.

**Keinot, joilla hahmo ei peitä tulevaa:**

- Varjo ja väril­liset kaistan reunat lattiassa: lapsi näkee sijaintinsa hahmoa katsomatta.
- Kamera nousee ylemmäs ja taaemmas, kun este lähestyy, ja laskeutuu lähemmäs rauhallisina hetkinä.
- Hahmon kädet muuttuvat puoliläpinäkyviksi, kun ne nousevat hartialinjan yläpuolelle.
- Kerättävät sijoitetaan sivuille ja hahmon korkeudelle, ei suoraan pään yläpuolelle.
- Reunavalo hahmon ympärillä, jotta se erottuu taustasta.

**Seinä tulee** kuvataan myös hahmon takaa (päätetty 28.11.2026, aiempi edestä kuvattu peilinäkymä poistettu): seinä tulee pakopisteestä kohti hahmoa. Jotta aukon muoto näkyy, hahmo muuttuu puoliläpinäkyväksi seinän lähestyessä, ja aukolla on vaalea reunus.

**Hedelmäsamurai** kuvataan hahmon edestä peilikuvana (päätetty 2.12.2026): hahmo katsoo lasta, ja hedelmät lentävät kaarina hahmon ja katsojan välissä, osa hahmon takaa. Pelin sisältö peilataan (config hedelma.kamera.tila = 'edesta'), joten lapsen oikea käsi on ruudun oikealla. Valot siirtyvät kameran puolelle, jotta kasvot ovat valossa.

**Labyrintti** kuvataan takaa ja jyrkästi ylhäältä, jotta pensasaidat eivät peitä hahmoa ja käytävät näkyvät.

## Minipelit

Jokainen minipeli on 60–90 s kierros, jonka lopussa näytetään pisteet ja liikuntayhteenveto. Vaikeus nousee kierroksen aikana.

### Elämät ja jatkaminen

- Kierroksen alussa on 3 elämää (config.js). Elämät näkyvät sydäminä ruudun yläreunassa.
- Virhe vie yhden elämän. Mikä on virhe, kerrotaan kunkin pelin kohdalla.
- Kun elämät loppuvat, peli pysähtyy ja kysyy elevalikolla: **Jatka** tai **Lopeta**.
- **Jatka**: peli jatkuu täsmälleen siitä mihin jäätiin. Elämät täyttyvät, pisteet ja jäljellä oleva aika säilyvät, combo nollautuu.
- **Lopeta**: siirrytään yhteenvetoon. Kierros päättyy yhteenvetoon myös normaalisti, kun aika loppuu.
- Yhteenveto on aina positiivinen. Jatkokertoja ei rangaista eikä korosteta.
- Jatkokertojen määrä on rajaton (config.js:ssä voi rajoittaa).

### Juoksija

Hahmo juoksee kolmikaistaista polkua eteenpäin, kuvattuna takaapäin.

- **Eteneminen**: oletuksena automaattinen, joten peliä voi pelata ilman juoksua. Juoksu paikallaan on turbo: nalle kiihdyttää ja timantteja kertyy enemmän. Juoksuaskeleet lasketaan yhteenvetoon. (Päätetty 28.11.2026.)
- **Esteet**: matala aita → hyppy, roikkuva palkki → kyykky, kivi kaistalla → sivuaskel.
- **Timantit** kerätään käsillä. Osa on korkealla, jolloin pitää kurottaa tai hypätä.
- **Lisävoimat** polulla: magneetti, kilpi, hidastus.
- **Törmäys** vie elämän: hahmo kompastuu hauskasti ja combo nollautuu.

### Hedelmäsamurai

- Kuvataan edestä peilikuvana (ks. "Kamera ja näkyvyys").
- **Miekka oikeassa kädessä**: koko terä ja kärjen liike viipaloivat. Terä pysyy ruudun tasossa, joten se näkyy aina koko pituudeltaan, vaikka lapsi osoittaisi kohti kameraa. Vasen käsi viipaloi tavalliseen tapaan. Miekan mitat ja käsi config.js:ssä (hedelma.miekka).
- Viipaloi hedelmiä nopealla käden liikkeellä.
- **Pommit**: vievät elämän ja nollaavat combon.
- **Kultainen hedelmä** vaatii kaksi lyöntiä ristiin (molemmat kädet).
- Useampi hedelmä yhdellä vedolla antaa bonuksen.

### Seinä tulee

- Seinä lähestyy, ja siinä on hahmon muotoinen aukko.
- **Asennot**: kädet ylös, tähti, kyykky, yksi käsi sivulle, lentokone, flamingo.
- Hahmo hehkuu vihreänä, kun asento täsmää. Arviointi nivelten kulmien vertailuna.
- Tempo hidas alussa, nopeutuu. Ei vaadi nopeutta vaan hauskuutta.
- Jos asento ei täsmää seinän saapuessa, seinä työntää hahmon hauskasti taaksepäin ja vie elämän.

### Labyrintti

Naksu kulkee pensaslabyrintissa ja etsii aarteen (2.12.2026).

- **Eteneminen**: Auto-juoksu-asetuksella käytävät kuljetaan itsestään, ja kävely paikallaan nopeuttaa. Ilman Auto-juoksua Naksu liikkuu vain, kun lapsi kävelee paikallaan.
- **Risteys**: Naksu pysähtyy, ja lattiaan ilmestyvät nuolet avoimiin suuntiin. Astu vasemmalle = käänny vasemmalle, astu oikealle = käänny oikealle, kävele paikallaan = suoraan, hyppy = takaisin. Sivuaskel lasketaan vasta, kun lapsi on käynyt keskellä, joten sama askel ei käännä kahdesti.
- **Nurkassa** ilman vaihtoehtoja käännytään itsestään. **Umpikujassa** hyppy kääntää heti, muuten käännytään hetken päästä itsestään.
- **Kartta** vasemmassa alakulmassa: koko labyrintti, käydyt ruudut, napit ja aarre (tähti). Kartta kääntyy niin, että ylös on aina Naksun kulkusuunta, jolloin kartan vasen on lapsen vasen.
- **Napit** kerätään kulkemalla ruudun läpi (1 piste). **Aarre** antaa 10 pistettä, ja sen jälkeen tulee uusi, isompi labyrintti (4×4 → 8×8). Aarteen kohdalla on valopilari, joka näkyy aitojen yli.
- Labyrintissa ei menetetä elämiä: peli on rauhallinen tutkimuspeli.

### Keilailu

Naksu heittää keilapalloa metsän keskellä olevalla radalla (2.12.2026).

- **Heitto**: käsi heilautetaan alakautta (käy alhaalla) ja nostetaan nopeasti eteen-ylös. Pallo lähtee, kun nouseva käsi ohittaa lantion ja rinnan välin. Nousunopeus = heiton voima. Kumpi tahansa käsi käy, oletuksena oikea.
- **Tähtäys**: sivuaskel siirtää heittopaikkaa, ja käden sivuttaisliike heittohetkellä kääntää suuntaa hieman.
- **Kaksi heittoa per ruutu**. Pisteet: 1 per keila, kaato (kaikki 1. heitolla) +10, paikko (kaikki 2. heitolla) +5.
- **Helpolla** tasolla radan reunoilla on puskurit, joten pallo ei putoa kouruun. Kourupallo tai ohi menevä heitto nollaa combon, mutta ei vie elämää.
- Pallon vieriessä kamera zoomaa keiloihin. Fysiikka on oma ja yksinkertainen (ympyrät lattiatasossa, kaatuminen animaationa), ei ulkoista kirjastoa.

### Maalivahti

- Palloja lentää kohti maalia eri korkeuksille ja puolille.
- Torjunta käsillä tai jaloilla (nilkan piste).
- Matala pallo kyykystä, korkea pallo hypystä.
- Pallon tulosuunta näkyy etukäteen.
- Päästetty maali vie elämän.

## Yhteiset ominaisuudet

| Ominaisuus | Kuvaus |
| --- | --- |
| Aloitus | Iso "Aloita"-painike puhelimen näytöllä (kameralupa vaatii kosketuksen), sen jälkeen eleillä tai napeilla. Kalibroinnin voi ohittaa Ohita-napilla. |
| Kalibrointi | "Seiso merkin kohdalla" -näkymä. Ilmoittaa, jos lapsi on liian lähellä tai sivussa. |
| Elevalikko | Isot kuvakepainikkeet, valinta pitämällä kättä päällä 1,5 s. |
| Tauko | Molemmat kädet ylös 2 s, tai pelaaja poistuu kuvasta. |
| Laskuri ja ajastin | 3-2-1 ennen kierrosta, jäljellä oleva aika isona palkkina. |
| Elämät | Sydämet ruudun yläreunassa. Elämien loputtua Jatka/Lopeta-valinta, jatko samasta kohdasta. |
| Combo | Peräkkäiset osumat kasvattavat kerrointa (×2, ×3, ×5). |
| Lisävoimat | Magneetti, kilpi, hidastus. |
| Teemamaailmat | Metsä, avaruus, meri: sama peli, eri värit ja taustat. |
| Liikuntayhteenveto | Kierroksen lopussa: hyppyjä, askelia, kyykkyjä, liikeaika. |
| Ennätykset | Paras tulos per minipeli tallentuu puhelimen selaimeen. |
| Äänet | Osuma, viipalointi, keruu, combo, uusi ennätys. Web Audiolla koodissa. |
| Vanhempien asetukset | Kierroksen pituus, vaikeus, juoksu vs. automaattinen, äänet, kamera, debug-näkymä. Avataan kosketuksella tai hiirellä aloitusruudusta tai valikosta, ei eleillä. |

## Visuaalinen ilme

Tavoite on näyttävä, "mehukas" peli, jossa jokainen osuma tuntuu palkitsevalta. Näyttävyys tulee efekteistä ja animaatiosta.

- **Tyyli**: kirkkaat värit, pyöreät muodot, hehku. Yhtenäinen väripaletti per teemamaailma.
- **Hahmo**: ilmeikäs, venymis- ja litistymisanimaatio hypyissä. Katso osio "Hahmo".
- **Efektit**: mehuroiskeet, kipinät timanteista, pienet ruudun täräh­dykset, pistemäärät lentävät osumakohdasta, konfetti ennätyksestä.
- **Syvyys**: aito 3D-perspektiivi, valaistus ja varjot. Kaukana olevat kohteet häivytetään sumuun, mikä myös keventää piirtoa.
- **Lisägrafiikka** vapaista CC0-paketeista (esim. Kenney).
- **Automaattinen laatutaso**: jos ruudunpäivitys putoaa, efektejä vähennetään automaattisesti.

## Hahmo

Pelissä on yksi hahmo, **Naksu** (assets/naksu.glb): vihreä nalle oransseissa shortseissa, selässä pieni reppu. Se on rakennettu skriptillä tyokalut/naksu_malli.py (pohjana ChatGPT:n tekemä Naksu-malli). Hahmo muutetaan ajamalla skripti uudelleen Blenderissä (ohje skriptin alussa). Malli on kevyt: yksi materiaali ja värit tallennettu suoraan malliin, ei kuvatekstuureja. Naksu korvasi Nappinallen 2.12.2026.

- **Luuranko**: 21 luuta (tyokalut/yhteiset.py). Peli liikuttaa luita, joten uuden hahmon voi myöhemmin vaihtaa ilman koodimuutoksia, kunhan se tehdään samalla luurangolla.
- **Luiden puolet ovat hahmon omat**: _O = hahmon oikea, _V = vasen.
- **Oikea = punainen, vasen = sininen** myös hahmossa: kengät. Kädet ovat hahmon omaa väriä (päätetty 2.12.2026).
- **Koko**: pelimaailmassa 1,6 m (config.js hahmo.korkeus), jotta liikkeet erottuvat hyvin.
- **Kädet ylettyvät pään yli**, kun ne nostetaan suoraan ylös, ja näkyvät myös takaa (pitkät kädet, leveät olkapäät, pää hieman pienennetty).
- **Liikkeet korostetaan**, koska takaa kuvattuna ne näyttäisivät muuten pieniltä: kyykky laskee vartaloa enemmän kuin lapsen oma kyykky (polvet koukistuvat eteen ja sivuille), ja ylävartalo kumartuu eteen ja pää painuu, jolloin kyykky näyttää väistöltä. Jokainen tunnistettu hyppy on selvä loikka jalat koukussa. Voimakkuus säädetään config.js:ssä.

## Oikea ja vasen

> **Luovuttu 2.12.2026 (Sami):** oikean ja vasemman opettamisesta ei enää välitetä. Uusissa peleissä ja muutoksissa sitä ei tarvitse huomioida, eikä punainen/sininen-sääntöä tarvitse noudattaa. Alla oleva on vanha suunnitelma; olemassa olevat ominaisuudet saavat jäädä tai poistua tarpeen mukaan.

Peli opettaa oikean ja vasemman huomaamatta: ohjeet viittaavat aina lapsen omaan oikeaan ja vasempaan, ja vihjeet vähenevät taidon kasvaessa.

- **Pysyvät värit**: oikea = punainen, vasen = sininen, kaikissa peleissä. Hahmon kengät näillä väreillä.
- **Puhutut ohjeet**: "Oikea käsi!", "Astu vasemmalle!" selaimen suomenkielisellä puhesynteesillä. Varalla iso teksti + nuoli.
- **Vihjeiden väheneminen**: helpolla tasolla väri + sana + nuoli, normaalilla väri + sana, vaikealla pelkkä sana. Näin lapsi oppii sanan, ei vain väriä.

| Minipeli | Oikea–vasen-mekaniikka |
| --- | --- |
| Hedelmäsamurai | Osa hedelmistä on merkitty: vain oikealla tai vain vasemmalla kädellä saa lisäpisteet. |
| Juoksija | Kaistanvaihdot puhutaan ennen estettä. Timantit oikean tai vasemman puolen kokoelmina. |
| Seinä tulee | Asennot nimetään: "Nosta oikea käsi", "Seiso vasemmalla jalalla". |
| Maalivahti | "Torju vasemmalla jalalla" -bonuspallot. |

**Yhteenvedossa** näytetään oikean ja vasemman osumat erikseen ja "Oikea–vasen-mestari" -merkki.

## Toteutusvaiheet

Jokainen vaihe aloitetaan erikseen ja pysähdytään sen jälkeen.

| Vaihe | Sisältö | Valmis kun |
| --- | --- | --- |
| 1. Moottori | Kamera, MediaPipe, pehmennys, kalibrointi, liikkeiden tunnistus, debug-näkymä, config.js | Hyppy, kyykky ja sivuaskel tunnistuvat 9/10 yrityksestä. Juoksu ei sekoitu hyppyyn. |
| 1b. 3D-testikenttä | three.js, 3D-hahmo takaapäin (hahmo, luut liikkuvat lapsen mukaan), kamera ja kaistat lattiassa, mallin automaattinen valinta (Lite/Full) | Toimii iPhone 17:llä HDMI:n kautta ja läppärillä: tunnistus vähintään 20 fps ja piirto sujuva samaan aikaan. Hahmo matkii lasta viiveettä. |
| 2. Käyttöliittymä | Aloitus, elevalikko, tauko, ajastin, elämät ja jatkaminen, combo, äänet, puhutut ohjeet, visuaalinen tyyli ja efektit, yhteenveto, ennätykset, asetukset | Valikossa liikutaan pelkällä kädellä 3 m päästä. |
| 3. Hedelmäsamurai | Peli, pommit, kultainen hedelmä | Lapsi pelaa kierroksen läpi ilman aikuisen apua. |
| 4. Seinä tulee | Peli, asentojen vertailu, 6 asentoa | Jokainen asento tunnistuu, kun lapsi tekee sen oikein. |
| 5. Juoksija | Polku, kaistat, esteet, napit ja timantit, juoksu- ja automaattitila | Juoksutahti näkyy nopeutena viiveettä. Automaattitila toimii ilman juoksua. |
| 6. Maalivahti ja viimeistely | Maalivahti, teemamaailmat, lisävoimat | Kaikki neljä peliä valikosta pelattavissa. |

Vaiheen 1b jälkeen pidetään testisessio lapsen kanssa ja säädetään config.js:n arvot ennen pelien rakentamista.

### Tilanne 28.11.2026

Vaihe 1 (tunnistus) on toteutettu ja testattu puhelimilla.

Vaihe 1b on toteutettu, ja 2D-testikenttä on korvattu kokonaan. Ensimmäinen iPhone-testi (versio 0.2.0) antoi tulokset: piirto 21 fps, tunnistus 21 fps ja 43 ms. Muuten kaikki toimi hyvin. Piirto oli hidas, koska tunnistus pysäytti sen. Versio 0.2.1 korjaa tämän ja odottaa uutta iPhone-testiä.

- **3D-näkymä** (engine/scene3d.js): kolmikaistainen polku, kamera hahmon takana, päävalo ja reunavalo, varjo ja sumu. Kaistan rajat liikkuvat juoksuvauhdin mukaan. Automaattinen laatutaso laskee piirtotarkkuutta ja lopuksi poistaa varjot, jos piirto hidastuu.
- **3D-hahmo** (engine/avatar.js): luut käännetään lapsen nivelten suuntiin. Suunnat tulevat MediaPipen 3D-pisteistä (syvyys mukana), simulaattorilla 2D-pisteistä. Jalat pysyvät lattiassa. Kyykky ja hyppy on korostettu.
- **Tunnistus omassa säikeessä** (engine/poseworker.js), vara mukana.
- **Tunnistusmalli valitaan automaattisesti**: puhelimella Lite, läppärillä Full. Jos Full ei pysy tavoitevauhdissa, peli vaihtaa itse Liteen.
- **Tehomittari** testikentän vasemmassa yläkulmassa. Vihreä tarkoittaa, että tavoite täyttyy (config.js testi).
- 28.11.2026 päätetty: Samsungilla ei pelata, ja Nappinalle on ainoa hahmo (koira poistettu).
- Versio 0.2.1 iPhonella: piirto 60, tunnistus 30. Tehotavoite täyttyy.
- Versio 0.2.2: kyykyssä kumarrus. Juoksun tunnistus korjattu: vanha vaati tarkkaa vuorottelua ja pysähtyi epäsymmetrisessä tai matalassa juoksussa (simulaattoritestissä 38–100 % ajasta pysähdyksissä), uusi juoksee niissä tasaisesti.
- Versio 0.3.0: vaihe 2, kaikki neljä minipeliä pelattavissa valikosta (Maalivahti uusi). Säätöarvot config.js:ssä.
- Versio 0.3.1: kaikki toimii myös napeilla (Ohita kalibrointi, tauko-nappi, tauon Jatka/Valikko, asetukset valikosta), painettu nappi vaihtaa väriä. Seinä tulee kuvataan takaa ja nalle on puoliläpinäkyvä seinän tullessa.
- Versio 0.3.2: Juoksijassa kerätään nappeja ja timantteja (timantit korkealla, 3 pistettä). Nallen loikka on Juoksijassa korkeampi ja esteen ylitys palkitaan tähtipurskeella ja pisteellä. Juoksijan kamera kauempana. Häntä poistettu näkyvistä (config hahmo.hanta). Taukoruudussa Uusi pelaaja -painike (kalibroi uudelleen). Viivettä vähennetty: tiukempi seuranta ja kevyempi pehmennys, tietokoneella kamera ja tunnistus jopa 60 kertaa sekunnissa. Tietokone on pääasiallinen pelilaite.
- Versio 0.6.0: uusi hahmo Naksu korvaa Nappinallen. Sama 21 luun luuranko, joten pelin koodi ei muuttunut; Seinä tulee -aukon mitat sovitettu Naksuun (config seina).
- Versio 0.7.0: Hedelmäsamurai kuvataan edestä peilikuvana ja Naksulla on miekka oikeassa kädessä. Uusi peli Labyrintti (5. peli valikossa; kuvaksi toistaiseksi emoji, kunnes kuva tehdään).
- Versio 0.8.0: uusi peli Keilailu (6. peli valikossa). Maailmaan uusi tyyppi 'rata' (metsä ilman kenttää).

Minipelien rajapinta: pelit lukevat `motion.state` (hyppy, kyykky, kaista, juoksun vauhti, kädet kehoyksiköissä) ja `motion.takeEvents()` (jump, land, squat, squatEnd, lane, step, pauseGesture, lost, found). Raakapisteisiin ei kosketa.

## Rajaukset ja riskit

**Ei tässä versiossa**: kaksinpeli, verkkoennätykset, käyttäjätilit, hahmon valinta, kameran kuvan tallennus tai lähettäminen.

| Riski | Vaikutus | Varasuunnitelma |
| --- | --- | --- |
| Juoksun tunnistus epäluotettava | Juoksija ei tunnu reilulta | Automaattinen eteneminen oletukseksi |
| Puhelin kuumenee tai hidastuu | Peli nykäisee | Lite-malli, tunnistus 15 fps, kevyempi grafiikka |
| 3D-piirto ja tunnistus yhdessä liian raskas | Tunnistus hidastuu | Mitataan heti vaiheessa 1b. Pienempi piirtotarkkuus, vähemmän varjoja ja efektejä |
| Huono valaistus tai kirjava tausta | Pisteet hyppivät | Kalibrointi varoittaa |
| Huoneen tila liian pieni | Koko keho ei mahdu kuvaan | Kalibrointi kertoo, astu kauemmas |
| iOS Safari -erot | Ominaisuus ei toimi iPhonella | Testataan iPhonella jo vaiheessa 1 |

## Julkaisu

GitHub Pages (julkinen repo). Projektikansio on kytketty GitHubiin, ja Claude vie muutokset sinne vain luvalla. Sivu päivittyy noin minuutissa. Läppärillä voi pelata myös paikallisella palvelimella, puhelin vaatii HTTPS:n.

## Ohjeet toteuttavalle mallille

- Tee **vain pyydetty vaihe**, pysähdy sen jälkeen ja odota lupaa jatkaa.
- Sami ei ole kehittäjä: selitä jokainen tekninen päätös ja sen syy lyhyesti suomeksi selkokielellä.
- Keskustele suomeksi, tiiviisti. Pelin tekstit suomeksi.
- Windows-tiedosto-operaatioihin anna aina sekä graafinen että PowerShell-vaihtoehto.
- Pidä kaikki säädettävät arvot config.js:ssä kommentoituna.
- Kiinnitä ulkoiset kirjastot tarkkaan versioon.
- Kerro selvästi, jos jokin määrittelyn kohta osoittautuu liian monimutkaiseksi, ja ehdota yksinkertaisempaa.
- Muutoksissa kirjoita vain muuttuneet tiedostot, ei koko projektia uudelleen.
