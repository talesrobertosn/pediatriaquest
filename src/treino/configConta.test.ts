import {describe, expect, it} from "vitest";
import {configurarConta} from "./configConta";

const host = "https://abcdefghijklmnopqrst.supabase.co";
const chave = "sb_publishable_" + "x".repeat(32);

describe("Conta opcional", () => {
  it("preserva o modo local sem configuração", () => {
    expect(configurarConta()).toBeNull();
    expect(configurarConta("", "")).toBeNull();
  });
  it("aceita a URL do projeto com ou sem barra", () => {
    expect(configurarConta(host + "/", chave)).toEqual({url:host, chave});
    expect(configurarConta(host, chave)).toEqual({url:host, chave});
  });
  it.each([[host,""],["",chave],[host,"sb_secret_"+"x".repeat(32)],
    [host,"eyJ.invalid.jwt"],[host+".example.com",chave],[host+"/login",chave],
    [host.replace("https:", "http:"),chave]])("impede configuração insegura ou incompleta", (url, key) => {
      expect(() => configurarConta(url,key)).toThrow();
  });
});
