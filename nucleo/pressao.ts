import { pnorm, qnorm } from "../terceiros/pedi-bp/src/gaussian.js";
import { lookupGaussianWithHeight } from "../terceiros/pedi-bp/src/lookup.js";
import { ptBR } from "../terceiros/pedi-bp/src/i18n/pt-BR.js";
import aapM from "../terceiros/pedi-bp/src/data/aap2017-boys.json";
import aapF from "../terceiros/pedi-bp/src/data/aap2017-girls.json";
import comprimentoM from "../terceiros/pedi-bp/src/data/cdc-length-boys.json";
import comprimentoF from "../terceiros/pedi-bp/src/data/cdc-length-girls.json";
import estaturaM from "../terceiros/pedi-bp/src/data/cdc-stature-boys.json";
import estaturaF from "../terceiros/pedi-bp/src/data/cdc-stature-girls.json";
import { lookupLms } from "../terceiros/pedi-growth/src/lms.js";
import { AVISO_PADRAO, erro, numero, type Ferramenta, type Valor } from "./tipos.js";

// A API pública é assíncrona e pode selecionar ERICA. Fixamos as tabelas na importação.
const tabelas = {
  masculino: { pressao: aapM, comprimento: comprimentoM, estatura: estaturaM },
  feminino: { pressao: aapF, comprimento: comprimentoF, estatura: estaturaF }
};

const positivo = (v: Valor | undefined): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

// Flynn et al., Pediatrics 2017, tabela 3. Antes dos 13 anos vale o menor
// corte de cada componente. A maior categoria entre os dois define a leitura.
function classificar(idade: number, sistolica: number, diastolica: number,
  referencia: ReturnType<typeof lookupGaussianWithHeight>): string {
  const [elevada, um, dois] = cortesPa(idade, referencia);
  const atingiu = ([pas, pad]: number[]) => sistolica >= pas || diastolica >= pad;
  const categorias = ptBR.classifications;
  if (atingiu(dois)) return categorias.stage2;
  if (atingiu(um)) return categorias.stage1;
  return atingiu(elevada) ? categorias.elevated : categorias.normal;
}

export function percentilEstatura(sexo: keyof typeof tabelas, idade: number, estatura: number) {
  const tabela = tabelas[sexo];
  const lms = lookupLms(idade < 24 ? tabela.comprimento : tabela.estatura, idade);
  if (!lms) return null;
  // Mesma transformação LMS de height.ts, sem arredondamento ou extrapolação da OMS.
  const { L, M, S } = lms;
  const z = Math.abs(L) < 1e-10 ? Math.log(estatura / M) / S : ((estatura / M) ** L - 1) / (L * S);
  return 100 * pnorm(z);
}

// A tabela da AAP tem colunas de percentil de estatura e vale a mais próxima. Para desenhar a curva por idade
// mantém-se o percentil da criança, não a estatura em cm, que faria a linha pular de coluna em coluna.
export function referenciaPorPercentil(sexo: keyof typeof tabelas, idade: number, percentil: number) {
  return lookupGaussianWithHeight(tabelas[sexo].pressao, idade, percentil);
}

export function referenciaPa(sexo: keyof typeof tabelas, idade: number, estatura: number) {
  const percentil = percentilEstatura(sexo, idade, estatura);
  return percentil === null ? null : referenciaPorPercentil(sexo, idade, percentil);
}

export function percentisPa(ref: ReturnType<typeof lookupGaussianWithHeight>, p: number) {
  return [ref.sbpMean + qnorm(p) * ref.sbpSd, ref.dbpMean + qnorm(p) * ref.dbpSd];
}

export function cortesPa(idade: number, ref: ReturnType<typeof lookupGaussianWithHeight>) {
  const limite = (pas: number, pad: number, p: number, adicional = 0) => {
    const valores = percentisPa(ref, p);
    return [pas, pad].map((fixo, i) => idade < 156 ? Math.min(fixo, valores[i] + adicional) : fixo);
  };
  return [limite(120, 80, 0.90), limite(130, 80, 0.95), limite(140, 90, 0.95, 12)];
}

export const pressao: Ferramenta = {
  id: "pressao", nome: "Pressão arterial por idade, sexo e estatura", grupo: "Crescimento",
  publico: "De 12 a 204 meses",
  descricao: "Estima os percentis da pressão sistólica e diastólica e classifica a medida.",
  metodo: "AAP 2017, tabela 3 (doi:10.1542/peds.2017-1904). Estatura pelo CDC 2000.",
  cuidado: AVISO_PADRAO,
  origem: { projeto: "iurileao-hub/pedi-bp", pasta: "terceiros/pedi-bp", licenca: "MIT (código), dados conforme NOTICE.md", idOriginal: "aap2017" },
  revisao: "pendente",
  entradas: [
    { id: "sexo", tipo: "escolha", rotulo: "Sexo", opcoes: [
      { id: "masculino", rotulo: "Masculino" }, { id: "feminino", rotulo: "Feminino" }
    ] },
    { id: "idade", tipo: "numero", rotulo: "Idade", unidade: "meses", min: 12, max: 204 },
    { id: "estatura", tipo: "numero", rotulo: "Estatura", unidade: "cm", ajuda: "Antes dos 24 meses, informe o comprimento deitado." },
    { id: "sistolica", tipo: "numero", rotulo: "Pressão sistólica", unidade: "mmHg" },
    { id: "diastolica", tipo: "numero", rotulo: "Pressão diastólica", unidade: "mmHg" }
  ],
  calcular({ sexo, idade, estatura, sistolica, diastolica }) {
    if (sexo !== "masculino" && sexo !== "feminino") return erro({ sexo: "Escolha o sexo." });
    if (!positivo(idade) || idade < 12 || idade > 204) return erro({ idade: "Informe a idade de 12 a 204 meses." });
    if (!positivo(estatura)) return erro({ estatura: "Informe um valor positivo em cm." });
    if (!positivo(sistolica)) return erro({ sistolica: "Informe um valor positivo em mmHg." });
    if (!positivo(diastolica)) return erro({ diastolica: "Informe um valor positivo em mmHg." });
    if (sistolica <= diastolica) return erro({ diastolica: "Confira as duas medidas. A sistólica deve ser maior que a diastólica." });

    const ref = referenciaPa(sexo, idade, estatura);
    if (!ref) return erro({ idade: "Idade sem referência de estatura." });
    return {
      ok: true, erros: {},
      linhas: [
        { rotulo: "Percentil da sistólica", valor: numero(100 * pnorm((sistolica - ref.sbpMean) / ref.sbpSd)) },
        { rotulo: "Percentil da diastólica", valor: numero(100 * pnorm((diastolica - ref.dbpMean) / ref.dbpSd)) }
      ],
      interpretacao: classificar(idade, sistolica, diastolica, ref),
      avisos: ["Percentis estimados pela referência AAP 2017. Uma medida isolada não confirma hipertensão."]
    };
  }
};
