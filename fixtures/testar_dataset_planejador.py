"""Testes com identificadores e bytes sintéticos. Nenhum RX é necessário."""
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path

PASTA = Path(__file__).resolve().parents[1] / "scripts" / "planejador"
sys.path.insert(0, str(PASTA))
import validar_dataset as dataset


class Dataset(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name).resolve() / "dados"
        self.base.mkdir()
        self.imagens = []
        for i, split in enumerate(dataset.SPLITS):
            arquivo = f"exemplo-{i}.bin"
            dados = f"bytes sintéticos {i}".encode()
            (self.base / arquivo).write_bytes(dados)
            self.imagens.append({
                "arquivo": arquivo, "sha256": hashlib.sha256(dados).hexdigest(),
                "paciente_id": f"exemplo-{i}", "split": split, "regiao": "punho-mao", "vista": "pa",
                "origem": "fixture sintética", "licenca": "campo simulado para teste",
                "largura": 10, "altura": 8,
                "marcos": {"a": {"visivel": True, "x": 0, "y": 7.5}, "b": {"visivel": False}},
            })
        self.doc = {"versao": 1, "imagens": self.imagens}

    def test_cli_modos_e_hash(self):
        manifesto = self.base / "manifesto.json"
        manifesto.write_text(json.dumps(self.doc), encoding="utf-8")
        def cli(*opcoes):
            return subprocess.run([sys.executable, "-B", str(PASTA / "validar_dataset.py"),
                                   str(manifesto), *opcoes], capture_output=True)
        ok = cli()
        self.assertEqual(ok.returncode, 0, ok.stderr)
        self.assertIn(b"hashes conferidos", ok.stdout)
        self.assertIn(b"punho-mao pa 1 1 1", ok.stdout)
        (self.base / self.imagens[0]["arquivo"]).write_bytes(b"alterado")
        erro = cli()
        self.assertEqual(erro.returncode, 1)
        self.assertIn(b"sha256", erro.stderr)
        self.assertIn(b"Somente manifesto", cli("--somente-manifesto").stdout)

    def test_vazamento_entre_regioes_e_vistas(self):
        for campo in ("paciente_id", "sha256"):
            with self.subTest(campo=campo):
                doc = deepcopy(self.doc)
                doc["imagens"][2].update(regiao="ombro", vista="perfil")
                doc["imagens"][2][campo] = self.imagens[0][campo].upper()
                with self.assertRaisesRegex(ValueError, f"{campo}.*outro split"):
                    dataset.validar(doc)

    def test_mesmo_paciente_no_mesmo_split(self):
        outra = deepcopy(self.imagens[0])
        outra.update(vista="perfil", arquivo="outro.bin", sha256="a" * 64)
        self.imagens.append(outra)
        self.assertEqual(sum(dataset.validar(self.doc).values()), 4)

    def test_campos_obrigatorios(self):
        for campo in self.imagens[0]:
            with self.subTest(campo=campo), self.assertRaisesRegex(ValueError, campo):
                doc = deepcopy(self.doc)
                del doc["imagens"][0][campo]
                dataset.validar(doc)

    def test_campos_invalidos(self):
        for campo, valor in (("licenca", " "), ("origem", "?"), ("sha256", "xyz"), ("largura", True),
                             ("altura", 0), ("vista", "mista"), ("split", "revisao"), ("marcos", {})):
            with self.subTest(campo=campo), self.assertRaisesRegex(ValueError, campo):
                doc = deepcopy(self.doc)
                doc["imagens"][0][campo] = valor
                dataset.validar(doc)

    def test_visibilidade_e_limites(self):
        for campo, valor in (("x", -1), ("x", 10), ("y", 8), ("x", None), ("x", True),
                             ("x", float("nan")), ("y", float("inf")), ("visivel", 1), ("visivel", False)):
            with self.subTest(campo=campo), self.assertRaises(ValueError):
                doc = deepcopy(self.doc)
                doc["imagens"][0]["marcos"]["a"][campo] = valor
                dataset.validar(doc)

    def test_marco_ausente_ou_repetido(self):
        del self.imagens[0]["marcos"]["b"]
        with self.assertRaisesRegex(ValueError, "divergente"):
            dataset.validar(self.doc)
        with self.assertRaisesRegex(ValueError, "repetida"):
            json.loads('{"a": 1, "a": 2}', object_pairs_hook=dataset.objeto_unico)

    def test_split_vazio(self):
        self.imagens.pop()
        with self.assertRaisesRegex(ValueError, "split vazio"):
            dataset.validar(self.doc)

    def test_caminhos(self):
        for caminho in ("../fora", r"..\fora", "/fora", "C:/fora", r"\\servidor\fora"):
            with self.subTest(caminho=caminho), self.assertRaisesRegex(ValueError, "relativo"):
                self.imagens[0]["arquivo"] = caminho
                dataset.validar(self.doc)

    def test_link_para_fora(self):
        fora = self.base.parent / "fora"
        fora.mkdir()
        (fora / "arquivo.bin").write_bytes(b"fora")
        link = self.base / "link"
        if sys.platform == "win32":
            # Junções do Windows não exigem o privilégio de criar symlinks.
            import _winapi
            _winapi.CreateJunction(str(fora), str(link))
        else:
            link.symlink_to(fora, target_is_directory=True)
        self.imagens[0]["arquivo"] = "link/arquivo.bin"
        with self.assertRaisesRegex(ValueError, "fora da pasta"):
            dataset.validar(self.doc, self.base)


if __name__ == "__main__":
    unittest.main()
