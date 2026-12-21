"""Só matrizes e imagens sintéticas. Não importa Torch nem carrega modelos."""
import unittest
from dataclasses import replace

import numpy as np
from PIL import Image, ImageOps

from roma_consenso import consenso_eixo_pelve, dispersao_eixo_pelve, CacheReferencias, NOMES, Referencia, consenso_joelho, exigir_cuda

P = np.array([[35, 10], [35, 30], [25, 40], [55, 65], [25, 5]], dtype=float)


def imagem(i):
    im = Image.new('RGB', (100, 80))
    im.putpixel((0, 0), (i, i, i))
    return im


class TesteConsenso(unittest.TestCase):
    def setUp(self):
        self.alvo = imagem(200)
        self.refs = [Referencia(str(i), imagem(i), dict(zip(NOMES, P))) for i in range(1, 15)]

    def executar(self, par):
        return consenso_joelho(self.alvo, 'alvo', self.refs, lambda x: x, par)

    def test_menor_mediana_espelho_no_quadro_original(self):
        def par(r, alvo, *_):
            esp = alvo.getpixel((0, 0))[0] == 0
            return P, (100 if r.getpixel((0, 0))[0] == 1 else 1) if esp else 2
        r = self.executar(par)
        self.assertTrue(r['espelhado'])
        self.assertEqual(r['marcos']['articularSup']['p'], [64, 10])
        self.assertAlmostEqual(r['procrustes_normalizado'], 1 / np.linalg.norm(P - P.mean(0)))

    def test_empate_preserva_original_e_mediana_resiste_a_extremo(self):
        r = self.executar(lambda ref, *_: (P + (30 if ref.getpixel((0, 0))[0] == 1 else 0), 1))
        self.assertFalse(r['espelhado'])
        self.assertEqual(r['marcos']['patelaSup']['p'], [25, 5])

    def test_portao_dispersa_so_um(self):
        def par(ref, *_):
            p = P.copy()
            p[1, 0] += 3 if ref.getpixel((0, 0))[0] <= 7 else -3
            return p, 0
        r = self.executar(par)['marcos']
        self.assertIsNone(r['articularInf']['p'])
        self.assertEqual(sum(x['p'] is not None for x in r.values()), 4)
        self.assertAlmostEqual(r['articularInf']['dispersao_pct'], 300 / np.hypot(100, 80))

    def test_procrustes_ruim_bloqueia_todos_mesmo_com_concordancia(self):
        r = self.executar(lambda *_: (P, 10))
        self.assertTrue(all(x['p'] is None for x in r['marcos'].values()))

    def test_treze_e_repeticoes_nao_bastam(self):
        self.refs.pop()
        ref = self.refs[0]
        self.refs += [replace(ref, id='outro'), replace(ref, imagem=imagem(33)),
                      replace(ref, id='alvo', imagem=imagem(44)), replace(ref, id='copia', imagem=self.alvo),
                      replace(ref, id='invertida', imagem=ImageOps.mirror(ref.imagem))]
        with self.assertRaisesRegex(ValueError, '14'):
            self.executar(lambda *_: self.fail('Não deveria transferir.'))

    def test_referencia_canonica(self):
        pts = P.copy()
        pts[:, 0] = 99 - pts[:, 0]
        self.refs[0] = replace(self.refs[0], pontos=dict(zip(NOMES, pts)))
        def par(ref, _, pontos, *args):
            np.testing.assert_array_equal(pontos, P)
            if ref.getpixel((99, 0))[0]:
                self.assertEqual(ref.getpixel((99, 0))[0], 1)
            return P, 1
        self.executar(par)

    def test_fora_da_imagem_fica_manual(self):
        p = P.copy()
        p[0, 0] = 100
        self.assertIsNone(self.executar(lambda *_: (p, 1))['marcos']['articularSup']['p'])

    def test_limite_exclusivo(self):
        for x in (0, 99.5, 100):
            p = P.copy()
            p[0, 0] = x
            m = self.executar(lambda *_: (p, 1))['marcos']['articularSup']
            self.assertEqual(m['margem_borda_px'] < 0, x == 100)
            self.assertGreater(m['margem_procrustes'], 0)

    def test_eixo_obliquo_separa_lados_e_ignora_variacao_longitudinal(self):
        a, b = 'eixoProximalD', 'eixoDistalD'
        pares = [dict(nomes=[a, b, 'eixoDistalE'],
                      pred=[[20+3*i, 20+4*i], [50-4*i, 60+3*i], [1, 1]]) for i in (-1, 0, 1)]
        d = dispersao_eixo_pelve(pares, 'D', (60, 80))
        self.assertAlmostEqual(d[a], 0)
        self.assertAlmostEqual(d[b], 5)
        self.assertEqual(dispersao_eixo_pelve(pares, 'E', (60, 80)), {})

    def eixo(self, a, b, tamanho=(200, 100)):
        par = dict(nomes=['eixoProximalE', 'eixoDistalE'], pred=[a, b])
        return dispersao_eixo_pelve([par], 'E', tamanho)

    def test_comprimento_euclidiano_em_relacao_a_altura(self):
        self.assertEqual(self.eixo([50, 20], [50, 29.99]), {})
        self.assertEqual(len(self.eixo([50, 20], [50, 30])), 2)
        self.assertEqual(len(self.eixo([50, 20], [56, 28])), 2)
        self.assertEqual(self.eixo([50, 20], [50, 30], (200, 200)), {})
        self.assertEqual(self.eixo([1, 1], [1, 1.9], (5, 5)), {})

    def test_proximidade_da_borda_nao_descarta_eixo(self):
        for ponto in ([0, 50], [199, 50], [100, 0], [100, 99]):
            with self.subTest(ponto=ponto):
                self.assertEqual(len(self.eixo(ponto, [100, 50])), 2)
                self.assertEqual(len(self.eixo([100, 50], ponto)), 2)

    def test_consenso_eixo_exige_as_duas_pontas(self):
        a, b = 'eixoProximalD', 'eixoDistalD'
        def avaliar(pares, erro=0.1):
            return consenso_eixo_pelve(pares, 'D', (60, 80), procrustes_normalizado=erro,
                                       pi=0.1, tau_pct=1)
        def par(x, y):
            return dict(nomes=[a, b], pred=[[x, 10], [30, y]])
        self.assertEqual(avaliar([par(30, 79)]), dict(eixo={a: [30, 10], b: [30, 79]}, motivos=[]))
        for dados, motivo in [([par(-1, 50)], 'fora_da_imagem:' + a),
                              ([par(30, 80)], 'fora_da_imagem:' + b),
                              ([par(30, 17)], 'eixo_curto'),
                              ([dict(nomes=[a], pred=[[30, 10]])], 'ausente:' + b),
                              ([par(28, 50), par(32, 50)], 'dispersao:' + a)]:
            with self.subTest(motivo=motivo):
                self.assertEqual(avaliar(dados), dict(eixo={}, motivos=[motivo]))
        self.assertEqual(avaliar([par(30, 50)], 0.11), dict(eixo={}, motivos=['procrustes']))
        with self.assertRaises(ValueError):
            avaliar([par(30, 50)], np.nan)

    def test_eixo_degenerado_ou_invalido(self):
        par = dict(nomes=['eixoProximalE', 'eixoDistalE'], pred=[[1, 1], [1, 1]])
        self.assertEqual(dispersao_eixo_pelve([par], 'E', (100, 80)), {})
        par['pred'][0][0] = np.nan
        with self.assertRaises(ValueError):
            dispersao_eixo_pelve([par], 'E', (100, 80))

    def test_par_invalido(self):
        for p, erro in [(P, np.nan), (P * np.nan, 0), (P[:4], 0), (P, -1)]:
            with self.assertRaises(ValueError):
                self.executar(lambda *_: (p, erro))

    def test_orientacao_usa_erro_bruto_antes_da_normalizacao(self):
        # Seis refs pequenas, duas médias e seis grandes. Mediana bruta de
        # [1×6, 3×2, 2×6] é 2; normalizada, a orientação vencedora seria outra.
        escalas = [0.1] * 6 + [1] * 2 + [1.2] * 6
        self.refs = [replace(ref, pontos=dict(zip(NOMES, P * s)))
                     for ref, s in zip(self.refs, escalas)]
        def par(ref, alvo, *_):
            esp = alvo.getpixel((0, 0))[0] == 0
            i = ref.getpixel((0, 0))[0] - 1
            return P, 2.5 if esp else ([1] * 6 + [3] * 2 + [2] * 6)[i]
        r = self.executar(par)
        self.assertFalse(r['espelhado'])
        self.assertAlmostEqual(r['procrustes_normalizado'], 3 / np.linalg.norm(P - P.mean(0)))

    def test_limites_provisorios(self):
        r = self.executar(lambda *_: (P, 1))
        self.assertEqual(r['referencias'], 14)
        self.assertEqual(r['limiar_origem'], 'ajuste_conjunto_completo_15img')
        self.assertTrue(r['limiares']['provisorios'])
        self.assertIn('2 falsos aceitos em 40', r['limiares']['aviso'])
        self.assertEqual((r['limiares']['tau_pct'], r['limiares']['pi']), (1.5, 0.10))
        self.assertEqual(r['marcos']['patelaInf']['motivos'], [])

    def test_motivos_acumulados_e_margens(self):
        def par(ref, *_):
            p = P.copy()
            p[0, 0] = 105 + (3 if ref.getpixel((0, 0))[0] <= 7 else -3)
            return p, 10
        r = self.executar(par)
        m = r['marcos']['articularSup']
        self.assertIsNone(m['p'])
        self.assertEqual(m['motivos'], ['procrustes', 'dispersao', 'fora_da_imagem'])
        self.assertAlmostEqual(m['margem_dispersao_pp'], 1.5 - 300 / np.hypot(100, 80))
        self.assertAlmostEqual(m['margem_procrustes'], 0.10 - r['procrustes_normalizado'])
        self.assertAlmostEqual(m['margem_borda_px'], -5)
        self.assertEqual(r['marcos']['articularInf']['motivos'], ['procrustes'])

    def test_dispositivo(self):
        exigir_cuda('cuda')
        for nome in ('cpu', 'mps'):
            with self.assertRaisesRegex(RuntimeError, 'CUDA'):
                exigir_cuda(nome)

    def test_cache_exclui_alvo_e_reutiliza_apenas_referencias(self):
        cache = CacheReferencias()
        alvos, fontes = [], []
        def codificar(im):
            alvos.append(im)
            return im
        def ref(im):
            return cache.obter(im, lambda x: fontes.append(x) or x)
        for _ in range(2):
            consenso_joelho(self.alvo, 'alvo', self.refs, codificar, lambda *_: (P, 1), codificar_ref=ref)
        self.assertEqual((len(alvos), len(fontes)), (4, 14))
        self.refs[0] = replace(self.refs[0], imagem=imagem(30))
        consenso_joelho(self.alvo, 'alvo', self.refs, codificar, lambda *_: (P, 1), codificar_ref=ref)
        self.assertEqual(len(fontes), 15)

    def test_cache_lru_por_motor_orientacao_e_dimensoes(self):
        a, b = CacheReferencias(2), CacheReferencias(2)
        im = imagem(1)
        esp = ImageOps.mirror(im)
        outra = Image.frombytes('RGB', (80, 100), im.tobytes())
        novo = lambda _: object()
        original = a.obter(im, novo)
        inversa = a.obter(esp, novo)
        self.assertIsNot(original, inversa)
        self.assertIsNot(b.obter(im, novo), original)
        self.assertIs(a.obter(im.copy(), novo), original)
        self.assertIsNot(a.obter(outra, novo), original)
        self.assertIsNot(a.obter(esp, novo), inversa)

    def test_outro_esquema(self):
        self.refs[0] = replace(self.refs[0], esquema='outra_vista')
        with self.assertRaises(ValueError):
            self.executar(lambda *_: self.fail())


if __name__ == '__main__':
    unittest.main()
