# Pomp! – Naksu (Blender-skripti)
#
# Rakentaa Naksun (vihreä nallehahmo, alkuperäinen malli ChatGPT:n build_naksu.py:stä),
# lisää yhteisen luurangon (yhteiset.py) ja tallentaa pelin käyttämän tiedoston assets/naksu.glb.
#
# Ajo (PowerShell, projektikansiossa):
#   & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python tyokalut\naksu_malli.py
#
# Muutokset alkuperäiseen pelin vuoksi:
#   - luut pelin yhteisellä luurangolla (21 luuta, suomenkieliset nimet), luut osoittavat raajaa pitkin
#   - kengät: hahmon oikea = punainen, vasen = sininen
#   - kädet pidemmät, olkapäät leveämmät ja pää hieman pienempi: ylös nostettu käsi näkyy pään yli takaa
#   - olkapäissä pallonivel (ei saumaa), shortsien lahkeet seuraavat reisiä
#   - terävät värirajat (jokainen pinta saa yhden värin), selässä pieni reppu (näkyy takaa)
#   - yksi materiaali: värit tallennetaan malliin (COLOR_0), ei kuvatekstuureja -> kevyt piirtää
#
# Koordinaatit: X = sivu, -Y = hahmon edessä, Z = ylös, lattia z = 0. Hahmon oma oikea puoli on -X.
# Malli on noin 1,9 yksikköä korkea. Peli skaalaa sen config.js:n hahmo.korkeus-arvoon.

import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
import numpy as np

KANSIO = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KANSIO)
import yhteiset as Y

KOHDE = os.path.join(KANSIO, '..', 'assets', 'naksu.glb')

# --- Säädöt ---
PAA_SKAALA = 0.88             # pään koko alkuperäiseen verrattuna (pienempi = kädet ylettyvät paremmin yli)
OLKA_X, OLKA_Z = 0.20, 1.262  # olkanivelen paikka
OLKAVARSI, KYYNARVARSI = 0.33, 0.31   # käsivarren osien pituudet (m)
KASI_KULMA = 32               # astetta: kuinka kauas sivulle kädet osoittavat lepoasennossa (0 = suoraan alas)
REPPU = True                  # pieni reppu selässä (näkyy takaa kuvattuna)
SEG = 16                      # pyöreiden osien tarkkuus (enemmän = pyöreämpi, raskaampi)

VARIT = {
    'minttu': '#53C4AF', 'tummaminttu': '#296F67', 'norsunluu': '#FFE49B',
    'oranssi': '#F78B37', 'tummaoranssi': '#AE5729', 'valkoinen': '#FFF8E9',
    'muste': '#223138', 'lime': '#547442', 'nena': '#A95B38',
    '_O': Y.VARI_OIKEA, '_V': Y.VARI_VASEN,
}

LANTIO_Z, SELKA_Z, RINTA_Z, KAULA_Z, PAA_Z = 0.82, 1.00, 1.18, 1.36, 1.49
SHORTSI_Z, VYO_Z = 0.875, 0.90       # shortsit tämän alapuolella, vyötärönauha tähän asti

bpy.ops.wm.read_factory_settings(use_empty=True)
MAT = {k: Y.materiaali(k, v, 0.6) for k, v in VARIT.items()}

osat, J, TAIVE, KETJU = [], {}, [], []
nivelet = {}


def uusi(nimi, bm, mat):
    me = bpy.data.meshes.new(nimi)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nimi, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(MAT[mat])
    me.shade_smooth()
    return o


def ellipsoidi(nimi, k, r, mat, seg=SEG, ren=None, kallistus=0.0, suunta=None, litista=None):
    """Ellipsoidi keskipisteeseen k, säteet r (x, y, z).
    kallistus = kierto edestä katsottuna (rad), suunta = mihin ellipsoidin Z-akseli osoittaa.
    litista = (z) leikkaa pohjan tasaiseksi tällä korkeudella."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ren or max(6, seg // 2), radius=1.0)
    m = Matrix.Diagonal((*r, 1.0))
    if kallistus:
        m = Matrix.Rotation(-kallistus, 4, 'Y') @ m
    if suunta is not None:
        m = Vector((0, 0, 1)).rotation_difference(suunta.normalized()).to_matrix().to_4x4() @ m
    bmesh.ops.transform(bm, matrix=Matrix.Translation(k) @ m, verts=bm.verts)
    if litista is not None:
        for v in bm.verts:
            v.co.z = max(v.co.z, litista)
    o = uusi(nimi, bm, mat)
    osat.append(o)
    return o


def putki(nimi, a, b, ra, rb, mat, pyorea_a=True, pyorea_b=True, seg=SEG, vali=0.035):
    """Putki a:sta b:hen, päät pyöreät tai tasaiset. Monta rengasta, jotta taipuu nätisti."""
    d = b - a
    L = d.length
    d.normalize()
    e1 = Vector((0, -1, 0)) - d * (-d.y)
    if e1.length < 1e-4:
        e1 = Vector((1, 0, 0)) - d * d.x
    e1.normalize()
    e2 = d.cross(e1).normalized()
    prof = []
    if pyorea_a:
        prof += [(-ra * math.sin(math.radians(90 - i * 22.5)), ra * math.cos(math.radians(90 - i * 22.5)))
                 for i in range(1, 4)]
    n = max(2, round(L / vali))
    prof += [(L * i / n, ra + (rb - ra) * i / n) for i in range(n + 1)]
    if pyorea_b:
        prof += [(L + rb * math.sin(math.radians(i * 22.5)), rb * math.cos(math.radians(i * 22.5)))
                 for i in range(1, 4)]
    bm = bmesh.new()
    ren = [[bm.verts.new(a + d * s + (e1 * math.cos(2 * math.pi * j / seg) + e2 * math.sin(2 * math.pi * j / seg)) * r)
            for j in range(seg)] for s, r in prof]
    for i in range(len(ren) - 1):
        for j in range(seg):
            bm.faces.new((ren[i][j], ren[i][(j + 1) % seg], ren[i + 1][(j + 1) % seg], ren[i + 1][j]))
    ka = bm.verts.new(a - d * (ra if pyorea_a else 0))
    kb = bm.verts.new(b + d * (rb if pyorea_b else 0))
    for j in range(seg):
        bm.faces.new((ka, ren[0][(j + 1) % seg], ren[0][j]))
        bm.faces.new((ren[-1][j], ren[-1][(j + 1) % seg], kb))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = uusi(nimi, bm, mat)
    osat.append(o)
    return o


def viiva(nimi, pisteet, paksuus, mat):
    """Ohut kaareva viiva (kulmakarvat, suu)."""
    cd = bpy.data.curves.new(nimi, 'CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = paksuus
    cd.bevel_resolution = 1
    cd.use_fill_caps = True
    sp = cd.splines.new('POLY')
    sp.points.add(len(pisteet) - 1)
    for pt, p in zip(sp.points, pisteet):
        pt.co = (*p, 1)
    o = bpy.data.objects.new(nimi, cd)
    bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    o.data.materials.append(MAT[mat])
    o.data.shade_smooth()
    osat.append(o)
    return o


# Pään osat: alkuperäiset mitat skaalataan kaulan yläpäästä PAA_SKAALA:lla
PAA_NIVEL = Vector((0, 0, PAA_Z))


def P(x, y, z):
    return PAA_NIVEL + (Vector((x, y, z)) - PAA_NIVEL) * PAA_SKAALA


def R(x, y, z):
    return Vector((x, y, z)) * PAA_SKAALA


def paa_osa(nimi, k, r, mat, seg=SEG, kallistus=0.0, luu='Paa'):
    o = ellipsoidi(nimi, P(*k), R(*r), mat, seg, kallistus=kallistus)
    J[o] = luu
    return o


# --- Pää ---
paa_osa('Paa', (0, -0.011, 1.63), (0.271, 0.207, 0.253), 'minttu', 28)
paa_osa('Kuono', (0, -0.173, 1.538), (0.207, 0.105, 0.111), 'norsunluu', 24)
paa_osa('Nena', (0, -0.267, 1.584), (0.049, 0.029, 0.031), 'nena', 14)
for x, z, r, t in ((-0.053, 1.869, (0.032, 0.034, 0.077), -0.58), (0.006, 1.887, (0.040, 0.038, 0.082), -0.72),
                   (0.062, 1.872, (0.034, 0.034, 0.063), -1.11)):
    paa_osa('Tukka', (x, -0.013, z), r, 'minttu', 10, t)
for lp, s in (('_O', -1), ('_V', 1)):
    paa_osa('Korva' + lp, (s * 0.225, -0.012, 1.785), (0.087, 0.055, 0.096), 'oranssi', 14, s * 0.24, 'Korva' + lp)
    paa_osa('Korva_sisa' + lp, (s * 0.231, -0.051, 1.787), (0.052, 0.025, 0.062), 'tummaoranssi', 12, s * 0.24,
            'Korva' + lp)
    nivelet['Korva' + lp] = (P(s * 0.17, -0.012, 1.72), P(s * 0.25, -0.012, 1.86))
    paa_osa('Silma_reuna' + lp, (s * 0.099, -0.171, 1.665), (0.076, 0.044, 0.093), 'tummaminttu', 16, s * 0.09)
    paa_osa('Silma' + lp, (s * 0.099, -0.184, 1.665), (0.068, 0.043, 0.084), 'valkoinen', 16, s * 0.09)
    paa_osa('Iiris' + lp, (s * 0.089, -0.219, 1.661), (0.038, 0.021, 0.054), 'lime', 12)
    paa_osa('Pupilli' + lp, (s * 0.088, -0.235, 1.662), (0.025, 0.014, 0.037), 'muste', 10)
    paa_osa('Kiilto' + lp, (s * 0.088 - 0.008, -0.247, 1.68), (0.009, 0.0045, 0.011), 'valkoinen', 8)
    o = viiva('Kulma' + lp, [P(s * x, -z, y) for x, y, z in
                              ((0.053, 1.774, 0.177), (0.082, 1.789, 0.176), (0.112, 1.788, 0.169), (0.138, 1.774, 0.157))],
              0.011 * PAA_SKAALA, 'tummaminttu')
    J[o] = 'Paa'
o = viiva('Suu', [P(x, -z, y) for x, y, z in
                  ((-0.096, 1.536, 0.260), (-0.070, 1.514, 0.270), (-0.033, 1.502, 0.274), (0, 1.499, 0.276),
                   (0.033, 1.502, 0.274), (0.070, 1.514, 0.270), (0.096, 1.536, 0.260))], 0.009 * PAA_SKAALA, 'nena')
J[o] = 'Paa'

kaula = ellipsoidi('Kaula', Vector((0, 0, 1.392)), Vector((0.09, 0.086, 0.117)), 'minttu', 14)
J[kaula] = 'Kaula'

# --- Vartalo: pyörähdyskappale, alaosa shortsit ---
PROFIILI = [(0.75, 0.12, 0.10), (0.80, 0.215, 0.155), (0.86, 0.235, 0.168), (0.93, 0.232, 0.177),
            (1.035, 0.211, 0.159), (1.13, 0.198, 0.145), (1.22, 0.214, 0.135), (1.29, 0.18, 0.118),
            (1.34, 0.12, 0.10), (1.40, 0.08, 0.077)]
zs = np.arange(0.75, 1.4001, 0.025)
rx = np.interp(zs, [p[0] for p in PROFIILI], [p[1] for p in PROFIILI])
ry = np.interp(zs, [p[0] for p in PROFIILI], [p[2] for p in PROFIILI])
VSEG = 28
bm = bmesh.new()
ren = [[bm.verts.new((x * math.cos(2 * math.pi * j / VSEG), y * math.sin(2 * math.pi * j / VSEG), z))
        for j in range(VSEG)] for z, x, y in zip(zs, rx, ry)]
for i in range(len(ren) - 1):
    for j in range(VSEG):
        bm.faces.new((ren[i][j], ren[i][(j + 1) % VSEG], ren[i + 1][(j + 1) % VSEG], ren[i + 1][j]))
ala, yla = bm.verts.new((0, 0, 0.74)), bm.verts.new((0, 0, 1.41))
for j in range(VSEG):
    bm.faces.new((ala, ren[0][(j + 1) % VSEG], ren[0][j]))
    bm.faces.new((ren[-1][j], ren[-1][(j + 1) % VSEG], yla))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
vartalo = uusi('Vartalo', bm, 'minttu')
vartalo.data.materials.append(MAT['oranssi'])
vartalo.data.materials.append(MAT['tummaoranssi'])
for f in vartalo.data.polygons:
    z = f.center.z
    f.material_index = 1 if z < SHORTSI_Z else 2 if z < VYO_Z else 0
osat.append(vartalo)
KETJU.append(vartalo)

maha = ellipsoidi('Maha', Vector((0, -0.125, 1.06)), Vector((0.15, 0.06, 0.19)), 'norsunluu', 24)
KETJU.append(maha)

if REPPU:
    def laatikko(nimi, k, koko, mat, pyoristys):
        """Pyöreäkulmainen laatikko (reppu)."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=koko, verts=bm.verts)
        bmesh.ops.bevel(bm, geom=list(bm.verts) + list(bm.edges), offset=pyoristys, segments=3, affect='EDGES', clamp_overlap=True)
        bmesh.ops.translate(bm, vec=k, verts=bm.verts)
        o = uusi(nimi, bm, mat)
        o.data.set_sharp_from_angle(angle=math.radians(50))
        osat.append(o)
        J[o] = 'Rinta'
    laatikko('Reppu', Vector((0, 0.17, 1.09)), Vector((0.25, 0.12, 0.27)), 'oranssi', 0.045)
    laatikko('Reppu_lappa', Vector((0, 0.225, 1.175)), Vector((0.255, 0.05, 0.11)), 'tummaoranssi', 0.018)
    laatikko('Reppu_solki', Vector((0, 0.25, 1.125)), Vector((0.05, 0.02, 0.035)), 'norsunluu', 0.008)

# --- Kädet ---
for lp, s in (('_O', -1), ('_V', 1)):
    olka = Vector((s * OLKA_X, 0, OLKA_Z))
    d = Vector((s * math.sin(math.radians(KASI_KULMA)), -0.04, -math.cos(math.radians(KASI_KULMA)))).normalized()
    kyynar = olka + d * OLKAVARSI
    ranne = kyynar + d * KYYNARVARSI
    nivelet['Olkavarsi' + lp] = (olka, kyynar)
    nivelet['Kyynarvarsi' + lp] = (kyynar, ranne)
    nivelet['Kasi' + lp] = (ranne, ranne + d * 0.14)
    J[ellipsoidi('Olka' + lp, olka, Vector((0.078, 0.078, 0.078)), 'minttu', 16)] = 'Olkavarsi' + lp
    kasi = putki('Kasivarsi' + lp, olka, ranne, 0.068, 0.05, 'minttu')
    TAIVE.append((kasi, 'Olkavarsi' + lp, 'Kyynarvarsi' + lp, olka, kyynar))
    J[ellipsoidi('Kammen' + lp, ranne + d * 0.065, Vector((0.062, 0.045, 0.08)), 'minttu', 14, suunta=d)] = 'Kasi' + lp
    J[ellipsoidi('Peukalo' + lp, ranne + d * 0.04 + Vector((0, -0.04, 0)), Vector((0.024, 0.024, 0.038)),
                 'minttu', 10, suunta=d)] = 'Kasi' + lp

# --- Jalat ---
for lp, s in (('_O', -1), ('_V', 1)):
    lonkka = Vector((s * 0.119, 0, 0.841))
    polvi = Vector((s * 0.147, -0.012, 0.486))
    nilkka = Vector((s * 0.171, 0.016, 0.158))
    nivelet['Reisi' + lp] = (lonkka, polvi)
    nivelet['Saari' + lp] = (polvi, nilkka)
    nivelet['Jalkatera' + lp] = (nilkka, Vector((s * 0.171, -0.17, 0.06)))
    jalka = putki('Jalka' + lp, lonkka, nilkka, 0.078, 0.046, 'minttu')
    TAIVE.append((jalka, 'Reisi' + lp, 'Saari' + lp, lonkka, polvi))
    lahje = putki('Lahje' + lp, lonkka, lonkka.lerp(polvi, 0.58), 0.114, 0.103, 'oranssi', pyorea_b=False)
    J[lahje] = 'Reisi' + lp
    for nimi, k, r, mat, lit in (('Pohja', (0.171, -0.053, 0.043), (0.09, 0.148, 0.043), 'valkoinen', 0.004),
                                 ('Kenka', (0.171, -0.055, 0.088), (0.091, 0.142, 0.077), lp, 0.03),
                                 ('Varsi', (0.171, 0.012, 0.135), (0.068, 0.075, 0.048), lp, None),
                                 ('Nauha', (0.171, -0.063, 0.149), (0.049, 0.014, 0.012), 'valkoinen', None)):
        k = Vector((s * k[0], k[1], k[2]))
        J[ellipsoidi(nimi + lp, k, Vector(r), mat, 16, litista=lit)] = 'Jalkatera' + lp

# --- Luuranko ---
nivelet['Juuri'] = (Vector((0, 0, 0)), Vector((0, 0, 0.2)))
nivelet['Lantio'] = (Vector((0, 0, LANTIO_Z)), Vector((0, 0, SELKA_Z)))
nivelet['Selka'] = (Vector((0, 0, SELKA_Z)), Vector((0, 0, RINTA_Z)))
nivelet['Rinta'] = (Vector((0, 0, RINTA_Z)), Vector((0, 0, KAULA_Z)))
nivelet['Kaula'] = (Vector((0, 0, KAULA_Z)), Vector((0, 0, PAA_Z)))
nivelet['Paa'] = (PAA_NIVEL, P(0, 0, 1.92))
nivelet['Hanta'] = (Vector((0, 0.15, 0.86)), Vector((0, 0.25, 0.86)))   # ei häntää, luu on yhteisessä luurangossa
arm = Y.tee_luuranko(nivelet)

for o, luu in J.items():
    Y.jaykka(o, luu)
for o, yla, ala, alku, nivel in TAIVE:
    Y.taive(o, yla, ala, alku, nivel)
for o in KETJU:                                     # vartalo taipuu selästä pehmeästi
    g = {n: o.vertex_groups.new(name=n) for n in ('Lantio', 'Selka', 'Rinta')}
    for v in o.data.vertices:
        w1 = Y.pehmea(0.5 + (v.co.z - SELKA_Z) / 0.14)
        w2 = Y.pehmea(0.5 + (v.co.z - RINTA_Z) / 0.14)
        g['Lantio'].add([v.index], 1 - w1, 'REPLACE')
        g['Selka'].add([v.index], max(0.0, w1 - w2), 'REPLACE')
        g['Rinta'].add([v.index], w2, 'REPLACE')

Y.yhdista_ja_vie(osat, arm, 'Naksu', KOHDE, varit_malliin=True)
