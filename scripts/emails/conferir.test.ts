import {readFileSync} from "node:fs";
import {expect, it} from "vitest";
import {assuntos, conferir, conferirModelo} from "./conferir.mjs";

it("confere todos os modelos de conta e suas versões em texto", () => {
  expect(conferir().length).toBeGreaterThanOrEqual(6);
});

const nome = "link-magico";
const ler = (ext:string) => readFileSync("supabase/templates/"+nome+ext,"utf8");
const html = ler(".html");
const texto = ler(".txt");
it("compara as linhas em LF e CRLF sem aceitar texto diferente", () => {
  const crlf = texto.replace(/\r?\n/g, "\r\n");
  expect(() => conferirModelo(nome, assuntos[nome], html, crlf)).not.toThrow();
  expect(() => conferirModelo(nome, assuntos[nome], html, crlf + "\r\nOutra frase")).toThrow(/divergente/);
});

it.each([
  html+" ".repeat(100000),
  html+"<img>",
  html.replace("{{ .ConfirmationURL }}","https://example.org"),
  html.replace(">{{ .ConfirmationURL }}<",">outro endereço<"),
  html.replace("{{ .Email }}",""),
  html+"<form></form>",
  html+"<script></script>",
])("rejeita HTML inválido, caso %#", corpo => {
  expect(() => conferirModelo(nome, assuntos[nome], corpo, texto)).toThrow();
});

it("recusa promoção mesmo com título correspondente e exige texto puro", () => {
  const oferta = "Oferta grátis";
  expect(() => conferirModelo(nome, oferta, html.replace(assuntos[nome],oferta), texto)).toThrow();
  expect(() => conferirModelo(nome, assuntos[nome], html, "")).toThrow();
});
