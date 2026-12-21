"""Fixture opcional com imagens sintéticas para o deduplicador local."""
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

PASTA = Path(__file__).resolve().parents[1] / "scripts" / "planejador"
sys.path.insert(0, str(PASTA))
import deduplicar_referencias as dedup


class TesteReferencias(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name).resolve()
        self.a, self.b = self.base / "a", self.base / "b"
        for raiz in (self.a, self.b):
            (raiz / "anotacoes" / "demo").mkdir(parents=True)
            (raiz / "imagens").mkdir()
        self.img = Image.fromarray(np.random.default_rng(42).integers(0, 256, (64, 64), dtype=np.uint8))

    def adicionar(self, raiz, nome, compressao=6, **campos):
        arquivo = raiz / "imagens" / (nome + ".png")
        self.img.save(arquivo, compress_level=compressao)
        imagem = {"arquivo": arquivo.name, "largura": 64, "altura": 64,
                  "sha256": hashlib.sha256(arquivo.read_bytes()).hexdigest(), **campos}
        registro = {"formato": "ortoquestoes.marcos", "versao": 1, "ferramenta": "demo",
                    "regiao": "exemplo", "incidencia": "AP", "imagem": imagem, "marcos": []}
        anotacao = raiz / "anotacoes" / "demo" / (nome + ".json")
        anotacao.write_text(json.dumps(registro), encoding="utf-8")
        return arquivo

    def rodar(self, *raizes, codigo=0, recortes=False):
        comando = [sys.executable, "-B", str(PASTA / "deduplicar_referencias.py")]
        if recortes:
            comando.append("--recortes-centrais")
        for raiz in raizes:
            comando.extend(["--raiz", str(raiz)])
        def estado():
            return {p: p.read_bytes() for p in self.base.rglob("*") if p.is_file()}
        original = estado()
        proc = subprocess.run(comando, capture_output=True, text=True)
        self.assertEqual(estado(), original)
        self.assertEqual(proc.returncode, codigo, proc.stderr)
        return [json.loads(linha) for linha in proc.stdout.splitlines()]

    def test_hash_entre_raizes_e_recompressao(self):
        self.adicionar(self.a, "a", caminho="../../imagens/a.png")
        self.adicionar(self.b, "b", caminho=str(self.b / "imagens" / "b.png"))
        self.adicionar(self.b, "c", compressao=0, sha256=None)
        linhas = self.rodar(self.a, self.b)
        self.assertEqual([r["tipo"] for r in linhas], ["sha256", "phash", "phash", "resumo"])
        self.assertEqual(linhas[0]["b"], "r2/demo/b.json")
        self.assertTrue(all(r["distancia"] == 0 for r in linhas[:-1]))
        self.assertEqual(linhas[-1]["pares"], 3)
        self.assertEqual(linhas, self.rodar(self.a, self.b, recortes=True))
        self.assertEqual(linhas[0]["dimensoes_a"], [64, 64])

    def test_recorte_central_com_escala_em_ambas_as_ordens(self):
        self.adicionar(self.a, "inteira")
        self.img = self.img.crop((6, 6, 58, 58))
        self.adicionar(self.b, "menor", largura=52, altura=52)
        self.assertEqual(self.rodar(self.a, self.b)[-1]["pares"], 0)
        for raizes, escalas, tamanhos in [((self.a, self.b), (80, 100), (64, 52)),
                                          ((self.b, self.a), (100, 80), (52, 64))]:
            par, resumo = self.rodar(*raizes, recortes=True)
            self.assertEqual(par["tipo"], "pendente_geometria")
            self.assertEqual(par["origem"], "phash_recorte")
            self.assertEqual(par["distancia"], 0)
            self.assertGreater(par["distancia_original"], 6)
            self.assertEqual((par["escala_a"], par["escala_b"]), escalas)
            self.assertEqual(par["dimensoes_a"], [tamanhos[0]] * 2)
            self.assertEqual(par["dimensoes_b"], [tamanhos[1]] * 2)
            self.assertEqual(resumo["pares"], 0)
            self.assertEqual(resumo["pendentes_geometria"], 1)

    def test_bordas_diferentes_e_miolo_sem_textura(self):
        self.adicionar(self.a, "a")
        pixels = np.asarray(self.img).copy()
        pixels[:6] = pixels[-6:] = 255
        self.img = Image.fromarray(pixels)
        self.adicionar(self.a, "b")
        par, _ = self.rodar(self.a, recortes=True)
        self.assertEqual((par["tipo"], par["escala_a"], par["escala_b"]), ("phash_recorte", 80, 80))
        a = dedup.Referencia("a", "a", 255, (), escalas=((80, 1),))
        b = dedup.Referencia("b", "b", 0, (), escalas=((80, 1),))
        self.assertIsNone(dedup.comparar(a, b, 6))

    def test_paridade_com_e_sem_empate_na_mediana(self):
        a = dedup.phash(self.img)
        b = dedup.phash(self.img.crop((4, 4, 60, 60)))
        self.assertEqual((a.bit_count(), b.bit_count()), (32, 32))
        self.assertEqual((a ^ b).bit_count() % 2, 0)
        uniforme = dedup.phash(Image.new("L", (64, 64), 127))
        self.assertEqual((a ^ uniforme).bit_count() % 2, 1)

    def test_recortes_distintos(self):
        self.adicionar(self.a, "a", recorte=[0, 0, 32, 64])
        self.adicionar(self.a, "b", recorte=[32, 0, 64, 64])
        par, _ = self.rodar(self.a)
        self.assertEqual(par["tipo"], "mesma_fonte_recortes_distintos")
        self.assertGreater(par["distancia"], 6)

    def test_dezesseis_bits_sem_saturacao(self):
        pixels = np.asarray(self.img, dtype=np.uint16) * 120 + 500
        original = dedup.phash(self.img)
        self.assertLessEqual((original ^ dedup.phash(Image.fromarray(pixels))).bit_count(), 3)

    def test_limite_inclusivo(self):
        a = dedup.Referencia("a", "a", 0, ())
        b = dedup.Referencia("b", "b", 0b111111, ())
        self.assertIsNone(dedup.comparar(a, b, 5))
        self.assertEqual(dedup.comparar(a, b, 6)["distancia"], 6)

    def test_erros_sem_interromper_pares_validos(self):
        fora = self.adicionar(self.b, "externa")
        self.adicionar(self.a, "invalida", caminho=str(fora))
        self.adicionar(self.a, "relativa", caminho="../../../b/imagens/externa.png")
        self.adicionar(self.a, "hash", sha256="a" * 64)
        self.adicionar(self.a, "caixa", recorte=[0, 0, 65, 64])
        self.adicionar(self.a, "tamanho", largura=7)
        self.adicionar(self.a, "boa")
        self.adicionar(self.a, "outra")
        (self.a / "anotacoes" / "invalido.json").write_text("{}", encoding="utf-8")
        linhas = self.rodar(self.a, codigo=1)
        self.assertEqual(linhas[-1], {"tipo": "resumo", "referencias": 2, "pares": 1, "erros": 6, "limite": 6})
        self.assertNotIn(str(self.base), str(linhas))

    def test_sem_registros(self):
        self.assertEqual(self.rodar(self.a, codigo=1)[-1]["referencias"], 0)


if __name__ == "__main__":
    unittest.main()
