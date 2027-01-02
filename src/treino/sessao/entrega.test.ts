import {expect,test} from "vitest";
import {entregaMaisRecente,pausaMaisRecente,posicaoMaisRecente,mudouDurantePausaLocal,podeSalvarAoOcultar,tempoSalvoMaisRecente} from "./entrega";
import type {Estado} from "./motor";

const base:Estado={assinatura:"simulado:A|B",itens:{A:{valor:"A"}},pos:0,limite:0,decorrido:0,inicio:1,pausada:false,fim:false};
test("a segunda aba reconhece a entrega sem substituir uma sessão já concluída",()=>{
  const fim={...base,fim:true};
  expect(entregaMaisRecente(base,fim)).toBe(true);
  expect(entregaMaisRecente(fim,base)).toBe(false);
  expect(entregaMaisRecente(base,{...fim,assinatura:"simulado:B|C"})).toBe(false);
});
test("só uma confirmação nova substitui o rascunho da outra aba",()=>{
  const enviada={...base,itens:{A:{valor:"B",enviada:true}}};
  expect(entregaMaisRecente(base,enviada)).toBe(true);
  expect(entregaMaisRecente(enviada,enviada)).toBe(false);
  expect(entregaMaisRecente(base,{...base,pos:1})).toBe(false);
  expect(entregaMaisRecente(base,null)).toBe(false);
});

const relogio:Estado={...base,itens:{},limite:60000,criada:1};
const pausa={...relogio,inicio:20001,decorrido:20000,pos:1,pausada:true,pausaEm:20001};
const volta={...pausa,inicio:40001,pausada:false,pausaEm:40001};

test("acolhe pausa e retomada inclusive depois de duas mudanças durante a suspensão",()=>{
  expect(pausaMaisRecente(relogio,pausa)).toBe(true);
  expect(pausaMaisRecente(pausa,volta)).toBe(true);
  expect(pausaMaisRecente(relogio,volta)).toBe(true);
  expect(pausaMaisRecente(volta,pausa)).toBe(false);
  expect(pausaMaisRecente(pausa,relogio)).toBe(false);
});
test("a pausa não mistura sessões nem reabre uma entrega",()=>{
  expect(pausaMaisRecente(relogio,{...pausa,criada:2})).toBe(false);
  expect(pausaMaisRecente(relogio,{...pausa,assinatura:"simulado:Z"})).toBe(false);
  expect(pausaMaisRecente({...relogio,fim:true},volta)).toBe(false);
  expect(pausaMaisRecente({...relogio,limite:0},pausa)).toBe(false);
  expect(pausaMaisRecente(relogio,{...relogio,pos:1})).toBe(false);
});
test("reconhece a pausa legada sem substituir um relógio mais recente",()=>{
  const antiga={...pausa,pausaEm:undefined};
  expect(pausaMaisRecente(relogio,antiga)).toBe(true);
  expect(pausaMaisRecente(antiga,relogio)).toBe(false);
  expect(pausaMaisRecente(antiga,{...volta,pausaEm:undefined})).toBe(true);
});

test("a pausa recusada respeita o avanço da outra aba mesmo sem novo marcador de pausa",()=>{
  const baseSalva=JSON.stringify(relogio);
  const avancou={...relogio,pos:1,decorrido:25000,inicio:25001};
  expect(mudouDurantePausaLocal(pausa,baseSalva,avancou)).toBe(true);
  expect(mudouDurantePausaLocal(pausa,baseSalva,{...avancou,pausada:true})).toBe(true);
  expect(mudouDurantePausaLocal(pausa,baseSalva,{...relogio})).toBe(false);
  expect(mudouDurantePausaLocal(pausa,null,avancou)).toBe(false);
  expect(mudouDurantePausaLocal(pausa,baseSalva,{...avancou,criada:2})).toBe(false);
  expect(mudouDurantePausaLocal(pausa,baseSalva,{...avancou,assinatura:"simulado:Z"})).toBe(false);
});

test("a saída da aba não grava sobre outra posição, pausa ou sessão removida",()=>{
  expect(podeSalvarAoOcultar(volta,JSON.parse(JSON.stringify(volta)))).toBe(true);
  expect(podeSalvarAoOcultar(volta,{...volta,pos:0})).toBe(false);
  expect(podeSalvarAoOcultar(volta,null)).toBe(false);
  expect(podeSalvarAoOcultar(pausa,pausa)).toBe(false);
  const fim={...volta,fim:true};
  expect(podeSalvarAoOcultar(fim,fim)).toBe(false);
});

test("só adota um intervalo visível mais recente da mesma sessão ativa",()=>{
  const salvo={...volta,ocultadaEm:50001,inicio:50001,decorrido:30000};
  expect(tempoSalvoMaisRecente(volta,salvo)).toBe(true);
  expect(tempoSalvoMaisRecente(salvo,salvo)).toBe(false);
  expect(tempoSalvoMaisRecente(volta,{...salvo,decorrido:volta.decorrido})).toBe(false);
  expect(tempoSalvoMaisRecente(volta,{...salvo,criada:2})).toBe(false);
  expect(tempoSalvoMaisRecente(pausa,salvo)).toBe(false);
  expect(tempoSalvoMaisRecente({...volta,fim:true},salvo)).toBe(false);
});

test("posição nova só vale na mesma sessão cronometrada ativa e sem retroceder o tempo",()=>{
  const atual={...volta,posicaoEm:40001};
  const salvo={...atual,pos:0,posicaoEm:40002};
  expect(posicaoMaisRecente(atual,salvo)).toBe(true);
  expect(posicaoMaisRecente(salvo,atual)).toBe(false);
  for(const diferente of [{fim:true},{pausada:true},{pausaEm:40003},{criada:2},{limite:0},
    {assinatura:"simulado:Z"},{decorrido:19999},{posicaoEm:undefined}]){
    expect(posicaoMaisRecente(atual,{...salvo,...diferente})).toBe(false);
  }
  expect(posicaoMaisRecente({...atual,pausada:true},salvo)).toBe(false);
  expect(posicaoMaisRecente({...atual,fim:true},salvo)).toBe(false);
});
