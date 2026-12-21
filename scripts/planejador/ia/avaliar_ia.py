"""
Avaliação honesta de uma rede (ONNX) contra o motor atual do Medir sozinho, nas radiografias de licença aberta já
marcadas no repositório (docs/planejador/IA-AVALIACAO.md explica tudo).

Hoje mede o CENTRO e o DIÂMETRO DA CABEÇA FEMORAL na pelve AP, com uma rede de segmentação no formato do SegFormer
(saída `logits` [1, C, h, w]); o gabarito é o ponto médio de cabecaA/cabecaB (bordas opostas da cabeça, lado esquerdo
da imagem) e de cabecaCA/cabecaCB (lado direito). O motor atual (por atlas, deixa um de fora) é medido no mesmo
gabarito, a partir das posições que ele propôs para cabecaA e cabecaB.

Passo 1, o gabarito e o motor atual (no repositório, ~15 s):
  AVALIAR_MOTOR=1 AVALIAR_FERRAMENTA=transtrocanterica,colo-femur#1 SEM_CLASSIF=1 \
    SAIDA_AVALIACAO=/Users/talesroberto/oq-ia/motor-atual.json \
    nice -n 15 npx vitest run -c vite.planejador.config.ts planejador/testes/medirSozinhoAvaliacao.test.ts
Passo 2, a rede (CPU, ~3 s por imagem no Mac; no PC, troque o provedor para CUDAExecutionProvider):
  nice -n 10 python -I scripts/planejador/ia/avaliar_ia.py --gabarito /Users/talesroberto/oq-ia/motor-atual.json \
    --modelo /Users/talesroberto/oq-ia/modelos/pelvitect-seg.onnx --saida docs/planejador/ia-avaliacao.json

Classes da cabeça: --classes-cabeca 9,10 (pelvitect-seg: 9 = cabeça femoral direita, 10 = esquerda). Nenhuma imagem
sai do computador; nenhum peso vai para o git.
"""
import argparse
import json
import math
import os
import statistics
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image

MEDIA = np.array([0.485, 0.456, 0.406], dtype=np.float32)
DESVIO = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def rodar(sessao, caminho, lado):
    im = Image.open(caminho).convert('RGB')
    x = np.asarray(im.resize((lado, lado), Image.BILINEAR), dtype=np.float32) / 255.0
    x = ((x - MEDIA) / DESVIO).transpose(2, 0, 1)[None]
    logits = sessao.run(None, {sessao.get_inputs()[0].name: x})[0][0]  # C, h, w
    return im.size, logits


def componentes(mascara):
    """Maior componente conexa (4-vizinhança) de uma máscara booleana pequena (128x128)."""
    h, w = mascara.shape
    rot = np.zeros((h, w), dtype=np.int32)
    melhor, tam_melhor, n = 0, 0, 0
    for y0 in range(h):
        for x0 in range(w):
            if not mascara[y0, x0] or rot[y0, x0]:
                continue
            n += 1
            pilha, tam = [(y0, x0)], 0
            rot[y0, x0] = n
            while pilha:
                y, x = pilha.pop()
                tam += 1
                for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= yy < h and 0 <= xx < w and mascara[yy, xx] and not rot[yy, xx]:
                        rot[yy, xx] = n
                        pilha.append((yy, xx))
            if tam > tam_melhor:
                melhor, tam_melhor = n, tam
    return rot == melhor if melhor else mascara & False


def circulo(prob, sx, sy):
    """Centro e diâmetro de uma mancha: centróide ponderado pela probabilidade e diâmetro de área equivalente."""
    ys, xs = np.nonzero(prob > 0)
    if len(xs) < 4:
        return None
    pesos = prob[ys, xs]
    cx = float((xs + 0.5) @ pesos / pesos.sum()) * sx
    cy = float((ys + 0.5) @ pesos / pesos.sum()) * sy
    area = float(pesos.sum()) * sx * sy
    return {'x': cx, 'y': cy, 'diam': 2 * math.sqrt(area / math.pi)}


def cabecas(logits, classes, w, h):
    """As cabeças achadas pela rede, em px do gabarito (w x h), com a confiança média da classe."""
    e = np.exp(logits - logits.max(0, keepdims=True))
    p = e / e.sum(0, keepdims=True)
    arg = p.argmax(0)
    ch, cw = arg.shape
    out = []
    for c in classes:
        m = componentes(arg == c)
        if m.sum() < 4:
            continue
        r = circulo(np.where(m, 1.0, 0.0), w / cw, h / ch)
        if r:
            r['classe'] = c
            r['conf'] = float(p[c][m].mean())
            out.append(r)
    return out


def eixos(logits, classes, w, h):
    """Eixo da diáfise de cada fêmur proximal achado: a linha pelos pontos médios de cada linha da metade de baixo da
    mancha (em px do gabarito). Volta [(x_medio, (ponto, direção unitária))]."""
    arg = logits.argmax(0)
    ch, cw = arg.shape
    sx, sy = w / cw, h / ch
    out = []
    for c in classes:
        m = componentes(arg == c)
        ys = np.nonzero(m.any(1))[0]
        if len(ys) < 8:
            continue
        meio = (ys.min() + ys.max()) / 2
        pts = [((np.nonzero(m[y])[0].mean() + 0.5) * sx, (y + 0.5) * sy) for y in ys if y >= meio]
        P = np.array(pts)
        c0 = P.mean(0)
        _, _, vt = np.linalg.svd(P - c0)
        out.append((float(c0[0]), (c0, vt[0])))
    return out


def perp(p, linha):
    c0, d = linha
    v = np.array([p['x'], p['y']]) - c0
    return float(abs(v[0] * d[1] - v[1] * d[0]))


def dist(a, b):
    return math.hypot(a['x'] - b['x'], a['y'] - b['y'])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--gabarito', required=True)
    ap.add_argument('--modelo', required=True)
    ap.add_argument('--saida', default='')
    ap.add_argument('--raiz', default=os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')))
    ap.add_argument('--lado', type=int, default=512)
    ap.add_argument('--classes-cabeca', default='9,10')
    ap.add_argument('--classes-femur', default='11,12', help='fêmur proximal (para o eixo da diáfise); vazio = não mede')
    a = ap.parse_args()

    g = json.load(open(a.gabarito))
    cc = [int(c) for c in a.classes_cabeca.split(',') if c]
    cf = [int(c) for c in a.classes_femur.split(',') if c]
    opcoes = ort.SessionOptions()
    opcoes.intra_op_num_threads = 2
    sessao = ort.InferenceSession(a.modelo, opcoes, providers=['CPUExecutionProvider'])

    # o motor atual: posição proposta e erro perpendicular de cada marco por (alvo, ferramenta), só os colocados
    media = g['limiares']['media']
    motor, motor_perp = {}, {}
    for l in g['linhas']:
        if l['tipo'] == 'outros' and l.get('p') and l['conf'] >= media:
            motor.setdefault((l['alvo'], l['ferramenta']), {})[l['marco']] = l['p']
            motor_perp[(l['alvo'], l['ferramenta'], l['marco'])] = l.get('perpPx')

    def erro(px, gd, mm):
        return {'px': round(px, 1), 'mm': round(px * mm, 1) if mm else None, 'pctDiam': round(100 * px / gd, 1) if gd else None}

    cab, eix, feitas = [], [], {}
    for alvo in g['alvos']:
        mk = alvo['marcos']
        if alvo['arquivo'] not in feitas:
            _, logits = rodar(sessao, os.path.join(a.raiz, alvo['arquivo']), a.lado)
            feitas[alvo['arquivo']] = (cabecas(logits, cc, alvo['w'], alvo['h']), eixos(logits, cf, alvo['w'], alvo['h']))
        achadas, eixos_rede = feitas[alvo['arquivo']]
        mm = alvo['mmPx'] if isinstance(alvo['mmPx'], (int, float)) and alvo['mmPx'] == alvo['mmPx'] else None
        mt = motor.get((alvo['id'], alvo['ferramenta']), {})
        esq = lambda p: p['x'] < alvo['w'] / 2  # noqa: E731
        for lado, ka, kb, da, db in (('esquerda da imagem', 'cabecaA', 'cabecaB', 'diafA', 'diafB'),
                                     ('direita da imagem', 'cabecaCA', 'cabecaCB', 'diafCA', 'diafCB')):
            # centro da cabeça femoral
            if ka in mk and kb in mk:
                ga, gb = mk[ka], mk[kb]
                gc = {'x': (ga['x'] + gb['x']) / 2, 'y': (ga['y'] + gb['y']) / 2}
                gd = dist(ga, gb)
                # a cabeça da rede mais perto do gabarito, só do mesmo lado da imagem (não premia achar a do outro lado)
                mesmo = [c for c in achadas if esq(c) == esq(gc)]
                rede = min(mesmo, key=lambda c: dist(c, gc)) if mesmo else None
                mc = {'x': (mt[ka]['x'] + mt[kb]['x']) / 2, 'y': (mt[ka]['y'] + mt[kb]['y']) / 2} if ka in mt and kb in mt else None
                cab.append({'alvo': alvo['id'], 'ferramenta': alvo['ferramenta'], 'lado': lado, 'diamGabPx': round(gd, 1),
                            'rede': erro(dist(rede, gc), gd, mm) if rede else None, 'motor': erro(dist(mc, gc), gd, mm) if mc else None})
            # eixo da diáfise: distância perpendicular dos dois pontos do gabarito à linha proposta
            if da in mk and db in mk:
                gmeio = {'x': (mk[da]['x'] + mk[db]['x']) / 2, 'y': (mk[da]['y'] + mk[db]['y']) / 2}
                mesmo = [e for x, e in eixos_rede if (x < alvo['w'] / 2) == esq(gmeio)]
                rede = max(perp(mk[da], mesmo[0]), perp(mk[db], mesmo[0])) if len(mesmo) == 1 else None
                pm = [motor_perp.get((alvo['id'], alvo['ferramenta'], k)) for k in (da, db)]
                mot = max(pm) if all(isinstance(v, (int, float)) for v in pm) else None
                eix.append({'alvo': alvo['id'], 'ferramenta': alvo['ferramenta'], 'lado': lado,
                            'rede': erro(rede, 0, mm) if rede is not None else None, 'motor': erro(mot, 0, mm) if mot is not None else None})

    for nome, ls in (('CENTRO DA CABEÇA', cab), ('EIXO DA DIÁFISE (pior dos 2 pontos, perpendicular)', eix)):
        print('\n' + nome)
        for l in ls:
            f = lambda e: f"{e['mm']:>5} mm" if e and e['mm'] is not None else (f"{e['px']:>5} px" if e else '    -   ')  # noqa: E731
            print(f"  {l['alvo']:<30} {l['ferramenta']:<18} {l['lado']:<18} rede {f(l['rede'])}   motor {f(l['motor'])}")

    def resumo(ls, chave):
        v = [l[chave]['mm'] for l in ls if l[chave] and l[chave]['mm'] is not None]
        return {'medidos': sum(1 for l in ls if l[chave]), 'de': len(ls), 'medianaMm': round(statistics.median(v), 1) if v else None,
                'abaixo5mm': f"{sum(x < 5 for x in v)}/{len(v)}", 'piorMm': max(v) if v else None}

    res = {'modelo': os.path.basename(a.modelo), 'nota': 'mm pela escala do caso (nas pelves extras, cabeça suposta de 45 mm)',
           'cabeca': {'rede': resumo(cab, 'rede'), 'motor': resumo(cab, 'motor'), 'linhas': cab},
           'eixo': {'rede': resumo(eix, 'rede'), 'motor': resumo(eix, 'motor'), 'linhas': eix}}
    print(json.dumps({k: {'rede': res[k]['rede'], 'motor': res[k]['motor']} for k in ('cabeca', 'eixo')}, ensure_ascii=False))
    if a.saida:
        json.dump(res, open(a.saida, 'w'), ensure_ascii=False, indent=1)
    sys.exit(0 if cab or eix else 1)


if __name__ == '__main__':
    main()
