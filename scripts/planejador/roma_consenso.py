"""Consenso experimental do joelho lateral e métrica offline da pelve. Sem rotas HTTP ou ativação automática."""
from collections import OrderedDict
from dataclasses import dataclass
from hashlib import sha256
from math import hypot

import numpy as np
from PIL import Image, ImageOps

NOMES = ('articularSup', 'articularInf', 'patelaInf', 'tuberosidade', 'patelaSup')
MIN_REFERENCIAS = 14
# RELATORIO.md do PC, seção 5, joelho, ajuste com todas as imagens (não validação externa).
TAU_PCT = 1.5
PI = 0.10


def exigir_cuda(dispositivo):
    if dispositivo != 'cuda':
        raise RuntimeError('O consenso experimental requer CUDA. Os limites não foram validados na CPU.')


class CacheReferencias:
    """LRU de um único motor, protegido pela trava do próprio motor."""
    def __init__(self, capacidade=16):
        if capacidade < 1:
            raise ValueError('Capacidade inválida.')
        self.capacidade = capacidade
        self.itens = OrderedDict()

    def obter(self, im, calcular):
        # Pixels depois da orientação canônica. Não usar a chave simétrica de deduplicação.
        chave = (im.mode, im.size, sha256(im.tobytes()).digest())
        if chave in self.itens:
            self.itens.move_to_end(chave)
        else:
            self.itens[chave] = calcular(im)
            if len(self.itens) > self.capacidade:
                self.itens.popitem(last=False)
        return self.itens[chave]


@dataclass(frozen=True)
class Referencia:
    id: str
    imagem: Image.Image
    pontos: dict[str, tuple[float, float]]
    esquema: str = 'knee_lateral_oq5_v1'


def _identidade(im):
    # Compara pixels RGB nas duas orientações, sem depender do nome ou dos metadados.
    hashes = [sha256(x.tobytes()).digest() for x in (im, ImageOps.mirror(im))]
    return im.size, min(hashes)


def _preparar(alvo, id_alvo, referencias):
    ids, pixels = {id_alvo}, {_identidade(alvo)}
    prontas = []
    for ref in referencias:
        if ref.esquema != 'knee_lateral_oq5_v1' or set(ref.pontos) != set(NOMES):
            raise ValueError('Exige cinco marcos do joelho em perfil.')
        if not ref.id.strip() or ref.id != ref.id.strip():
            raise ValueError('Identificador de referência inválido.')
        im = ref.imagem.convert('RGB')
        chave = _identidade(im)
        if ref.id in ids or chave in pixels:
            continue
        ids.add(ref.id)
        pixels.add(chave)
        pts = np.array([ref.pontos[n] for n in NOMES], dtype=float)
        if (pts.shape != (5, 2) or not np.isfinite(pts).all() or
                (pts < 0).any() or (pts >= im.size).any() or np.linalg.matrix_rank(pts - pts.mean(0)) < 2):
            raise ValueError('Anotação inválida ou degenerada.')
        # dados.py do PC orienta a referência pela relação articularInf/patelaInf.
        if pts[1, 0] < pts[2, 0]:
            im = ImageOps.mirror(im)
            pts[:, 0] = im.width - 1 - pts[:, 0]
        prontas.append((im, pts))
    if len(prontas) < MIN_REFERENCIAS:
        raise ValueError('São necessárias ao menos 14 referências distintas, excluído o alvo.')
    return prontas


def _medir_eixo_pelve(pares, lado, tamanho):
    """Pares já filtrados pelo avaliador (sem o paciente alvo), uma orientação por vez."""
    if lado not in ('D', 'E') or len(tamanho) != 2 or min(tamanho) <= 0 or not np.isfinite(tamanho).all():
        raise ValueError('Lado ou dimensões inválidas.')
    nomes = ('eixoProximal' + lado, 'eixoDistal' + lado)
    pontos = {n: [] for n in nomes}
    for par in pares:
        for n in nomes:
            if n in par['nomes']:
                pontos[n].append(par['pred'][par['nomes'].index(n)])
    if not all(pontos.values()):
        return {}, {}, ['ausente:' + n for n in nomes if not pontos[n]]
    centro = {}
    for n, valores in pontos.items():
        p = np.asarray(valores, dtype=float)
        if p.shape != (len(valores), 2) or not np.isfinite(p).all():
            raise ValueError('Previsões inválidas para o eixo.')
        centro[n] = np.median(p, axis=0)
    dx, dy = centro[nomes[1]] - centro[nomes[0]]
    comprimento = hypot(dx, dy)
    # Ajuste exploratório C3.
    if comprimento < max(1, 0.10 * tamanho[1]):
        return {}, {}, ['eixo_curto']
    normal = np.array([-dy, dx]) / comprimento
    dispersao = {n: 100 * float(np.median(np.abs((pontos[n] - centro[n]) @ normal))) / hypot(*tamanho)
                 for n in nomes}
    return centro, dispersao, []


def dispersao_eixo_pelve(pares, lado, tamanho):
    """Métrica bruta C4 para calibração. Não fornece coordenadas para desenho."""
    return _medir_eixo_pelve(pares, lado, tamanho)[1]


def consenso_eixo_pelve(pares, lado, tamanho, *, procrustes_normalizado, pi, tau_pct):
    """Saída offline por lado. O avaliador fornece os limites da dobra e o erro da imagem."""
    if not all(np.isfinite(v) and v >= 0 for v in (procrustes_normalizado, pi, tau_pct)):
        raise ValueError('Procrustes ou limites inválidos.')
    centro, dispersao, motivos = _medir_eixo_pelve(pares, lado, tamanho)
    if procrustes_normalizado > pi:
        motivos.append('procrustes')
    for nome, p in centro.items():
        if (p < 0).any() or (p >= tamanho).any():
            motivos.append('fora_da_imagem:' + nome)
        if dispersao[nome] > tau_pct:
            motivos.append('dispersao:' + nome)
    # Uma extremidade isolada nunca define uma linha.
    eixo = {} if motivos else {nome: p.tolist() for nome, p in centro.items()}
    return dict(eixo=eixo, motivos=motivos)


def consenso_joelho(alvo, id_alvo, referencias, codificar, transferir, *, codificar_ref=None):
    """Recebe imagens PIL com EXIF já aplicado e pontos no mesmo quadro. Não altera o plano."""
    if not id_alvo.strip() or id_alvo != id_alvo.strip():
        raise ValueError('Identificador do alvo inválido.')
    alvo = alvo.convert('RGB')
    if len(set(alvo.convert('L').getextrema())) == 1:
        raise ValueError('Imagem uniforme.')
    refs = _preparar(alvo, id_alvo, referencias)
    # Mantém apenas o alvo em ambas as orientações e uma referência por vez no dispositivo.
    alvos = [codificar(alvo), codificar(ImageOps.mirror(alvo))]
    previsoes, erros, normas = [[], []], [[], []], []
    for im, pontos in refs:
        fonte = (codificar_ref or codificar)(im)
        normas.append(np.linalg.norm(pontos - pontos.mean(0)))
        for espelho, destino in enumerate(alvos):
            pred, proc = transferir(fonte, destino, pontos, im.size, alvo.size)
            pred = np.array(pred, dtype=float, copy=True)
            if pred.shape != (5, 2) or not np.isfinite(pred).all() or not np.isfinite(proc) or proc < 0:
                raise ValueError('Par inválido. Consenso suspenso nas duas orientações.')
            if espelho:
                pred[:, 0] = alvo.width - 1 - pred[:, 0]
            # Mesma quantização do arquivo intermediário de rodar.py.
            previsoes[espelho].append(pred.round(2))
            erros[espelho].append(round(float(proc), 5))
        del fonte

    lado = int(np.argmin(np.median(erros, axis=1)))
    proc_img = float(np.median(np.asarray(erros[lado]) / normas))
    matriz = np.asarray(previsoes[lado])
    centro = np.median(matriz, axis=0)
    dist = np.linalg.norm(matriz - centro, axis=2)
    dispersao = 100 * np.median(dist, axis=0) / hypot(*alvo.size)
    marcos = {}
    for nome, p, d in zip(NOMES, centro, dispersao):
        motivos = []
        if proc_img > PI:
            motivos.append('procrustes')
        if d > TAU_PCT:
            motivos.append('dispersao')
        if (p < 0).any() or (p >= alvo.size).any():
            motivos.append('fora_da_imagem')
        marcos[nome] = {
            'p': None if motivos else p.tolist(),
            'dispersao_pct': float(d),
            'motivos': motivos,
            'margem_procrustes': PI - proc_img,
            'margem_dispersao_pp': TAU_PCT - float(d),
            'margem_borda_px': float(np.minimum(p, np.nextafter(alvo.size, -np.inf) - p).min()),
        }
    return dict(esquema='joelho_perfil_consenso_experimental', espelhado=bool(lado),
                referencias=len(refs), procrustes_normalizado=proc_img, marcos=marcos,
                limiar_origem='ajuste_conjunto_completo_15img',
                limiares=dict(provisorios=True, tau_pct=TAU_PCT, pi=PI,
                              aviso='Limiares provisórios. Na avaliação aninhada do PC, 2 falsos aceitos em 40.'))
