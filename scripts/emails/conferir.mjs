import {readFileSync, readdirSync} from "node:fs";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";

const pasta = new URL("../../supabase/templates/", import.meta.url);
const ler = nome => readFileSync(new URL(nome, pasta), "utf8");
export const assuntos = JSON.parse(ler("assuntos.json"));
const obrigatorios = ["confirmar-cadastro","link-magico","recuperar-senha","alterar-email","convite","reautenticacao"];

export function conferirModelo(nome, assunto, html, texto) {
  const codigo = nome === "reautenticacao";
  const url = codigo ? "{{ .SiteURL }}" : "{{ .ConfirmationURL }}";
  assert(assunto.trim() && assunto.length <= 60 && assunto !== assunto.toUpperCase(), "assunto curto em caixa normal");
  assert.doesNotMatch(assunto, /[!\r\n]|promo|oferta|gr[aá]tis|desconto|imperdível|urgente|ganhe|clique|compre|brinde|última chance/iu);
  assert(html.includes(`<title>${assunto}</title>`), "assunto divergente");
  assert(Buffer.byteLength(html) < 100000, "HTML grande demais");
  assert.doesNotMatch(html + texto, /[—\p{Extended_Pictographic}]/u);
  assert.doesNotMatch(html, /<(script|form|input|link|iframe|object|embed|svg|video|button)\b|\son\w+\s*=|@import|@font-face|url\s*\(|javascript:|cid:|data:image/i);
  assert.match(html, /name="color-scheme" content="light dark"/);
  assert.match(html, /prefers-color-scheme:\s*dark/);
  assert.match(html, /<div style="display:none[^"]*">[^<]+<\/div>/);
  assert.match(html, /<table [^>]*max-width:(?:[1-5]\d\d|600)px/);
  assert.match(html, /background-color:#2BB3A3;color:#3B2A3A/i);
  const imagens = html.match(/<img\b[^>]*>/gi) ?? [];
  assert.equal(imagens.length, 1, "uma imagem");
  assert.match(imagens[0], /src="https:\/\/pedquestoes\.com\.br\/email\/marca\.png" width="216" height="72" alt="Ped Questões"/);
  const links = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/gi)];
  assert.equal(html.match(/<a\b/gi)?.length, 2, "botão e endereço");
  assert.deepEqual(links.map(m => m[1]), [url,url], "destinos divergentes");
  assert.equal(links[1][2], url, "endereço visível");
  assert.match(links[0][0], /display:inline-block/);
  for (const corpo of [html,texto]) {
    assert.equal(corpo.split("Equipe Ped Questoes").length, 2, "assinatura da equipe");
    const esperadas = ["{{ .Email }}",url];
    if (codigo) esperadas.push("{{ .Token }}");
    assert.deepEqual([...new Set(corpo.match(/{{.*?}}/g))].sort(), esperadas.sort(), "variáveis");
    assert.match(corpo, /porque .*pode ignorar/);
  }
  assert.doesNotMatch(texto, /<[^>]+>|https?:\/\//);
  for (const linha of texto.split(/\r?\n/).filter(Boolean)) assert(html.includes(linha), "texto divergente: "+linha);
}

export function conferir() {
  for (const nome of obrigatorios) assert(assuntos[nome], "falta "+nome);
  const nomes = Object.keys(assuntos);
  assert.deepEqual(readdirSync(pasta).filter(n => /\.(html|txt)$/.test(n)).sort(),
    nomes.flatMap(n => [n+".html", n+".txt"]).sort(), "pares HTML e texto");
  assert(readFileSync(new URL("../../public/email/marca.png",import.meta.url)).length < 50000);
  for (const nome of nomes) {
    try {
      conferirModelo(nome, assuntos[nome], ler(nome+".html"), ler(nome+".txt"));
    } catch (erro) {
      throw new Error(nome+": "+erro.message, {cause:erro});
    }
  }
  return nomes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(conferir().length+" modelos conferidos.");
