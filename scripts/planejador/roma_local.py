"""Experimento local com 5 marcos CC0 do planejador. Sem medidas ou persistência de RX."""
import argparse
import io
import json
import sys
import time
from pathlib import Path
from threading import Lock

import numpy as np
import psutil
import torch
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / 'planejador/public/casos/joelho-real-perfil-cc0.jpg'
# Mesma ordem do contrato oq5 em roma.ts. Fonte de coordenadas em casoJoelhoPerfil.ts.
PONTOS = np.array([[122, 268], [112, 392], [95, 412], [206, 540], [100, 252]], dtype=float)
TAMANHO = (526, 900)
TAG = 'knee_lateral_oq5_v1'


def gp_cpu(gp, x, y, **kwargs):
    """Resolve (K + ruído) Z = F sem a inversão em lote do oneMKL que trava em Windows."""
    from scipy.linalg import solve
    if not gp.no_cov:
        raise RuntimeError('A ponte CPU requer o GP sem covariância da versão congelada.')
    n, _, h, w = x.shape
    f = gp.reshape(gp.get_pos_enc(y))
    a, b = gp.reshape(x.float()), gp.reshape(y.float())
    sistema = gp.K(b, b) + gp.sigma_noise * torch.eye(b.shape[1])[None]
    z = np.stack([solve(k, v, assume_a='gen') for k, v in zip(sistema.numpy(), f.numpy())])
    return (gp.K(a, b) @ torch.from_numpy(z)).transpose(1, 2).reshape(n, -1, h, w)


class Motor:
    def __init__(self, args):
        sys.path[:0] = [str(args.repo), str(args.repo / 'ThirdParty')]
        from ThirdParty.romatch import roma_outdoor
        from utils.matching_engine import register_keypoints
        from utils.utils import procrustes
        self.transferir = register_keypoints
        self.alinhar = procrustes
        self.ref = Image.open(REF).convert('RGB').resize(TAMANHO)
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        torch.set_num_threads(args.threads)
        def carregar(p):
            return torch.load(p, weights_only=True, map_location='cpu', mmap=True)
        self.modelo = roma_outdoor(self.device, weights=carregar(args.roma),
                                   dinov2_weights=carregar(args.dino),
                                   coarse_res=args.coarse, upsample_res=args.upsample).eval()
        if self.device.type == 'cpu' and sys.platform == 'win32':
            from types import MethodType
            for camada in self.modelo.modules():
                if type(camada).__name__ == 'GP':
                    camada.forward = MethodType(gp_cpu, camada)
        self.trava = Lock()
        self.features_ref = self.features(self.ref)
        self._cache_consenso = None

    @torch.inference_mode()
    def features(self, imagem):
        coarse, fine = self.modelo.resize_image(imagem)
        def normalizar(x):
            return self.modelo.normalize_images(x.unsqueeze(0).to(self.device))
        return {'coarse': self.modelo.encoder(normalizar(coarse), upsample=False),
                'fine': self.modelo.encode_cnn(normalizar(fine))}

    @torch.inference_mode()
    def consenso_experimental(self, alvo, id_alvo, referencias):
        """Só para avaliação explícita, sem conexão com medir(), /process ou a interface."""
        if __package__:
            from .roma_consenso import CacheReferencias, consenso_joelho, exigir_cuda
        else:
            from roma_consenso import CacheReferencias, consenso_joelho, exigir_cuda

        exigir_cuda(self.device.type)

        def mover(features, dispositivo):
            return {nivel: {k: tensor.to(dispositivo) for k, tensor in piramide.items()}
                    for nivel, piramide in features.items()}

        def referencia(im):
            dados = self._cache_consenso.obter(im, lambda img: mover(self.features(img), 'cpu'))
            return mover(dados, self.device)

        def par(fonte, destino, pontos, tamanho_ref, tamanho_alvo):
            torch.manual_seed(2026)
            warp, cert = self.modelo.match_from_features(fonte, destino)
            pares, _ = self.modelo.sample(warp[0], cert[0], num=5000)
            a, b = self.modelo.to_pixel_coordinates(pares, *tamanho_ref[::-1], *tamanho_alvo[::-1])
            pred = self.transferir(torch.from_numpy(pontos), a.cpu(), b.cpu(), knn=15).numpy()
            return pred, self.alinhar(pontos, pred)[2]

        with self.trava:
            if self._cache_consenso is None:
                self._cache_consenso = CacheReferencias()
            return consenso_joelho(alvo, id_alvo, referencias, self.features, par, codificar_ref=referencia)

    @torch.inference_mode()
    def medir(self, alvo):
        with self.trava:
            t = time.perf_counter()
            torch.manual_seed(2026)
            low, high = alvo.convert("L").getextrema()
            if low == high:
                raise ValueError("Imagem uniforme.")
            warp, cert = self.modelo.match_from_features(self.features_ref, self.features(alvo))
            pares, _ = self.modelo.sample(warp[0], cert[0], num=5000)
            a, b = self.modelo.to_pixel_coordinates(pares, *self.ref.size[::-1], *alvo.size[::-1])
            a, b = a.cpu(), b.cpu()
            src = torch.from_numpy(PONTOS)
            pred = self.transferir(src, a, b, knn=15)
            volta = self.transferir(pred, b, a, knn=15)
            ciclo = torch.linalg.vector_norm(volta-src, dim=1).max().item()
            pred = pred.numpy()
            _, _, erro = self.alinhar(PONTOS, pred)
            dist = torch.cdist(src, a.double()).min(dim=1).values.max().item()
            # Guardas geométricas experimentais em pixels da referência. Não estimam acurácia clínica.
            if (not np.isfinite([erro, ciclo, dist]).all() or erro > 50 or ciclo > 20 or dist > 25
                    or not ((pred >= 0) & (pred < alvo.size)).all()):
                raise ValueError(f'Correspondência recusada ({erro:.1f}, {ciclo:.1f}, {dist:.1f}).')
            return dict(anatomy='knee', projection='lateral', config_tag=TAG, landmarks=pred.tolist(),
                        matching=dict(procrustes_px=erro, cycle_px=ciclo, distance_px=dist),
                        elapsed_s=round(time.perf_counter()-t, 3))


def teste(motor):
    # Mesma radiografia CC0, translação e escala conhecidas. Não testa generalização para outro paciente.
    alvo = Image.new('RGB', TAMANHO)
    alvo.paste(motor.ref.resize((480, 820)), (32, 26))
    esperado = PONTOS * [480/526, 820/900] + [32, 26]
    resultado = motor.medir(alvo)
    erro = np.linalg.norm(np.array(resultado['landmarks']) - esperado, axis=1)
    mem = psutil.Process().memory_info()
    print(json.dumps(dict(resultado, device=str(motor.device), erro_px=erro.tolist(),
                          media_px=erro.mean(), max_px=erro.max(),
                          ram_mib=getattr(mem, 'peak_wset', mem.rss)/2**20), indent=2))


def servir(motor):
    from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
    import uvicorn
    api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @api.middleware('http')
    async def somente_proxy(req: Request, proximo):
        from fastapi.responses import Response
        if req.headers.get('x-oq-roma') != 'local' or 'origin' in req.headers:
            return Response(status_code=403)
        if not req.headers.get('content-length', '0').isdigit() or int(req.headers.get('content-length', '0')) > 32*1024**2:
            return Response(status_code=413)
        return await proximo(req)

    @api.get('/health')
    def health():
        return dict(status='ok', model_loaded=True, auth_required=False, supported=['knee_lateral'], schema_id=TAG)

    @api.post('/process')
    def process(image: UploadFile = File(...), anatomy: str = Form(...), projection: str = Form(...)):
        if (anatomy, projection) != ('knee', 'lateral'):
            raise HTTPException(400, 'Somente joelho em perfil.')
        try:
            with Image.open(io.BytesIO(image.file.read()), formats=['PNG']) as im:
                if im.width*im.height > 24000000 or min(im.size) < 100:
                    raise ValueError()
                return motor.medir(im.convert('RGB'))
        except (ValueError, OSError, np.linalg.LinAlgError, Image.DecompressionBombError):
            raise HTTPException(422, 'Sem correspondência válida.') from None

    uvicorn.run(api, host='127.0.0.1', port=8000, access_log=False, proxy_headers=False)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for nome in ('repo', 'roma', 'dino'):
        parser.add_argument('--'+nome, type=Path, required=True)
    parser.add_argument('--threads', type=int, default=4)
    parser.add_argument('--coarse', type=int, default=336)
    parser.add_argument('--upsample', type=int, default=448)
    parser.add_argument('--servir', action='store_true')
    args = parser.parse_args()
    motor = Motor(args)
    (servir if args.servir else teste)(motor)
