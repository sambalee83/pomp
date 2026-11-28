# Kehitystyökalu (ei osa peliä): tekee kuvageneraattorin PNG-kuvista pelin WebP-kuvat.
# - Poistaa kuvaan piirretyn "läpinäkyvyysruudukon" (harmaa shakkiruutu) reunoilta alkaen: esine säilyy,
#   vaikka siinä olisi harmaata (taustaksi tulkitaan vain reunaan yhteydessä oleva ruudukko).
# - Rajaa esineen, pienentää pelin tarvitsemaan kokoon ja tallentaa WebP:nä (läpinäkyvä tausta).
# Käyttö: python tyokalut/kuvat_valmiiksi.py <lähdekansio> <kohdekansio>
# Vaatii Pillow-kirjaston (python -m pip install --user pillow).
import os
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

# Tiedosto: (suurin leveys, suurin korkeus, poistetaanko tausta[, omat raja-arvot])
KOOT = {
    'kartta.png': (1600, 900, False),
    'taulu.png': (1100, 800, True),
    'otsikkotaulu.png': (900, 340, True),
    'nappi_oranssi.png': (640, 220, True),
    'nappi_ruskea.png': (640, 220, True),
    'nappi_pyorea.png': (200, 200, True),
    'kolikko.png': (160, 160, True),
    'pistekyltti.png': (560, 200, True),
    'sydan.png': (140, 140, True),
    'sydan_tyhja.png': (140, 140, True),
    'tahti.png': (220, 220, True, {'kyllaisyys': 60, 'savyero': 20}),  # ruudukossa kultainen hehku
    'tahti_tyhja.png': (220, 220, True),
    'ikoni_juoksija.png': (320, 320, True),
    'ikoni_hedelma.png': (320, 320, True),
    'ikoni_seina.png': (320, 320, True),
    'ikoni_maalivahti.png': (320, 320, True),
    'logo.png': (900, 420, True),
}
KYLLAISYYS = 18   # ruudukon pikseli on lähes harmaa: R, G ja B eroavat toisistaan enintään näin paljon
SAVYERO_OLETUS = 14  # ...ja sen kirkkaus on näin lähellä jotakin ruudukon sävyä
SILTA = 5         # px: ruutujen välinen välisävyinen raja hyväksytään taustaksi, jos ruudukko on näin lähellä
SAARI = 800       # px: esineen sisään jäänyt ruudukkoalue (esim. aukko) poistetaan, jos se on vähintään näin iso
HUIPPU = 0.015    # sävy lasketaan ruudukoksi, jos sitä on vähintään tämä osuus reunan harmaista (myös varjon tummentama ruudukko)
PALA = 0.01       # irralliset palat, jotka ovat alle tämän osuuden suurimmasta osasta, poistetaan (roskapisteet)
LAATU = 86        # WebP-laatu (0–100)


def harmaat(im, kyllaisyys):
    """Palauttaa (kirkkaus, harmaa-maski): harmaa = kylläisyys enintään annetun rajan."""
    r, g, b = im.convert('RGB').split()
    mx = ImageChops.lighter(ImageChops.lighter(r, g), b)
    mn = ImageChops.darker(ImageChops.darker(r, g), b)
    harmaa = ImageChops.difference(mx, mn).point(lambda v: 255 if v <= kyllaisyys else 0)
    return im.convert('L'), harmaa


def ruudukon_savyt(kirkkaus, harmaa):
    """Ruudukon sävyt reunojen harmaista pikseleistä: kirkkaushistogrammin huiput (myös reunojen tummennus)."""
    w, h = kirkkaus.size
    reuna = Image.new('L', (w, h), 0)
    ImageDraw.Draw(reuna).rectangle((0, 0, w - 1, h - 1), outline=255, width=max(4, min(w, h) // 40))
    hist = kirkkaus.histogram(mask=ImageChops.multiply(reuna, harmaa))
    tasoitettu = [sum(hist[max(0, i - 3):i + 4]) for i in range(256)]
    yht = sum(hist) or 1
    huiput = [i for i in range(256) if tasoitettu[i] >= HUIPPU * yht and tasoitettu[i] == max(tasoitettu[max(0, i - 8):i + 9])]
    return huiput[:8]


def vain_isot_osat(maski):
    """Säilyttää maskista vain isot yhtenäiset osat (esine ja sen isot palat, esim. mehupisarat)."""
    tyo = maski.point(lambda v: 255 if v >= 128 else 0)
    osat = []
    for _ in range(400):
        bbox = tyo.getbbox()
        if not bbox:
            break
        rivi = tyo.crop((bbox[0], bbox[1], bbox[2], bbox[1] + 1)).tobytes()
        x0 = bbox[0] + next(i for i, v in enumerate(rivi) if v == 255)
        ImageDraw.floodfill(tyo, (x0, bbox[1]), 100, thresh=0)
        osa = tyo.point(lambda v: 255 if v == 100 else 0)
        osat.append((osa.histogram()[255], osa))
        tyo.paste(0, mask=osa)
    if not osat:
        return maski
    suurin = max(a for a, _ in osat)
    tulos = Image.new('L', maski.size, 0)
    for ala, osa in osat:
        if ala >= PALA * suurin:
            tulos.paste(255, mask=osa)
    return tulos


def poista_tausta(im, omat=None):
    omat = omat or {}
    SAVYERO = omat.get('savyero', SAVYERO_OLETUS)
    im = im.convert('RGBA')
    w, h = im.size
    kirkkaus, harmaa = harmaat(im, omat.get('kyllaisyys', KYLLAISYYS))
    savyt = ruudukon_savyt(kirkkaus, harmaa)
    if not savyt:
        return im
    # 1. Ehdokkaat: harmaat pikselit, joiden kirkkaus on ruudukon sävy, sekä niiden vieressä olevat välisävyt
    lahella = kirkkaus.point(lambda v: 255 if any(abs(v - s) <= SAVYERO for s in savyt) else 0)
    valissa = kirkkaus.point(lambda v: 255 if min(savyt) - SAVYERO <= v <= max(savyt) + SAVYERO else 0)
    a = ImageChops.multiply(lahella, harmaa)
    silta = ImageChops.multiply(ImageChops.multiply(valissa, harmaa), a.filter(ImageFilter.MaxFilter(SILTA * 2 + 1)))
    ehd = ImageChops.lighter(a, silta)
    # 2. Reunaan yhteydessä olevat ehdokkaat ovat taustaa (täyttö reunoilta, arvo 128)
    epx = ehd.load()
    for x in range(0, w, 3):
        for y in (0, h - 1):
            if epx[x, y] == 255:
                ImageDraw.floodfill(ehd, (x, y), 128, thresh=0)
    for y in range(0, h, 3):
        for x in (0, w - 1):
            if epx[x, y] == 255:
                ImageDraw.floodfill(ehd, (x, y), 128, thresh=0)
    # 3. Esineen sisään jääneet isot ruudukkoalueet (molempia sävyjä) ovat myös taustaa; pienet ja tasaiset jäävät
    jaljella = ehd.point(lambda v: 255 if v == 255 else 0).filter(ImageFilter.MinFilter(3))
    for _ in range(200):
        bbox = jaljella.getbbox()
        if not bbox:
            break
        rivi = jaljella.crop((bbox[0], bbox[1], bbox[2], bbox[1] + 1)).tobytes()
        x0 = bbox[0] + next(i for i, v in enumerate(rivi) if v == 255)
        ImageDraw.floodfill(jaljella, (x0, bbox[1]), 200, thresh=0)
        osa = jaljella.point(lambda v: 255 if v == 200 else 0)
        hist = kirkkaus.histogram(mask=osa)
        ala = sum(hist)
        osuudet = sorted((sum(hist[max(0, s - SAVYERO):s + SAVYERO + 1]) / (ala or 1) for s in savyt), reverse=True)
        ruudukkoa = ala >= SAARI and len(osuudet) > 1 and osuudet[1] >= 0.2
        if ruudukkoa:
            ImageDraw.floodfill(ehd, (x0, bbox[1]), 128, thresh=0) if ehd.getpixel((x0, bbox[1])) == 255 else None
            ehd.paste(128, mask=osa.filter(ImageFilter.MaxFilter(3)))
        jaljella.paste(0, mask=osa)
    tausta = ehd.point(lambda v: 255 if v == 128 else 0)
    # 4. Reunan sekavärit pois: tausta laajenee 2 px. Pienet irtonaiset jäänteet pois. Pehmeä reuna.
    tausta = tausta.filter(ImageFilter.MaxFilter(5))
    esine = tausta.point(lambda v: 255 - v).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(7))
    esine = vain_isot_osat(esine)
    im.putalpha(esine.filter(ImageFilter.GaussianBlur(1.0)))
    return im


def kasittele(lahde, kohde, nimi, koko):
    mw, mh, poista = koko[:3]
    omat = koko[3] if len(koko) > 3 else None
    im = Image.open(os.path.join(lahde, nimi))
    if poista:
        im = poista_tausta(im, omat)
        bbox = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
        if bbox:
            v = 6
            im = im.crop((max(0, bbox[0] - v), max(0, bbox[1] - v), min(im.width, bbox[2] + v), min(im.height, bbox[3] + v)))
    else:
        im = im.convert('RGB')
    im.thumbnail((mw, mh), Image.LANCZOS)
    ulos = os.path.join(kohde, os.path.splitext(nimi)[0] + '.webp')
    im.save(ulos, 'WEBP', quality=LAATU, method=6)
    print(f'{nimi:22s} -> {os.path.basename(ulos):22s} {im.size[0]}x{im.size[1]}  {os.path.getsize(ulos) // 1024} kt')


def main():
    lahde, kohde = sys.argv[1], sys.argv[2]
    os.makedirs(kohde, exist_ok=True)
    for nimi, koko in KOOT.items():
        if os.path.exists(os.path.join(lahde, nimi)):
            kasittele(lahde, kohde, nimi, koko)
        else:
            print(f'{nimi:22s} puuttuu, ohitetaan')


if __name__ == '__main__':
    main()
