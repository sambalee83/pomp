# Pomp! – kuvaprompit kuvageneraattorille

Kehitystyökalu, ei osa peliä. Näillä teet pelin käyttöliittymän kuvat samaan tyyliin kuin esimerkkikuva `UIpeli.webp`.

## Näin teet

1. Avaa **ChatGPT** (se osaa tehdä läpinäkyvän taustan). Käytä kaikkiin kuviin **samaa keskustelua**, jolloin tyyli pysyy samana.
2. Liitä keskustelun alussa kuva **`UIpeli.webp`** (Lataukset-kansiossa) ja kirjoita ensin alla oleva **Tyylin pohja** -teksti.
3. Pyydä sitten kuvat yksi kerrallaan kopioimalla kunkin kuvan prompti. Nallekuvakkeeseen liitä myös `tyokalut/nappinalle_kuva.jpg`.
4. Tallenna jokainen kuva **PNG-muodossa** kansioon `assets\ui\raaka\` taulukon tiedostonimellä.
   - Graafisesti: avaa kuva ChatGPT:ssä → lataa → siirrä Lataukset-kansiosta Resurssienhallinnassa kansioon `Työpöytä\pomp\assets\ui\raaka` ja nimeä uudelleen (F2).
   - PowerShell (esimerkki): `Move-Item "$HOME\Downloads\ChatGPT Image*.png" "$HOME\Desktop\pomp\assets\ui\raaka\kolikko.png"`
5. Jos taustasta ei tule läpinäkyvä, ei haittaa: kunhan tausta on **yksivärinen**, poistan sen itse.
6. Kuvissa **ei saa olla tekstiä** (paitsi logossa). Tekstit lisätään koodilla suomeksi, jotta napit toimivat kaikilla teksteillä.

Kun kuvat ovat kansiossa, kerro minulle. Tarkistan ne, leikkaan, pakkaan WebP-muotoon ja vaihdan peliin.

## Tyylin pohja (kirjoita ensin)

```
I'm making UI art for a children's motion game (ages 6–8) called "Pomp!". The hero is a hand-stitched brown corduroy teddy bear with button details, in a lush, sunny fantasy forest. Match the style of the attached reference image exactly: stylized 3D-rendered mobile game UI, soft painterly lighting from the top left, smooth pale grey-green stone with a little moss, glossy carved orange wood, chunky rounded shapes, soft ambient occlusion, warm friendly colours. The game's fonts are Patua One (chunky rounded slab serif, for headings and the logo) and Nunito (rounded sans, for body text), so shapes and any lettering should harmonise with them. For every asset I ask next: one isolated object, centred, front view, transparent background, PNG, no text, no letters, no numbers, no drop shadow outside the object. Reply only with the image.
```

## Kuvat

Tärkeimmät ensin. Jos aika loppuu, rivit 1–8 riittävät valikoihin.

| # | Tiedosto | Prompti |
| --- | --- | --- |
| 1 | `kartta.png` | `Wide 16:9 landscape illustration, NOT transparent: top-down aerial view of a lush green fantasy forest island with turquoise lakes and rivers, soft white clouds around the edges, small round trees, a winding pale stone path from the lower left to the upper right with four wide flat empty clearings evenly spaced along it (for level buttons). No characters, no buildings, no text.` |
| 2 | `taulu.png` | `A wide empty stone tablet panel, landscape 3:2, flat face towards the viewer, softly rounded and slightly chipped edges, pale grey-green stone, a few small moss patches only on the corners, the centre completely plain and smooth for text.` |
| 3 | `otsikkotaulu.png` | `A chunky stone title sign, landscape 3:1, flat face towards the viewer, thick rounded edges, a little moss and two small green leaves on the top corners, plain smooth centre for a game logo.` |
| 4 | `nappi_oranssi.png` | `A wide pill-shaped game button, 3:1, made of glossy carved orange wood with a lighter top bevel and darker bottom edge, front view. Keep the middle section perfectly uniform and plain so the button can be stretched horizontally.` |
| 5 | `nappi_ruskea.png` | `The same pill-shaped button as before, 3:1, but in light sandy tan wood (a secondary button). Same shape, lighting and bevel. Plain uniform middle section.` |
| 6 | `nappi_pyorea.png` | `A round chunky game button made of pale grey-green stone with a soft bevel, front view, plain empty face (an icon will be placed on it).` |
| 7 | `kolikko.png` | `A single round wooden sewing button used as a game coin: golden-orange varnished wood, four holes in the middle, a raised rim, glossy highlight, slightly tilted towards the viewer.` |
| 8 | `pistekyltti.png` | `A wide pill-shaped score plate, 3:1, dark brown wood with a white dashed stitched line running around the edge like sewn fabric, plain empty middle.` |
| 9 | `sydan.png` | `A glossy candy-red heart icon for lives, chunky and rounded, white glossy highlight on the upper left, thin dark red outline.` |
| 10 | `sydan_tyhja.png` | `The same heart icon, but empty / lost: dull grey-brown, matte, no highlight.` |
| 11 | `tahti.png` | `A chunky golden star icon with rounded points, glossy highlight, thin dark gold outline.` |
| 12 | `tahti_tyhja.png` | `The same star icon, but empty: pale grey stone colour, matte.` |
| 13 | `ikoni_juoksija.png` | `Game level icon: the teddy bear from the attached photo running happily forward, mid-stride, full body, 3/4 view.` (liitä `nappinalle_kuva.jpg`) |
| 14 | `ikoni_hedelma.png` | `Game level icon: a juicy watermelon slice cut in mid-air with a few juice droplets flying.` |
| 15 | `ikoni_seina.png` | `Game level icon: a small wall made of colourful stitched fabric patches (red, blue, yellow, green) with a teddy-bear-shaped hole in the middle.` |
| 16 | `ikoni_maalivahti.png` | `Game level icon: a chunky goalkeeper glove catching a white football with dark purple patches.` |
| 17 | `logo.png` | `Game logo with the word "Pomp!" in big chunky rounded bold letters in the style of the Patua One font, warm orange with a cream outline and a thick dark brown 3D side, playful and bouncy, small stitched-fabric texture on the letters.` |
| 18 | `ikoni_labyrintti.png` | `Game level icon: a small round hedge maze seen from above at an angle, bright green rounded bushes, sandy paths, a tiny golden treasure chest glowing in the centre.` |
| 19 | `ikoni_juoksija.png` (uusi, Naksu) | `Game level icon: the cute mint-green cartoon bear character from the attached image running happily forward, mid-stride, full body, 3/4 view. Orange shorts, small orange backpack, one red and one blue sneaker.` (liitä kuva Naksusta) |
| 20 | `ikoni_keilailu.png` | `Game level icon: a glossy blue bowling ball rolling into white bowling pins with red stripes, two pins tumbling, a few small sparkles.` |

Logossa kuvageneraattori kirjoittaa joskus sanan väärin. Jos niin käy, jätä logo pois, niin teen sen fontilla.
