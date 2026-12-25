# Lähteet ja lisenssit

Kaikki, mitä peli käyttää mutta mitä ei ole tehty itse. Tiedostot ovat kansiossa `vendor/`, eikä mitään ladata muualta pelin aikana.

| Mikä | Versio | Mistä | Lisenssi | Muutokset |
| --- | --- | --- | --- | --- |
| MediaPipe Tasks Vision | 0.10.14 | npm: `@mediapipe/tasks-vision` | Apache 2.0 | `vision_bundle.cjs` nimetty `.js`-päätteiseksi, viittaus lähdekarttaan poistettu |
| MediaPipe Tasks Vision | 1.3.0 (julkaistu 3.12.2026) | npm: `@mediapipe/tasks-vision` | Apache 2.0 | samat |
| Pose Landmarker lite | float16/1 | `storage.googleapis.com/mediapipe-models` | Apache 2.0 | ei |
| Pose Landmarker full | float16/1 | `storage.googleapis.com/mediapipe-models` | Apache 2.0 | ei |

Tarkistussummat (SHA-256): lite `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`, full `5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1`.

MediaPipe-versioita on kaksi vain vertailua varten. Hävinnyt poistetaan kohdan A jälkeen.

**Yksityisyys:** MediaPipe 1.3.0 lähettäisi käyttötilastoja Googlelle (osoite `odml.pa.googleapis.com`). `ydin/tunnistussaie.js` estää kaiken liikenteen oman sivuston ulkopuolelle.

Kuvake `assets/kuvake-*.png` on rajattu omasta konseptikuvasta (`suunnitelma/konsepti.png`).
