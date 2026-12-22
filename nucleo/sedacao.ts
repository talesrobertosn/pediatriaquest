// Sedação, analgesia e antídotos por peso, e dose máxima de anestésico local.

import {
  AVISO_CETAMINA, BLOQUEIOS, ampolaEscolhida, calcularDose, campoAmpola, campoPeso, camposIdade, descreverLinha, droga,
  idadeEmMeses, linhasPara, montarItem, outrasFontes, semDose
} from "./doses.js";
import { anestesicosLocais } from "./drogas.js";
import { citarCurto, origemPropria } from "./livros.js";
import { AVISO_PADRAO, erro, numero } from "./tipos.js";
import type { Entrada, Ferramenta, Item, Linha, Secao, Valores } from "./tipos.js";
import { arredondarParaBaixo, escreverFaixa, validar } from "./validar.js";

/** Tiopental ficou de fora: para sedação a especificação só traz linha alternativa. */
export const DROGAS_SEDACAO = ["fentanil", "morfina", "midazolam", "cetamina", "propofol", "etomidato", "diazepam",
  "dexmedetomidina", "tramadol", "cetorolaco", "flumazenil", "naloxona"];

const com = (id: string) => (v: Valores): boolean => v.droga === id;

/** mL/h = dose por hora x peso / concentração. Se a dose for por minuto, multiplica por 60. */
export const mlPorHora = (dose: number, peso: number, concentracao: number, porMinuto = false): number =>
  (dose * peso * (porMinuto ? 60 : 1)) / concentracao;

const entradas: Entrada[] = [
  campoPeso,
  ...camposIdade(0),
  { id: "droga", rotulo: "Droga", tipo: "escolha", opcoes: DROGAS_SEDACAO.map((id) => ({ id, rotulo: droga(id).nome })) },
  { id: "alergiaPropofol", rotulo: "Alergia a ovo ou soja", tipo: "simnao", visivel: com("propofol") },
  { id: "sepse", rotulo: "Suspeita de sepse ou choque séptico", tipo: "simnao", visivel: com("etomidato") },
  { id: "convulsivo", rotulo: "Histórico de convulsão", tipo: "simnao", visivel: com("tramadol") },
  { id: "malEpileptico", rotulo: "O benzodiazepínico foi dado para controlar mal epiléptico", tipo: "simnao", visivel: com("flumazenil") },
  ...["fentanil", "midazolam", "cetamina", "etomidato", "diazepam"].map((id) => campoAmpola(id, com(id))),
  { id: "solucao", rotulo: "Solução para a infusão contínua", tipo: "escolha", opcional: true, visivel: com("dexmedetomidina"),
    ajuda: "Escolha a solução para ver a vazão em mL/h.", opcoes: [{ id: "4", rotulo: "4 mcg/mL (1 ampola de 2 mL, 100 mcg/mL, em 48 mL de soro fisiológico)" }] }
];

const bloqueio = (id: string, v: Valores, meses: number) =>
  id === "cetamina" && meses < 3 ? BLOQUEIOS.cetaminaMenor3Meses
  : id === "etomidato" && v.sepse ? BLOQUEIOS.etomidatoSepse
  : id === "propofol" && v.alergiaPropofol ? BLOQUEIOS.propofolAlergia
  : id === "tramadol" && v.convulsivo ? BLOQUEIOS.tramadolConvulsao
  : id === "flumazenil" && v.malEpileptico ? BLOQUEIOS.flumazenilEpilepsia
  : id === "cetorolaco" && meses < 6 ? BLOQUEIOS.cetorolacoMenor6Meses : undefined;

export const sedacaoAnalgesia: Ferramenta = {
  id: "sedacao-analgesia",
  nome: "Sedação e analgesia: doses por peso",
  grupo: "Via aérea e sedação",
  publico: "Criança e adolescente, de 1 a 100 kg",
  descricao: "Dose por peso de sedativos, analgésicos e antídotos, com via, máximo e fonte.",
  entradas,
  metodo: "Dose = peso × dose por kg, do mínimo ao máximo da faixa do livro, com o teto quando ele existe. Valores a partir de 1 são arredondados em 2 casas e abaixo de 1 em 3 casas. Infusão: mL/h = dose por hora × peso ÷ concentração.",
  cuidado: "Doses de sedação e analgesia, diferentes das de intubação. Monitore a criança e tenha material de via aérea à mão.",
  origem: origemPropria("sedacao-analgesia"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(entradas, valores);
    if (Object.keys(erros).length) return erro(erros);
    const peso = valores.peso as number;
    const meses = idadeEmMeses(valores, 0);
    const id = valores.droga as string;
    const d = droga(id);

    const motivo = bloqueio(id, valores, meses);
    if (motivo) {
      const i = semDose(d, motivo.texto, motivo.fonte, "sedacao");
      return { ok: true, erros: {}, linhas: [], alertas: [`${d.nome}: ${motivo.texto} ${citarCurto(motivo.fonte)}.`], secoes: [{ titulo: d.nome, itens: [i] }], avisos: [AVISO_PADRAO] };
    }

    const escolhidas = linhasPara(id, "sedacao", { peso, meses });
    const itens: Item[] = escolhidas.map((l) => ({ ...montarItem(d, l, peso, ampolaEscolhida(id, valores)), nome: `${d.nome}, ${l.via}` }));
    const linhas: Linha[] = itens.map((i) => ({ rotulo: i.nome, valor: i.valor!, ...(i.volume ? { unidade: `(${i.volume})` } : {}) }));
    // Os cuidados são da droga: aparecem uma vez só, no destaque.
    const cuidados = itens[0]!.alertas;
    for (const i of itens) i.alertas = [];

    const alertas: string[] = [];
    if (id === "cetamina") alertas.push(AVISO_CETAMINA);
    if (id === "tramadol") {
      if (meses < 144) alertas.push("Menores de 12 anos: o Tratado registra que o uso não é recomendado, embora seja frequente na prática. Tratado SBP 2025, v. 2, p. 1917.");
      alertas.push("Máximo por dia: a USP 2023 (p. 1587) traz 400 mg e o Tratado 2025 (v. 2, p. 1171) traz 500 mg.");
    }
    if (id === "cetorolaco" && meses < 192) alertas.push("Uso fora de bula em menores de 16 anos. SOPERJ 2023, p. 72.");
    if (id === "midazolam") alertas.push("Há ampolas de 1 mg/mL e de 5 mg/mL. Confira a sua antes de aspirar.");

    const secoes: Secao[] = [{ titulo: "Doses e fontes", itens }];
    const manutencao = d.infusao.find((l) => l.situacao === "padrao");
    if (manutencao) {
      const dose = calcularDose(manutencao, peso);
      const lista = [`Dose: ${escreverFaixa(manutencao.min!, manutencao.max!)} mcg/kg/h, ou ${escreverFaixa(dose.min, dose.max)} mcg/h. ${citarCurto(manutencao.fonte)}.`];
      if (valores.solucao) {
        const conc = Number(valores.solucao);
        const vazao = escreverFaixa(mlPorHora(manutencao.min!, peso, conc), mlPorHora(manutencao.max!, peso, conc));
        linhas.push({ rotulo: "Infusão contínua", valor: vazao, unidade: "mL/h" });
        lista.push(`Vazão com solução de ${conc} mcg/mL: ${vazao} mL/h. Diluição: SOPERJ 2023, p. 74.`);
      }
      secoes.push({ titulo: "Infusão contínua", lista });
    }
    if (cuidados.length) secoes.push({ titulo: "Cuidados e contraindicações", lista: cuidados });
    const outras = [...outrasFontes(d, "sedacao"), ...d.infusao.filter((l) => l.situacao === "alternativa").map((l) => `Infusão contínua, sem conta aqui: ${descreverLinha(l)}`)];
    if (outras.length) secoes.push({ titulo: "Outras fontes", texto: "Para comparar. Estas linhas não entram na conta.", lista: outras });

    const avisos: string[] = [];
    if (id === "fentanil" || id === "dexmedetomidina") avisos.push("mcg quer dizer micrograma.");
    if (id === "morfina") avisos.push("Antídoto: naloxona.");
    if (id === "propofol") avisos.push("A infusão contínua ficou fora: a USP 2023 diz que não está recomendada em crianças (p. 298).");
    if (!d.apresentacoes.length) avisos.push("Os livros consultados não trazem a concentração da ampola. Por isso não há volume em mL.");
    return { ok: true, erros: {}, linhas, alertas, secoes, avisos: [...avisos, AVISO_PADRAO] };
  }
};

export const maximoAnestesico = (id: string, peso: number, comAdrenalina: boolean, metade = false): number => {
  const a = anestesicosLocais.find((x) => x.id === id);
  if (!a) throw new Error("Anestésico não encontrado: " + id);
  return (comAdrenalina ? a.com : a.sem) * peso * (metade ? 0.5 : 1);
};

const entradasLocal: Entrada[] = [
  campoPeso,
  { id: "anestesico", rotulo: "Anestésico", tipo: "escolha", opcoes: anestesicosLocais.map((a) => ({ id: a.id, rotulo: a.nome })) },
  { id: "vasoconstritor", rotulo: "Vasoconstritor", tipo: "escolha", opcoes: [{ id: "sem", rotulo: "Sem adrenalina" }, { id: "com", rotulo: "Com adrenalina" }] },
  { id: "recemNascido", rotulo: "Recém-nascido", tipo: "simnao", visivel: (v) => v.anestesico === "bupivacaina", ajuda: "No recém-nascido, a dose de bupivacaína cai pela metade." },
  ...anestesicosLocais.filter((a) => a.concentracoes.length).map((a): Entrada => ({
    id: "concentracao-" + a.id, rotulo: `Concentração de ${a.nome.toLowerCase()}`, tipo: "escolha", opcional: true,
    ajuda: "Escolha a concentração do frasco para ver o volume em mL.", visivel: (v) => v.anestesico === a.id,
    opcoes: a.concentracoes.map((c) => ({ id: c.rotulo, rotulo: `${c.rotulo} (${numero(c.mgPorMl)} mg/mL)` }))
  }))
];

export const anestesicoLocal: Ferramenta = {
  id: "anestesico-local",
  nome: "Dose máxima de anestésico local",
  grupo: "Via aérea e sedação",
  publico: "Criança e adolescente, de 1 a 100 kg",
  descricao: "Máximo de lidocaína, bupivacaína ou ropivacaína por peso, com e sem adrenalina.",
  entradas: entradasLocal,
  metodo: "Máximo em mg = peso × dose máxima por kg. Volume = mg ÷ concentração, com 1% igual a 10 mg/mL. O resultado é sempre arredondado para baixo.",
  cuidado: "É o máximo, não a dose a aplicar. Confira a concentração do frasco.",
  origem: origemPropria("anestesico-local"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(entradasLocal, valores);
    if (Object.keys(erros).length) return erro(erros);
    const a = anestesicosLocais.find((x) => x.id === valores.anestesico)!;
    const comAdrenalina = valores.vasoconstritor === "com";
    const metade = a.id === "bupivacaina" && valores.recemNascido === true;
    const mg = maximoAnestesico(a.id, valores.peso as number, comAdrenalina, metade);
    const linhas: Linha[] = [{ rotulo: "Dose máxima", valor: numero(arredondarParaBaixo(mg), 3), unidade: "mg" }];
    const conc = a.concentracoes.find((c) => c.rotulo === valores["concentracao-" + a.id]);
    if (conc) linhas.push({ rotulo: `Volume máximo a ${conc.rotulo}`, valor: numero(arredondarParaBaixo(mg / conc.mgPorMl), 3), unidade: "mL" });

    const base = [`${a.nome} ${comAdrenalina ? "com" : "sem"} adrenalina: máximo de ${numero(comAdrenalina ? a.com : a.sem)} mg/kg. ${citarCurto(a.fonte)}.`];
    if (metade) base.push("Recém-nascido: dose reduzida em 50%. Tratado SBP 2025, v. 2, p. 1171.");
    if (conc) base.push(`Concentração de ${conc.rotulo}: ${numero(conc.mgPorMl)} mg/mL. ${citarCurto(conc.fonte)}.`);
    if (a.duracao) base.push(`Duração: ${a.duracao}. ${citarCurto(a.fonte)}.`);
    const avisos = ["Os livros consultados não trazem um máximo absoluto em mg, válido para qualquer peso."];
    if (a.id === "ropivacaina") avisos.push("Os livros não trazem a concentração da ropivacaína, por isso não há volume em mL. A redução no recém-nascido só está escrita para a bupivacaína.");
    return { ok: true, erros: {}, linhas, secoes: [{ titulo: "Como a conta foi feita", lista: base }], avisos: [...avisos, AVISO_PADRAO] };
  }
};
