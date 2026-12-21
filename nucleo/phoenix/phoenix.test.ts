import { describe, expect, it } from "vitest";
import {
  cardiovascular, coagulacao, endocrino, estimarPressaoMedia, hepatico,
  imunologico, neurologico, phoenix, phoenix8, renal, respiratorio,
} from "./phoenix";

describe("Vinhetas de tests-r/clinical_vignettes.R", () => {
  it("reproduz a primeira vinheta e a equivalência de test-map.R", () => {
    const pressaoMediaMmHg = estimarPressaoMedia(67, 32);
    expect(pressaoMediaMmHg).toBeCloseTo(32 + (67 - 32) / 3, 12);
    expect(phoenix({
      infeccaoSuspeita: true, numeroVasoativos: 1, pressaoMediaMmHg,
      plaquetasMilPorMicrolitro: 95, glasgow: 14, idadeMeses: 36,
    })).toEqual({
      respiratorio: 0, cardiovascular: 2, coagulacao: 1, neurologico: 0,
      total: 3, sepse: true, choqueSeptico: true,
    });
  });

  it("reproduz a segunda vinheta com idade omitida na chamada em R", () => {
    expect(phoenix({
      infeccaoSuspeita: true, glasgow: 8, pressaoMediaMmHg: 52,
      ventilacaoInvasiva: 1, relacaoSpO2FiO2: 92 / 0.45, plaquetasMilPorMicrolitro: 120,
      lactatoMmolL: 2.9, inr: 1.7, dimeroDMgLFeu: 4.4, fibrinogenioMgDl: 120,
    })).toEqual({
      respiratorio: 2, cardiovascular: 0, coagulacao: 2, neurologico: 1,
      total: 5, sepse: true, choqueSeptico: false,
    });
  });
});

describe("Respiratório", () => {
  it.each([
    [100, 148, 2], // phoenix.py:50
    [200, 220, 1], // phoenix.py:51
    [400, 292, 0], // phoenix.py:53
  ])("testa separadamente P/F %i e S/F %i com ventilação invasiva", (pf, sf, pontos) => {
    const suporte = { ventilacaoInvasiva: true };
    expect(respiratorio({ ...suporte, relacaoPaO2FiO2: pf })).toBe(pontos);
    expect(respiratorio({ ...suporte, relacaoPaO2FiO2: pf - 0.01 })).toBe(pontos + 1);
    expect(respiratorio({ ...suporte, relacaoSpO2FiO2: sf })).toBe(pontos);
    expect(respiratorio({ ...suporte, relacaoSpO2FiO2: sf - 0.01 })).toBe(pontos + 1);
  });

  // tests-r/test-phoenix8.R e phoenix.py:47-53
  it("usa a pior relação e limita a pontuação conforme o suporte", () => {
    const dados = { relacaoPaO2FiO2: 250, relacaoSpO2FiO2: 79 };
    expect(respiratorio(dados)).toBe(0);
    expect(respiratorio({ ...dados, outroSuporteRespiratorio: 1 })).toBe(1);
    expect(respiratorio({ ...dados, ventilacaoInvasiva: 1, outroSuporteRespiratorio: 1 })).toBe(3);
    expect(respiratorio({ ventilacaoInvasiva: 1 })).toBe(0);
  });
});

describe.each([
  [0, 0.99, 17, 31, 0.8],     // phoenix.py:90,197
  [1, 11.99, 25, 39, 0.3],    // phoenix.py:91,198
  [12, 23.99, 31, 44, 0.4],   // phoenix.py:92,199
  [24, 59.99, 32, 45, 0.6],   // phoenix.py:93,200
  [60, 143.99, 36, 49, 0.7],  // phoenix.py:94,201
  [144, 216, 38, 52, 1],      // phoenix.py:95,202
])("Faixa iniciada aos %i meses", (inicio, fim, baixa, alta, corte) => {
  it.each([inicio, fim])("avalia pressão sem arredondar aos %s meses", (idadeMeses) => {
    const avaliar = (pressaoMediaMmHg: number) => cardiovascular({ idadeMeses, pressaoMediaMmHg });
    expect(avaliar(baixa - 0.01)).toBe(2);
    expect(avaliar(baixa)).toBe(1);
    expect(avaliar(alta - 0.01)).toBe(1);
    expect(avaliar(alta)).toBe(0);
  });

  it.each([inicio, fim])("avalia creatinina aos %s meses", (idadeMeses) => {
    expect(renal({ idadeMeses, creatininaMgDl: corte - 0.01 })).toBe(0);
    expect(renal({ idadeMeses, creatininaMgDl: corte })).toBe(1);
  });
});

// phoenix.py:90-95,197-202
it.each([-0.01, 216.01])("ignora pressão e creatinina fora das faixas aos %s meses", (idadeMeses) => {
  expect(cardiovascular({ idadeMeses, pressaoMediaMmHg: 16, numeroVasoativos: 1 })).toBe(1);
  expect(renal({ idadeMeses, creatininaMgDl: 1 })).toBe(0);
});

// phoenix.py:84-85,195-197
it.each([undefined, null, NaN])("trata idade ausente (%s) conforme o sistema", (idadeMeses) => {
  expect(cardiovascular({ idadeMeses, pressaoMediaMmHg: 16 })).toBe(0);
  expect(renal({ idadeMeses, creatininaMgDl: 0.79 })).toBe(0);
  expect(renal({ idadeMeses, creatininaMgDl: 0.8 })).toBe(1);
});

// phoenix.py:87
it.each([[0, 0], [1, 1], [2, 2], [3, 2]])("%i vasoativos", (numeroVasoativos, pontos) => {
  expect(cardiovascular({ numeroVasoativos })).toBe(pontos);
});

// phoenix.py:88
it.each([[4.99, 0], [5, 1], [10.99, 1], [11, 2]])("lactato %s", (lactatoMmolL, pontos) => {
  expect(cardiovascular({ lactatoMmolL })).toBe(pontos);
});

it.each([
  ["plaquetasMilPorMicrolitro", 100, 99.99], // phoenix.py:121
  ["inr", 1.3, 1.31],                       // phoenix.py:122
  ["dimeroDMgLFeu", 2, 2.01],               // phoenix.py:123
  ["fibrinogenioMgDl", 100, 99.99],         // phoenix.py:124
] as const)("coagulação por %s", (campo, limite, alterado) => {
  expect(coagulacao({ [campo]: limite })).toBe(0);
  expect(coagulacao({ [campo]: alterado })).toBe(1);
});

// phoenix.py:145-147
it("avalia Glasgow e limita o componente neurológico a dois", () => {
  expect(neurologico({ glasgow: 11 })).toBe(0);
  expect(neurologico({ glasgow: 10 })).toBe(1);
  expect(neurologico({ pupilasFixasBilaterais: true })).toBe(2);
  expect(neurologico({ glasgow: 10, pupilasFixasBilaterais: 1 })).toBe(2);
});

// phoenix.py:162
it.each([[49.99, 1], [50, 0], [150, 0], [150.01, 1]])("glicemia %s", (glicemiaMgDl, pontos) => {
  expect(endocrino({ glicemiaMgDl })).toBe(pontos);
});

// phoenix.py:180
it("avalia as contagens em milhares por mm³", () => {
  expect(imunologico({ neutrofilosMilPorMm3: 0.5 })).toBe(0);
  expect(imunologico({ neutrofilosMilPorMm3: 0.499 })).toBe(1);
  expect(imunologico({ linfocitosMilPorMm3: 1 })).toBe(0);
  expect(imunologico({ linfocitosMilPorMm3: 0.999 })).toBe(1);
});

// phoenix.py:220
it("avalia bilirrubina e ALT", () => {
  expect(hepatico({ bilirrubinaTotalMgDl: 3.99 })).toBe(0);
  expect(hepatico({ bilirrubinaTotalMgDl: 4 })).toBe(1);
  expect(hepatico({ altUiL: 102 })).toBe(0);
  expect(hepatico({ altUiL: 103 })).toBe(1);
});

it("zera todos os componentes sem medidas, inclusive com nulos e NaN", () => {
  const vazio = {
    respiratorio: 0, cardiovascular: 0, coagulacao: 0, neurologico: 0,
    total: 0, sepse: false, choqueSeptico: false,
    endocrino: 0, imunologico: 0, renal: 0, hepatico: 0, total8: 0,
  };
  expect(phoenix8()).toEqual(vazio);
  expect(phoenix8({
    ventilacaoInvasiva: true, relacaoPaO2FiO2: null, relacaoSpO2FiO2: NaN,
    idadeMeses: 1, pressaoMediaMmHg: null, plaquetasMilPorMicrolitro: null,
    fibrinogenioMgDl: NaN, glasgow: null, glicemiaMgDl: null,
    neutrofilosMilPorMm3: NaN, linfocitosMilPorMm3: null, creatininaMgDl: NaN,
    altUiL: null, infeccaoSuspeita: true,
  })).toEqual(vazio);
});

// phoenix.py:280-282,358-365 e requisito de infecção suspeita
it.each([
  [true, 1, 11, 1, false, false],
  [true, 1, 10, 2, true, true],
  [true, 0, 10, 2, true, false],
  [false, 1, 10, 2, false, false],
  [undefined, 1, 10, 2, false, false],
] as const)("infecção %s, vasoativos %i e Glasgow %i", (infeccaoSuspeita, numeroVasoativos, glasgow, total, sepse, choqueSeptico) => {
  const resultado = phoenix8({
    infeccaoSuspeita, numeroVasoativos, glasgow, inr: numeroVasoativos === 0 ? 2 : 1,
    glicemiaMgDl: 160, neutrofilosMilPorMm3: 0.4, linfocitosMilPorMm3: 0.9,
    idadeMeses: 36, creatininaMgDl: 1, bilirrubinaTotalMgDl: 5, altUiL: 110,
  });
  expect(resultado).toMatchObject({
    total, sepse, choqueSeptico, total8: total + 4,
    endocrino: 1, imunologico: 1, renal: 1, hepatico: 1,
  });
});

// phoenix.py:49-53,87-98,121-126,145-147,280
it("soma os máximos dos quatro sistemas e limita a coagulação a dois", () => {
  expect(phoenix({
    ventilacaoInvasiva: 1, relacaoPaO2FiO2: 80, idadeMeses: 3, pressaoMediaMmHg: 16,
    numeroVasoativos: 3, lactatoMmolL: 14, plaquetasMilPorMicrolitro: 80,
    inr: 2, dimeroDMgLFeu: 4, fibrinogenioMgDl: 90, pupilasFixasBilaterais: 1,
    infeccaoSuspeita: true,
  })).toMatchObject({ cardiovascular: 6, coagulacao: 2, total: 13 });
});
