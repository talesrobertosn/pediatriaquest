import type { Calendario } from "../../../scripts/vacinas/formato.mjs";
import { fontes, idadesDeEstudo, registros, type Registro } from "./estudo";

export const nomeDose = ({v,d}:Registro) => v.nome + " · " + d.rotulo;
export type Etapa = {
  tipo: "doses" | "idade" | "fonte";
  alvo: Registro;
  fonte: string;
  opcoes: string[];
  itens: Registro[];
};

export function corretas(e: Etapa) {
  if (e.tipo === "idade") return [e.alvo.d.idade];
  if (e.tipo === "fonte") return [e.fonte];
  return e.itens.filter(r => r.d.idade === e.alvo.d.idade).map(r => r.chave);
}

function sortear<T>(lista:T[]) {
  const copia = lista.slice();
  for (let i=copia.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1));
    [copia[i],copia[j]] = [copia[j],copia[i]];
  }
  return copia;
}

// O arquivo não sinaliza condições em campo próprio. Restringir aos grupos
// conferidos nesta edição e à dose com rótulo único na fonte.
const grupos = ["vip","hib","penta","menc","menb","pneumococica","acwy","hepa","febre-amarela","triplice-viral"];
const condicional = /(?<!\p{L})(se|caso|entre|até|após|pode|só|risco|especial|exceto|partir|conforme|intervalo|transição|antes|mínimo|depende|preferência|preferir|área|esquema|ou|opção|ano)(?!\p{L})/iu;
function elegivel(r:Registro, fonte:string, todos:Registro[]) {
  const {v,d} = r;
  const texto = d.porFonte[fonte];
  return grupos.includes(v.id) && /^\d+ (meses|anos)$/.test(d.idade) &&
    /^(\dª dose|(?:\dº )?reforço(?: \(DTP\))?)$/.test(d.rotulo) &&
    texto && d.paginas?.[fonte] && !condicional.test(texto) && !/\d+ a \d+/.test(texto) &&
    todos.filter(t => t.d.porFonte[fonte] && nomeDose(t) === nomeDose(r)).length === 1;
}

// Atribuição literal, restrita aos contrastes revisados. Ausência não é divergência.
export function atribuicoes(r:Registro) {
  const {d,v} = r;
  if (!d.diverge || !fontes.every(f => d.porFonte[f] && d.paginas?.[f] &&
    !/\b(se|caso|pode|risco|exceto|especial)\b/i.test(d.porFonte[f]!))) return [];
  const candidatas = v.id === "hpv" && d.idade === "9 a 14 anos" ? ["pni"] :
    v.id === "penta" && d.idade === "2 meses" ? ["sbp"] :
    v.id === "acwy" && d.idade === "12 meses" ? ["sbim"] : [];
  return candidatas.filter(f => {
    const trecho = d.porFonte[f]!.toLowerCase().trim();
    return fontes.filter(g => d.porFonte[g]!.toLowerCase().trim() === trecho).length === 1;
  });
}

export function acertou(e:Etapa, marcadas:string[]) {
  const esperadas = corretas(e);
  return esperadas.length === marcadas.length && esperadas.every(id => marcadas.includes(id));
}

export function rodada(c:Calendario, fonte:string, inicio:string): Etapa[] {
  if (c.atualizadoEm !== "2026-12-22") return [];
  const idades = idadesDeEstudo(c);
  const todos = c.idades.flatMap(i => registros(c,i));
  const banco = sortear(todos.filter(r => elegivel(r,fonte,todos)));
  const comparacoes = todos.flatMap(alvo => atribuicoes(alvo).map(f => ({alvo,fonte:f})));
  const lista:Etapa[] = [];
  const ordem = sortear([...new Set(banco.map(r => r.d.idade))]);
  if (ordem.length < 4) return [];
  if (ordem.includes(inicio)) ordem.unshift(...ordem.splice(ordem.indexOf(inicio),1));
  for (const idade of ordem) {
    const certas = banco.filter(r => r.d.idade === idade);
    const outras = banco.filter(r => r.d.idade !== idade);
    if (lista.length === 1 || lista.length === 4) {
      const opcoes = [idade,...sortear(ordem.filter(i => i !== idade)).slice(0,3)];
      opcoes.sort((a,b) => idades.indexOf(a)-idades.indexOf(b));
      lista.push({tipo:"idade",alvo:certas[0],fonte,opcoes,itens:[certas[0]]});
    } else {
      if (certas.length > 5 || certas.length+outras.length < 6) continue;
      const itens = sortear([...certas,...sortear(outras).slice(0,6-certas.length)]);
      lista.push({tipo:"doses",alvo:certas[0],fonte,itens,opcoes:itens.map(r => r.chave)});
    }
    if (lista.length === 2 && comparacoes.length) {
      const escolha = sortear(comparacoes)[0];
      lista.push({...escolha,tipo:"fonte",itens:[escolha.alvo],opcoes:fontes});
    }
    if (lista.length === 5) break;
  }
  return lista;
}
