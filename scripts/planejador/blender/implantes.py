"""
Implantes genéricos do quadril modelados no Blender a partir da MESMA geometria que o planejador usa
para medir (exportar_geometria.ts). Nada aqui é cópia de produto: são traços comuns de hastes cônicas
não cimentadas (cunha plana, ombro, calcar, colo achatado, cone de encaixe com ranhuras finas, furo do
impactador, revestimento poroso proximal, diáfise jateada) e de cúpulas hemisféricas (concha porosa,
furos de parafuso, furo apical, inserto de polietileno). Medidas: as do catálogo genérico; espessuras
sagitais e detalhes finos são valores didáticos.

Uso:
  blender --background --factory-startup --disable-autoexec --python implantes.py -- \
      geometria.json pasta_saida [filtro]
filtro (opcional): "haste:edu-haste-conica-132:5:std", "cabeca:32", "cupula:52:32" ou "tudo".
Saída: PNGs por peça em duas aparências (metal = estúdio; rx = projeção por absorção) e manifesto.json.
Referencial local da haste (mm): +x medial, +y distal (como no planejador). No Blender: X = x, Z = −y,
câmera ortográfica olhando +Y (vista anterior).
"""
import bpy, bmesh, json, math, os, sys, time
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:]
GEOM = json.load(open(ARGS[0], encoding='utf8'))
SAIDA = os.path.abspath(ARGS[1])
FILTRO = ARGS[2] if len(ARGS) > 2 else 'tudo'
PXMM = 8  # pixels por mm nas imagens
DEPURAR = os.environ.get('DEPURAR') == '1'
os.makedirs(SAIDA, exist_ok=True)
HDRI = os.path.join(os.path.dirname(bpy.app.binary_path), '3.6', 'datafiles', 'studiolights', 'world', 'studio.exr')


# ----------------------------------------------------------------------------- utilidades
def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.system = 'NONE'
    return s


def malha(nome, verts, faces, suave=True):
    me = bpy.data.meshes.new(nome)
    me.from_pydata(verts, [], faces)
    me.validate()
    if suave:
        for p in me.polygons:
            p.use_smooth = True
    bm = bmesh.new(); bm.from_mesh(me)
    if bm.calc_volume(signed=True) < 0:
        for f in bm.faces:
            f.normal_flip()
        bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def loft(aneis, tampa_ini=True, tampa_fim=True):
    """Une anéis (listas de Vector com o mesmo número de pontos) em uma superfície fechada."""
    verts, faces = [], []
    m = len(aneis[0])
    for a in aneis:
        verts.extend([tuple(p) for p in a])
    for i in range(len(aneis) - 1):
        for j in range(m):
            a, b = i * m + j, i * m + (j + 1) % m
            faces.append((a, b, b + m, a + m))
    if tampa_ini:
        c = sum(aneis[0], Vector()) / m
        verts.append(tuple(c)); ci = len(verts) - 1
        for j in range(m):
            faces.append((ci, (j + 1) % m, j))
    if tampa_fim:
        k = (len(aneis) - 1) * m
        c = sum(aneis[-1], Vector()) / m
        verts.append(tuple(c)); ci = len(verts) - 1
        for j in range(m):
            faces.append((ci, k + j, k + (j + 1) % m))
    return verts, faces


def superelipse(cx, cy_unused, a, b, n, m=96):
    pts = []
    for k in range(m):
        t = 2 * math.pi * k / m
        c, s = math.cos(t), math.sin(t)
        pts.append((cx + a * math.copysign(abs(c) ** (2 / n), c), b * math.copysign(abs(s) ** (2 / n), s)))
    return pts


def suave(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def intervalo(poli, y):
    xs = []
    for i in range(len(poli)):
        a, b = poli[i], poli[(i + 1) % len(poli)]
        if (a[1] - y) * (b[1] - y) <= 0 and a[1] != b[1]:
            f = (y - a[1]) / (b[1] - a[1])
            xs.append(a[0] + (b[0] - a[0]) * f)
    return (min(xs), max(xs)) if len(xs) >= 2 else None


def dentro(poli, x, y):
    r = intervalo(poli, y)
    return r is not None and r[0] < x < r[1]


def bool_diferenca(alvo, cortador):
    md = alvo.modifiers.new('furo', 'BOOLEAN')
    md.operation = 'DIFFERENCE'; md.solver = 'EXACT'; md.object = cortador
    bpy.context.view_layer.objects.active = alvo
    bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.data.objects.remove(cortador, do_unlink=True)


# ----------------------------------------------------------------------------- materiais
def no(nt, tipo, **kw):
    n = nt.nodes.new(tipo)
    for k, v in kw.items():
        if k in n.inputs:
            n.inputs[k].default_value = v
        else:
            setattr(n, k, v)
    return n


def mat_metal(nome, cor, rug, bump_escala=0.0, bump_forca=0.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = no(nt, 'ShaderNodeOutputMaterial')
    bs = no(nt, 'ShaderNodeBsdfPrincipled', **{'Base Color': (*cor, 1), 'Metallic': 1.0, 'Roughness': rug})
    if bump_forca:
        tc = no(nt, 'ShaderNodeTexCoord')
        nz = no(nt, 'ShaderNodeTexNoise', **{'Scale': bump_escala, 'Detail': 8.0})
        bp = no(nt, 'ShaderNodeBump', **{'Strength': bump_forca, 'Distance': 0.05})
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        nt.links.new(nz.outputs['Fac'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], bs.inputs['Normal'])
    nt.links.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return m


def poroso_sinais(nt, tc):
    """Revestimento poroso de contas sinterizadas: devolve (altura 0..1, cor, rugosidade)."""
    vo = no(nt, 'ShaderNodeTexVoronoi', **{'Scale': 2.3, 'Randomness': 0.9})
    vo2 = no(nt, 'ShaderNodeTexVoronoi', **{'Scale': 5.5, 'Randomness': 1.0})
    for v in (vo, vo2):
        nt.links.new(tc.outputs['Object'], v.inputs['Vector'])
    # conta esférica: 1 − d², com uma segunda camada de contas menores por cima
    def conta(v, peso):
        q = no(nt, 'ShaderNodeMath', operation='POWER'); nt.links.new(v.outputs['Distance'], q.inputs[0]); q.inputs[1].default_value = 2.0
        r = no(nt, 'ShaderNodeMath', operation='SUBTRACT', use_clamp=True); r.inputs[0].default_value = 1.0; nt.links.new(q.outputs[0], r.inputs[1])
        k = no(nt, 'ShaderNodeMath', operation='MULTIPLY'); nt.links.new(r.outputs[0], k.inputs[0]); k.inputs[1].default_value = peso
        return k
    c1, c2 = conta(vo, 0.75), conta(vo2, 0.25)
    alt = no(nt, 'ShaderNodeMath', operation='ADD', use_clamp=True); nt.links.new(c1.outputs[0], alt.inputs[0]); nt.links.new(c2.outputs[0], alt.inputs[1])
    rampa = no(nt, 'ShaderNodeValToRGB')
    rampa.color_ramp.elements[0].position = 0.15; rampa.color_ramp.elements[0].color = (0.1, 0.105, 0.11, 1)
    rampa.color_ramp.elements[1].position = 0.8; rampa.color_ramp.elements[1].color = (0.62, 0.64, 0.66, 1)
    nt.links.new(alt.outputs[0], rampa.inputs['Fac'])
    rug = no(nt, 'ShaderNodeMapRange'); nt.links.new(alt.outputs[0], rug.inputs['Value'])
    rug.inputs['To Min'].default_value = 0.85; rug.inputs['To Max'].default_value = 0.38
    return alt, rampa, rug


def bsdf_poroso(nt):
    tc = nt.nodes.get('coord') or no(nt, 'ShaderNodeTexCoord', name='coord')
    alt, cor, rug = poroso_sinais(nt, tc)
    bp = no(nt, 'ShaderNodeBump', **{'Strength': 1.0, 'Distance': 0.3})
    nt.links.new(alt.outputs[0], bp.inputs['Height'])
    bs = no(nt, 'ShaderNodeBsdfPrincipled', **{'Metallic': 1.0})
    nt.links.new(cor.outputs['Color'], bs.inputs['Base Color'])
    nt.links.new(rug.outputs['Result'], bs.inputs['Roughness'])
    nt.links.new(bp.outputs['Normal'], bs.inputs['Normal'])
    return bs


def mat_corpo_haste(limite, calcar, u, juncao, h0):
    """Corpo da haste: poroso entre a linha paralela ao corte do colo (em cima) e uma linha levemente
    oblíqua (embaixo), com o degrau da camada no limite; jateado (acetinado) fora dela."""
    m = bpy.data.materials.new('corpo'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = no(nt, 'ShaderNodeOutputMaterial')
    tc = no(nt, 'ShaderNodeTexCoord', name='coord')
    sep = no(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs['Vector'])
    def lin(cx, cz, k, mult):  # clamp((cx·X + cz·Z + k)·mult)
        a = no(nt, 'ShaderNodeMath', operation='MULTIPLY_ADD'); nt.links.new(sep.outputs['X'], a.inputs[0]); a.inputs[1].default_value = cx
        z = no(nt, 'ShaderNodeMath', operation='MULTIPLY'); nt.links.new(sep.outputs['Z'], z.inputs[0]); z.inputs[1].default_value = cz
        nt.links.new(z.outputs[0], a.inputs[2])
        b = no(nt, 'ShaderNodeMath', operation='ADD'); nt.links.new(a.outputs[0], b.inputs[0]); b.inputs[1].default_value = k
        c = no(nt, 'ShaderNodeMath', operation='MULTIPLY', use_clamp=True); nt.links.new(b.outputs[0], c.inputs[0]); c.inputs[1].default_value = mult
        return c
    # embaixo: y < limite + 0,22·x  ⇔  Z + 0,22·X + limite > 0
    s1 = lin(0.22, 1.0, limite, 4.0)
    # em cima: (p − calcar)·u < −1,5, com p = (X, −Z)  ⇔  −ux·X + uy·Z + (ux·cx + uy·cy − 1,5) > 0
    s2 = lin(-u[0], u[1], u[0] * calcar[0] + u[1] * calcar[1] - 1.5, 4.0)
    fac = no(nt, 'ShaderNodeMath', operation='MULTIPLY'); nt.links.new(s1.outputs[0], fac.inputs[0]); nt.links.new(s2.outputs[0], fac.inputs[1])
    alt, cor, rug = poroso_sinais(nt, tc)
    nz = no(nt, 'ShaderNodeTexNoise', **{'Scale': 30.0, 'Detail': 4.0}); nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    # altura total: degrau de 0,6 mm da camada + contas por cima; jateado só com o grão fino
    h1 = no(nt, 'ShaderNodeMath', operation='MULTIPLY_ADD'); nt.links.new(alt.outputs[0], h1.inputs[0]); h1.inputs[1].default_value = 0.5; h1.inputs[2].default_value = 0.6
    hp = no(nt, 'ShaderNodeMath', operation='MULTIPLY'); nt.links.new(h1.outputs[0], hp.inputs[0]); nt.links.new(fac.outputs[0], hp.inputs[1])
    hj = no(nt, 'ShaderNodeMath', operation='MULTIPLY'); nt.links.new(nz.outputs['Fac'], hj.inputs[0]); hj.inputs[1].default_value = 0.012
    ht = no(nt, 'ShaderNodeMath', operation='ADD'); nt.links.new(hp.outputs[0], ht.inputs[0]); nt.links.new(hj.outputs[0], ht.inputs[1])
    bp = no(nt, 'ShaderNodeBump', **{'Strength': 1.0, 'Distance': 0.55}); nt.links.new(ht.outputs[0], bp.inputs['Height'])
    mc = no(nt, 'ShaderNodeMixRGB'); nt.links.new(fac.outputs[0], mc.inputs['Fac'])
    mc.inputs['Color1'].default_value = (0.60, 0.62, 0.64, 1); nt.links.new(cor.outputs['Color'], mc.inputs['Color2'])
    mr = no(nt, 'ShaderNodeMapRange'); nt.links.new(fac.outputs[0], mr.inputs['Value'])
    mr.inputs['To Min'].default_value = 0.42; nt.links.new(rug.outputs['Result'], mr.inputs['To Max'])
    # colo polido além do corte (a partir de 2 mm do lado da cabeça); ombro acetinado entre as zonas
    alem = lin(u[0], -u[1], -(u[0] * juncao[0] + u[1] * juncao[1]) + 1.0, 0.5)
    # distância coronal ao eixo do colo: q = w·(p − h0), w = (−uy, ux), p = (X, −Z)
    q = no(nt, 'ShaderNodeMath', operation='MULTIPLY_ADD'); nt.links.new(sep.outputs['X'], q.inputs[0]); q.inputs[1].default_value = -u[1]
    qz = no(nt, 'ShaderNodeMath', operation='MULTIPLY'); nt.links.new(sep.outputs['Z'], qz.inputs[0]); qz.inputs[1].default_value = -u[0]
    nt.links.new(qz.outputs[0], q.inputs[2])
    q2 = no(nt, 'ShaderNodeMath', operation='ADD'); nt.links.new(q.outputs[0], q2.inputs[0]); q2.inputs[1].default_value = u[1] * h0[0] - u[0] * h0[1]
    qa = no(nt, 'ShaderNodeMath', operation='ABSOLUTE'); nt.links.new(q2.outputs[0], qa.inputs[0])
    qb = no(nt, 'ShaderNodeMath', operation='SUBTRACT'); qb.inputs[0].default_value = 9.0; nt.links.new(qa.outputs[0], qb.inputs[1])
    qc = no(nt, 'ShaderNodeMath', operation='MULTIPLY', use_clamp=True); nt.links.new(qb.outputs[0], qc.inputs[0]); qc.inputs[1].default_value = 0.6
    s3 = no(nt, 'ShaderNodeMath', operation='MULTIPLY'); nt.links.new(alem.outputs[0], s3.inputs[0]); nt.links.new(qc.outputs[0], s3.inputs[1])
    ombro = no(nt, 'ShaderNodeMath', operation='SUBTRACT', use_clamp=True); ombro.inputs[0].default_value = 1.0; nt.links.new(s2.outputs[0], ombro.inputs[1])
    ro = no(nt, 'ShaderNodeMapRange'); nt.links.new(ombro.outputs[0], ro.inputs['Value']); nt.links.new(mr.outputs['Result'], ro.inputs['To Min']); ro.inputs['To Max'].default_value = 0.24
    rf = no(nt, 'ShaderNodeMapRange'); nt.links.new(s3.outputs[0], rf.inputs['Value'])
    nt.links.new(ro.outputs['Result'], rf.inputs['To Min']); rf.inputs['To Max'].default_value = 0.07
    cf = no(nt, 'ShaderNodeMixRGB'); nt.links.new(s3.outputs[0], cf.inputs['Fac'])
    nt.links.new(mc.outputs['Color'], cf.inputs['Color1']); cf.inputs['Color2'].default_value = (0.78, 0.80, 0.82, 1)
    bs = no(nt, 'ShaderNodeBsdfPrincipled', **{'Metallic': 1.0})
    nt.links.new(cf.outputs['Color'], bs.inputs['Base Color'])
    nt.links.new(rf.outputs['Result'], bs.inputs['Roughness'])
    nt.links.new(bp.outputs['Normal'], bs.inputs['Normal'])
    nt.links.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return m


def mat_poroso_simples():
    m = bpy.data.materials.new('poroso'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = no(nt, 'ShaderNodeOutputMaterial')
    nt.links.new(bsdf_poroso(nt).outputs['BSDF'], out.inputs['Surface'])
    return m


def mat_polietileno():
    m = bpy.data.materials.new('polietileno'); m.use_nodes = True
    bs = m.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (0.86, 0.85, 0.80, 1)
    bs.inputs['Roughness'].default_value = 0.42
    bs.inputs['Subsurface'].default_value = 0.25
    bs.inputs['Subsurface Color'].default_value = (0.9, 0.88, 0.82, 1)
    bs.inputs['Subsurface Radius'].default_value = (1.2, 1.0, 0.8)
    return m


def mat_rx(densidade):
    """Material de projeção radiográfica: superfície transparente + absorção proporcional à espessura."""
    m = bpy.data.materials.new(f'rx{densidade}'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = no(nt, 'ShaderNodeOutputMaterial')
    tr = no(nt, 'ShaderNodeBsdfTransparent')
    ab = no(nt, 'ShaderNodeVolumeAbsorption', **{'Color': (0, 0, 0, 1), 'Density': densidade})
    nt.links.new(tr.outputs['BSDF'], out.inputs['Surface'])
    nt.links.new(ab.outputs['Volume'], out.inputs['Volume'])
    return m


# ----------------------------------------------------------------------------- cena e render
def preparar_cena(modo):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_denoising = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_depth = '8'
    w = bpy.data.worlds.new('mundo'); s.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    if modo == 'metal':
        s.cycles.samples = 96
        s.render.film_transparent = True
        s.render.image_settings.color_mode = 'RGBA'
        s.view_settings.view_transform = 'Filmic'
        s.view_settings.look = 'Medium High Contrast'
        # estúdio de fotografia de produto, procedural: chão escuro, horizonte cinza, teto claro e
        # duas faixas de softbox (reflexos limpos no metal polido, sem a sala do HDRI aparecendo)
        tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
        z01 = nt.nodes.new('ShaderNodeMath'); z01.operation = 'MULTIPLY_ADD'
        nt.links.new(sep.outputs['Z'], z01.inputs[0]); z01.inputs[1].default_value = 0.5; z01.inputs[2].default_value = 0.5
        rz = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(z01.outputs[0], rz.inputs['Fac'])
        e = rz.color_ramp.elements
        e[0].position = 0.0; e[0].color = (0.09, 0.095, 0.1, 1)
        e[1].position = 1.0; e[1].color = (0.9, 0.92, 0.95, 1)
        for pos, cor in ((0.42, (0.12, 0.125, 0.135, 1)), (0.55, (0.35, 0.37, 0.4, 1)), (0.7, (0.6, 0.62, 0.65, 1))):
            el = e.new(pos); el.color = cor
        # softboxes em volta (ângulo em torno de Z normalizado 0..1; a câmera fica em −Y = 0,25):
        # uma grande de frente e um pouco à esquerda, uma estreita à direita e um recorte atrás
        ang = nt.nodes.new('ShaderNodeMath'); ang.operation = 'ARCTAN2'
        nt.links.new(sep.outputs['Y'], ang.inputs[0]); nt.links.new(sep.outputs['X'], ang.inputs[1])
        ang01 = nt.nodes.new('ShaderNodeMath'); ang01.operation = 'MULTIPLY_ADD'
        nt.links.new(ang.outputs[0], ang01.inputs[0]); ang01.inputs[1].default_value = 1 / (2 * math.pi); ang01.inputs[2].default_value = 0.5
        rf = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(ang01.outputs[0], rf.inputs['Fac'])
        rf.color_ramp.interpolation = 'EASE'
        f = rf.color_ramp.elements
        f[0].position = 0.0; f[0].color = (0, 0, 0, 1); f[1].position = 1.0; f[1].color = (0, 0, 0, 1)
        for pos, cor in ((0.12, (0, 0, 0, 1)), (0.17, (1.6, 1.6, 1.65, 1)), (0.23, (1.8, 1.8, 1.85, 1)), (0.3, (0, 0, 0, 1)),
                         (0.33, (0, 0, 0, 1)), (0.355, (1.1, 1.1, 1.15, 1)), (0.38, (0, 0, 0, 1)),
                         (0.68, (0, 0, 0, 1)), (0.72, (0.9, 0.9, 0.95, 1)), (0.76, (0, 0, 0, 1))):
            el = f.new(pos); el.color = cor
        # a faixa vale só na altura média (nem chão nem teto)
        altura = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(z01.outputs[0], altura.inputs['Fac'])
        h = altura.color_ramp.elements
        h[0].position = 0.0; h[0].color = (0, 0, 0, 1); h[1].position = 1.0; h[1].color = (0, 0, 0, 1)
        for pos, cor in ((0.42, (0, 0, 0, 1)), (0.5, (1, 1, 1, 1)), (0.8, (1, 1, 1, 1)), (0.92, (0, 0, 0, 1))):
            el = h.new(pos); el.color = cor
        faixa = nt.nodes.new('ShaderNodeMixRGB'); faixa.blend_type = 'MULTIPLY'; faixa.inputs['Fac'].default_value = 1.0
        nt.links.new(rf.outputs['Color'], faixa.inputs['Color1']); nt.links.new(altura.outputs['Color'], faixa.inputs['Color2'])
        soma = nt.nodes.new('ShaderNodeMixRGB'); soma.blend_type = 'ADD'; soma.inputs['Fac'].default_value = 1.0
        nt.links.new(rz.outputs['Color'], soma.inputs['Color1']); nt.links.new(faixa.outputs['Color'], soma.inputs['Color2'])
        nt.links.new(soma.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.0
        # luz principal acima-esquerda-frente e contraluz suave à direita
        for nome, pos, forca, tam in (('chave', (-260, -320, 300), 2.2e6, 260), ('recorte', (300, 120, 120), 9e5, 200), ('baixo', (60, -300, -260), 4e5, 300)):
            ld = bpy.data.lights.new(nome, 'AREA'); ld.energy = forca; ld.size = tam
            ob = bpy.data.objects.new(nome, ld); s.collection.objects.link(ob); ob.location = pos
            ob.rotation_euler = (Vector((0, 0, 0)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    else:
        s.cycles.samples = 16
        s.render.film_transparent = False
        s.render.image_settings.color_mode = 'BW'
        s.view_settings.view_transform = 'Standard'
        s.cycles.transparent_max_bounces = 64
        s.cycles.max_bounces = 64
        bg.inputs['Color'].default_value = (1, 1, 1, 1); bg.inputs['Strength'].default_value = 1.0


def camera(xmin, ymin, w, h):
    """Câmera ortográfica que enquadra [xmin, xmin+w] × [ymin, ymin+h] (mm locais) com PXMM exato."""
    s = bpy.context.scene
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = max(w, h)
    cam = bpy.data.objects.new('cam', cd); s.collection.objects.link(cam)
    cam.location = (xmin + w / 2, -400, -(ymin + h / 2)); cam.rotation_euler = (math.radians(90), 0, 0)
    cd.clip_start = 1; cd.clip_end = 1000
    s.camera = cam
    s.render.resolution_x = round(w * PXMM); s.render.resolution_y = round(h * PXMM)
    s.render.resolution_percentage = 100


def renderizar(caminho):
    bpy.context.scene.render.filepath = caminho
    bpy.ops.render.render(write_still=True)


# ----------------------------------------------------------------------------- haste
def corpo_haste(t):
    sil = [(p['x'], p['y']) for p in t['silhueta']]
    ytop = min(p[1] for p in sil) + 0.02
    ybot = max(p[1] for p in sil) - 0.02
    calc_y, ponta_y = t['calcar']['y'], t['ponta']['y']
    def meia_espessura(y):
        # cunha plana: ~14 mm no perfil em cima, afinando para ~8 mm em baixo (valores didáticos)
        y1, y2 = calc_y + (ponta_y - calc_y) * 0.35, ponta_y - 8
        if y < y1:
            return 7.0 - 1.3 * suave((y - ytop) / (y1 - ytop))
        return 5.7 - 1.7 * suave((y - y1) / (y2 - y1))
    aneis, N = [], 340
    for i in range(N + 1):
        u = i / N
        y = ytop + (ybot - ytop) * (0.5 - 0.5 * math.cos(math.pi * u))
        iv = intervalo(sil, y)
        if not iv:
            continue
        xl, xm = iv
        a = (xm - xl) / 2
        h = meia_espessura(y)
        h *= math.sqrt(max(0.0, min(1.0, (y - ytop) / 2.2)))  # topo arredondado
        h = min(h, a * 1.05 + 0.4) if y > ponta_y - 10 else h  # ponta em bala
        n = 2.0 + 1.2 * (1 - suave((y - ytop) / (ponta_y - ytop)))  # mais reta em cima, redonda em baixo
        aneis.append([Vector((x, z, -y)) for (x, z) in superelipse((xl + xm) / 2, 0, max(a, 0.01), max(h, 0.01), n, 96)])
    v, f = loft(aneis)
    return malha('corpo', v, f), sil, ytop


def colo_e_cone(t, h0, u, sil):
    """Colo achatado com alargamento na base, colar, cone de encaixe 12/14 com ranhuras e ponta chanfrada."""
    ux, uy = u
    w = (-uy, ux)  # direção coronal perpendicular ao colo
    # onde o eixo do colo entra no corpo
    d = 0.0
    while not dentro(sil, h0[0] - ux * d, h0[1] - uy * d) and d < 80:
        d += 0.25
    ponta_cone = 2.0   # ponta do cone 2 mm antes do centro da cabeça com colo M (0)
    comp_cone, colar = 16.0, 1.4
    s_base_cone = ponta_cone + comp_cone
    s_colar = s_base_cone + colar
    s_entrada = d + 12.0     # base do colo bem dentro do corpo; a concordância vem do filete
    def P(sv, a, b):
        cx, cy = h0[0] - ux * sv, h0[1] - uy * sv
        return Vector((cx + w[0] * a, b, -(cy + w[1] * a)))
    aneis = []
    m = 96
    # colo: de s_entrada (largo, para fundir no corpo) até s_colar
    K = 60
    for i in range(K + 1):
        k = i / K
        sv = s_entrada + (s_colar - s_entrada) * k
        e = suave(k)
        a = 7.4 - (7.4 - 6.0) * e      # meia largura coronal: colo levemente cônico
        b = 5.6 - (5.6 - 4.9) * e      # meia espessura sagital (colo achatado)
        n = 2.6 - 0.5 * e
        aneis.append([P(sv, x, z) for (x, z) in superelipse(0, 0, a, b, n, m)])
    # colar e cone com ranhuras finas
    perfil = [(s_colar, 7.35), (s_colar - 0.4, 7.4), (s_base_cone + 0.25, 7.4), (s_base_cone, 7.05)]
    L = 220
    for i in range(1, L + 1):
        sv = s_base_cone - comp_cone * i / L
        r = 7.05 - (7.05 - 6.1) * (i / L)
        r -= 0.045 * (0.5 + 0.5 * math.cos(2 * math.pi * (s_base_cone - sv) / 0.42))
        perfil.append((sv, r))
    perfil += [(ponta_cone - 0.5, 5.6), (ponta_cone - 0.7, 4.2)]
    v, f = loft(aneis)
    colo = malha('colo', v, f)
    # cone (com colar) separado: não passa pelo remalhamento, para manter as ranhuras finas
    aneis_cone = [[P(sv, r * math.cos(2 * math.pi * j / m), r * math.sin(2 * math.pi * j / m)) for j in range(m)] for sv, r in [(s_colar + 0.6, 6.6)] + perfil]
    v, f = loft(aneis_cone)
    cone = malha('cone', v, f)
    juncao = Vector((h0[0] - ux * d, 0, -(h0[1] - uy * d)))
    return colo, cone, juncao


def furo_impactador(corpo, sil):
    x = -4.0
    ys = [p[1] for i, p in enumerate(sil) if abs(p[0] - x) < 1.2]
    ytop = min(ys)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=2.3, depth=14, location=(x, 0, -(ytop + 4)))
    cil = bpy.context.active_object
    bool_diferenca(corpo, cil)


def fundir_colo(corpo, colo, juncao, voxel=0.18, raio=13.0):
    """União sólida corpo + colo, remalhada em voxels; o filete vem de suavizar só a região da junção."""
    md = corpo.modifiers.new('uniao', 'BOOLEAN'); md.operation = 'UNION'; md.solver = 'EXACT'; md.object = colo
    bpy.context.view_layer.objects.active = corpo; bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.data.objects.remove(colo, do_unlink=True)
    rm = corpo.modifiers.new('voxel', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = voxel; rm.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=rm.name)
    bm = bmesh.new(); bm.from_mesh(corpo.data)
    perto = [v for v in bm.verts if (v.co - juncao).length < raio]
    pesos = {v: suave(1 - (v.co - juncao).length / raio) for v in perto}
    for _ in range(45):  # Laplaciano ponderado só na junção
        novos = {}
        for v in perto:
            viz = [e.other_vert(v).co for e in v.link_edges]
            if viz:
                novos[v] = v.co.lerp(sum(viz, Vector()) / len(viz), 0.6 * pesos[v])
        for v, c in novos.items():
            v.co = c
    for _ in range(2):  # passada leve geral contra o degrau dos voxels
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(corpo.data); bm.free()
    for p in corpo.data.polygons:
        p.use_smooth = True


def montar_haste(modelo, t, variante):
    """Constrói a geometria (uma vez) e devolve as peças com o papel de cada uma e o quadro da câmera."""
    h0 = next((v['centroCabeca0']['x'], v['centroCabeca0']['y']) for v in t['variantes'] if v['id'] == variante)
    u = (modelo['direcaoColo']['x'], modelo['direcaoColo']['y'])
    corpo, sil, ytop = corpo_haste(t)
    colo, cone, juncao = colo_e_cone(t, h0, u, sil)
    furo_impactador(corpo, sil)
    fundir_colo(corpo, colo, juncao)
    mats = {'metal': {corpo: mat_corpo_haste(t['limitePoroso'], (t['calcar']['x'], t['calcar']['y']), u, (juncao.x, -juncao.z), h0),
                      cone: mat_metal('polido', (0.78, 0.80, 0.82), 0.06)},
            'rx': {corpo: mat_rx(0.3), cone: mat_rx(0.3)}}
    xs = [p[0] for p in sil] + [h0[0] + 6]
    ys = [p[1] for p in sil] + [h0[1] - 8]
    xmin, xmax, ymin, ymax = min(xs) - 3, max(xs) + 3, min(ys) - 3, max(ys) + 3
    return mats, (xmin, ymin, xmax - xmin, ymax - ymin)


# ----------------------------------------------------------------------------- cabeça e cúpula
def montar_cabeca(diam):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=diam / 2, location=(0, 0, 0))
    ob = bpy.context.active_object; bpy.ops.object.shade_smooth()
    r = diam / 2 + 2
    return {'metal': {ob: mat_metal('espelho', (0.85, 0.86, 0.87), 0.025)}, 'rx': {ob: mat_rx(0.9)}}, (-r, -r, 2 * r, 2 * r)


def hemisferio(nome, r_ext, r_int, aba=0.0):
    """Casca hemisférica fechada (abertura para +Z), entre r_int e r_ext, com borda plana."""
    m, K = 128, 64
    aneis = []
    for i in range(K, -1, -1):  # externo: do polo (−Z) à borda
        th = (math.pi / 2) * i / K
        aneis.append([Vector((r_ext * math.sin(math.pi / 2 - th) * math.cos(2 * math.pi * j / m),
                              r_ext * math.sin(math.pi / 2 - th) * math.sin(2 * math.pi * j / m),
                              -r_ext * math.cos(math.pi / 2 - th) + aba)) for j in range(m)])
    for i in range(0, K + 1):  # interno: da borda ao polo
        th = (math.pi / 2) * i / K
        aneis.append([Vector((r_int * math.sin(math.pi / 2 - th) * math.cos(2 * math.pi * j / m),
                              r_int * math.sin(math.pi / 2 - th) * math.sin(2 * math.pi * j / m),
                              -r_int * math.cos(math.pi / 2 - th) + aba)) for j in range(m)])
    v, f = loft(aneis)
    return malha(nome, v, f)


def montar_cupula(diam, cabeca, espessura, anteversao=15.0):
    R = diam / 2
    concha = hemisferio('concha', R, R - espessura)
    # furos: três para parafuso em volta do polo e um apical rosqueado
    for k, (pol, az, rr) in enumerate(((0, 0, 3.0), (32, 200, 3.4), (32, 320, 3.4), (34, 80, 3.4))):
        a, b = math.radians(pol), math.radians(az)
        d = Vector((math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), -math.cos(a)))
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=rr, depth=espessura * 4, location=d * (R - espessura / 2))
        c = bpy.context.active_object; c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        bool_diferenca(concha, c)
    r_ins = R - espessura - 0.15
    inserto = hemisferio('inserto', r_ins, cabeca / 2 + 0.15, aba=0.6)
    # face interna e borda da concha polidas (segundo material); externa porosa
    indices = [1 if (p.center.length < R - espessura * 0.5 or p.center.z > -0.3) else 0 for p in concha.data.polygons]
    mats = {'metal': {concha: [mat_poroso_simples(), mat_metal('polido', (0.78, 0.80, 0.82), 0.1)], inserto: mat_polietileno()},
            'rx': {concha: [mat_rx(0.3), mat_rx(0.3)], inserto: mat_rx(0.012)}}
    for p, i in zip(concha.data.polygons, indices):
        p.material_index = i
    # abertura para "cima" da imagem (−y local = +Z), inclinada para a câmera (anteversão)
    for ob in (concha, inserto):
        ob.rotation_euler = (math.radians(anteversao), 0, 0)
    r = R + 2
    return mats, (-r, -r, 2 * r, 2 * r)



# ----------------------------------------------------------------------------- joelho (genérico, didático)
# Referencial: X médio-lateral, Y ântero-posterior (anterior = −Y, de frente para a câmera), Z proximal.
# Fêmur: corte distal em Z = 0; tíbia: corte tibial em Z = 0. Tamanho canônico de 70 mm de largura
# (o app escala pela linha de corte). Espessuras e formas são valores didáticos, não de um produto.
def catmull_pts(ctrl, por=10):
    out = []
    for i in range(len(ctrl) - 1):
        p0 = ctrl[max(i - 1, 0)]; p1 = ctrl[i]; p2 = ctrl[i + 1]; p3 = ctrl[min(i + 2, len(ctrl) - 1)]
        for k in range(por):
            t = k / por; t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in range(2)))
    out.append(ctrl[-1])
    return out


def prisma(nome, poli, eixo, a0, a1):
    """Extruda um polígono 2D (pode ser côncavo) ao longo de 'X' (poli em YZ) ou 'Y' (poli em XZ) ou 'Z' (poli em XY)."""
    bm = bmesh.new()
    def P(u, v, w):
        return {'X': (w, u, v), 'Y': (u, w, v), 'Z': (u, v, w)}[eixo]
    vs0 = [bm.verts.new(P(u, v, a0)) for u, v in poli]
    vs1 = [bm.verts.new(P(u, v, a1)) for u, v in poli]
    bm.faces.new(vs0[::-1]); bm.faces.new(vs1)
    n = len(poli)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vs0[i], vs0[j], vs1[j], vs1[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def volume(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data); v = bm.calc_volume(signed=True); bm.free(); return v


def bool_op(alvo, outro, op):
    va, vo = volume(alvo), volume(outro)
    md = alvo.modifiers.new('b', 'BOOLEAN'); md.operation = op; md.solver = 'EXACT'; md.object = outro
    bpy.context.view_layer.objects.active = alvo; bpy.ops.object.modifier_apply(modifier=md.name)
    if DEPURAR or not alvo.data.polygons:
        print('BOOL', alvo.name, op, outro.name, round(va), round(vo), '->', round(volume(alvo)), flush=True)
    bpy.data.objects.remove(outro, do_unlink=True)


def caixa(nome, x0, x1, y0, y1, z0, z1):
    return prisma(nome, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 'Z', z0, z1)


def tubo(nome, caminho, raio, m=48):
    """Tubo de seção circular ao longo de um caminho em YZ (x = 0)."""
    aneis = []
    for i, (y, z) in enumerate(caminho):
        a = caminho[max(i - 1, 0)]; b = caminho[min(i + 1, len(caminho) - 1)]
        t = Vector((0, b[0] - a[0], b[1] - a[1])).normalized()
        u = Vector((1, 0, 0)); v = t.cross(u).normalized()
        aneis.append([Vector((0, y, z)) + u * raio * math.cos(2 * math.pi * k / m) + v * raio * math.sin(2 * math.pi * k / m) for k in range(m)])
    vv, ff = loft(aneis)
    return malha(nome, vv, ff)


def remalhar(ob, voxel, passadas=3, fator=0.4):
    v0 = volume(ob)
    rm = ob.modifiers.new('v', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = voxel
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier=rm.name)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    for _ in range(passadas):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=fator, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons:
        p.use_smooth = True
    v1 = volume(ob)
    if abs(v1 - v0) > 0.06 * abs(v0):
        raise RuntimeError(f'remalhamento de {ob.name} mudou o volume: {v0:.0f} -> {v1:.0f}')


INTERNO_FEMUR = [(-29, 44), (-29, 11), (-18, 0), (16, 0), (27, 11), (27, 35)]


def montar_femur():
    ext = catmull_pts([(-32.6, 44), (-34.6, 30), (-35.6, 16), (-33.5, 3), (-26.5, -5.6), (-14, -9.2), (0, -9.6),
                       (12, -9.2), (23.5, -5.4), (31.5, 3.5), (34.8, 14), (34.4, 25.5), (31.2, 33.6)], 12)
    perfil = ext + [(29.2, 35.4), (27, 35)] + INTERNO_FEMUR[::-1][1:] + [(-30.6, 45.2)]
    corpo = prisma('femur', perfil, 'X', -35, 35)
    # contorno coronal: dois côndilos arredondados (raio ~22 mm) e escudo que afina para cima
    cor = []
    for i in range(0, 141):
        x = -35 + i * 0.5
        cor.append((x, -9.8 + 0.022 * (abs(x) - 18) ** 2 - 0.3))
    lados = []
    for z in range(4, 62, 2):
        lados.append(35 - max(0, z - 20) * 0.36)
    env = cor + [(lados[k], z) for k, z in enumerate(range(4, 62, 2))] + [(-lados[k], z) for k, z in reversed(list(enumerate(range(4, 62, 2))))]
    envelope = prisma('envelope', [(x, z) for x, z in env], 'Y', -60, 60)
    bool_op(corpo, envelope, 'INTERSECT')
    # entalhe intercondilar (aberto atrás e embaixo), terminando antes do sulco troclear
    bool_op(corpo, caixa('entalhe', -9.5, 9.5, -5, 60, -20, 26), 'DIFFERENCE')
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=9.5, depth=60, location=(0, -5, 3))
    bool_op(corpo, bpy.context.active_object, 'DIFFERENCE')
    # sulco troclear: tubo de raio 16 cujo eixo corre 12,5 mm fora da face anterior/distal (sulco de ~3,5 mm)
    cam = [p for p in ext if p[0] < -4]
    off = []
    for i, (y, z) in enumerate(cam):
        a = cam[max(i - 1, 0)]; b = cam[min(i + 1, len(cam) - 1)]
        ty, tz = b[0] - a[0], b[1] - a[1]; L = math.hypot(ty, tz) or 1
        ny, nz = tz / L, -ty / L
        if ny * (y - 0) + nz * (z - 15) < 0:
            ny, nz = -ny, -nz
        off.append((y + ny * 12.5, z + nz * 12.5))
    off = [(off[0][0] - 2, off[0][1] + 12)] + off + [(off[-1][0] + 8, off[-1][1] - 1)]
    bool_op(corpo, tubo('troclea', off, 16.0), 'DIFFERENCE')
    # facetas laterais do escudo anterior inclinadas para trás (corte axial convexo)
    axial = [(x, -36.6 + 0.0042 * x * x) for x in [i * 0.5 - 36 for i in range(145)]] + [(36, 60), (-36, 60)]
    bool_op(corpo, prisma('axial', axial, 'Z', -20, 60), 'INTERSECT')
    # pinos de fixação na face distal interna
    for x in (-17, 17):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=3.6, depth=14, location=(x, 1.5, 6.5))
        pino = bpy.context.active_object
        bool_op(corpo, pino, 'UNION')
    remalhar(corpo, 0.2, 10, 0.5)
    # acabamento: articular polida; superfícies de corte (encostadas no osso) jateadas
    def dist_seg(p, a, b):
        ab = (b[0] - a[0], b[1] - a[1]); ap = (p[0] - a[0], p[1] - a[1])
        t = max(0, min(1, (ap[0] * ab[0] + ap[1] * ab[1]) / (ab[0] ** 2 + ab[1] ** 2)))
        return math.hypot(ap[0] - t * ab[0], ap[1] - t * ab[1])
    segs = list(zip(INTERNO_FEMUR[:-1], INTERNO_FEMUR[1:]))
    idx = []
    for pg in corpo.data.polygons:
        c = pg.center
        perto = min(dist_seg((c.y, c.z), a, b) for a, b in segs) < 0.9 or (abs(abs(c.x) - 17) < 4.2 and c.z > 0.3 and -3 < c.y < 6)
        idx.append(1 if perto else 0)
    for pg, i in zip(corpo.data.polygons, idx):
        pg.material_index = i
    mats = {'metal': {corpo: [mat_metal('cocr', (0.80, 0.81, 0.83), 0.05), mat_metal('jateado', (0.6, 0.62, 0.64), 0.45, 30, 0.08)]},
            'rx': {corpo: [mat_rx(0.45), mat_rx(0.45)]}}
    return mats, (-38, -48, 76, 60)


def contorno_tibial(a, b, n=2.6, m=160):
    pts = superelipse(0, 0, a, b, n, m)
    return [(x, y * (1.0 - 0.06 * (x / a)) - 0.0) for x, y in pts]


def montar_tibia():
    A, B = 36.0, 24.5
    bandeja = prisma('bandeja', contorno_tibial(A, B), 'Z', 0, 4.4)
    # rebaixo onde o inserto trava, deixando a borda periférica de 1,6 mm
    bool_op(bandeja, prisma('miolo', contorno_tibial(A - 1.6, B - 1.6), 'Z', 3.2, 9), 'DIFFERENCE')
    # recorte posterior para o ligamento cruzado posterior
    bool_op(bandeja, caixa('lcp', -8, 8, 15.5, 40, -3, 9), 'DIFFERENCE')
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=8, depth=20, location=(0, 15.5, 2))
    bool_op(bandeja, bpy.context.active_object, 'DIFFERENCE')
    # quilha cônica com ponta em bala e duas aletas
    aneis = []
    for i in range(41):
        z = -38 * i / 40
        r = 8.0 - 2.8 * (i / 40)
        aneis.append([Vector((r * math.cos(2 * math.pi * k / 64), -2 + r * math.sin(2 * math.pi * k / 64), z + 0.5)) for k in range(64)])
    for i in range(1, 9):
        t = i / 8
        r = 5.2 * math.sqrt(max(0.0, 1 - t * t))
        aneis.append([Vector((r * math.cos(2 * math.pi * k / 64), -2 + r * math.sin(2 * math.pi * k / 64), -37.5 - 4.5 * t)) for k in range(64)])
    vv, ff = loft(aneis)
    quilha = malha('quilha', vv, ff)
    for sx in (-1, 1):
        aleta = prisma('aleta', [(0, 0.2), (sx * 24, 0.2), (sx * 7, -26)], 'Y', -3.1, -0.9)
        bool_op(quilha, aleta, 'UNION')
    bool_op(bandeja, quilha, 'UNION')
    remalhar(bandeja, 0.18, 3, 0.4)
    mats = {'metal': {bandeja: mat_metal('tray', (0.72, 0.74, 0.76), 0.22, 30, 0.05)}, 'rx': {bandeja: mat_rx(0.3)}}
    return mats, (-38, -6, 76, 50)


def montar_inserto():
    A, B = 34.3, 22.8
    ins = prisma('inserto', contorno_tibial(A, B), 'Z', 3.0, 10.0)
    bool_op(ins, caixa('lcp', -8.5, 8.5, 14.5, 40, 0, 14), 'DIFFERENCE')
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=8.5, depth=20, location=(0, 14.5, 6))
    bool_op(ins, bpy.context.active_object, 'DIFFERENCE')
    for x in (-18.5, 18.5):  # taças articulares côncavas e a eminência entre elas
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=38, location=(x, 1, 10 + 38 - 3.2))
        bool_op(ins, bpy.context.active_object, 'DIFFERENCE')
    # (o remalhamento em voxels some com esta peça fina; fica a malha exata com sombreamento por ângulo)
    ins.data.use_auto_smooth = True; ins.data.auto_smooth_angle = math.radians(35)
    for p in ins.data.polygons:
        p.use_smooth = True
    mats = {'metal': {ins: mat_polietileno()}, 'rx': {ins: mat_rx(0.012)}}
    return mats, (-38, -12, 76, 11)


# ----------------------------------------------------------------------------- lote
def tarefas():
    for peca in ('femur', 'tibia', 'inserto'):
        yield ('joelho', peca)
    for mod in GEOM['hastes']:
        for t in mod['tamanhos']:
            for v in t['variantes']:
                yield ('haste', mod['id'], t['rotulo'], v['id'])
    for d in GEOM['cabecasMm']:
        yield ('cabeca', str(d))
    for c in GEOM['cupulas']:
        for d in c['diametros']:
            for cab in GEOM['cabecasMm']:
                if cab <= d - 2 * c['espessuraConchaMm'] - 6:
                    yield ('cupula', str(d), str(cab))


def aplicar_materiais(mats):
    for ob, m in mats.items():
        ob.data.materials.clear()
        for x in (m if isinstance(m, list) else [m]):
            ob.data.materials.append(x)


def executar(tarefa):
    t0 = time.time()
    limpar()
    if tarefa[0] == 'haste':
        mod = next(m for m in GEOM['hastes'] if m['id'] == tarefa[1])
        t = next(x for x in mod['tamanhos'] if x['rotulo'] == tarefa[2])
        mats, quadro = montar_haste(mod, t, tarefa[3])
    elif tarefa[0] == 'cabeca':
        mats, quadro = montar_cabeca(float(tarefa[1]))
    elif tarefa[0] == 'joelho':
        mats, quadro = {'femur': montar_femur, 'tibia': montar_tibia, 'inserto': montar_inserto}[tarefa[1]]()
    else:
        c = GEOM['cupulas'][0]
        mats, quadro = montar_cupula(float(tarefa[1]), float(tarefa[2]), c['espessuraConchaMm'])
    print('MODELO', round(time.time() - t0, 1), 's', flush=True)
    if DEPURAR:
        for o in bpy.context.scene.objects:
            if o.type == 'MESH':
                print('OBJ', o.name, len(o.data.vertices), round(volume(o)), [round(v, 1) for v in o.dimensions], flush=True)
    camera(*quadro)
    feitos = {}
    for modo in ('metal', 'rx'):
        for ob in [o for o in bpy.context.scene.objects if o.type == 'LIGHT']:
            bpy.data.objects.remove(ob, do_unlink=True)
        preparar_cena(modo)
        aplicar_materiais(mats[modo])
        nome = '-'.join(tarefa) + f'-{modo}.png'
        t0 = time.time()
        renderizar(os.path.join(SAIDA, nome))
        print('RENDER', modo, round(time.time() - t0, 1), 's', flush=True)
        feitos[modo] = nome
    return feitos, quadro


def exportar_glb():
    """Componentes do joelho em GLB para a cena 3D (malha reduzida, material simples: a cor e o
    brilho vêm do three.js). glTF é Y para cima: X = médio-lateral, Y = proximal, Z = anterior."""
    for peca, alvo in (('femur', 30000), ('tibia', 24000), ('inserto', 12000)):
        limpar()
        mats, _ = {'femur': montar_femur, 'tibia': montar_tibia, 'inserto': montar_inserto}[peca]()
        ob = next(iter(mats['metal']))
        ob.data.materials.clear()
        n = len(ob.data.polygons)
        if n > alvo:
            dm = ob.modifiers.new('reduzir', 'DECIMATE'); dm.ratio = alvo / n
            bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier=dm.name)
        m = bpy.data.materials.new('polietileno' if peca == 'inserto' else 'metal')
        ob.data.materials.append(m)
        for o in bpy.context.scene.objects:
            o.select_set(o == ob)
        caminho = os.path.join(SAIDA, f'joelho-{peca}.glb')
        bpy.ops.export_scene.gltf(filepath=caminho, export_format='GLB', use_selection=True, export_normals=True,
                                  export_texcoords=False, export_materials='EXPORT', export_yup=True)
        print('GLB', peca, len(ob.data.polygons), os.path.getsize(caminho), flush=True)


if FILTRO == 'glb':
    exportar_glb()
    sys.exit(0)

manifesto_caminho = os.path.join(SAIDA, 'manifesto.json')
manifesto = json.load(open(manifesto_caminho)) if os.path.exists(manifesto_caminho) else {}
for tarefa in tarefas():
    chave = ':'.join(tarefa)
    if FILTRO != 'tudo' and not chave.startswith(FILTRO):
        continue
    feitos, (x0, y0, w, h) = executar(tarefa)
    manifesto[chave] = {'metal': feitos['metal'], 'rx': feitos['rx'], 'xmin': x0, 'ymin': y0, 'largura': w, 'altura': h, 'pxPorMm': PXMM}
    json.dump(manifesto, open(manifesto_caminho, 'w'), indent=1)
    print('FEITO', chave, flush=True)
