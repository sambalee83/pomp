# Kohta A: mittaukset iPhonella ja televisiolla

Aikaa kuluu noin 25 minuuttia, josta lapsi on mukana noin 5 minuuttia. Tee ensin omat mittauksesi, lapsi tulee mukaan viimeisenä.

Puhelimesta ei lähde mitään minnekään. Tallenteessa on vain nivelten paikat ja ajat, ei kuvaa.

## Valmistelu

1. Kytke puhelin televisioon johdolla ja laturi sovittimeen. Älä käytä AirPlayta, koska se lisää viivettä.
2. Laita televisioon **pelitila** päälle. Se poistaa kuvankäsittelyn, joka viivyttää kuvaa.
3. Laita puhelin telineeseen vaakaan television viereen, takakamera huoneeseen päin.
4. Avaa Safarissa **https://sambalee83.github.io/pomp/uusi/**
5. Paina Jaa-painiketta ja valitse **Lisää Koti-valikkoon**. Käynnistä peli kuvakkeesta ja salli kamera.

## Omat mittauksesi

| | Mitä | Miten |
| --- | --- | --- |
| Linssi | Valitse **Laajakulma**. | Jos nappia ei näy, kerro minulle, mikä nimi Linssi-kohdassa lukee. |
| 1 | **Nopeustesti** | Seiso 2–3 metrin päässä paikallasi, koko keho näkyvissä. Kestää noin minuutin. |
| 2 | **Pallot** | Vilkuta ja heiluta sitten käsiäsi noin puoli minuuttia. Tuntuvatko keltaiset pallot omilta käsiltäsi, vai tulevatko ne perässä? |
| 3 | **Rytmitesti** | Lyö kädet yhteen rinnan edessä juuri, kun rengas sulkeutuu. Sitten sama pelkän äänen tahtiin. |
| 4 | **Leikki → Aikuinen** | Tee, mitä ruutu ja puhe pyytävät. Noin 3 minuuttia. |
| | Vaihda linssiksi **Tavallinen** | Tee uudestaan kohdat 1, 3 ja 4. |

## Lapsen leikki

Valitse se linssi, jolla koko lapsi näkyi paremmin. Paina **Leikki → Lapsi** ja siirry pois kuvasta. Älä neuvo, ellei lapsi pysähdy kokonaan. Kömpelöt ja väärät liikkeet ovat juuri sitä, mitä tarvitsen.

## Tulokset tietokoneelle

Paina **Vie** ja lähetä tiedosto itsellesi, esimerkiksi iCloud Driveen tai sähköpostilla. Siirrä se kansioon `Työpöytä\pomp\tallenteet`.

**Hiirellä:** avaa Resurssienhallinnassa Ladatut tiedostot, leikkaa `pomp-tallenne-….json` ja liitä se `tallenteet`-kansioon.

**PowerShellillä:**

```powershell
Move-Item "$HOME\Downloads\pomp-tallenne-*.json" "$HOME\Desktop\pomp\tallenteet\"
```

Kansio ei mene GitHubiin.

## Kerro minulle

1. Tuntuivatko pallot omilta käsiltä vai tulivatko ne perässä?
2. Näkyikö lapsi kokonaan, ja kummalla linssillä?
3. Tuliko jokin virhe tai jäikö jokin jumiin?
