# Pomp! – ohje Claudelle

**Peliä rakennetaan uusiksi.** Lue ensin `POMP-UUSIKSI.md` (mitä tehdään ja miksi) ja `uusi/TILA.md` (missä mennään). Ne ovat projektin totuus. Vanha määrittely on kansiossa `vanha/`, eikä sitä enää noudateta.

## Lyhyesti

Liikuntapeli 5-vuotiaalle, joka ei lue. Lapsi ohjaa Pomppua koko keholla: iPhone 17 kuvaa takakameralla, kuva televisiossa johdolla. Neljä peliä: Kuplapaukku, Muottiseinä, Limaloikka, Koppari.

Onnistumisen mitta: lapsi ymmärtää pelin 10 sekunnissa, hahmo tottelee ja lapsi pyytää uudestaan.

## Kansiot

- `uusi/`: uusi peli. Kaikki uusi työ tehdään tänne. `uusi/asetukset.js` = kaikki säätöarvot selityksineen.
- `testit/`: automaattiset testit ja simulaattori. Aja: `node --test testit/*.test.mjs`
- `tallenteet/`: lapsen liikkeet pisteinä. **Ei koskaan GitHubiin** (repo on julkinen, kansio on `.gitignore`-tiedostossa).
- Juuren `index.html`, `main.js`, `config.js`, `engine/`, `games/`, `assets/`: vanha peli 0.8.x. Toimii rinnalla, kunnes uusi on valmis. Git-tunniste `vanha-0.8.0`.
- `suunnitelma/`: hyväksytty hahmo ja tyyli.

## Säännöt, joista ei jousteta

- Hanska on ruudulla siellä, missä lapsen käsi on. Pelilogiikka on kaksiulotteinen, eikä syvyysarvoa käytetä.
- Kaikki on peilikuvaa: lapsen oikea on ruudun oikealla.
- Viive mitataan ja hyvitetään. Kohteen paikka on aina ajan funktio `paikka(t)`.
- Epäselvä osuma on osuma. Ei elämiä eikä pistevähennyksiä.
- Lapsen ohjeissa ei tekstiä eikä sanoja oikea ja vasen.
- Ei käännösvaihetta eikä CDN:ää. Kirjastot kansiossa `uusi/vendor/`, versio ja lisenssi `uusi/LAHTEET.md`:ssä.
- Kameran kuvaa ei tallenneta eikä lähetetä.
- Testejä ei löysennetä läpimenon vuoksi. Mitatut luvut kirjataan sellaisina kuin ne ovat.

## Työtapa

- Etene itsenäisesti, mutta **pysähdy kohdissa A, B ja C** (`POMP-UUSIKSI.md`, luku 11).
- Päivitä `uusi/TILA.md` joka vaiheen lopussa. Tee commit jokaisesta toimivasta kokonaisuudesta.
- **GitHubiin vain Samin luvalla.** Pages julkaisee sen heti: https://sambalee83.github.io/pomp/
- Sami ei ole kehittäjä: suomeksi, lyhyesti ja selkokielellä. Windows-ohjeisiin graafinen ja PowerShell-tapa.
- Nosta `versio` tiedostossa `uusi/asetukset.js`, kun peli muuttuu (vanhassa pelissä `config.js`).
- Selaintesti vain yhdessä selaimessa kerrallaan (`tyokalut/selaintesti.mjs`). Viisi rinnakkaista jumitti koneen.
- Tätä Windows-läppäriä varten ei optimoida. Kohdelaite on iPhone 17.
