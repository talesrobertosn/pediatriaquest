export type Fonte = { obra: string; pagina: number | string | null; ano: number | null };
type Limites = {
  idadeMin: number | null;
  idadeMax: number | null;
  pesoMin: number | null;
  pesoMax: number | null;
};
type Regra = { unidade: string; base: string; tomadas: number[] };
export type Indicacao = Limites & {
  nome: string;
  via: string;
  preparo: string | null;
  nota: string | null;
  doseUnica: boolean;
  aceitaNeonato: boolean;
  calcular: boolean;
  motivoNaoCalcular: string | null;
  motivoPesoMax?: string;
  apresentacoesPermitidas?: number[];
  dose: (Regra & { min: number; max: number }) | null;
  faixasFixas: (Limites & Regra & { dose: string | number; rotulo: string | null })[];
  tetoDose: number | null;
  tetoDia: number | null;
  tetoDosePorKg: number | null;
  tetoDiaPorKg: number | null;
  doseMinimaAbsoluta: number | null;
  fonte: Fonte;
};
type Produto = {
  confirmada: boolean;
  descricao: string;
  vias: string[];
  nota: string | null;
  mgPorMl: number | null;
  uiPorMl: number | null;
  gotasPorMl: number | null;
  fonte: Fonte;
};
export type Remedio = {
  id: string;
  nome: string;
  classe: string;
  sinonimos: string[];
  alertas: string[];
  contraindicacoes: string[];
  divergencias: string[];
  indicacoes: Indicacao[];
  apresentacoes: Produto[];
};
export function permitida(i: Indicacao, a: Produto, n: number, via?: string) {
  return (
    i.calcular === true &&
    a?.confirmada === true &&
    (i.apresentacoesPermitidas === undefined || i.apresentacoesPermitidas.includes(n)) &&
    i.via.split(", ").some((v) => (!via || via === v) && a.vias.includes(v))
  );
}
const dentro = (f: Limites, p: number, m: number) =>
  p >= (f.pesoMin ?? 0) && p <= (f.pesoMax ?? Infinity) && m >= (f.idadeMin ?? 0) && m <= (f.idadeMax ?? Infinity);
function converter(a: Produto, d: number, teto: number, unidade: string, id: string) {
  const c = unidade === "UI" ? a.uiPorMl : unidade === "mg" ? a.mgPorMl : null;
  if (!c) return null;
  const v = d / c;
  if (v < 0.1 - 1e-12 || (id === "dexametasona" && c === 0.1 && v > 30)) return null;
  if (a.gotasPorMl) {
    const gotas = Math.floor(v * a.gotasPorMl + 1e-10);
    return gotas ? { gotas, mL: null, entregue: (gotas * c) / a.gotasPorMl } : null;
  }
  const fator = v < 1 ? 100 : 10;
  let ml = Math.round(v * fator + 1e-10) / fator;
  if (ml * c > Math.min(teto, d * 1.05) + 1e-9) ml = Math.floor(v * fator + 1e-10) / fator;
  return ml >= 0.1 ? { gotas: null, mL: ml, entregue: ml * c } : null;
}
export function calcularDose(
  r: Remedio,
  i: Indicacao,
  p: number,
  m: number,
  confirmado = false,
  n?: number,
  produto?: number,
  via?: string,
) {
  if (i.calcular !== true || !r.indicacoes.includes(i))
    return { erro: i.motivoNaoCalcular || "Aguardando a pediatra." };
  if (!(m >= 0 && m <= 216 && p <= 150 && p > 0)) return { erro: "Confira a idade pediátrica e o peso." };
  if (m < 1 && !i.aceitaNeonato) return { erro: "Sem dose neonatal para esta indicação." };
  if (i.pesoMax != null && p > i.pesoMax)
    return { erro: i.motivoPesoMax || "Peso acima da faixa desta indicação." };
  if (!dentro(i, p, m)) return { erro: "Idade ou peso fora da faixa desta indicação." };
  if (r.id === "midazolam" && i.nome.includes("IM, 13 anos") && p < 13)
    return { erro: "Peso fora da faixa descrita." };
  if (!confirmado) return { erro: "Confirme o peso e a compatibilidade com a idade." };
  const fixa = i.faixasFixas.find((f) => dentro(f, p, m)),
    regra = i.dose ?? fixa;
  if (!regra) return { erro: "Sem faixa para esta idade e peso." };
  const t = n ?? regra.tomadas[0];
  if (!regra.tomadas.includes(t)) return { erro: "Confira as tomadas." };
  const un = regra.unidade.split("/")[0],
    fator = un === "g" ? 1000 : un === "mcg" ? 0.001 : 1;
  const unidade = ["g", "mcg"].includes(un) ? "mg" : un;
  const valores = i.dose
    ? [i.dose.min, i.dose.max].map((x) => x * p * fator)
    : typeof fixa!.dose === "number"
      ? [Number(fixa!.dose)]
      : String(fixa!.dose)
          .split(" a ")
          .map((x) => Number(x.replaceAll(".", "").replace(",", ".")));
  const teto = Math.min(
    i.tetoDose ?? Infinity,
    (i.tetoDia ?? Infinity) / t,
    (i.tetoDosePorKg ?? Infinity) * p,
    ((i.tetoDiaPorKg ?? Infinity) * p) / t,
  );
  const bruto = valores.map((v) => Math.max(i.doseMinimaAbsoluta ?? 0, regra.base === "porDia" ? v / t : v));
  const porTomada = [...new Set(bruto.map((v) => Math.min(v, teto)))];
  if (!porTomada.every((v) => Number.isFinite(v) && v > 0)) return { erro: "Confira a dose e o peso." };
  const a = produto == null ? null : r.apresentacoes[produto];
  if (produto != null && (!a || !permitida(i, a, produto, via)))
    return { erro: "Apresentação indisponível para esta indicação e via." };
  const volumes =
    a && porTomada.map((v) => converter(a, v, Math.min(teto, Math.max(...porTomada)), unidade, r.id));
  return {
    porTomada,
    porDia: porTomada.map((v) => v * t),
    unidade,
    tomadas: t,
    opcoes: regra.tomadas,
    teto,
    bateuTeto: bruto.some((x) => x > teto + 1e-9),
    rotulo: fixa?.rotulo,
    volumes: volumes?.every((v) => v !== null) ? volumes : null,
  };
}
