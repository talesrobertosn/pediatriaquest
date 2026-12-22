import { calcularStreak, META_STREAK_DIARIA } from "../../estado/streak";
import { idsRevisaoHoje } from "../../estado/planoRevisao";
import { chaveSessao, ler, lerDados, registros, rodadas } from "../../treino/historico";
import { lerPlano } from "../../treino/ritmo";
import { chaveDoDia, inicioDoDia } from "../../util/dia";

/**
 * O que o menu sabe do estudo, lido só do que já está salvo neste aparelho (as mesmas chaves das páginas; nada é
 * gravado aqui). O acervo de questões não desce por causa do menu: por isso os números são os que dá para tirar do
 * histórico sem ele.
 */
type EstadoSessao = { pos?: number; fim?: boolean; itens?: Record<string, { enviada?: boolean; valor?: string }>; inicio?: number; assinatura?: string };

const respondida = (i?: { enviada?: boolean; valor?: string }) => !!i && (!!i.enviada || (typeof i.valor === "string" && !!i.valor.trim()));

export function lerJornada(agora = Date.now()) {
  const dados = lerDados();
  const historico = Array.isArray(dados.historico) ? dados.historico : [];
  const reg = registros({ ...dados, historico });
  const streak = calcularStreak(reg, agora);

  // A sessão para retomar: a mais recente ainda aberta, entre as sessões montadas e os cadernos por prova.
  const candidatas: { destino: string; titulo: string; total: number; feitas: number; inicio: number }[] = [];
  const salvas = rodadas();
  for (const r of Array.isArray(salvas) ? salvas : []) {
    if (!r || !Array.isArray(r.ids) || !r.ids.length) continue;
    const e = ler<EstadoSessao | null>(chaveSessao(r.chave), null);
    if (!e || e.fim || !e.itens || e.assinatura !== r.modo + ":" + r.ids.join("|")) continue;
    candidatas.push({ destino: "/sessao/" + r.chave, titulo: r.titulo, total: r.ids.length, feitas: Object.values(e.itens).filter(respondida).length, inicio: e.inicio ?? r.inicio });
  }
  const prefixo=chaveSessao("prova-");
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const chave = localStorage.key(i) ?? "";
      if (!chave.startsWith(prefixo)) continue;
      const e = ler<EstadoSessao | null>(chave, null);
      const total = e?.assinatura?.split("|").length ?? 0;
      if (!e || e.fim || !e.itens || !total) continue;
      candidatas.push({ destino: "/treinar/" + chave.slice(prefixo.length), titulo: "Caderno por prova", total, feitas: Object.values(e.itens).filter(respondida).length, inicio: e.inicio ?? 0 });
    }
  } catch { /* sem armazenamento, não há sessão para retomar */ }
  const pendente = candidatas.filter((c) => c.feitas < c.total).sort((a, b) => b.inicio - a.inicio)[0] ?? null;

  const plano = lerPlano();
  const hoje = chaveDoDia(agora);
  const inicio = inicioDoDia(agora);
  const diasAteProva = plano.dataProva ? Math.round((Date.parse(plano.dataProva) - Date.parse(hoje)) / 86400000) : null;
  const respostasHoje = historico.filter((t) => t.data >= inicio && t.data <= agora).length;

  const salvo = ler<{ id?: unknown; titulo?: unknown } | null>("ped:livros:ultimo", null);
  const leitura = salvo && typeof salvo.id === "string" && salvo.id.trim() && typeof salvo.titulo === "string" && salvo.titulo.trim()
    ? { id: salvo.id, titulo: salvo.titulo, lido: ler<string[]>("ped:livros:lidos", []).includes?.(salvo.id) === true } : null;

  return {
    streak, meta: META_STREAK_DIARIA, pendente, leitura,
    revisarHoje: idsRevisaoHoje(reg, plano, agora).size,
    temHistorico: historico.length > 0,
    plano: { diasAteProva, respostasHoje, novas: plano.novas, temData: diasAteProva !== null },
  };
}
export type Jornada = ReturnType<typeof lerJornada>;
