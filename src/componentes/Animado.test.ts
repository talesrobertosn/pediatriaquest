import { statSync } from "node:fs";
import { expect, test } from "vitest";
import mapas from "../arte/animada/pivos.json";

test("os recortes cabem nas folhas e o conjunto inteiro cabe no orçamento de uma página", () => {
  let bytes=0;
  for (const [nome,{lado,altura,pecas}] of Object.entries(mapas)) {
    bytes+=statSync("src/arte/animada/"+nome+".webp").size;
    for (const [id,dados] of Object.entries(pecas)) {
      const [l,t,w,h,,,x,y]=dados;
      expect(dados, nome+" "+id).toHaveLength(8);
      expect(Math.min(l,t,x,y)).toBeGreaterThanOrEqual(0);
      expect(Math.min(w,h)).toBeGreaterThan(0);
      expect(x+w).toBeLessThan(2*lado);
      expect(y+h).toBeLessThan(altura);
    }
  }
  expect(bytes).toBeLessThanOrEqual(1_500_000);
});

test("a dobra tem dez quadros com o mesmo pivô na lombada",()=>{
  const paginas=Object.entries(mapas.gigi.pecas).filter(([id])=>id.startsWith("folha"));
  expect(paginas).toHaveLength(10);
  for(const [,dados] of paginas) expect(dados.slice(4,6)).toEqual([466,558]);
});

test("toda pose tem arte e as piscadas usam uma camada própria",()=>{
  for (const quem of ["gigi","pepe","tata"] as const) {
    for (const acao of ["aceno","comemora","pensa"] as const) {
      const {pecas}=mapas[`${quem}-${acao}` as keyof typeof mapas];
      expect(pecas).toHaveProperty("corpo");
      if (acao!=="comemora") expect(pecas).toHaveProperty("olhos");
    }
  }
  expect(mapas.gigi.pecas).toHaveProperty("olhos");
  expect(mapas.pepe.pecas).toHaveProperty("objeto");
  expect(mapas.tata.pecas).toHaveProperty("nariz");
  for (const pose of ["aponta","lupa","comemora"] as const) {
    expect(mapas[`investiga-${pose}` as keyof typeof mapas].pecas).toHaveProperty("braco");
  }
});

test("os oito fundos e recortes dos quatro cenários juntos cabem em 600 KB",()=>{
  let bytes=0;
  for (const lugar of ["quarto","celular","quintal","patio"] as const) {
    for (const tema of ["dia","noite"] as const) {
      const nome=`${lugar}-${tema}` as const;
      for (const pasta of ["cenarios","animada"]) {
        bytes+=statSync(`src/arte/${pasta}/${nome}.webp`).size;
      }
      const {pecas}=mapas[nome];
      expect(pecas).toHaveProperty("folhas");
      expect(pecas).toHaveProperty(tema==="dia"?"sombra":"luz");
      const movimentos=new Set(Object.keys(pecas).map(id=>id.replace(/\d+$/,"")));
      expect(movimentos.size).toBeGreaterThanOrEqual(3);
      expect(movimentos.size).toBeLessThanOrEqual(5);
    }
  }
  expect(bytes).toBeLessThanOrEqual(600_000);
});
