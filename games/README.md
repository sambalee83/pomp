# Pomp! – pelien ja käyttöliittymän rajapinta

Lue ensin `../MAARITTELY.md` (pelien säännöt, oikea/vasen, elämät). Tämä tiedosto kertoo, miten osat puhuvat toisilleen.

## Kulku

`main.js`: aloitus → kalibrointi → **valikko** (`ui.valikko`) → **kierros** (`engine/round.js`) → yhteenveto → valikko.
Testaus ilman kameraa: `?sim=1`. Suoraan peliin: `?sim=1&peli=<id>` (ohittaa valikon). Vanha testikenttä: `?testi=1`.

## Peli (games/<id>.js)

```js
export default class Hedelma {
  static id = 'hedelma';            // sama kuin tiedoston nimi
  static nimi = 'Hedelmäsamurai';
  static kuvake = '🍉';             // valikon kuvake (emoji tai lyhyt SVG-merkkijono)
  static kamera = 'takaa';          // 'takaa' (oletus) tai 'edesta' (peilikuva, Hedelmäsamurai). Peli asettaa varsinaisen kameran itse: world.setCamera({ tila, ... })
  constructor(ctx) {}               // rakenna maailma ja objektit ctx.scene:en (EI vielä liikettä)
  start() {}                        // laskuri loppui, peli alkaa
  update(dt, aika) {}               // joka ruutu pelin aikana (ei tauolla). aika = s kierroksen alusta
  onEvent(e) {}                     // liiketapahtumat: jump, land, squat, squatEnd, lane, step, lost, found
  dispose() {}                      // poista KAIKKI omat objektit, vapauta geometriat/materiaalit
}
```

Pelin säätöarvot ovat `config.js`:ssä pelin omalla avaimella (esim. `CONFIG.hedelma`), kommentoituina suomeksi.
Peli lukee ne riviltä `export const ASETUKSET = CONFIG.<id>;`. Ei muita "taikalukuja" koodiin.

## ctx (pelin käytössä)

| Kenttä | Mitä |
| --- | --- |
| `ctx.THREE` | three.js 0.170.0 |
| `ctx.scene` | THREE.Group, johon pelin objektit lisätään. Edestä kuvattaessa ryhmä on peilattu (scale.x = −1): muunna `avatar.hand()` yms. maailman pisteet ryhmän omiksi `ctx.scene.worldToLocal(v)` |
| `ctx.world` | `Scene3D`: `camera`, `project(vec3, w, h)`, `setCamera({taakse, korkeus, alas, kuvakulma, tila})`, `path` (testipolku, piilota tarvittaessa: `world.path.visible = false`), `setSky(ylä, horisontti)` |
| `ctx.avatar` | nalle: `root` (Group, `position.x` = sivuttaispaikka), `hand('left'\|'right')` → Vector3 maailmassa, `foot('left'\|'right')`, `headTop`, `feet`, `x`, `korkeus` |
| `ctx.motion.state` | `present, lane (-1/0/1), laneOffset, hipOffset, jump.active, squat.active, run.{active,speed 0–1}, legs.{left,right}.lift (S, jalan nousu), hands.{left,right}.{visible,x,y,speed,slashing,raised}` (x,y = kehoyksiköt S, y alaspäin) |
| `ctx.round` | `osuma(pisteet, {paikka, puoli})`, `huti()`, `virhe({paikka})`, `vaikeus` (0→1 kierroksen aikana), `aika`, `kesto` |
| `ctx.audio` | `soita(nimi)`, `puhu(teksti)` |
| `ctx.ui` | `popup(teksti, x, y, savy)` (ruudun pikselit), muuten kierroksen runko hoitaa |
| `ctx.asetukset` | `{ kierroksenPituus, vaikeus: 'helppo'\|'normaali'\|'vaikea', automaattiJuoksu, aanet, puhe }` |
| `ctx.cfg` | koko `CONFIG` (värit: `cfg.varit.oikea/vasen/keltainen`) |

**Koordinaatit:** metrit. Lattia y = 0. Nalle seisoo origossa (x = avatar.x), katsoo **−Z**-suuntaan, kamera on takana +Z:ssa.
Nallen oikea = +X = ruudun oikea. Nalle on 1,6 m korkea, kädet ylettyvät ~2,1 m korkeudelle ja ~0,9 m sivulle.
Kaistat: x = −0.9, 0, +0.9 (`cfg.maailma.kaistaLeveys`).

**Osumat:** käytä `avatar.hand()` / `avatar.foot()` -pisteitä (nallen kädet maailmassa), ei raakapisteitä.
Oikean käden osumassa `puoli: 'oikea'`, vasemman `'vasen'` (lasketaan oikea–vasen-tilastoon).

## Äänet (`engine/audio.js`)

`soita(nimi)`: `osuma, viuh, napsu, combo, virhe, laskuri, go, voitto, ennatys, valinta, hover, hyppy, kyykky, pomppu, torjunta, maali, seina`.
`puhu(teksti)`: suomenkielinen puhe (esim. "Oikea käsi!"). Molemmat hiljaa, jos asetus pois.

## Käyttöliittymä (`engine/ui.js`, DOM)

`valikko(pelit, onValinta)`, `vihje(teksti, savy, edistys)` (kalibrointi), `hud(tiedot)`, `laskuri(teksti)`, `comboNousi(k)`,
`elamaMeni(jaljella)`, `jatko(onJatka, onLopeta)`, `tauko(paalla)`, `yhteenveto(tulos, onUudelleen, onValikko)`,
`popup(teksti, x, y, savy)`, `piilotaKierros()`, `piilotaKaikki()`, `update(dt, kadet)` (eleohjaus: kädet = `[{puoli, x, y, nakyy}]` ruudun pikseleinä).

## Ulkoasu

Referenssi: rehevä fantasiametsä, kivitaulut, oranssit puiset painikkeet, pehmeät pilvet, kenttäkartta numeroiduin kivin.
Sovitus nalleen: **käsityö- ja lelulaatikkotunnelma** – tikatut reunat (katkoviivaommel), puiset napit (4 reikää) kerättävinä
"kolikkoina", vakosametin lämpimät ruskeat, vaalea kivi/kangas paneeleissa. Oikea = punainen `#FF4057`, vasen = sininen `#2D8CFF`
aina. Fontti: Fredoka (jo ladattu) + otsikoihin pyöreä paksu fontti Google Fontsista. Iso ja selkeä: TV 3 m päästä, lapsi 6–8 v.

**Suorituskyky (iPhone 17, 60 fps):** koko näkymä alle ~60 000 kolmiota ja ~60 piirtokutsua. Käytä `InstancedMesh`iä toistuviin
(puut, kivet, napit), jaa geometriat ja materiaalit, ei reaaliaikaisia varjoja kuin nallella. Tekstuurit koodilla (canvas), ei latauksia.
