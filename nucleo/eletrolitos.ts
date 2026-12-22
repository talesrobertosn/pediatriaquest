import type { Fonte } from "./dosesPediatricas";
export type Publico = "rn" | "crianca" | "adulto";
type Lado = { diz: string; fonte: Fonte[] };
type Conta = {
  tipo: "fixa" | "porKg" | "deficit";
  min: number;
  max: number;
  quantidade: string;
  base: string;
  pesoMax?: number;
  minutos?: number;
  maxMgSalPorMin?: number;
  apresentacao?: string;
  teto?: number;
  tetoUnidade?: string;
  tetoFonte?: string;
  acimaDoPeso?: string;
  alvo: number;
  vd: number;
  phAbaixoDe?: number;
};
export type Item = {
  id: string;
  nome: string;
  indicacao: string;
  via: string;
  velocidade?: string;
  concentracao?: string;
  obs?: string;
  calcular: boolean;
  motivoNaoCalcular?: string;
  conta?: Conta;
  fonte: Fonte[];
  fontesAoLado?: Lado[];
  semTetoNaFonte?: boolean;
  soFonteEstrangeira?: boolean;
};
export type Ficha = {
  id: string;
  disturbio: string;
  publico: Publico;
  corteNaTela: string;
  calcular: boolean;
  faixas: string;
  perguntas: string[];
  causas: Record<string, string[]>;
  conduta: string[];
  monitorizacao: string[];
  chamarAjuda: string[];
  armadilhas: string[];
  travas: string[];
  divergencias: string[];
  passos?: string[];
  formulas: string[];
  entradas: { id: string; rotulo: string; opcoes?: string[] }[];
  fonteFaixas: Fonte[];
  fonteCausas: Fonte[];
  conductaFonte: Fonte[];
  doses: Item[];
};
type Frasco = {
  id: string;
  nome: string;
  confirmada: boolean;
  porMl: Record<string, number>;
  obs?: string;
  fonte: Fonte[];
};
export type Mesa = {
  fichas: Ficha[];
  apresentacoes: Frasco[];
  divergencias: { id: string; tema: string; fontes: Lado[] }[];
  incompatibilidades: { texto: string; fonte: Fonte[] }[];
  referencias: Record<
    string,
    {
      faixa: string;
      normal?: string;
      hipo?: string;
      hiper?: string;
      HCO3?: string;
      pH?: string;
      PaCO2?: string;
      fonte: Fonte[];
    }[]
  >;
};
export type Exames = Partial<
  Record<"caTotal" | "caIonico" | "albumina" | "mg" | "fosforo" | "ph" | "hco3" | "paco2" | "k", number>
>;
export type Contexto = Exames & {
  peso: number;
  meses: number;
  gravidade?: string;
  confirmado?: boolean;
  produto?: string;
  renal?: boolean;
  reidratado?: boolean;
  ic?: boolean;
  digoxina?: boolean;
  ecg?: boolean;
  contra?: boolean;
  suporte?: boolean;
  perda?: boolean;
  cad?: boolean;
  arterial?: boolean;
  pretermo?: boolean;
  contraCalcio?: boolean;
  contraMg?: boolean;
  materno?: boolean;
  anuria?: boolean;
  lactica?: boolean;
  drc?: boolean;
  viaoral?: boolean;
};
export const publico = (m: number): Publico | null =>
  !(m >= 0 && m <= 1440) ? null : Math.round(m * 30.4375) <= 28 ? "rn" : m < 216 ? "crianca" : "adulto";
export const limites = {
  caIonico: [0.3, 3],
  caTotal: [2, 25],
  albumina: [0.5, 6],
  mg: [0.2, 20],
  fosforo: [0.2, 25],
  ph: [6.5, 7.8],
  paco2: [10, 150],
  hco3: [2, 60],
  k: [1, 10],
};
export function invalido(x: Exames) {
  return (Object.keys(limites) as (keyof Exames)[]).find(
    (k) => x[k] != null && !(x[k]! >= limites[k][0] && x[k]! <= limites[k][1]),
  );
}
export function referencia(m: number, k: string, pre = false) {
  const rn = publico(m) === "rn",
    adulto = publico(m) === "adulto",
    dias = Math.round(m * 30.4375);
  if (k === "fosforo")
    return adulto ? 6 : dias <= 15 ? 0 : m < 12 ? 1 : m < 60 ? 2 : m < 156 ? 3 : m < 192 ? 4 : 5;
  if (k === "mg") return adulto ? 3 : dias <= 15 ? 0 : m < 12 ? 1 : 2;
  if (k === "hco3") return adulto ? 5 : rn ? (dias === 0 ? 0 : 1) : m < 12 ? 2 : m < 84 ? 3 : 4;
  return adulto ? 3 : rn ? Number(k === "caTotal" ? !pre : pre) : 2;
}
export function faixa(normal: string | undefined, v?: number) {
  const [a, b] =
    normal
      ?.match(/\d+(?:,\d+)?/g)
      ?.slice(0, 2)
      .map((x) => Number(x.replace(",", "."))) ?? [];
  return v == null
    ? "Sem valor"
    : !a
      ? "Conferir referência"
      : v < a
        ? "Abaixo"
        : v > (b ?? a)
          ? "Acima"
          : b
            ? "Na faixa"
            : "Na referência";
}
export function gasometria({ ph, paco2: p, hco3: h }: Exames, arterial: boolean) {
  if (!arterial || !ph || !p || !h || invalido({ ph, paco2: p, hco3: h }))
    return { erro: "Confira pH, PaCO₂ e HCO₃ da mesma amostra arterial." };
  const phCalculado = 9 - Math.log10((24 * p) / h);
  if (Math.abs(phCalculado - ph) > 0.05) return { erro: "Gasometria incoerente. Confira a coleta e as unidades." };
  const acido = ph < 7.4,
    resp = acido ? p > 45 : p < 35;
  const metab = acido ? h < 22 : h > 26;
  const primario =
    ph === 7.4 || (!resp && ph >= 7.35 && ph <= 7.45) || (!resp && !metab)
      ? null
      : (acido ? "acidose" : "alcalose") + (resp ? " respiratória" : " metabólica");
  const paco2Esperada =
    !primario || resp
      ? undefined
      : acido
        ? [1.5 * h + 6, 1.5 * h + 10]
        : [38 + 0.6 * (h - 24), 42 + 0.75 * (h - 24)];
  const hco3Esperado =
    resp && primario
      ? { agudo: 24 + (p - 40) * (acido ? 0.1 : 0.2), cronico: 24 + (p - 40) * (acido ? 0.4 : 0.5) }
      : undefined;
  const misto = paco2Esperada ? p < paco2Esperada[0] || p > paco2Esperada[1] : resp && metab;
  return { primario, phCalculado, paco2Esperada, hco3Esperado, misto };
}
export function calcularAnalise(x: Exames) {
  if (invalido(x)) return {};
  return {
    caCorrigido: x.caTotal && x.albumina ? x.caTotal + 0.8 * (4 - x.albumina) : undefined,
    produto: x.caTotal && x.fosforo ? x.caTotal * x.fosforo : undefined,
  };
}
export function fracaoUrinaria(u: number, s: number, crU: number, crS: number, fosforo: boolean) {
  if (![u, s, crU, crS].every((v) => Number.isFinite(v) && v > 0)) return;
  const r = (u * crS) / (s * crU);
  const valor = 100 * (fosforo ? 1 - r : r);
  return Number.isFinite(valor) && valor >= 0 ? valor : undefined;
}
export function requisitos(f: Ficha, i: Item) {
  const campos: Partial<Record<keyof Contexto, string>> = {};
  if (/-ca-(bolus|manut|vo|inf)|hmg-ca/.test(i.id)) campos.digoxina = "Usa digoxina";
  if (i.id === "ped-ca-bolus") campos.ecg = "Alteração no ECG";
  if (/-mg-|rn-mg|hca-sf|hca-furo|hmg-sf|ped-p-|hp-al/.test(i.id) || f.entradas.some((e) => e.id === "renal"))
    campos.renal = "Disfunção renal";
  if (/-sf|hca-furo/.test(i.id)) {
    campos.reidratado = "Reidratado";
    campos.ic = "Insuficiência cardíaca";
  }
  if (campos.digoxina) campos.contraCalcio = "Hipercalcemia ou fibrilação ventricular";
  if (f.id.startsWith("hipomagnesemia")) campos.contraMg = "Anúria, bloqueio cardíaco ou miastenia";
  if (i.id === "rn-mg") campos.materno = "Sulfato de magnésio materno recente";
  if (i.id === "ped-hp-al") campos.drc = "Doença renal crônica";
  if (i.id === "ped-p-iv") campos.viaoral = "Tolera via oral";
  if (i.id.endsWith("-sf")) campos.anuria = "Anúria ou sobrecarga de volume";
  if (i.id.includes("bic-")) {
    campos.lactica = "Acidose láctica por choque, hipóxia ou parada sem indicação listada";
    campos.cad = "Cetoacidose";
    campos.suporte = "Suporte ventilatório";
    if (i.id === "ped-bic-def") campos.perda = "Perda de bicarbonato";
  }
  return campos;
}
function trava(f: Ficha, i: Item, x: Contexto) {
  const { peso, meses, gravidade: g, caIonico: ca, mg, ph, paco2, hco3, k } = x,
    id = i.id,
    c = i.conta;
  if (!f.doses.includes(i) || f.calcular !== true || i.calcular !== true || !c)
    return i.motivoNaoCalcular || "Sem dose nesta ficha.";
  const p = publico(meses);
  if (p !== f.publico) return "Confira a idade.";
  const [min, max] = p === "rn" ? [0.3, 6.5] : p === "crianca" ? [2, 150] : [30, 300];
  if (!(peso >= min && peso <= max)) return "Confira o peso para a faixa de idade.";
  if (c.pesoMax && peso > c.pesoMax) return c.acimaDoPeso || "Peso acima da faixa.";
  if (invalido(x)) return "Confira valores e unidades.";
  for (const e of f.entradas) {
    if (e.id === "idade" || e.id === "peso") continue;
    if (e.opcoes ? !e.opcoes.includes(g ?? "") : x[e.id as keyof Contexto] == null)
      return "Informe " + e.rotulo + ".";
  }
  for (const [chave, nome] of Object.entries(requisitos(f, i)))
    if (typeof x[chave as keyof Contexto] !== "boolean") return "Informe o campo “" + nome + "”.";
  if (x.contraCalcio || x.contraMg || x.materno || x.anuria || x.lactica || x.drc)
    return "Há impedimento na ficha. Confira as travas.";
  if (x.contra !== false) return "Confira as travas antes da conta.";
  const sem = !g || g.startsWith("assintom") || g.startsWith("sem sintomas");
  const corrigido = calcularAnalise(x).caCorrigido;
  if (x.digoxina || x.ic || (id.includes("hmg-ca") && ca != null && ca > 1.4))
    return "Confira as contraindicações da ficha.";
  if (f.id.startsWith("hipocalcemia")) {
    if (p === "rn" && x.pretermo == null) return "Confirme a faixa do recém-nascido.";
    if (
      ca != null
        ? ca >= (p === "adulto" ? 1.2 : p === "rn" && x.pretermo && peso < 1.5 ? 1 : 1.1)
        : !(corrigido != null && corrigido < 8.5)
    )
      return "Confira a faixa de hipocalcemia.";
    if (id.endsWith("bolus") && sem && !x.ecg && !(p === "adulto" && corrigido != null && corrigido < 7.6))
      return "Confira os critérios do bólus.";
  }
  if (f.id.startsWith("hipercalcemia") && !(corrigido != null && corrigido > 10.5))
    return "Confira a faixa de hipercalcemia.";
  if ((id === "ped-hca-furo" && !x.reidratado) || (id === "ped-hca-sf" && x.reidratado))
    return "Confira a reidratação.";
  if (id === "ped-hca-calc" && g !== "grave") return "Confira a gravidade.";
  if (f.id.startsWith("hipomagnesemia")) {
    if (!mg || mg >= (p === "adulto" ? 1.7 : p === "rn" ? 1.5 : 1.6)) return "Confira a faixa de hipomagnesemia.";
    if (
      (id === "rn-mg" && (sem || mg >= 1.2)) ||
      (id === "ped-mg-ataque" && sem && mg >= 0.7) ||
      (id === "ad-mg-iv" && (sem || mg >= 1))
    )
      return "Confira os sintomas e o magnésio.";
  }
  if (
    f.id.startsWith("hipermagnesemia") &&
    (!mg ||
      mg <= (p === "rn" ? 2.8 : p === "adulto" ? 2.6 : 3.6) ||
      sem ||
      (id === "ped-hmg-ca" && g !== "risco de vida") ||
      (id === "ad-hmg-ca" && g !== "grave"))
  )
    return "Confira os sintomas e o magnésio.";
  if (x.renal && ["ped-hmg-sf", "ped-p-iv", "ped-hp-al"].includes(id)) return "Confira a trava renal.";
  if (id === "ped-p-iv" && (!(k && k <= 4.5) || x.produto !== c.apresentacao || (sem && x.viaoral)))
    return "Confira o frasco e a trava de potássio.";
  if (id.includes("bic-")) {
    const gas = gasometria(x, x.arterial === true);
    if (gas.erro || gas.primario !== "acidose metabólica" || !ph || !paco2 || !hco3)
      return gas.erro || "Confira o distúrbio primário.";
    if (!k || k < 3 || !ca || ca < 1.1) return f.travas[2];
    if (!x.suporte && paco2 > 1.5 * hco3 + 10) return f.travas[1];
    if (x.cad !== !!c.phAbaixoDe || (c.phAbaixoDe && ph >= c.phAbaixoDe))
      return "Confira a indicação e o critério de cetoacidose.";
    if (
      hco3 >= (c.alvo ?? 15) ||
      (id === "ped-bic-emerg" && ph >= 7) ||
      (c.tipo === "deficit" && ph >= 7.1 && hco3 >= 8 && !x.perda)
    )
      return "Critério ou alvo não atendido.";
  }
  if (!x.confirmado) return "Confirme a indicação e as unidades.";
}
export function calcularItem(m: Mesa, f: Ficha, i: Item, x: Contexto) {
  const erro = trava(f, i, x),
    c = i.conta;
  if (erro || !c) return { erro: erro || "Sem conta." };
  if (f.id.includes("fosfatemia")) {
    const ref = m.referencias.fosforo_mg_dL[referencia(x.meses, "fosforo")];
    if (faixa(ref.normal, x.fosforo) !== (f.id.startsWith("hipo") ? "Abaixo" : "Acima"))
      return { erro: "Confira a faixa de fósforo." };
    if (i.id === "ped-p-iv" && x.caIonico != null && (x.caIonico < 1.1 || x.caIonico > 1.4))
      return { erro: "Confira a trava de cálcio." };
  }
  if (c.apresentacao && x.produto !== c.apresentacao) return { erro: "Confirme a apresentação." };
  const a = m.apresentacoes.find((a) => a.id === c.apresentacao);
  const reducao = x.renal && f.id.startsWith("hipomagnesemia") ? 0.5 : 1;
  const fator = c.tipo === "fixa" ? 1 : x.peso;
  const bruto = c.tipo === "deficit" ? [(c.alvo - x.hco3!) * c.vd * fator] : [c.min * fator, c.max * fator];
  const dose = [...new Set(bruto.map((v) => Math.min(v, c.teto ?? Infinity) * reducao))];
  if (!dose.every((v) => Number.isFinite(v) && v > 0)) return { erro: "Confira os dados." };
  if (c.apresentacao && !a?.confirmada) return { erro: "Apresentação não confirmada." };
  const conc = a?.confirmada ? a.porMl : null;
  const divisor =
    conc &&
    (c.quantidade === "mL"
      ? 1
      : c.quantidade === "g do sal"
        ? conc.mg_sal / 1000
        : c.quantidade === "mEq"
          ? (conc.mEq_Mg ?? conc.mEq)
          : (conc.mmol_P ?? conc.mg_sal));
  const ml = divisor ? dose.map((v) => v / divisor) : undefined;
  const sal = ml && conc?.mg_sal ? ml.map((v) => v * conc.mg_sal) : undefined;
  const minutos =
    c.maxMgSalPorMin && sal ? Math.max(c.minutos ?? 0, Math.max(...sal) / c.maxMgSalPorMin) : c.minutos;
  return {
    dose,
    ml,
    minutos,
    sal,
    reducao,
    tetoAplicado: bruto.some((v) => v > (c.teto ?? Infinity)),
    frasco: conc ? a : undefined,
    calcio: ml && conc?.mg_Ca_elementar ? ml.map((v) => v * conc.mg_Ca_elementar) : undefined,
    meq: ml && conc && (conc.mEq_Ca || conc.mEq_Mg) ? ml.map((v) => v * (conc.mEq_Ca || conc.mEq_Mg)) : undefined,
  };
}

// Análise ácido-base da mesma coleta. Na e K são apenas entradas, sem reposição.
export function gaps(h: number, na: number, cl: number, albumina?: number | null, k?: number | null) {
  if (
    !(na >= 100 && na <= 200 && cl >= 60 && cl <= 150 && h >= 2 && h <= 60) ||
    invalido({ albumina: albumina ?? undefined, k: k ?? undefined })
  )
    return;
  const ag = na - cl - h;
  const agCorrigido = albumina ? ag + 2.5 * (4.4 - albumina) : undefined;
  const delta = (agCorrigido ?? ag) - 12;
  return {
    ag,
    agCorrigido,
    agComK: k ? ag + k : undefined,
    deltaGapSoma: delta + h,
    deltaDelta: h === 24 ? undefined : delta / (24 - h),
  };
}
export function gapOsmolar(osm: number, na: number, glicose: number, ureia: number, etanol: number) {
  if (!(
    osm >= 200 &&
    osm <= 500 &&
    na >= 100 &&
    na <= 200 &&
    glicose >= 10 &&
    glicose <= 2000 &&
    ureia >= 1 &&
    ureia <= 600 &&
    Number.isFinite(etanol) &&
    etanol >= 0
  ))
    return;
  const osmCalculada = 2 * na + glicose / 18 + ureia / 6 + etanol / 5;
  return { osmCalculada, gap: osm - osmCalculada };
}
