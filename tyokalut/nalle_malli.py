# Pomp! – Nappinalle (Blender-skripti)
#
# Rakentaa nallen alusta mallikuvan nappinalle_kuva.jpg mukaan, lisää yhteisen
# luurangon (yhteiset.py) ja tallentaa pelin käyttämän tiedoston assets/nalle.glb.
#
# Ajo (PowerShell, projektikansiossa):
#   & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python tyokalut\nalle_malli.py
#
# Erot mallikuvaan pelin vuoksi:
#   - kengät ja tassujen päät: hahmon oikea = punainen, vasen = sininen
#   - kädet hieman pidemmät, jotta ylös nostettu tassu ylettyy pään yli
#   - pieni pyöreä häntä (sama luuranko kuin muilla hahmoilla, ja näkyy takaa)
#
# Koordinaatit: X = sivu, -Y = nallen edessä, Z = ylös. Nallen oma oikea puoli on -X.
# Mittakaava sama kuin koiralla (noin 2,1 yksikköä korkea), jotta pelin kamera sopii molemmille.

import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import numpy as np

KANSIO = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KANSIO)
import yhteiset as Y

KOHDE = os.path.join(KANSIO, '..', 'assets', 'nalle.glb')

# --- Säädöt ---
VARI_SAMETTI = '#B26D30'      # ruskea vakosametti
VARI_VAALEA = '#DDB07A'       # kuono ja korvan sisus
VARI_TUMMA = '#2A1D17'        # nenä, suu, nappien reiät
VARI_PUU = '#E4CBA2'          # puunapit olkapäissä ja lanteilla
VARI_LANKA = '#EEDFC2'        # tikit
VARI_POHJA = '#EEE7DB'        # kenkien pohjat
RAITA_LEVEYS = 0.022          # vakosametin raidan leveys (m)
KASI_PITUUS = 0.74            # olkanivelestä tassun keskelle (m)
TAITE_VALI = 0.025            # taitekohtien väli raajoissa (m)
TIKKI_VALI = 0.036            # tikkien väli (m)

PAA_K, PAA_R = Vector((0, 0, 1.67)), Vector((0.44, 0.37, 0.42))
VARTALO_K, VARTALO_R = Vector((0, 0, 0.90)), Vector((0.32, 0.29, 0.40))
LANTIO_Z, SELKA_Z, RINTA_Z, KAULA_Z = 0.58, 0.80, 0.98, 1.22

bpy.ops.wm.read_factory_settings(use_empty=True)


# --- Vakosametti: raitakuvio tehdään koodilla ---
RAITOJA_KUVASSA = 16


def sametti(nimi, hexvari):
    w, h = 256, 64
    x = np.arange(w)
    raita = np.sin(np.pi * x / (w / RAITOJA_KUVASSA)) ** 2      # 0..1 jokaisessa raidassa
    arvo = 0.80 + 0.20 * raita
    rng = np.random.default_rng(1)
    kohina = 1 + 0.04 * rng.standard_normal((h, w))
    v = np.clip(arvo[None, :] * kohina, 0, 1)
    c = np.array([int(hexvari[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    rgba = np.ones((h, w, 4))
    rgba[..., :3] = v[..., None] * c
    kuva = bpy.data.images.new(nimi, w, h)
    kuva.pixels.foreach_set(rgba.astype(np.float32).ravel())
    kuva.file_format = 'PNG'
    kuva.pack()
    return kuva


MAT = {
    'sametti': Y.materiaali('Sametti', '#FFFFFF', 0.85, sametti('Sametti', VARI_SAMETTI)),
    'vaalea': Y.materiaali('Sametti_vaalea', '#FFFFFF', 0.85, sametti('Sametti_vaalea', VARI_VAALEA)),
    'tumma': Y.materiaali('Tumma', VARI_TUMMA, 0.5),
    'nappi_musta': Y.materiaali('Nappi_musta', '#161616', 0.25),
    'nappi_ruskea': Y.materiaali('Nappi_ruskea', '#7A4B2E', 0.3),
    'puu': Y.materiaali('Puu', VARI_PUU, 0.55),
    'lanka': Y.materiaali('Lanka', VARI_LANKA, 0.8),
    'pohja': Y.materiaali('Pohja', VARI_POHJA, 0.8),
    '_O': Y.materiaali('Oikea', Y.VARI_OIKEA, 0.55),
    '_V': Y.materiaali('Vasen', Y.VARI_VASEN, 0.55),
}


def uv_kerroin(o, ymparys):
    """Venyttää kuvion niin, että raidat ovat aina saman levyisiä."""
    n = max(1, round(ymparys / RAITA_LEVEYS / RAITOJA_KUVASSA))
    uv = o.data.uv_layers.active.data
    for l in uv:
        l.uv = (l.uv[0] * n, l.uv[1])


def ellipsoidi(nimi, k, r, mat, seg=32, ren=16, sametti=False):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ren, location=k)
    o = bpy.context.active_object
    o.name = nimi
    o.scale = r
    bpy.ops.object.transform_apply(location=True, scale=True)
    o.data.materials.append(mat)
    o.data.shade_smooth()
    if sametti:
        uv_kerroin(o, 2 * math.pi * (r[0] + r[1]) / 2)
    return o


def kanta(d):
    """Kaksi kohtisuoraa suuntaa akselille d; e1 osoittaa mahdollisimman eteen (-Y)."""
    e1 = Vector((0, -1, 0))
    e1 = (e1 - d * e1.dot(d))
    if e1.length < 1e-4:
        e1 = Vector((1, 0, 0)) - d * d.x
    e1.normalize()
    return e1, d.cross(e1).normalized()


def kapseli(nimi, a, b, ra, rb, mat, seg=20):
    """Pyöreäpäinen putki a:sta b:hen. Paljon renkaita, jotta se taipuu nätisti."""
    d = (b - a)
    L = d.length
    d.normalize()
    e1, e2 = kanta(d)
    profiili = []                                   # (etäisyys akselilla, säde)
    for i in range(1, 5):                           # pyöreä pää a:ssa
        f = math.radians(90 - i * 18)
        profiili.append((-ra * math.sin(f), ra * math.cos(f)))
    n = max(2, round(L / TAITE_VALI))
    for i in range(n + 1):
        t = i / n
        profiili.append((L * t, ra + (rb - ra) * t))
    for i in range(1, 5):                           # pyöreä pää b:ssä
        f = math.radians(i * 18)
        profiili.append((L + rb * math.sin(f), rb * math.cos(f)))
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new()
    renkaat = []
    for s, r in profiili:
        renkaat.append([bm.verts.new(a + d * s + (e1 * math.cos(2 * math.pi * j / seg)
                                                   + e2 * math.sin(2 * math.pi * j / seg)) * r)
                        for j in range(seg)])
    nka = bm.verts.new(a - d * ra)
    nkb = bm.verts.new(b + d * rb)
    kierrot = max(1, round(2 * math.pi * (ra + rb) / 2 / RAITA_LEVEYS / RAITOJA_KUVASSA))
    vv = [i / (len(profiili) + 1) for i in range(len(profiili) + 2)]

    def u(j):
        return j / seg * kierrot

    for i in range(len(renkaat) - 1):
        for j in range(seg):
            f = bm.faces.new((renkaat[i][j], renkaat[i][(j + 1) % seg],
                              renkaat[i + 1][(j + 1) % seg], renkaat[i + 1][j]))
            for l, (uu, v) in zip(f.loops, ((u(j), vv[i + 1]), (u(j + 1), vv[i + 1]),
                                           (u(j + 1), vv[i + 2]), (u(j), vv[i + 2]))):
                l[uv].uv = (uu, v)
    for j in range(seg):
        f = bm.faces.new((nka, renkaat[0][(j + 1) % seg], renkaat[0][j]))
        for l, x in zip(f.loops, ((u(j + 0.5), 0), (u(j + 1), vv[1]), (u(j), vv[1]))):
            l[uv].uv = x
        f = bm.faces.new((renkaat[-1][j], renkaat[-1][(j + 1) % seg], nkb))
        for l, x in zip(f.loops, ((u(j), vv[-2]), (u(j + 1), vv[-2]), (u(j + 0.5), 1))):
            l[uv].uv = x
    me = bpy.data.meshes.new(nimi)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nimi, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat)
    me.shade_smooth()
    return o


def nappi(nimi, keskus, normaali, r, mat, reiat=True):
    """Nappi: pyöreä levy ja neljä reikää. Kiinni pintaan normaalin suuntaisesti."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=r, radius2=r * 0.92, depth=r * 0.32)
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges], offset=r * 0.08, segments=2, affect='EDGES')
    me = bpy.data.meshes.new(nimi)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nimi, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat)
    if reiat:
        me.materials.append(MAT['tumma'])
        bm = bmesh.new()
        bm.from_mesh(me)
        for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
            g = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=r * 0.13, radius2=r * 0.13,
                                      depth=0.004, matrix=Matrix.Translation((sx * r * 0.28, sy * r * 0.28, r * 0.16)))
            for f in {f for v in g['verts'] for f in v.link_faces}:
                f.material_index = 1
        bm.to_mesh(me)
        bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(35))
    rot = Vector((0, 0, 1)).rotation_difference(normaali.normalized()).to_matrix().to_4x4()
    me.transform(Matrix.Translation(keskus) @ rot)
    return o


def pinta(o):
    dg = bpy.context.evaluated_depsgraph_get()
    return BVHTree.FromObject(o, dg)


def osuma(puu, alku, suunta):
    p, n, _, _ = puu.ray_cast(alku, suunta)
    return p, n


def tikit(nimi, polku):
    """polku: tiheä lista (piste, normaali). Tehdään poikittaisia tikkejä TIKKI_VALI:n välein."""
    # Tasavälinen otanta kaarenpituuden mukaan
    pituus = [0.0]
    for i in range(1, len(polku)):
        pituus.append(pituus[-1] + (polku[i][0] - polku[i - 1][0]).length)
    bm = bmesh.new()
    s = TIKKI_VALI / 2
    i = 1
    while s < pituus[-1] and i < len(polku):
        while i < len(polku) - 1 and pituus[i] < s:
            i += 1
        p, n = polku[i]
        t = (polku[min(i + 1, len(polku) - 1)][0] - polku[i - 1][0]).normalized()
        w = n.cross(t).normalized()                     # poikittain saumaan nähden
        rot = Vector((0, 0, 1)).rotation_difference(w).to_matrix().to_4x4()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.0065, radius2=0.0065,
                              depth=0.040, matrix=Matrix.Translation(p + n * 0.003) @ rot)
        s += TIKKI_VALI
    me = bpy.data.meshes.new(nimi)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nimi, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(MAT['lanka'])
    me.shade_smooth()
    return o


def keskisauma(o, keskus, kulmat, puoli):
    """Pystysauma kappaleen keskelle (x = 0). puoli = -1 edessä, +1 takana."""
    puu = pinta(o)
    polku = []
    for f in np.linspace(*kulmat, 80):
        d = Vector((0, puoli * math.sin(f), math.cos(f)))
        p, n = osuma(puu, keskus + d * 3, -d)
        if p is not None:
            polku.append((p, n))
    return polku


def putkisauma(o, a, b, suunta):
    """Sauma putken pintaa pitkin a:sta b:hen, suunta = kummalta puolelta."""
    puu = pinta(o)
    polku = []
    for t in np.linspace(0, 1, 40):
        q = a.lerp(b, t)
        p, n = osuma(puu, q + suunta * 2, -suunta)
        if p is not None:
            polku.append((p, n))
    return polku


osat = []
J = {}          # osa -> luu (jäykät)
TAIVE = []      # (osa, ylä, ala, alku, nivel)
KETJU = []      # vartalon osat, jotka jakautuvat lantio/selkä/rinta-luille korkeuden mukaan

# --- Pää ---
paa = ellipsoidi('Paa', PAA_K, PAA_R, MAT['sametti'], 40, 20, True)
kuono = ellipsoidi('Kuono', (0, -0.29, 1.53), (0.25, 0.14, 0.17), MAT['vaalea'], 32, 16, True)
nena = ellipsoidi('Nena', (0, -0.415, 1.62), (0.075, 0.045, 0.05), MAT['tumma'], 20, 10)
for v in nena.data.vertices:                     # nenä kapenee alaspäin
    if v.co.z < 1.62:
        k = 1 + (v.co.z - 1.62) / 0.05 * 0.45
        v.co.x *= k
osat += [paa, kuono, nena]
J.update({paa: 'Paa', kuono: 'Paa', nena: 'Paa'})

# Suu: hymy ja viiva nenästä hymyyn, kuonon pintaa pitkin
kuono_puu = pinta(kuono)
kaari = []
for x in np.linspace(-0.12, 0.12, 25):
    z = 1.455 + 3.2 * x * x
    p, n = osuma(kuono_puu, Vector((x, -1, z)), Vector((0, 1, 0)))
    kaari.append(p + n * 0.002)
viiva = []
for z in np.linspace(1.575, 1.455, 8):
    p, n = osuma(kuono_puu, Vector((0, -1, z)), Vector((0, 1, 0)))
    viiva.append(p + n * 0.002)
for nimi, pisteet in (('Hymy', kaari), ('Suuviiva', viiva)):
    cd = bpy.data.curves.new(nimi, 'CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = 0.009
    cd.bevel_resolution = 2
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
    o.data.materials.append(MAT['tumma'])
    osat.append(o)
    J[o] = 'Paa'

# Nappisilmät: nallen oikea silmä (-X) musta, vasen ruskea
paa_puu = pinta(paa)
for nimi, x, z, r, mat in (('Silma_O', -0.21, 1.76, 0.085, 'nappi_musta'),
                           ('Silma_V', 0.20, 1.77, 0.075, 'nappi_ruskea')):
    p, n = osuma(paa_puu, Vector((x, -2, z)), Vector((0, 1, 0)))
    o = nappi(nimi, p + n * 0.006, n, r, MAT[mat])
    osat.append(o)
    J[o] = 'Paa'

# Korvat
nivelet = {}
for lp, s in (('_O', -1), ('_V', 1)):
    korva = ellipsoidi('Korva' + lp, (s * 0.37, 0.02, 1.96), (0.15, 0.065, 0.15), MAT['sametti'], 24, 12, True)
    sisa = ellipsoidi('Korva_sisa' + lp, (s * 0.37, -0.03, 1.95), (0.10, 0.03, 0.10), MAT['vaalea'], 20, 10, True)
    osat += [korva, sisa]
    J[korva] = J[sisa] = 'Korva' + lp
    nivelet['Korva' + lp] = (Vector((s * 0.30, 0.02, 1.87)), Vector((s * 0.42, 0.02, 2.03)))

# Pään tikit edessä ja takana
osat += [tikit('Tikit_paa_eto', keskisauma(paa, PAA_K, (0.10, 1.42), -1)),
         tikit('Tikit_paa_taka', keskisauma(paa, PAA_K, (0.10, 2.65), 1))]
J[osat[-1]] = J[osat[-2]] = 'Paa'

# --- Vartalo: hieman päärynän muotoinen ---
vartalo = ellipsoidi('Vartalo', VARTALO_K, VARTALO_R, MAT['sametti'], 32, 16, True)
for v in vartalo.data.vertices:
    dz = (v.co.z - VARTALO_K.z) / VARTALO_R.z
    k = 1 - 0.10 * dz                              # alaosa leveämpi, yläosa kapeampi
    v.co.x *= k
    v.co.y *= k
osat.append(vartalo)
KETJU.append(vartalo)
for nimi, puoli in (('Tikit_vartalo_eto', -1), ('Tikit_vartalo_taka', 1)):
    o = tikit(nimi, keskisauma(vartalo, VARTALO_K, (0.45, 2.70), puoli))
    osat.append(o)
    KETJU.append(o)

hanta = ellipsoidi('Hanta', (0, 0.27, 0.64), (0.08, 0.075, 0.075), MAT['sametti'], 20, 10, True)
osat.append(hanta)
J[hanta] = 'Hanta'
nivelet['Hanta'] = (Vector((0, 0.18, 0.64)), Vector((0, 0.34, 0.64)))

# --- Kädet ja jalat ---
for lp, s in (('_O', -1), ('_V', 1)):
    olka = Vector((s * 0.24, 0, 1.16))
    d = (Vector((s * 0.66, 0, 0.71)) - olka).normalized()
    tassu = olka + d * KASI_PITUUS
    ranne = tassu - d * 0.11
    kyynar = olka.lerp(ranne, 0.5)
    nivelet['Olkavarsi' + lp] = (olka, kyynar)
    nivelet['Kyynarvarsi' + lp] = (kyynar, ranne)
    nivelet['Kasi' + lp] = (ranne, tassu + d * 0.11)

    kasi = kapseli('Kasivarsi' + lp, olka, ranne + d * 0.02, 0.10, 0.10, MAT['sametti'])
    kinnas = ellipsoidi('Tassu' + lp, tassu, (0.125, 0.125, 0.125), MAT[lp], 24, 12)
    e1, _ = kanta(d)
    ylos = (Vector((0, 0, 1)) - d * d.z).normalized()            # olkapään yläpuoli
    olkanappi = nappi('Olkanappi' + lp, olka + d * 0.07 + ylos * 0.10, ylos, 0.055, MAT['puu'])
    osat += [kasi, kinnas, olkanappi]
    J[kinnas] = 'Kasi' + lp
    J[olkanappi] = 'Olkavarsi' + lp
    TAIVE.append((kasi, 'Olkavarsi' + lp, 'Kyynarvarsi' + lp, olka, kyynar))
    for nimi, suunta in (('_eto', e1), ('_taka', -e1)):
        o = tikit('Tikit_kasi' + nimi + lp, putkisauma(kasi, olka + d * 0.10, ranne, suunta))
        osat.append(o)
        TAIVE.append((o, 'Olkavarsi' + lp, 'Kyynarvarsi' + lp, olka, kyynar))

    lonkka = Vector((s * 0.21, 0, LANTIO_Z))
    polvi = Vector((s * 0.21, 0, 0.40))
    nilkka = Vector((s * 0.22, 0, 0.20))
    nivelet['Reisi' + lp] = (lonkka, polvi)
    nivelet['Saari' + lp] = (polvi, nilkka)
    nivelet['Jalkatera' + lp] = (nilkka, Vector((s * 0.24, -0.26, 0.08)))
    jalka = kapseli('Jalka' + lp, lonkka + Vector((0, 0, 0.04)), nilkka, 0.135, 0.13, MAT['sametti'])
    lonkkanappi = nappi('Lonkkanappi' + lp, Vector((s * 0.35, 0, 0.55)), Vector((s, 0, 0)), 0.055, MAT['puu'])
    kenka = ellipsoidi('Kenka' + lp, (s * 0.24, -0.06, 0.10), (0.20, 0.28, 0.13), MAT[lp], 28, 14)
    for v in kenka.data.vertices:                  # litteä pohja
        v.co.z = max(v.co.z, 0.03)
    pohja = ellipsoidi('Pohja' + lp, (s * 0.24, -0.06, 0.03), (0.178, 0.25, 0.03), MAT['pohja'], 28, 8)
    osat += [jalka, lonkkanappi, kenka, pohja]
    J[lonkkanappi] = 'Reisi' + lp
    J[kenka] = J[pohja] = 'Jalkatera' + lp
    TAIVE.append((jalka, 'Reisi' + lp, 'Saari' + lp, lonkka, polvi))
    for nimi, suunta in (('_eto', Vector((0, -1, 0))), ('_taka', Vector((0, 1, 0)))):
        o = tikit('Tikit_jalka' + nimi + lp, putkisauma(jalka, lonkka + Vector((0, 0, -0.08)), nilkka, suunta))
        osat.append(o)
        TAIVE.append((o, 'Reisi' + lp, 'Saari' + lp, lonkka, polvi))

# --- Luuranko ---
nivelet['Juuri'] = (Vector((0, 0, 0)), Vector((0, 0, 0.2)))
nivelet['Lantio'] = (Vector((0, 0, LANTIO_Z)), Vector((0, 0, SELKA_Z)))
nivelet['Selka'] = (Vector((0, 0, SELKA_Z)), Vector((0, 0, RINTA_Z)))
nivelet['Rinta'] = (Vector((0, 0, RINTA_Z)), Vector((0, 0, KAULA_Z)))
nivelet['Kaula'] = (Vector((0, 0, KAULA_Z)), Vector((0, 0, 1.30)))
nivelet['Paa'] = (Vector((0, 0, 1.30)), Vector((0, 0, 2.09)))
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

Y.yhdista_ja_vie(osat, arm, 'Nalle', KOHDE)
