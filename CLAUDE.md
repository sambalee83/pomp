# Pomp! – ohje Claudelle

Lue ensin **MAARITTELY.md**. Se on projektin ainoa totuus: jos koodi tai tämä tiedosto on ristiriidassa sen kanssa, määrittely voittaa, tai kerro ristiriidasta. Tähän on koottu vain tiivistelmä ja työtapa.

## Peli lyhyesti

Selaimessa toimiva liikuntapeli 6–8-vuotiaalle. Lapsi ohjaa peliä koko keholla puhelimen kameran edessä (2–3 m päässä), ja kuva näkyy televisiossa HDMI-sovittimen kautta. Kuusi minipeliä yhteisen moottorin päällä: Juoksija, Hedelmäsamurai, Seinä tulee, Maalivahti, Labyrintti ja Keilailu. Pelissä on elämät, mutta niiden loputtua voi jatkaa siitä mihin jäätiin, eikä kenenkään tarvitse aloittaa alusta. Oikean ja vasemman opettamisesta on luovuttu (2.12.2026), eikä siitä tarvitse enää välittää.

Laitteet: iPhone 17 (pääasiallinen) ja läppäri. Samsungilla ei pelata, joten optimoidaan iPhonelle ja läppärille. Kamerakuva käsitellään vain puhelimessa, eikä mitään tallenneta tai lähetetä.

## Lukitut päätökset

Näitä ei muuteta kysymättä. Perustelut löytyvät MAARITTELY.md:stä.

- **Peli on 3D (three.js).** 2D-ratkaisuja ei käytetä eikä ehdoteta. Vapaat CC0-grafiikat, äänet koodilla (Web Audio).
- **Kamera hahmon takana olan yli**: esteet tulevat pakopisteestä kohti katsojaa. Lapsen oikea on ruudulla oikealla, joten peilausta ei tarvita. Myös *Seinä tulee* kuvataan takaa (hahmo puoliläpinäkyvä seinän tullessa). Poikkeus: *Hedelmäsamurai* kuvataan edestä peilikuvana (2.12.2026). Katso osio "Kamera ja näkyvyys".
- **Kameran kuvaa ei näytetä pelin aikana**, vain Mittarit-näkymässä.
- **Yksi tunnistusmalli**: MediaPipe Pose Landmarker, kiinnitetty tarkkaan versioon.
- **Valikot käytetään eleillä, ja kaikki toimii myös napeilla** (kosketus ja hiiri): kalibroinnin ohitus, tauko, valikot, asetukset. Painettu nappi vaihtaa väriä.
- **Ajastetut kierrokset ja elämät.** Kun elämät loppuvat, voi valita Jatka, jolloin peli jatkuu samasta kohdasta, ja pisteet säilyvät. Katso osio "Elämät ja jatkaminen".
- **Käyttöliittymä suomeksi**, kuvakkeita ja numeroita tekstin sijaan.
- **Staattinen sivu GitHub Pagesissa**: ei palvelinta, tietokantaa eikä kirjautumista.

## Koodin rakenne

Pieniä erillisiä tiedostoja, jotta yhden asian muuttaminen koskee vain yhtä tiedostoa. Tiedostorakenne on kuvattu MAARITTELY.md:ssä.

- `config.js`: kaikki säätöarvot ja versionumero.
- `main.js`: sovelluksen kulku ja testikenttä.
- `engine/`: moottori (kamera, tunnistus, kalibrointi, liikkeet, hahmo, simulaattori, Mittarit).
- `games/`: minipelit, tulevat myöhemmissä vaiheissa.
- `assets/naksu.glb`: ainoa hahmo (Naksu), 21 luun luuranko, tehty skriptillä `tyokalut/naksu_malli.py`. Katso MAARITTELY.md "Hahmo".
- `tyokalut/`: Blender-skripti, jolla hahmo tehdään (Blender 5.3 asennettu, ajetaan taustalla `blender.exe -b --factory-startup --python ...`). Ei osa peliä.
- `tyyli/`: tyyliesittely (logo, värit, käyttöliittymä, tehosteet), ei osa peliä. Käytetään mallina vaiheessa 2.

**Tilanne 28.11.2026 (iltapäivä):** Vaihe 2 versiossa 0.3.0. Kaikki neljä minipeliä (Juoksija, Hedelmäsamurai, Seinä tulee, Maalivahti) toimivat simulaattorissa koko kierroksen läpi. Pelien, äänten, valikoiden ja maailman säätöarvot ovat config.js:ssä (CONFIG.juoksija, .hedelma, .seina, .maalivahti, .ymparisto, .aanet, .kayttoliittyma). Seuraavaksi Sami testaa iPhonella (erityisesti Seinä tulee -asennot, joita ei voi testata simulaattorissa). Testaa headless-selaimella vain yksi selain kerrallaan: viisi rinnakkaista jumitti koneen.
- `engine/scene3d.js` on 3D-näkymä, `engine/avatar.js` on 3D-hahmo, ja `main.js` piirtää 3D:n päälle ohjeet, mittarit ja tehosteet 2D-kerroksena.
- three.js 0.170.0 ladataan import mapilla (index.html).
- Testaus tällä koneella: `python -m http.server`, sitten headless Edge (`msedge --headless=new --remote-debugging-port`) ja `?sim=1`.

**Rajapinta peleille:** pelit lukevat vain `motion.state`-tilaa ja `motion.takeEvents()`-tapahtumia. Raakapisteisiin ei kosketa. Liikkeiden raja-arvot suhteutetaan hartialeveyteen (S).

Testaus ilman kameraa: `?sim=1` (näppäimistöllä ohjattava testipelaaja).

## Työtapa

- **Vaihe kerrallaan.** Tee vain pyydetty vaihe tai tehtävä, pysähdy sen jälkeen ja odota lupaa jatkaa. Älä aloita uutta vaihetta oma-aloitteisesti. Vaiheet on lueteltu MAARITTELY.md:n osiossa "Toteutusvaiheet".
- **Sami ei ole kehittäjä.** Selitä jokainen tekninen päätös ja sen syy lyhyesti suomeksi selkokielellä. Ole silti tiivis äläkä toista perusasioita joka kerta.
- **Kaikki säätöarvot kuuluvat `config.js`:ään** kommentoituina: raja-arvot, ajat, nopeudet, kameran sijoittelu ja värit. Muualla koodissa ei saa olla "taikalukuja", joita joutuisi säätämään.
- **Nosta `CONFIG.versio`**, kun muutat pelin koodia. Versio näkyy aloitusruudussa, joten siitä näkee, onko puhelimessa uusin versio.
- **GitHubiin vain luvalla.** Tee muutokset paikallisesti ja kysy ennen kuin viet ne GitHubiin (Pages päivittyy siitä).
- **Kirjoita vain muuttuneet tiedostot**, älä koko projektia uudelleen.
- **Kiinnitä ulkoiset kirjastot tarkkaan versioon.**
- **Kerro, jos jokin osoittautuu liian monimutkaiseksi**, ja ehdota yksinkertaisempaa ratkaisua.
- **Windows-tiedostotoimiin** anna sekä graafinen että PowerShell-ohje.
- **Laatutavoite**: kaupallisen pelin taso (ei AAA), selkeä ja siisti. Vain tarpeelliset elementit, mutta ne hyvin tehtyinä.
