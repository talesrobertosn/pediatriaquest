/**
 * Carregador glTF do planejador. As malhas de public/ossos e public/implantes saem do gltfpack com compressão
 * meshopt (EXT_meshopt_compression; posições em ponto flutuante com o filtro exponencial, -vpf, para que
 * `geometry.attributes.position.array` continue Float32Array nas contas de corte e ICP). Sem o decodificador o
 * three.js não abre esses arquivos: use sempre este carregador.
 */
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export function novoCarregadorGltf(): GLTFLoader {
  const l = new GLTFLoader()
  l.setMeshoptDecoder(MeshoptDecoder)
  return l
}
