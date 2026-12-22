// Sequência rápida de intubação: etapas na ordem da USP 2023 e doses por peso.

import {
  AVISO_CETAMINA, BLOQUEIOS, ampolaEscolhida, calcularDose, campoAmpola, campoPeso, camposIdade, droga,
  idadeEmMeses, linhasPara, montarItem, outrasFontes, semDose
} from "./doses.js";
import type { Crianca } from "./doses.js";
import { f, origemPropria } from "./livros.js";
import { AVISO_PADRAO, erro } from "./tipos.js";
import type { Entrada, Ferramenta, Item, Linha, Secao, Valores } from "./tipos.js";
import { escrever, validar } from "./validar.js";

// USP, cap. 4, p. 111.
export const CENARIOS: Record<string, { rotulo: string; drogas: string[]; tce?: boolean }> = {
  normal: { rotulo: "Pressão arterial normal", drogas: ["tiopental", "midazolam", "propofol"] },
  "leve-com-tce": { rotulo: "Leve hipotensão com trauma craniano", drogas: ["tiopental", "midazolam", "etomidato"], tce: true },
  "leve-sem-tce": { rotulo: "Leve hipotensão sem trauma craniano", drogas: ["cetamina", "etomidato", "midazolam"] },
  grave: { rotulo: "Hipotensão grave", drogas: ["cetamina", "etomidato", "midazolam"] },
  tce: { rotulo: "Trauma craniano isolado", drogas: ["tiopental", "propofol", "etomidato"], tce: true },
  asma: { rotulo: "Crise asmática", drogas: ["cetamina", "midazolam", "propofol"] },
  epilepsia: { rotulo: "Estado de mal epiléptico", drogas: ["tiopental", "midazolam", "propofol"] }
};

const temDroga = (id: string) => (v: Valores): boolean => CENARIOS[String(v.cenario)]?.drogas.includes(id) ?? false;
const comSuccinilcolina = (v: Valores): boolean => v.bloqueador === "succinilcolina";
const simnao = (id: string, rotulo: string, visivel: (v: Valores) => boolean, ajuda?: string): Entrada =>
  ({ id, rotulo, tipo: "simnao", visivel, ...(ajuda ? { ajuda } : {}) });

const CONTRA_SUCCINILCOLINA = [
  simnao("queimadura", "Queimadura, em qualquer prazo", comSuccinilcolina),
  simnao("trauma", "Trauma, esmagamento ou fraturas múltiplas, em qualquer prazo", comSuccinilcolina),
  simnao("hiperpotassemia", "Hiperpotassemia conhecida ou suspeita", comSuccinilcolina),
  simnao("outraContraSucc", "Outra contraindicação à succinilcolina", comSuccinilcolina,
    "Hipertermia maligna na pessoa ou na família, deficiência de colinesterase, doença neuromuscular, distrofia muscular, miotonia, paraplegia, encefalopatia grave, evento cerebral agudo, glaucoma, lesão ocular, pressão intracraniana ou intraocular aumentada, intoxicação por inibidor da colinesterase.")
];

const entradas: Entrada[] = [
  campoPeso,
  ...camposIdade(0),
  { id: "cenario", rotulo: "Cenário", tipo: "escolha", opcoes: Object.entries(CENARIOS).map(([id, c]) => ({ id, rotulo: c.rotulo })) },
  simnao("sepse", "Suspeita de sepse ou choque séptico", temDroga("etomidato")),
  simnao("alergiaPropofol", "Alergia a ovo ou soja", temDroga("propofol")),
  simnao("porfiria", "Porfiria", temDroga("tiopental")),
  { id: "bloqueador", rotulo: "Bloqueador neuromuscular", tipo: "escolha", ajuda: "A SOPERJ 2023 (p. 54) escolhe o rocurônio.",
    opcoes: ["rocuronio", "succinilcolina", "vecuronio", "atracurio"].map((id) => ({ id, rotulo: droga(id).nome })) },
  ...CONTRA_SUCCINILCOLINA,
  campoAmpola("lidocaina-iv", () => true),
  campoAmpola("fentanil", () => true),
  campoAmpola("midazolam", temDroga("midazolam")),
  campoAmpola("cetamina", temDroga("cetamina")),
  campoAmpola("etomidato", temDroga("etomidato")),
  campoAmpola("rocuronio", (v) => v.bloqueador === "rocuronio")
];

const PRAZOS_SUCCINILCOLINA =
  "Queimadura e trauma: os livros se contradizem no prazo. A USP 2023 (p. 114) escreve \"recente (48 a 72 horas)\" e a SOPERJ 2023 (p. 54) escreve \"mais de 48 horas após\". Por isso a dose não é liberada em prazo nenhum.";

const motivosSemSuccinilcolina = (v: Valores): string[] => [
  ...(v.queimadura ? ["queimadura"] : []),
  ...(v.trauma ? ["trauma, esmagamento ou fraturas múltiplas"] : []),
  ...(!v.trauma && CENARIOS[String(v.cenario)]?.tce ? ["trauma craniano (cenário escolhido; Tratado SBP 2025, v. 2, p. 1115)"] : []),
  ...(v.hiperpotassemia ? ["hiperpotassemia"] : []),
  ...(v.outraContraSucc ? ["outra contraindicação marcada"] : [])
];

/** Abaixo de 5 kg as duas regras aparecem lado a lado: sem mínimo (USP e SOPERJ) e com mínimo de 0,1 mg (Tratado). */
export const atropina = (peso: number): { semMinimo: number; comMinimo: number; divergem: boolean } => {
  const { max } = calcularDose(linhasPara("atropina", "intubacao", { peso, meses: 0 })[0]!, peso);
  const comMinimo = Math.max(max, 0.1);
  return { semMinimo: max, comMinimo, divergem: comMinimo - max > 1e-9 };
};

const itemAtropina = (c: Crianca): Item => {
  const d = droga("atropina");
  const base = montarItem(d, linhasPara("atropina", "intubacao", c)[0]!, c.peso);
  const a = atropina(c.peso);
  const outras = outrasFontes(d, "intubacao");
  if (!a.divergem) return { ...base, outras };
  return {
    ...base,
    valor: `${escrever(a.semMinimo)} mg (sem mínimo) ou ${escrever(a.comMinimo)} mg (com mínimo)`,
    fonte: "USP 2023, p. 110, e SOPERJ 2023, p. 51 (sem mínimo); Tratado SBP 2025, v. 2, p. 1176 (com mínimo)",
    notas: [
      `Sem dose mínima: ${escrever(a.semMinimo)} mg. USP 2023, p. 110, e SOPERJ 2023, p. 51.`,
      `Com dose mínima de 0,1 mg: ${escrever(a.comMinimo)} mg. Tratado SBP 2025, v. 2, p. 1176.`,
      "Abaixo de 5 kg os livros discordam. A decisão está com a pediatra.",
      ...base.notas
    ],
    outras
  };
};

const cateterNasal = (anos: number): number => (anos < 1 ? 5 : anos <= 7 ? 10 : 15);

const TRATADO_CENARIOS = [
  "Normotenso: midazolam.",
  "Hipovolêmico: midazolam ou cetamina.",
  "Trauma craniano ou hipertensão intracraniana, normotenso: tiopental.",
  "Trauma craniano ou hipertensão intracraniana, hipotenso: midazolam.",
  "Hipotenso: cetamina.",
  "Mal asmático: cetamina.",
  "Bloqueador: succinilcolina; rocurônio ou atracúrio no trauma craniano e na hipertensão intracraniana."
];
const SETE_PS = ["Pré-oxigenação", "Preparação", "Pré-medicação (opcional)", "Paralisia com indução",
  "Proteção e posicionamento da via aérea", "Posicionamento do tubo com confirmação", "Manejo pós-intubação"];

export const sequenciaRapida: Ferramenta = {
  id: "sequencia-rapida",
  nome: "Sequência rápida de intubação",
  grupo: "Via aérea e sedação",
  publico: "Criança e adolescente, de 1 a 100 kg",
  descricao: "Etapas na ordem do livro e doses de intubação por peso, conforme o cenário.",
  entradas,
  metodo: "Dose = peso × dose por kg, do mínimo ao máximo da faixa do livro, com o teto quando ele existe. Valores a partir de 1 são arredondados em 2 casas e abaixo de 1 em 3 casas. O volume é a dose dividida pela concentração da ampola escolhida.",
  cuidado: "As doses são de intubação e são maiores que as de sedação para procedimento. Confira cada dose com outra pessoa e com a ampola em mãos.",
  origem: origemPropria("sequencia-rapida"),
  revisao: "pendente",
  calcular(valores) {
    const erros = validar(entradas, valores);
    if (Object.keys(erros).length) return erro(erros);
    const peso = valores.peso as number;
    const c: Crianca = { peso, meses: idadeEmMeses(valores, 0) };
    const cenario = CENARIOS[valores.cenario as string]!;
    const linhas: Linha[] = [];
    const alertas: string[] = [];

    const item = (id: string): Item => {
      const d = droga(id);
      return { ...montarItem(d, linhasPara(id, "intubacao", c)[0]!, peso, ampolaEscolhida(id, valores)), outras: outrasFontes(d, "intubacao") };
    };
    const naTela = (i: Item): Item => {
      if (i.valor) linhas.push({ rotulo: i.nome, valor: i.valor, ...(i.volume ? { unidade: `(${i.volume})` } : {}) });
      else alertas.push(`${i.nome}: ${i.alertas[0]}`);
      return i;
    };

    const bloqueio = (id: string) =>
      id === "cetamina" && c.meses < 3 ? BLOQUEIOS.cetaminaMenor3Meses
      : id === "etomidato" && valores.sepse ? BLOQUEIOS.etomidatoSepse
      : id === "propofol" && valores.alergiaPropofol ? BLOQUEIOS.propofolAlergia
      : id === "tiopental" && valores.porfiria ? BLOQUEIOS.tiopentalPorfiria : undefined;

    const sedativos = cenario.drogas.map((id) => {
      const motivo = bloqueio(id);
      if (motivo) return naTela(semDose(droga(id), motivo.texto, motivo.fonte, "intubacao"));
      const i = item(id);
      if (id === "cetamina") i.alertas.unshift(AVISO_CETAMINA);
      if (id === "tiopental") i.notas.push("Início: menos de 30 s. SOPERJ 2023, p. 53.");
      if (id === "midazolam" && valores.cenario === "grave") {
        const aviso = "Na hipotensão grave o livro pede dose baixa e não diz quanto. A faixa mostrada é a usual. USP 2023, p. 111.";
        i.alertas.unshift(aviso);
        alertas.push("Midazolam: " + aviso);
      }
      if (id === "etomidato") i.notas.push("A SOPERJ 2023 (p. 53) registra que é muito pouco utilizado no Brasil.");
      return naTela(i);
    });

    const bloqueadores: Item[] = [];
    const idBloqueador = valores.bloqueador as string;
    if (idBloqueador === "succinilcolina") {
      const motivos = motivosSemSuccinilcolina(valores);
      if (motivos.length) {
        const i = semDose(droga("succinilcolina"),
          `Dose não calculada: ${motivos.join("; ")}. Risco de hiperpotassemia. Escolha outro bloqueador.`,
          f("usp", "cap. 4, Sequência rápida de intubação", 114), "intubacao");
        i.alertas.push(PRAZOS_SUCCINILCOLINA);
        i.outras = droga("succinilcolina").cuidados.map((x) => x.texto + ".");
        bloqueadores.push(naTela(i));
      } else {
        const i = item("succinilcolina");
        i.alertas.unshift("Não usar em queimadura, trauma ou hiperpotassemia: risco de hiperpotassemia.", PRAZOS_SUCCINILCOLINA);
        alertas.push("Succinilcolina: confirme que não há queimadura, trauma nem hiperpotassemia.");
        if (peso === 10) i.notas.push("Com exatamente 10 kg, foi usada a faixa de cima. O livro só imprime menos de 10 kg e mais de 10 kg.");
        bloqueadores.push(naTela(i));
      }
    } else {
      const i = item(idBloqueador);
      if (idBloqueador === "atracurio") i.notas.push("Os livros não trazem o início nem a duração.");
      bloqueadores.push(naTela(i));
    }

    const lidocaina = item("lidocaina-iv");
    lidocaina.alertas.unshift("Na veia, use somente solução sem vasoconstritor. Tratado SBP 2025, v. 2, p. 1198.");
    const fentanil = item("fentanil");
    fentanil.notas.unshift("mcg quer dizer micrograma.");

    const secoes: Secao[] = [
      { titulo: "1. História e exame físico dirigidos", fonte: "USP 2023, p. 106",
        texto: "SAMPLE: sinais e sintomas, alergias, medicações, passado médico, líquidos e última refeição, evento. Procure sinais de via aérea difícil: ela pede um plano alternativo." },
      { titulo: "2. Preparação", fonte: "USP 2023, p. 107",
        texto: "Equipamento, pessoal e medicação. Três profissionais: via aérea, monitoração e medicações. Para separar o tubo, use a calculadora Tubo traqueal." },
      { titulo: "3. Monitoração", fonte: "USP 2023, p. 107", texto: "Cardíaca, pressão arterial e oximetria." },
      { titulo: "4. Pré-oxigenação", fonte: "USP 2023, p. 108",
        texto: `Máscara com O2 a 100% por pelo menos 3 minutos, se respira sozinho. Cateter nasal na apneia, para esta idade: ${cateterNasal(valores.anos as number)} L/min.` },
      { titulo: "5. Pré-medicação, opcional", fonte: "SOPERJ 2023, p. 49",
        texto: "Atropina, e lidocaína ou opioide, de 1 a 5 minutos antes.", itens: [itemAtropina(c), lidocaina, fentanil] },
      { titulo: `6. Sedação: ${cenario.rotulo.toLowerCase()}`, fonte: "USP 2023, p. 111", texto: "Escolha uma das opções do cenário.", itens: sedativos },
      { titulo: "7. Pressão cricoide e ventilação, se necessário", fonte: "USP 2023, p. 106", texto: "Não é de rotina." },
      { titulo: "8. Bloqueio neuromuscular", fonte: "USP 2023, p. 106", texto: "Garanta a sedação junto: o bloqueador não seda nem tira a dor (SOPERJ 2023, p. 53).", itens: bloqueadores },
      { titulo: "9. Intubação traqueal", fonte: "USP 2023, p. 118",
        texto: "Interrompa se passar de 20 a 30 segundos ou se a saturação cair abaixo de 90%. Após três tentativas, chame profissional mais experiente." },
      { titulo: "10. Confirmação e monitoração", fonte: "USP 2023, p. 118",
        texto: "Ver o tubo passar pelas cordas, expansibilidade e ausculta, capnografia e radiografia." },
      { titulo: "11. Sedação e paralisia contínuas", fonte: "USP 2023, p. 106", texto: "Esta calculadora não traz as doses de manutenção." }
    ];
    if (idBloqueador === "rocuronio")
      secoes.push({ titulo: "Reversão do rocurônio", itens: [item("sugamadex")] });
    const diazepam = droga("diazepam");
    secoes.push(
      { titulo: "Outro sedativo da tabela do livro, fora dos cenários", itens: [{ ...montarItem(diazepam, linhasPara("diazepam", "intubacao", c)[0]!, peso), outras: outrasFontes(diazepam, "intubacao") }] },
      { titulo: "Sedativos por cenário no Tratado 2025", fonte: "Tratado SBP 2025, v. 2, p. 1176, figura 2", lista: TRATADO_CENARIOS },
      { titulo: "Os sete Ps da SOPERJ", fonte: "SOPERJ 2023, p. 49", texto: "A mesma sequência, em outra ordem.", lista: SETE_PS }
    );

    return {
      ok: true, erros: {}, linhas, alertas, secoes,
      avisos: [
        "Em parada cardíaca ou coma profundo, a sedação e o bloqueio antes da intubação são desnecessários. SOPERJ 2023, p. 49.",
        "A pré-medicação e as etapas estão abaixo, na ordem do livro.",
        AVISO_PADRAO
      ]
    };
  }
};

