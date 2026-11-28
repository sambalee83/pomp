# Pomp! – koirahahmo (Blender-skripti)
#
# Lukee alkuperäisen mallin (koirahahmo_lahde.glb), korjaa sen peliä varten, lisää
# luurangon ja tallentaa pelin käyttämän tiedoston assets/koira.glb.
# Alkuperäinen tiedosto ei muutu.
#
# Ajo (PowerShell, projektikansiossa):
#   & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python tyokalut\koira_luuranko.py
#
# Mitä skripti tekee:
#   1. Siirtää hännän keskelle selkää pystympään asentoon (näkyy takaa hyvin).
#   2. Lisää takaraivoon laikut ja lippiksen säätöhihnan (peli kuvaa hahmoa takaa).
#   3. Pidentää kädet (KASI_PIDENNYS), jotta ylös nostettu käsi ylettyy pään yli.
#   4. Lisää käsiin ja jalkoihin taitekohtia, jotta ne taipuvat kyynärpäästä ja polvesta.
#   5. Värittää hanskat ja kengät: hahmon oikea = punainen, vasen = sininen.
#   6. Tekee yhteisen luurangon (yhteiset.py), yhdistää osat ja tallentaa GLB:n.
#
# Alkuperäisissä osien nimissä _O/_V on katsojan puolelta (_O = +X = hahmon vasen).
# Luiden nimet ovat hahmon omien puolien mukaan.

import bpy, bmesh, os, sys
from mathutils import Vector
import numpy as np

KANSIO = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KANSIO)
import yhteiset as Y

LAHDE = os.path.join(KANSIO, 'koirahahmo_lahde.glb')
KOHDE = os.path.join(KANSIO, '..', 'assets', 'koira.glb')

# --- Säädöt ---
KASI_PIDENNYS = 1.5      # olkapää–käsi-matka kerrotaan tällä (1.0 = ennallaan)
TAITE_VALI = 0.025       # taitekohtien väli raajoissa (m). Pienempi = pehmeämpi taive
LANTIO_Z = 0.60          # lantionivelen korkeus
POLVI_Z = 0.36
NILKKA_Z = 0.10
JALKA_X = 0.16           # jalkojen etäisyys keskeltä
HANTA_JUURI = Vector((0.0, 0.20, 0.60))   # hännän kiinnityskohta selässä
HANTA_SUUNTA = Vector((0.40, 0.75, 0.55)) # mihin häntä osoittaa (ylös-taakse, hieman sivulle)
HANTA_PITUUS = 0.80      # hännän pituuskerroin (1.0 = alkuperäinen)


def maailma(o):
    return [o.matrix_world @ v.co for v in o.data.vertices]


def keskipiste(o):
    vs = maailma(o)
    return sum(vs, Vector()) / len(vs)


def paa_akseli(o):
    """Kappaleen pisin suunta ja sen kaksi päätä (pääkomponenttianalyysi)."""
    p = np.array([tuple(v) for v in maailma(o)])
    c = p.mean(axis=0)
    w, v = np.linalg.eigh(np.cov((p - c).T))
    d = v[:, np.argmax(w)]
    t = (p - c) @ d
    return Vector(c + d * t.min()), Vector(c + d * t.max())


def pallo(nimi, keskus, sade, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=keskus)
    o = bpy.context.active_object
    o.name = nimi
    o.scale = sade
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    Y.sileaksi(o, 180)
    return o


def laatikko(nimi, keskus, koko, mat):
    bpy.ops.mesh.primitive_cube_add(location=keskus)
    o = bpy.context.active_object
    o.name = nimi
    o.scale = Vector(koko) / 2
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    return o


# --- Tuonti ja muunnosten kiinnitys ---
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=LAHDE)
O = {o.name: o for o in bpy.context.scene.objects}
osat = [o for o in O.values() if o.type == 'MESH']

bpy.ops.object.select_all(action='DESELECT')
for o in osat:
    o.select_set(True)
bpy.context.view_layer.objects.active = osat[0]
bpy.ops.object.make_single_user(object=True, obdata=True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.data.objects.remove(O['Hahmo'])
del O['Hahmo']

# Samannimiset kaksoismateriaalit (esim. Turkki ja Turkki.001) yhdeksi
for o in osat:
    for i, m in enumerate(o.data.materials):
        perus = m.name.split('.')[0]
        if perus != m.name and perus in bpy.data.materials:
            o.data.materials[i] = bpy.data.materials[perus]
M = bpy.data.materials

# --- 1. Häntä keskelle selkää ---
a, b = paa_akseli(O['Hanta'])
if a.length > b.length:
    a, b = b, a
kierto = (b - a).normalized().rotation_difference(HANTA_SUUNTA.normalized())
for n in ('Hanta', 'Hanta_laikku'):
    for v in O[n].data.vertices:
        r = v.co - a
        pit = r.dot((b - a).normalized())
        r += (b - a).normalized() * pit * (HANTA_PITUUS - 1)
        v.co = HANTA_JUURI + kierto @ r

# --- 2. Takaraivo: laikut ja lippiksen hihna ---
osat += [
    pallo('Takalaikku_iso', (-0.10, 0.25, 1.52), (0.16, 0.035, 0.20), M['Laikku']),
    pallo('Takalaikku_pieni', (0.16, 0.25, 1.76), (0.05, 0.03, 0.06), M['Laikku']),
    laatikko('Lippis_hihna', (0.0, 0.305, 1.895), (0.20, 0.025, 0.05), M['Lippa']),
    laatikko('Lippis_solki', (0.0, 0.32, 1.895), (0.05, 0.012, 0.035), M['Valkoinen']),
]
O.update({o.name: o for o in osat})

PUOLET = [('_O', +1, '_V'), ('_V', -1, '_O')]  # (alkuperäinen pääte, X:n merkki, luun pääte)

# --- 3. Kädet: pituus ja nivelpisteet ---
nivelet = {}
for pa, s, lp in PUOLET:
    hiha, kasi, varsi = O['Hiha' + pa], O['Kasi' + pa], O['Kasivarsi' + pa]
    hk, kk = keskipiste(hiha), keskipiste(kasi)
    d = (kk - hk).normalized()                 # käsivarren suunta lepoasennossa
    olka = hk - d * 0.06                       # olkanivel hihan sisällä
    lisa = (kk - olka).length * (KASI_PIDENNYS - 1)

    ts = [(v.co - olka).dot(d) for v in varsi.data.vertices]
    t0, t1 = min(ts), max(ts)
    k = (t1 - t0 + lisa) / (t1 - t0)
    for v, t in zip(varsi.data.vertices, ts):
        v.co += d * ((t - t0) * (k - 1))
    tavarat = [kasi] + ([O[n] for n in O if n.startswith('Helmi_')] + [O['Paperi']] if s > 0 else [])
    for o in tavarat:
        for v in o.data.vertices:
            v.co += d * lisa

    kk = kk + d * lisa
    r = 0.08                                   # käden pallon säde
    ranne = kk - d * r
    kyynar = olka + (ranne - olka) * 0.5
    nivelet['Olkavarsi' + lp] = (olka, kyynar)
    nivelet['Kyynarvarsi' + lp] = (kyynar, ranne)
    nivelet['Kasi' + lp] = (ranne, kk + d * r)

    x = s * JALKA_X
    nivelet['Reisi' + lp] = (Vector((x, 0, LANTIO_Z)), Vector((x, 0, POLVI_Z)))
    nivelet['Saari' + lp] = (Vector((x, 0, POLVI_Z)), Vector((x, 0, NILKKA_Z)))
    nivelet['Jalkatera' + lp] = (Vector((x, 0, NILKKA_Z)), Vector((x, -0.18, 0.04)))

    a, b = paa_akseli(O['Korva' + pa])         # korvan juuri on pään puoleinen pää
    if abs(a.x) > abs(b.x):
        a, b = b, a
    nivelet['Korva' + lp] = (a, b)

nivelet['Juuri'] = (Vector((0, 0, 0)), Vector((0, 0, 0.2)))
nivelet['Lantio'] = (Vector((0, 0, LANTIO_Z)), Vector((0, 0, 0.80)))
nivelet['Selka'] = (Vector((0, 0, 0.80)), Vector((0, 0, 0.98)))
nivelet['Rinta'] = (Vector((0, 0, 0.98)), Vector((0, 0, 1.16)))
nivelet['Kaula'] = (Vector((0, 0, 1.16)), Vector((0, 0, 1.24)))
nivelet['Paa'] = (Vector((0, 0, 1.24)), Vector((0, 0, 2.0)))
a, b = paa_akseli(O['Hanta'])
if (a - HANTA_JUURI).length > (b - HANTA_JUURI).length:
    a, b = b, a
nivelet['Hanta'] = (a, b)


# --- 4. Taitekohdat raajoihin ---
def leikkaa(o, alku, suunta):
    """Lisää renkaita kappaleeseen suunnan mukaan TAITE_VALI:n välein."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    ts = [(v.co - alku).dot(suunta) for v in bm.verts]
    t = min(ts) + TAITE_VALI
    while t < max(ts) - TAITE_VALI * 0.5:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                               plane_co=alku + suunta * t, plane_no=suunta)
        t += TAITE_VALI
    bm.to_mesh(o.data)
    bm.free()
    Y.sileaksi(o)


for pa, s, lp in PUOLET:
    alku, loppu = nivelet['Olkavarsi' + lp][0], nivelet['Kyynarvarsi' + lp][1]
    leikkaa(O['Kasivarsi' + pa], alku, (loppu - alku).normalized())
    leikkaa(O['Lahje' + pa], Vector((0, 0, LANTIO_Z)), Vector((0, 0, -1)))

# --- 5. Hanskat ja kengät ---
MAT_OIKEA = Y.materiaali('Oikea', Y.VARI_OIKEA, 0.55)
MAT_VASEN = Y.materiaali('Vasen', Y.VARI_VASEN, 0.55)
for pa, s, lp in PUOLET:
    for n in ('Kasi' + pa, 'Jalkatera' + pa):
        O[n].data.materials.clear()
        O[n].data.materials.append(MAT_OIKEA if lp == '_O' else MAT_VASEN)
for m in bpy.data.materials:
    m.use_backface_culling = True   # vain etupinnat piirretään -> kevyempi

# --- 6. Luuranko ja osien kiinnitys ---
arm = Y.tee_luuranko(nivelet)

JAYKAT = {'Hanta': 'Hanta', 'Hanta_laikku': 'Hanta',
          'Paita_0': 'Lantio', 'Paita_1': 'Lantio', 'Paita_2': 'Selka', 'Paita_3': 'Selka',
          'Paita_4': 'Rinta', 'Paita_5': 'Rinta', 'Paita_olkapaat': 'Rinta'}
for n in O:
    if n.startswith(('Paa', 'Hymy', 'Nena', 'Silma', 'Pupilli', 'Tukka', 'Laikku_', 'Lippis', 'Takalaikku')):
        JAYKAT[n] = 'Paa'
    if n.startswith('Helmi_') or n == 'Paperi':
        JAYKAT[n] = 'Kasi_V'            # rannekoru ja paperi ovat hahmon vasemmassa kädessä
for pa, s, lp in PUOLET:
    JAYKAT.update({'Hiha' + pa: 'Olkavarsi' + lp, 'Hiharaita' + pa: 'Olkavarsi' + lp,
                   'Kasi' + pa: 'Kasi' + lp, 'Jalkatera' + pa: 'Jalkatera' + lp,
                   'Korva' + pa: 'Korva' + lp})
for n, luu in JAYKAT.items():
    Y.jaykka(O[n], luu)
for pa, s, lp in PUOLET:
    Y.taive(O['Kasivarsi' + pa], 'Olkavarsi' + lp, 'Kyynarvarsi' + lp, *nivelet['Olkavarsi' + lp])
    Y.taive(O['Lahje' + pa], 'Reisi' + lp, 'Saari' + lp, *nivelet['Reisi' + lp])

# --- 7. Yhdistäminen ja tallennus ---
Y.yhdista_ja_vie(osat, arm, 'Koira', KOHDE)
