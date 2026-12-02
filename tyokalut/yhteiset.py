# Pomp! – hahmoskriptien yhteiset osat (Blender).
#
# Kaikilla hahmoilla on TÄSMÄLLEEN sama luuranko (samat luiden nimet ja sama rakenne),
# jotta peli voi käyttää mitä tahansa hahmoa samalla koodilla.
# Luiden puolet ovat hahmon OMAT: _O = hahmon oikea (Blenderissä -X), _V = vasen (+X).
#
# Koordinaatit: X = sivu, -Y = hahmon edessä (kasvot), Z = ylös, lattia z = 0.

import bpy, bmesh, math, os
from mathutils import Vector

VARI_OIKEA = '#FF4057'   # sama kuin config.js varit.oikea
VARI_VASEN = '#2D8CFF'   # sama kuin config.js varit.vasen
TAIVE_LEVEYS = 0.07      # kuinka leveällä alueella kyynärpää/polvi taipuu (m)

LUUT = ['Juuri', 'Lantio', 'Selka', 'Rinta', 'Kaula', 'Paa', 'Hanta'] + [
    n + p for p in ('_O', '_V') for n in
    ('Korva', 'Olkavarsi', 'Kyynarvarsi', 'Kasi', 'Reisi', 'Saari', 'Jalkatera')]

VANHEMMAT = {'Lantio': 'Juuri', 'Selka': 'Lantio', 'Rinta': 'Selka', 'Kaula': 'Rinta',
             'Paa': 'Kaula', 'Hanta': 'Lantio'}
for _p in ('_O', '_V'):
    VANHEMMAT.update({
        'Olkavarsi' + _p: 'Rinta', 'Kyynarvarsi' + _p: 'Olkavarsi' + _p, 'Kasi' + _p: 'Kyynarvarsi' + _p,
        'Reisi' + _p: 'Lantio', 'Saari' + _p: 'Reisi' + _p, 'Jalkatera' + _p: 'Saari' + _p,
        'Korva' + _p: 'Paa'})


def hex_lin(h):
    """#RRGGBB -> lineaarinen RGBA (Blender käyttää lineaarisia värejä)."""
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c) + (1.0,)


def materiaali(nimi, hexvari, karheus=0.6, kuva=None):
    """Uusi materiaali. kuva = Blenderin kuva (tekstuuri), jolloin väri tulee kuvasta."""
    m = bpy.data.materials.new(nimi)
    m.use_nodes = True
    m.use_backface_culling = True
    puu = m.node_tree
    bsdf = puu.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = hex_lin(hexvari)
    bsdf.inputs['Roughness'].default_value = karheus
    if kuva is not None:
        t = puu.nodes.new('ShaderNodeTexImage')
        t.image = kuva
        puu.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def pehmea(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def sileaksi(o, kulma=40):
    """Pehmeä sävytys, terävät reunat säilyvät (kulma asteina)."""
    if o.data.has_custom_normals:
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(kulma))


def jaykka(o, luu):
    """Koko kappale liikkuu yhden luun mukana."""
    o.vertex_groups.new(name=luu).add(range(len(o.data.vertices)), 1.0, 'REPLACE')


def taive(o, yla, ala, alku, nivel, leveys=TAIVE_LEVEYS):
    """Raaja taipuu nivelen kohdalta pehmeästi: yläosa luulle 'yla', alaosa luulle 'ala'."""
    d = (nivel - alku).normalized()
    gy = o.vertex_groups.get(yla) or o.vertex_groups.new(name=yla)
    ga = o.vertex_groups.get(ala) or o.vertex_groups.new(name=ala)
    mw = o.matrix_world
    for v in o.data.vertices:
        w = pehmea(0.5 + (mw @ v.co - nivel).dot(d) / leveys)
        gy.add([v.index], 1 - w, 'REPLACE')
        ga.add([v.index], w, 'REPLACE')


def tee_luuranko(nivelet):
    """nivelet: luun nimi -> (alku, loppu). Kaikki LUUT pitää olla mukana."""
    puuttuu = set(LUUT) - set(nivelet)
    assert not puuttuu, 'Luita puuttuu: %s' % sorted(puuttuu)
    data = bpy.data.armatures.new('Luuranko')
    arm = bpy.data.objects.new('Luuranko', data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for nimi in LUUT:
        e = data.edit_bones.new(nimi)
        e.head, e.tail = nivelet[nimi]
    for nimi, v in VANHEMMAT.items():
        data.edit_bones[nimi].parent = data.edit_bones[v]
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def vari_pintoihin(malli, karheus=0.6):
    """Korvaa materiaalit yhdellä: jokaisen pinnan väri tallennetaan malliin (COLOR_0).
    Yksi materiaali = yksi piirtokutsu, ja värirajat pysyvät terävinä."""
    me = malli.data
    vari = [tuple(m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value) for m in me.materials]
    attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for p in me.polygons:
        c = vari[p.material_index]
        for li in p.loop_indices:
            attr.data[li].color = c
    me.color_attributes.active_color = attr
    me.materials.clear()
    m = bpy.data.materials.new(malli.name + '_varit')
    m.use_nodes = True
    puu = m.node_tree
    bsdf = puu.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = karheus
    n = puu.nodes.new('ShaderNodeVertexColor')
    n.layer_name = 'Col'
    puu.links.new(n.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(m)


def yhdista_ja_vie(osat, arm, nimi, kohde, varit_malliin=False):
    """Yhdistää osat yhdeksi malliksi, kiinnittää luurankoon ja tallentaa GLB:n.
    varit_malliin=True: yksi materiaali, värit mallin pinnoissa (ks. vari_pintoihin)."""
    puuttuu = [o.name for o in osat if not o.vertex_groups]
    assert not puuttuu, 'Osat ilman luuta: %s' % puuttuu
    bpy.ops.object.select_all(action='DESELECT')
    for o in osat:
        o.select_set(True)
    bpy.context.view_layer.objects.active = osat[0]
    bpy.ops.object.join()
    malli = bpy.context.view_layer.objects.active
    malli.name = malli.data.name = nimi
    if varit_malliin:
        vari_pintoihin(malli)
    malli.parent = arm
    malli.modifiers.new('Luuranko', 'ARMATURE').object = arm
    os.makedirs(os.path.dirname(kohde), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    malli.select_set(True)
    arm.select_set(True)
    bpy.ops.export_scene.gltf(filepath=kohde, export_format='GLB', use_selection=True,
                              export_animations=False, export_skins=True, export_yup=True,
                              export_apply=False)
    print('VALMIS:', os.path.abspath(kohde), '| luita', len(arm.data.bones), '| kolmioita',
          sum(len(p.vertices) - 2 for p in malli.data.polygons),
          '| materiaaleja', len(malli.data.materials))
