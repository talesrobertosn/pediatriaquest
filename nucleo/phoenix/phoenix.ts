type Medida = number | null;
type Indicador = boolean | 0 | 1 | null;

export interface DadosPhoenix {
  infeccaoSuspeita?: boolean;
  idadeMeses?: Medida;
  relacaoPaO2FiO2?: Medida;
  relacaoSpO2FiO2?: Medida; // Informar somente se SpO2 <= 97%.
  ventilacaoInvasiva?: Indicador;
  outroSuporteRespiratorio?: Indicador;
  numeroVasoativos?: Medida;
  lactatoMmolL?: Medida;
  pressaoMediaMmHg?: Medida;
  plaquetasMilPorMicrolitro?: Medida;
  inr?: Medida;
  dimeroDMgLFeu?: Medida;
  fibrinogenioMgDl?: Medida;
  glasgow?: Medida;
  pupilasFixasBilaterais?: Indicador;
}

export interface DadosPhoenix8 extends DadosPhoenix {
  glicemiaMgDl?: Medida;
  neutrofilosMilPorMm3?: Medida;
  linfocitosMilPorMm3?: Medida;
  creatininaMgDl?: Medida;
  bilirrubinaTotalMgDl?: Medida;
  altUiL?: Medida;
}

export function estimarPressaoMedia(sistolica: number, diastolica: number): number {
  return (2 / 3) * diastolica + (1 / 3) * sistolica;
}

// Comparações com NaN são falsas, inclusive nos critérios de valor baixo.
export function respiratorio(d: DadosPhoenix = {}): number {
  const pf = d.relacaoPaO2FiO2 ?? NaN;
  const sf = d.relacaoSpO2FiO2 ?? NaN;
  if (!d.ventilacaoInvasiva && !d.outroSuporteRespiratorio) return 0;
  if (d.ventilacaoInvasiva) {
    if (pf < 100 || sf < 148) return 3;
    if (pf < 200 || sf < 220) return 2;
  }
  return Number(pf < 400 || sf < 292);
}

const faixas = [
  { inicio: 0,   pressaoDois: 17, pressaoUm: 31, creatinina: 0.8 },
  { inicio: 1,   pressaoDois: 25, pressaoUm: 39, creatinina: 0.3 },
  { inicio: 12,  pressaoDois: 31, pressaoUm: 44, creatinina: 0.4 },
  { inicio: 24,  pressaoDois: 32, pressaoUm: 45, creatinina: 0.6 },
  { inicio: 60,  pressaoDois: 36, pressaoUm: 49, creatinina: 0.7 },
  { inicio: 144, pressaoDois: 38, pressaoUm: 52, creatinina: 1.0 },
] as const;

function faixaEtaria(meses: number) {
  if (meses > 216) return undefined;
  return faixas.find((faixa, i) =>
    meses >= faixa.inicio && meses < (faixas[i + 1]?.inicio ?? Infinity)
  );
}

export function cardiovascular(d: DadosPhoenix = {}): number {
  const vasos = d.numeroVasoativos ?? NaN;
  const lactato = d.lactatoMmolL ?? NaN;
  const pam = d.pressaoMediaMmHg ?? NaN;
  const faixa = faixaEtaria(d.idadeMeses ?? NaN);
  const pressao = faixa ? Number(pam < faixa.pressaoDois) + Number(pam < faixa.pressaoUm) : 0;
  return Number(vasos > 0) + Number(vasos > 1) +
    Number(lactato >= 5) + Number(lactato >= 11) + pressao;
}

export function coagulacao(d: DadosPhoenix = {}): number {
  return Math.min(2,
    Number((d.plaquetasMilPorMicrolitro ?? NaN) < 100) +
    Number((d.inr ?? NaN) > 1.3) +
    Number((d.dimeroDMgLFeu ?? NaN) > 2) +
    Number((d.fibrinogenioMgDl ?? NaN) < 100)
  );
}

export function neurologico(d: DadosPhoenix = {}): number {
  return d.pupilasFixasBilaterais ? 2 : Number((d.glasgow ?? NaN) <= 10);
}

export function endocrino(d: DadosPhoenix8 = {}): number {
  const glicemia = d.glicemiaMgDl ?? NaN;
  return Number(glicemia < 50 || glicemia > 150);
}

export function imunologico(d: DadosPhoenix8 = {}): number {
  return Number((d.neutrofilosMilPorMm3 ?? NaN) < 0.5 || (d.linfocitosMilPorMm3 ?? NaN) < 1);
}

export function renal(d: DadosPhoenix8 = {}): number {
  // phoenix.py:195 substitui idade ausente por zero apenas no componente renal.
  const idade = d.idadeMeses ?? 0;
  const faixa = faixaEtaria(Number.isNaN(idade) ? 0 : idade);
  return faixa ? Number((d.creatininaMgDl ?? NaN) >= faixa.creatinina) : 0;
}

export function hepatico(d: DadosPhoenix8 = {}): number {
  return Number((d.bilirrubinaTotalMgDl ?? NaN) >= 4 || (d.altUiL ?? NaN) > 102);
}

export function phoenix(d: DadosPhoenix = {}) {
  const pontos = {
    respiratorio: respiratorio(d),
    cardiovascular: cardiovascular(d),
    coagulacao: coagulacao(d),
    neurologico: neurologico(d),
  };
  const total = pontos.respiratorio + pontos.cardiovascular + pontos.coagulacao + pontos.neurologico;
  const sepse = d.infeccaoSuspeita === true && total >= 2;
  return { ...pontos, total, sepse, choqueSeptico: sepse && pontos.cardiovascular >= 1 };
}

export function phoenix8(d: DadosPhoenix8 = {}) {
  const base = phoenix(d);
  const extras = {
    endocrino: endocrino(d),
    imunologico: imunologico(d),
    renal: renal(d),
    hepatico: hepatico(d),
  };
  const total8 = base.total + extras.endocrino + extras.imunologico + extras.renal + extras.hepatico;
  return { ...base, ...extras, total8 };
}
