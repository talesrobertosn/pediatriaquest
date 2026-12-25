import { readFileSync } from "node:fs";
import type { Catalogo } from "../atlas3d/tipos";
import { expect, it } from "vitest";

const pasta = "public/atlas3d/v1/";
const ler = (nome: string) => readFileSync(pasta + nome);

it("mantém as respostas do Teste-se dentro do cartão no celular", () => {
  const css = readFileSync("src/atlas3d/atlas.css", "utf8");
  expect(css).toMatch(/\.atlas--estreita \.at-estudo \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
});

it("entrega todas as camadas do Atlas, as inserções e o decodificador local", () => {
  const catalogo: Catalogo = JSON.parse(ler("estruturas.json").toString());
  const camadas = Object.entries(catalogo.camadas);
  expect(camadas).toHaveLength(12);
  camadas.push(["insercoes", { arquivo: "insercoes.glb", estruturas: 0, kb: 0 }]);
  for (const [chave, camada] of camadas) {
    const glb = ler("modelos/" + camada.arquivo);
    expect(glb.toString("ascii", 0, 4)).toBe("glTF");
    expect(glb.readUInt32LE(8), camada.arquivo).toBe(glb.length);
    const cena = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
    expect(cena.meshes.length).toBeGreaterThan(0);
    // O modelo de regiões também contém uma malha fora do catálogo.
    const nomes = new Set(cena.nodes.map((no: { name: string }) => no.name));
    const previstas = catalogo.estruturas.filter(e => e.k === chave);
    expect(previstas.length).toBe(camada.estruturas);
    expect(previstas.filter(e => !nomes.has(e.id)), camada.arquivo).toEqual([]);
  }
  expect(ler("draco/draco_decoder.wasm").readUInt32BE(0)).toBe(0x0061736d);
  expect(ler("draco/draco_wasm_wrapper.js").length).toBeGreaterThan(0);
  expect(ler("LICENCAS.md").toString()).toContain("BodyParts3D");
});
