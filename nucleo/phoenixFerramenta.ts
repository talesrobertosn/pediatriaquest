import { phoenix } from "./phoenix/phoenix.js";
import { AVISO_PADRAO, erro, type Entrada, type Ferramenta } from "./tipos.js";

const entradas: Entrada[] = [
  { id: "infeccaoSuspeita", tipo: "simnao", rotulo: "Infecção suspeita" },
  { id: "idadeMeses", tipo: "numero", rotulo: "Idade", unidade: "meses", min: 0 },
  { id: "suporte", tipo: "escolha", rotulo: "Suporte respiratório", opcional: true, opcoes: [
    { id: "nenhum", rotulo: "Nenhum" }, { id: "outro", rotulo: "Outro suporte" },
    { id: "invasiva", rotulo: "Ventilação invasiva" }
  ] },
  { id: "relacaoPaO2FiO2", tipo: "numero", rotulo: "Relação PaO₂/FiO₂", unidade: "mmHg", opcional: true, min: 0 },
  { id: "relacaoSpO2FiO2", tipo: "numero", rotulo: "Relação SpO₂/FiO₂", opcional: true, min: 0,
    ajuda: "Informe somente se SpO₂ ≤ 97%. Divida a saturação em porcentagem pela FiO₂ em fração." },
  { id: "numeroVasoativos", tipo: "escolha", rotulo: "Número de vasoativos", opcional: true, opcoes: [
    { id: "0", rotulo: "0" }, { id: "1", rotulo: "1" }, { id: "2", rotulo: "2 ou mais" }
  ] },
  { id: "lactatoMmolL", tipo: "numero", rotulo: "Lactato", unidade: "mmol/L", opcional: true, min: 0 },
  { id: "pressaoMediaMmHg", tipo: "numero", rotulo: "Pressão arterial média", unidade: "mmHg", opcional: true, min: 0 },
  { id: "plaquetasMilPorMicrolitro", tipo: "numero", rotulo: "Plaquetas", unidade: "mil/µL", opcional: true, min: 0 },
  { id: "inr", tipo: "numero", rotulo: "INR", opcional: true, min: 0 },
  { id: "dimeroDMgLFeu", tipo: "numero", rotulo: "Dímero D", unidade: "mg/L FEU", opcional: true, min: 0 },
  { id: "fibrinogenioMgDl", tipo: "numero", rotulo: "Fibrinogênio", unidade: "mg/dL", opcional: true, min: 0 },
  { id: "glasgow", tipo: "numero", rotulo: "Glasgow", unidade: "pontos", opcional: true, inteiro: true, min: 3, max: 15 },
  { id: "pupilasFixasBilaterais", tipo: "simnao", rotulo: "Pupilas fixas bilaterais", opcional: true }
];

export const phoenixFerramenta: Ferramenta = {
  id: "phoenix", nome: "Critérios Phoenix de sepse", grupo: "Terapia intensiva",
  publico: "Crianças e adolescentes",
  descricao: "Avalia quatro sistemas para identificar critérios de sepse e choque séptico.",
  metodo: "Escore Phoenix de sepse (2024).",
  cuidado: AVISO_PADRAO,
  origem: { projeto: "CU-DBMI-Peds/phoenix", pasta: "terceiros/phoenix", licenca: "MIT", idOriginal: "phoenix" },
  revisao: "pendente",
  entradas,
  calcular(valores) {
    const erros: Record<string, string> = {};
    const medidas: Record<string, number> = {};
    for (const campo of entradas) {
      const valor = valores[campo.id];
      if (valor === undefined && campo.opcional) continue;
      if (campo.tipo === "numero") {
        if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0) {
          erros[campo.id] = "Informe um número igual ou maior que zero.";
        } else if (campo.id === "glasgow" && (!Number.isInteger(valor) || valor < 3 || valor > 15)) {
          erros.glasgow = "Informe um número inteiro de 3 a 15.";
        } else {
          medidas[campo.id] = valor;
        }
      } else if (campo.tipo === "simnao" ? typeof valor !== "boolean" : !campo.opcoes?.some(o => o.id === valor)) {
        erros[campo.id] = "Escolha uma opção.";
      }
    }
    if (Object.keys(erros).length) return erro(erros);

    const pontos = phoenix({
      ...medidas,
      infeccaoSuspeita: valores.infeccaoSuspeita === true,
      ventilacaoInvasiva: valores.suporte === "invasiva",
      outroSuporteRespiratorio: valores.suporte === "outro",
      numeroVasoativos: Number(valores.numeroVasoativos ?? 0),
      pupilasFixasBilaterais: valores.pupilasFixasBilaterais === true
    });
    const avisos = ["Cada dado não informado conta zero ponto."];
    if (medidas.idadeMeses > 216) avisos.push("Acima de 216 meses, o motor não pontua a pressão arterial média.");
    return {
      ok: true, erros: {}, avisos,
      linhas: [
        { rotulo: "Respiratório", valor: String(pontos.respiratorio) },
        { rotulo: "Cardiovascular", valor: String(pontos.cardiovascular) },
        { rotulo: "Coagulação", valor: String(pontos.coagulacao) },
        { rotulo: "Neurológico", valor: String(pontos.neurologico) },
        { rotulo: "Total", valor: String(pontos.total), unidade: "pontos" }
      ],
      interpretacao: pontos.choqueSeptico ? "Critérios de choque séptico preenchidos"
        : pontos.sepse ? "Critérios de sepse preenchidos" : "Critérios não preenchidos"
    };
  }
};
