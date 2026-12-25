# Missä mennään

Päivitetty 25.12.2026. Ohje: `POMP-UUSIKSI.md`. Työ jatkuu tämän tiedoston varassa.

## Nyt

**Vaihe 1 (putki) on rakennettu. Seuraavaksi pysähdys A:** Sami mittaa iPhonella ja televisiolla. Vienti GitHubiin odottaa Samin lupaa.

## Tehty

- **Vaihe 0:** git-tunniste `vanha-0.8.0`, uusi `CLAUDE.md`, vanha määrittely kansiossa `vanha/`, `tallenteet/` pois GitHubista.
- **Vaihe 1:** `uusi/`: kamera ja linssin valinta, tunnistus omassa säikeessä ja pelaajan rajaus, liikelogiikka, huomaamaton kalibrointi, viiveen mittaus ja hyvitys, tallennin. `testit/`: likainen simulaattori, tallenteiden arviointi, botit.
- Vanha peli: jouluteema Naksulle (0.8.1), kytkin asetuksissa. Tammikuussa pois: `config.js` → `asetukset.joulu: false`.

## Mitatut luvut

**Vain simulaattorilla. Portteja ei ole läpäisty ennen oikeita tallenteita.** Viive on logiikan oma viive: ei sisällä kameraa, tunnistusta eikä televisiota. Hypyn viive lasketaan siitä, kun keho ylittää seisomakorkeuden, ei polvien jouston alusta.

| | Tulos | Vaatimus |
| --- | --- | --- |
| Hypyt, lapsi 8–18 cm | 30/30, viive 19–30 ms | 95 %, 100 ms |
| Kyykyt, 10–24 cm | 24/24, viive 68–95 ms | 95 %, 130 ms |
| Vääriä tapahtumia | 0/min | enintään 1/min |
| Levottomat aloitukset | 20/20, 1,2 s | alle 4 s |
| Vanha logiikka, sama aineisto | hyppy 67 ms ja kyykky 234 ms hitaampi, kyykyistä 22/24 | |

iPhonella ei ole mitattu vielä mitään.

**Selaintesti (tämän koneen Edge, ei iPhone):** mittaussivun kaikki viisi kohtaa ajettu läpi. Rytmitesti antoi 251 ms, kun simuloitu viive oli noin 270 ms. Pelaajan rajaus siirtää pisteitä yleensä 0–7 px 1280 pikselin kuvassa, kerran ranne 21 px (MediaPipe 1.3.0). Läppärin nopeudet eivät kerro iPhonesta mitään.

## Päätökset

- **MediaPipe:** 0.10.14 oletuksena, vertailussa 1.3.0. Versio 1.4.0 ei ollut vielä kahta viikkoa vanha. Valinta tehdään iPhonen nopeustestillä.
- **MediaPipe 1.3.0 lähettäisi käyttötilastoja Googlelle.** Säie estää kaiken liikenteen oman sivuston ulkopuolelle. Testattu: yritys estyi.
- **Aika t on kuvan ottohetki**, ja L mitataan samassa kellossa. Näin tunnistuksen keston vaihtelu ei sotke osumia.
- **Hypyn ponnistus voi näkyä hetken kyykkynä.** Arviointi laskee sen erikseen (ponnistuskyykyt). Pelit pyytävät yhtä liikettä kerrallaan, joten se ei haittaa.
- **Kohteet eivät saa syntyä lepäävän käden päälle**, muuten paikallaan seisovakin osuu.
- Kädet rajataan ruudulla 16:9-alueen sisään.
- **Säie antaa MediaPipelle aina oman kankaan** (2.0.0-a2). Muuten aloitus kaatui iPhonella virheeseen "Can't find variable: document", koska MediaPipe päättelee selaimen nimestä. Toistettu iPhone-Chromen tunnisteella, testi `testit/saie.test.mjs`. Korjausta ei ole vielä kokeiltu iPhonella.

## Avoinna

- Pelaajan valinta usean ihmisen joukosta: nyt tunnistus ottaa selvimmän ihmisen, ei vilkuttajaa. Tehtävä ennen porttia B.
- iPhonen jakovalikko (Vie), laajakulmalinssi, puhe ja Koti-valikon kuvake on kokeiltu vasta koodina. Ne voi varmistaa vain iPhonella.
- Service worker (peli ilman verkkoa) ja kirjasin Titan One: vaiheissa 3 ja 5.
- Hävinnyt MediaPipe-versio poistetaan kohdan A jälkeen.

## Seuraava askel

1. Samin lupa viedä korjaus 2.0.0-a2 GitHubiin, sitten mittaukset ohjeen `uusi/KOHTA-A.md` mukaan.
2. Tallennetiedosto kansioon `tallenteet/`, sitten `node testit/arvio.mjs` ja vaihe 2.

## Komennot

- Testit: `node --test testit/*.test.mjs`
- Tallenteiden arviointi: `node testit/arvio.mjs`
- Kokeilu ilman kameraa: `python -m http.server 8123`, sitten `http://localhost:8123/uusi/?sim=1` (`&pika=10` nopeuttaa leikin)
