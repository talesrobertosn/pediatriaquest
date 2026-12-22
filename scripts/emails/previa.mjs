import {mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {conferir} from "./conferir.mjs";

const saida = new URL("../../divulgacao/emails/", import.meta.url);
const exemplos = {
  Email: "estudante@example.org",
  SiteURL: "https://pedquestoes.com.br",
  Token: "123456",
  ConfirmationURL: "https://projeto.example.org/auth/v1/verify?token="+"a".repeat(64)+"&amp;type=email&amp;redirect_to=https%3A%2F%2Fpedquestoes.com.br%2F%3Fped_login%3D1",
};
mkdirSync(saida, {recursive:true});
for (const nome of conferir()) {
  const modelo = new URL("../../supabase/templates/"+nome+".html", import.meta.url);
  const html = readFileSync(modelo,"utf8")
    .replace(/{{ \.(\w+) }}/g, (_, chave) => exemplos[chave])
    .replace("https://pedquestoes.com.br/email/marca.png","../../public/email/marca.png");
  writeFileSync(new URL(nome+".html", saida), html);
  console.log("divulgacao/emails/"+nome+".html");
}
