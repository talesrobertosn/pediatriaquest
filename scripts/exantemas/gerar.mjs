import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { pesos } from "../../nucleo/investiga.ts";
import { caminhoFigura } from "../resumos/blocos.mjs";

const livros = {
  sbp1: "Tratado SBP, 6ª ed., vol. 1",
  sbp2: "Tratado SBP, 6ª ed., vol. 2",
  usp: "Pronto-socorro Pediatria, USP",
  soperj: "Urgências e emergências pediátricas, Soperj, 2023",
  raras: "Nelson Pediatric Textbook of Rare Diseases, 1ª ed.",
};
const regioes =
  "couro-cabeludo rosto atras-da-orelha boca olhos pescoco tronco axilas virilha genital nadegas bracos maos palmas pernas pes plantas".split(
    " ",
  );
const tipos = "maculopapular difuso vesicobolhoso purpurico papular urticado escamocrostoso".split(" ");
const ler = (arquivo) => JSON.parse(readFileSync(arquivo, "utf8"));
const texto = (x) => typeof x === "string" && x.trim();
const unico = (lista) => new Set(lista).size === lista.length;
export function gerar(base, publico = "public") {
  let arquivo = "achados.json";
  function validar(ok, campo) {
    if (!ok) throw Error(arquivo + ": " + campo);
  }
  function fonte(f) {
    validar(
      f && Object.hasOwn(livros, f.livro) && Number.isInteger(f.pagina) && f.pagina > 0 && texto(f.trecho),
      "fonte incompleta",
    );
    return { obra: livros[f.livro], pagina: f.pagina };
  }
  function limpar(k, v) {
    if (["trecho", "lacunas", "revisao"].includes(k)) return;
    if (k === "fonteIdade" && v === null) return null;
    if (k === "fonte" || k === "fonteIdade") return fonte(v);
    if (k === "fontes") return v.map(fonte);
    return v;
  }
  function carregar(nome) {
    arquivo = nome;
    const json = JSON.stringify(ler(join(base, nome)), limpar);
    validar(!/[—\p{Extended_Pictographic}]/u.test(json), "travessão ou emoji");
    return JSON.parse(json);
  }
  const achados = carregar(arquivo),
    { grupos } = achados;
  validar(
    grupos[0].id === "idade" && grupos.some((g) => g.id === "alarme") && unico(grupos.map((g) => g.id)),
    "grupos",
  );
  for (const g of grupos)
    validar(
      texto(g.nome) &&
        texto(g.pergunta) &&
        g.itens.length &&
        g.itens.every((i) => texto(i.id) && texto(i.rotulo)),
      "grupo " + g.id,
    );
  const ids = grupos.flatMap((g) => g.itens.map((i) => i.id)),
    idades = grupos[0].itens.map((i) => i.id);
  validar(unico(ids), "termo repetido");
  const resumos = ler(join(publico, "biblioteca-tep.json")).map((r) => r.id),
    questoes = ler(join(publico, "provas/temas.json"));
  const arquivos = (p) =>
    readdirSync(join(base, p))
      .filter((n) => n.endsWith(".json"))
      .sort();
  const nota = (n) => texto(n?.texto) && n.fonte;
  const doencas = arquivos("doencas").map((nome) => {
    const d = carregar(join("doencas", nome));
    validar(
      /^[a-z0-9-]+$/.test(d.id) &&
        nome === d.id + ".json" &&
        texto(d.nome) &&
        typeof d.naoPerder === "boolean" &&
        (!d.frase || (texto(d.frase) && d.frase.length <= 140)),
      "identificação",
    );
    validar(
      [d.grupo, ...(d.tambem ?? [])].every((t) => tipos.includes(t)) &&
        "virus bacteria imune remedio parasita pele".split(" ").includes(d.origem) &&
        ["emergencia", "urgencia", "ambulatorio"].includes(d.gravidade),
      "classificação",
    );
    validar(
      Object.keys(d.idades).length === idades.length &&
        idades.every((i) => [0, 1, 2, 3].includes(d.idades[i])),
      "idades",
    );
    const termos = d.achados.map((a) => a.id);
    validar(unico(termos) && d.achados.filter((a) => a.peso === "marca").length <= 3, "achados");
    for (const a of d.achados)
      validar(
        ids.includes(a.id) &&
          !idades.includes(a.id) &&
          Object.hasOwn(pesos, a.peso) &&
          texto(a.porque) &&
          a.fonte,
        "achado " + a.id,
      );
    for (const id of d.exigeUmDe ?? []) validar(termos.includes(id), "exige " + id);
    const t = d.tempo;
    if (t) {
      for (const k of ["febre", "contagio", "exantema"]) {
        const a = t[k];
        if (a != null)
          validar(
            Array.isArray(a) &&
              a.length === 2 &&
              a.every(Number.isSafeInteger) &&
              a[0] <= a[1] &&
              (k !== "exantema" || a[0] === 0),
            k,
          );
      }
      validar(
        t.fonte && (t.marcos ?? []).every((m) => Number.isSafeInteger(m.dia) && texto(m.texto)),
        "tempo",
      );
    }
    const c = d.corpo;
    if (c)
      validar(
        c.fonte &&
          c.passos.every(Array.isArray) &&
          [...c.passos.flat(), ...(c.poupa ?? []), ...(c.reforca ?? [])].every((r) => regioes.includes(r)),
        "corpo",
      );
    for (const k of ["quadro", "comoConfirmar", "conduta", "complicacoes", "alarmes", "contactantes"])
      validar((d[k] ?? []).every(nota), k);
    for (const n of [
      d.primeiroPasso,
      d.notificacao,
      d.pegadinhaDeProva,
      ...Object.values(d.identidade ?? {}),
    ])
      if (n != null) validar(nota(n), "nota sem texto ou fonte");
    for (const x of d.naoConfundir ?? [])
      validar(texto(x.doenca) && texto(x.diferenca) && x.fonte, "não confundir");
    for (const x of d.divergencias ?? []) validar(texto(x.texto) && x.fontes?.length, "divergência");
    for (const f of d.figuras ?? [])
      validar(
        texto(f.legenda) && caminhoFigura(f.arquivo) && existsSync(join(publico, "figuras", f.arquivo)),
        "figura " + f.arquivo,
      );
    for (const q of d.questoes ?? []) validar(Object.hasOwn(questoes, q), "questão " + q);
    validar(!d.resumo || resumos.includes(d.resumo), "resumo " + d.resumo);
    return d;
  });
  validar(doencas.length, "sem fichas");
  const vistos = new Set();
  const casos = arquivos("casos").flatMap((nome) => {
    const lista = carregar(join("casos", nome));
    for (const c of lista) {
      validar(
        texto(c.id) &&
          !vistos.has(c.id) &&
          texto(c.historia) &&
          texto(c.explica) &&
          c.fonte &&
          doencas.some((d) => d.id === c.esperado),
        "caso " + c.id,
      );
      validar(
        unico(c.marcados) &&
          c.marcados.every((i) => ids.includes(i)) &&
          c.marcados.filter((i) => idades.includes(i)).length === 1,
        "achados de " + c.id,
      );
      vistos.add(c.id);
    }
    return lista;
  });
  return { achados, doencas, casos };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw Error("Informe a pasta de origem");
  const dados = gerar(process.argv[2]);
  mkdirSync("public/exantemas", { recursive: true });
  for (const [nome, valor] of Object.entries(dados))
    writeFileSync("public/exantemas/" + nome + ".json", JSON.stringify(valor) + "\n");
  console.log(dados.doencas.length, "fichas,", dados.casos.length, "casos");
}
