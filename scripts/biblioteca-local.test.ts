import {describe,expect,it} from "vitest";
import {nomeSeguro} from "./biblioteca-local";

describe("nomeSeguro",()=>{
  it("aceita nomes comuns de livro, com acento e espaço",()=>{
    expect(nomeSeguro("Tratado de Pediatria SBP 6ª ed.pdf")).toBe("Tratado de Pediatria SBP 6ª ed.pdf");
    expect(nomeSeguro("  Nelson 22.EPUB ")).toBe("Nelson 22.EPUB");
    expect(nomeSeguro("gabaritos.xlsx")).toBe("gabaritos.xlsx");
  });
  it("recusa caminho, arquivo oculto e extensão desconhecida",()=>{
    for(const ruim of ["../segredo.pdf","pasta/livro.pdf","pasta\\livro.pdf",".env","..pdf","livro.exe","livro","livro.pdf.sh","a:b.pdf","","x".repeat(201)+".pdf"])
      expect(nomeSeguro(ruim),ruim).toBeNull();
  });
});
