// Executar com Node 22.18+ na raiz. --conferir nunca escreve.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { classificar, pesos } from "../../nucleo/investiga.ts";

const ler = (f) => JSON.parse(readFileSync(f, "utf8"));
const exigir = (condicao, erro) => {
  if (!condicao) throw Error(erro);
};
const texto = (x) => typeof x === "string" && x.trim();
const campos = (x, chaves) =>
  Object.fromEntries(
    chaves
      .split(" ")
      .filter((k) => Object.hasOwn(x, k))
      .map((k) => [k, x[k]]),
  );
export function importar(base, publico) {
  const arquivos = (p) =>
    readdirSync(join(base, p))
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => [f, ler(join(base, p, f))]);
  const resumos = new Set(ler(join(publico, "biblioteca-tep.json")).map((r) => r.id));
  const questoes = ler(join(publico, "provas/temas.json"));
  const ids = new Set(),
    idades = new Set(),
    grupos = new Set();
  const vocabulario = ler(join(base, "achados.json"));
  const achados = {
    versao: vocabulario.versao,
    grupos: vocabulario.grupos.map((g) => {
      exigir(texto(g.id) && texto(g.nome) && !grupos.has(g.id), "Grupo inválido " + g.id);
      grupos.add(g.id);
      return {
        ...campos(g, "id nome passo"),
        itens: g.itens.map((i) => {
          exigir(texto(i.id) && texto(i.rotulo) && !ids.has(i.id), "Termo inválido ou repetido " + i.id);
          ids.add(i.id);
          if (g.id === "idade") idades.add(i.id);
          return campos(i, "id rotulo");
        }),
      };
    }),
  };
  exigir(idades.size === 8, "Faixas de idade incompletas");
  const doencas = arquivos("doencas").map(([arquivo, d]) => {
    const validar = (ok, msg) => exigir(ok, arquivo + " · " + msg);
    validar(texto(d.id) && arquivo === d.id + ".json", "nome do arquivo");
    validar(!JSON.stringify(d).includes("—"), "travessão");
    validar(
      texto(d.nome) &&
        texto(d.grupo) &&
        typeof d.naoPerder === "boolean" &&
        ["emergencia", "urgencia", "ambulatorio"].includes(d.gravidade),
      "identificação",
    );
    validar(
      Object.keys(d.idades).length === idades.size && [...idades].every((i) => [0, 1, 2, 3].includes(d.idades[i])),
      "idades",
    );
    const fonte = (f) => {
      validar(texto(f?.obra) && (f.pagina || f.url) && (!f.url || /^https?:\/\//.test(f.url)), "fonte incompleta");
      return campos(f, "obra livro titulo ano edicao volume capitulo secao parte pagina url");
    };
    const nota = (n) => {
      validar(texto(n?.texto), "texto ausente");
      return { texto: n.texto, fonte: fonte(n.fonte) };
    };
    const vistos = new Set();
    for (const x of d.exigeUmDe ?? []) validar(ids.has(x) && !x.includes("ancestralidade"), "exige " + x);
    validar(!d.resumo || resumos.has(d.resumo), "resumo " + d.resumo);
    for (const q of d.questoes ?? []) validar(Object.hasOwn(questoes, q), "questão " + q);
    return {
      ...campos(
        d,
        "id nome grupo outrosNomes gravidade naoPerder idades exigeUmDe resumo trechoResumo questoes revisao",
      ),
      fonteIdade: fonte(d.fonteIdade),
      achados: d.achados.map((a) => {
        validar(
          ids.has(a.id) && !idades.has(a.id) && !vistos.has(a.id),
          "achado desconhecido ou repetido " + a.id,
        );
        vistos.add(a.id);
        validar(
          Object.hasOwn(pesos, a.peso) &&
            texto(a.porque) &&
            (!a.id.includes("ancestralidade") || ["possivel", "comum"].includes(a.peso)),
          "peso ou motivo " + a.id,
        );
        return { ...campos(a, "id peso porque"), fonte: fonte(a.fonte) };
      }),
      alarmes: d.alarmes.map(nota),
      comoConfirmar: d.comoConfirmar.map(nota),
      naoConfundir: d.naoConfundir.map((n) => {
        validar(texto(n.doenca) && texto(n.diferenca), "não confundir");
        return { ...campos(n, "doenca diferenca"), fonte: fonte(n.fonte) };
      }),
      primeiroPasso: nota(d.primeiroPasso),
      pegadinhaDeProva: d.pegadinhaDeProva ? nota(d.pegadinhaDeProva) : undefined,
      divergencias: d.divergencias?.map((n) => {
        validar(texto(n.texto) && n.fontes.length > 0, "divergência");
        return { texto: n.texto, fontes: n.fontes.map(fonte) };
      }),
    };
  });
  const casos = arquivos("casos").flatMap(([arquivo, lista]) =>
    lista.map((c) => {
      exigir(
        c.marcados.every((x) => ids.has(x)),
        arquivo + " · termo desconhecido",
      );
      // No conferidor Python, empates usam id decrescente. A tela usa gravidade e nome.
      exigir(
        classificar(doencas, c.marcados)
          .hipoteses.sort((a, b) => b.pontos - a.pontos || (a.doenca.id < b.doenca.id ? 1 : -1))
          .slice(0, 5)
          .some((h) => h.doenca.id === c.esperado),
        arquivo + " · fora das cinco primeiras · " + c.esperado,
      );
      return campos(c, "marcados esperado");
    }),
  );
  exigir(doencas.length && casos.length, "Banco incompleto");
  return { achados, doencas, casos };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const pacote = importar(join(homedir(), "PedQuestoes/conteudo-ped/claude/investiga"), "public");
  if (!process.argv.includes("--conferir")) {
    mkdirSync("public/investiga", { recursive: true });
    for (const [nome, dados] of Object.entries(pacote))
      writeFileSync("public/investiga/" + nome + ".json", JSON.stringify(dados) + "\n");
  }
  console.log("Gigi Investiga conferido.", pacote.doencas.length, "fichas e", pacote.casos.length, "casos.");
}
