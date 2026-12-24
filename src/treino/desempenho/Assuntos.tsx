import { useMemo, useState, type CSSProperties } from "react";
import { BookOpen, ChevronDown, ChevronRight, List, ScatterChart, Target } from "lucide-react";
import { usarLargura } from "./graficos";
import { intervalo, MINIMO_LEITURA, SEM_TEMA, type LinhaAssunto } from "./calculos";

/*
 * Áreas e assuntos (portado do Orto): a mesma informação de dois jeitos. Tabela: área e, ao abrir, os assuntos dela,
 * com acerto de primeira (com a margem e "poucos dados" abaixo de 10 respostas), quantas questões já respondeu, tendência
 * dos últimos 30 dias, erros a refazer e os atalhos para treinar e ler um resumo. Mapa: quanto a área aparece nas
 * objetivas do TEP do acervo contra o seu acerto, com o canto "cai muito e você erra" marcado.
 */

const VISIVEIS = 7;
type Ordem = "prioridade" | "piora" | "acerto" | "respondidas" | "incidencia";
const ORDENS: Array<[Ordem, string]> = [["prioridade", "Prioridade para o TEP"], ["piora", "Piora recente"], ["acerto", "Menor acerto"], ["respondidas", "Mais respondidas"], ["incidencia", "Mais aparece no TEP"]];
export type Resumo = { id: string; titulo: string };

function ordenar(lista: LinhaAssunto[], ordem: Ordem) {
  const acerto = (l: LinhaAssunto) => (l.n ? l.certas / l.n : 2);
  const f: Record<Ordem, (a: LinhaAssunto, b: LinhaAssunto) => number> = {
    prioridade: (a, b) => b.prioridade - a.prioridade || b.incidencia - a.incidencia,
    piora: (a, b) => (a.tendencia ?? 999) - (b.tendencia ?? 999),
    acerto: (a, b) => acerto(a) - acerto(b) || b.n - a.n,
    respondidas: (a, b) => b.respondidas - a.respondidas,
    incidencia: (a, b) => b.incidencia - a.incidencia,
  };
  return [...lista].sort((a, b) => Number(a.nome === SEM_TEMA) - Number(b.nome === SEM_TEMA) || f[ordem](a, b) || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Barra de acerto com a margem (95%) por trás, apagada com poucos dados, e um traço no acerto da prova real. */
export function BarraAcerto({ certas, n, respondidas, real = null }: { certas: number; n: number; respondidas: number; real?: number | null }) {
  const notas = [respondidas ? `${respondidas} ${respondidas === 1 ? "respondida" : "respondidas"}` : "sem respostas", n > 0 && n < MINIMO_LEITURA && "poucos dados", real !== null && `prova real ${Math.round(real)}%`].filter(Boolean).join(" · ");
  if (!n) return <span className="as-barra as-barra--vazia">{notas}</span>;
  const p = Math.round((certas / n) * 100);
  const [lo, hi] = intervalo(certas, n);
  const pouco = n < MINIMO_LEITURA;
  return (
    <span className={"as-barra" + (pouco ? " as-barra--pouco" : "")} title={`${certas} de ${n} certas · margem de ${Math.round(lo * 100)}% a ${Math.round(hi * 100)}%`}>
      <span className="as-barra__trilho" aria-hidden="true">
        <i className="as-barra__margem" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%` }} />
        <i className="as-barra__valor" style={{ width: `${p}%` }} />
        {real !== null && <u className="as-barra__real" style={{ left: `${real}%` }} />}
      </span>
      <b>{p}%</b>
      <small>{notas}</small>
    </span>
  );
}

function Tendencia({ v }: { v: number | null }) {
  if (v === null) return <span className="as-tend" title="Precisa de 5 respostas nos últimos 30 dias e 5 antes">–</span>;
  return <span className="as-tend as-tend--forte">{v > 0 ? "▲" : v < 0 ? "▼" : "="} {Math.abs(v)}<span className="so-leitor">{v > 0 ? " pontos acima" : v < 0 ? " pontos abaixo" : " igual"}</span></span>;
}

export function Assuntos({ medias, temas, assuntos, resumos, treinar, refazer }: {
  medias: Map<string,number|null>; temas: LinhaAssunto[]; assuntos: LinhaAssunto[]; resumos: Map<string, Resumo>;
  treinar: (l: LinhaAssunto) => void; refazer: (ids: string[]) => void;
}) {
  const [vista, definirVista] = useState<"tabela" | "mapa">("tabela");
  const [ordem, definirOrdem] = useState<Ordem>("prioridade");
  const [aberto, definirAberto] = useState<string | null>(null);
  const [todas, mostrar] = useState(false);
  const linhas = useMemo(() => ordenar(temas.filter((t) => t.noAcervo > 0), ordem), [temas, ordem]);
  const filhos = useMemo(() => {
    const m = new Map<string, LinhaAssunto[]>();
    for (const a of assuntos) { if (!a.respondidas && !a.incidencia) continue; const l = m.get(a.tema) ?? []; l.push(a); m.set(a.tema, l); }
    for (const [k, l] of m) m.set(k, ordenar(l, ordem).slice(0, 14));
    return m;
  }, [assuntos, ordem]);

  return (
    <section className="ds-cartao as" aria-labelledby="as-titulo">
      <div className="ds-cartao__cabeca ds-cartao__cabeca--linha">
        <div>
          <h3 id="as-titulo">Área por área, assunto por assunto</h3>
          <p>Acerto de primeira vez. {medias.size > 0 && "O traço é o acerto de quem fez a prova real. "}A faixa clara é a margem: larga com poucas respostas.</p>
        </div>
        <div className="ds-seg" role="group" aria-label="Ver como">
          <button type="button" aria-pressed={vista === "tabela"} onClick={() => definirVista("tabela")}><List size={15} /> Tabela</button>
          <button type="button" aria-pressed={vista === "mapa"} onClick={() => definirVista("mapa")}><ScatterChart size={15} /> Mapa</button>
        </div>
      </div>

      {vista === "mapa" ? <MapaPrioridades temas={temas} assuntos={assuntos} treinar={treinar} /> : <>
        <label className="as-ordem">Ordenar por
          <select value={ordem} onChange={(e) => definirOrdem(e.target.value as Ordem)}>{ORDENS.map(([o, r]) => <option key={o} value={o}>{r}</option>)}</select>
        </label>
        <div className="as-tabela" role="table" aria-label="Desempenho por área e assunto">
          <div className="as-linha as-linha--cabeca" role="row">
            <span role="columnheader">Área</span><span role="columnheader">Acerto</span>
            <span role="columnheader" title="Últimos 30 dias contra antes">30 dias</span><span role="columnheader">Erros</span>
            <span role="columnheader"><span className="so-leitor">Ações</span></span>
          </div>
          {(todas ? linhas : linhas.slice(0, VISIVEIS)).map((l) => {
            const sub = filhos.get(l.tema) ?? [];
            const resumo = resumos.get(l.tema);
            const estaAberto = aberto === l.tema;
            return <div key={l.chave} className="as-grupo" role="rowgroup">
              <div className="as-linha" role="row" style={{ "--prio": Math.min(1, l.prioridade / 40) } as CSSProperties}>
                <span role="cell" className="as-nome">
                  <button type="button" aria-expanded={estaAberto} onClick={() => definirAberto(estaAberto ? null : l.tema)} disabled={!sub.length}>
                    {estaAberto ? <ChevronDown size={15} /> : <ChevronRight size={15} />} {l.nome}
                  </button>
                  {l.prioridade >= 20 && <span className="as-selo">prioridade</span>}
                </span>
                <span role="cell" data-rotulo="Acerto"><BarraAcerto certas={l.certas} n={l.n} respondidas={l.respondidas} real={medias.get(l.tema)} /></span>
                <span role="cell" data-rotulo="30 dias"><Tendencia v={l.tendencia} /></span>
                <span role="cell" data-rotulo="Erros" className="ds-num">{l.pendentes.length ? <button type="button" className="as-erros" onClick={() => refazer(l.pendentes)} aria-label={`Refazer ${Math.min(20, l.pendentes.length)} de ${l.pendentes.length} erros de ${l.nome}`}>{l.pendentes.length}</button> : "0"}</span>
                <span role="cell" className="as-acoes">
                  <button type="button" className={"dp-botao dp-botao--pequeno" + (l.prioridade >= 20 ? " dp-botao--principal" : "")} onClick={() => treinar(l)} aria-label={`Treinar ${l.nome}`}><Target size={15} /> Treinar</button>
                  {resumo && <a className="dp-botao dp-botao--pequeno" href={"#/resumos/" + encodeURIComponent(resumo.id)} title={resumo.titulo} aria-label={`Resumo: ${resumo.titulo}`}><BookOpen size={15} /> <span>Resumo</span></a>}
                </span>
              </div>
              {estaAberto && sub.map((a) => <div key={a.chave} className="as-linha as-linha--assunto" role="row">
                <span role="cell" className="as-nome"><span>{a.nome}</span>{a.incidencia > 0 && <small className="as-inc">Caiu no TEP</small>}</span>
                <span role="cell" data-rotulo="Acerto"><BarraAcerto certas={a.certas} n={a.n} respondidas={a.respondidas} /></span>
                <span role="cell" data-rotulo="30 dias"><Tendencia v={a.tendencia} /></span>
                <span role="cell" data-rotulo="Erros" className="ds-num">{a.pendentes.length}</span>
                <span role="cell" className="as-acoes">
                  <button type="button" className="dp-botao dp-botao--pequeno" onClick={() => treinar(a)} aria-label={`Treinar ${a.nome}`}><Target size={15} /> Treinar</button>
                </span>
              </div>)}
            </div>;
          })}
        </div>
        <div className="as-pe">
          {linhas.length > VISIVEIS && <button type="button" className="dp-botao dp-botao--pequeno" aria-expanded={todas} onClick={() => mostrar(!todas)}>{todas ? "Mostrar menos" : "Mostrar todas as áreas"}</button>}
          <p className="dp-nota-rodape">Prioridade: aparece muito nas objetivas do TEP e você ainda erra. Questões sem classificação ficam fora.</p>
        </div>
      </>}
    </section>
  );
}

/** Quanto aparece no TEP (x) contra o seu acerto de primeira (y). O canto de baixo à direita é a prioridade. */
function MapaPrioridades({ temas, assuntos, treinar }: { temas: LinhaAssunto[]; assuntos: LinhaAssunto[]; treinar: (l: LinhaAssunto) => void }) {
  const [nivel, definirNivel] = useState<"temas" | "assuntos">("temas");
  const [foco, definirFoco] = useState<LinhaAssunto | null>(null);
  const [ref, L] = usarLargura<HTMLDivElement>(640);
  const pontos = (nivel === "temas" ? temas : assuntos).filter((l) => l.n >= 3 && l.incidencia > 0);
  // Só a ordem: o peso em números diria quantas questões cada área tem.
  const ordemTep = [...(nivel === "temas" ? temas : assuntos)].filter((l) => l.incidencia > 0).sort((a, b) => b.incidencia - a.incidencia);
  const peso = (l: LinhaAssunto) => `${ordemTep.indexOf(l) + 1}º`;
  const A = L < 520 ? 280 : 320, m = { e: 44, d: 16, t: 14, b: 40 };
  const maxX = Math.max(1, ...pontos.map((p) => p.incidencia));
  const x = (v: number) => m.e + (Math.sqrt(v) / Math.sqrt(maxX)) * (L - m.e - m.d);
  // O eixo do acerto começa um pouco abaixo do menor ponto (múltiplo de 10%), para os círculos não ficarem espremidos.
  const piso = Math.max(0, Math.floor((Math.min(0.5, ...pontos.map((p) => p.certas / p.n)) - 0.1) * 10) / 10);
  const y = (v: number) => m.t + ((1 - v) / (1 - piso)) * (A - m.t - m.b);
  const grade = [piso, (piso + 1) / 2, 1];
  const r = (n: number) => Math.min(16, 5 + Math.sqrt(n) * 1.1);
  const meioX = x(maxX * 0.25), meioY = y(Math.max(piso, 0.6));
  const tabela = [...pontos].sort((a, b) => b.incidencia - a.incidencia);
  // Nomes das áreas: embaixo do círculo; se bater em outro nome, em cima; se ainda bater, fica só na leitura e na tabela.
  const rotulos: Array<{ chave: string; x: number; y: number; texto: string }> = [];
  if (nivel === "temas") {
    const caixas: Array<[number, number, number, number]> = [[meioX, meioY, meioX + 150, meioY + 20]];
    const livre = (c: [number, number, number, number]) => c[1] > m.t - 4 && c[3] < A - m.b + 2 && !caixas.some((o) => c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1]);
    for (const p of tabela) {
      const texto = p.nome.length > 22 ? p.nome.slice(0, 20) + "…" : p.nome, larg = texto.length * 6.2 + 6;
      const cx = Math.min(L - m.d - larg / 2, Math.max(m.e + larg / 2, x(p.incidencia))), cy = y(p.certas / p.n), raio = r(p.n);
      for (const base of [cy + raio + 13, cy - raio - 6]) {
        const caixa: [number, number, number, number] = [cx - larg / 2, base - 11, cx + larg / 2, base + 3];
        if (livre(caixa)) { caixas.push(caixa); rotulos.push({ chave: p.chave, x: cx, y: base, texto }); break; }
      }
    }
  }
  return (
    <div className="mp" ref={ref}>
      <div className="mp__topo">
        <p>Cada círculo é {nivel === "temas" ? "uma área" : "um assunto"}: para a direita, aparece mais nas objetivas do TEP do acervo; para cima, você acerta mais. O tamanho é quantas respostas você deu. O canto marcado é onde estudar primeiro.</p>
        <div className="ds-seg" role="group" aria-label="Nível do mapa">
          <button type="button" aria-pressed={nivel === "temas"} onClick={() => { definirNivel("temas"); definirFoco(null); }}>Áreas</button>
          <button type="button" aria-pressed={nivel === "assuntos"} onClick={() => { definirNivel("assuntos"); definirFoco(null); }}>Assuntos</button>
        </div>
      </div>
      {pontos.length < 2 ? <p className="ds-vazio">Responda pelo menos três questões em duas áreas diferentes para o mapa aparecer.</p> : <>
        <svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="group" aria-label={`Mapa de prioridades ${nivel === "temas" ? "das áreas" : "dos assuntos"}`}>
          <rect x={meioX} y={meioY} width={L - m.d - meioX} height={A - m.b - meioY} className="mp__alvo" />
          <text x={meioX + 8} y={meioY + 15} className="mp__alvo-texto">cai muito e você erra</text>
          {grade.map((v) => <g key={v}><line x1={m.e} x2={L - m.d} y1={y(v)} y2={y(v)} className="ds-grafico__grade" /><text x={m.e - 6} y={y(v) + 4} textAnchor="end" className="ds-grafico__tique">{Math.round(v * 100)}%</text></g>)}
          <line x1={m.e} x2={L - m.d} y1={A - m.b} y2={A - m.b} className="ds-grafico__base" />
          <text x={(L + m.e) / 2} y={A - 8} textAnchor="middle" className="mp__eixo">quanto aparece no TEP →</text>
          {[...pontos].sort((a, b) => b.n - a.n).map((p) => {
            const ac = p.certas / p.n;
            return <g key={p.chave} tabIndex={0} role="button" className={"mp__marca" + (foco?.chave === p.chave ? " mp__marca--foco" : "")}
              aria-label={`${p.nome}: ${Math.round(ac * 100)}% de acerto em ${p.n} respostas, ${peso(p)} que mais aparece no TEP. Treinar.`}
              onMouseEnter={() => definirFoco(p)} onFocus={() => definirFoco(p)}
              onClick={() => treinar(p)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); treinar(p); } }}>
              <circle cx={x(p.incidencia)} cy={y(ac)} r={Math.max(14, r(p.n))} fill="transparent" />
              <circle cx={x(p.incidencia)} cy={y(ac)} r={r(p.n)} className="mp__ponto" />
            </g>;
          })}
          {rotulos.filter((t) => t.chave !== foco?.chave).map((t) => <text key={`t${t.chave}`} x={t.x} y={t.y} textAnchor="middle" className="mp__nome">{t.texto}</text>)}
          {foco && <text x={Math.min(L - m.d - 60, Math.max(m.e + 60, x(foco.incidencia)))} y={Math.max(12, y(foco.certas / foco.n) - r(foco.n) - 6)} textAnchor="middle" className="mp__rotulo">{foco.nome}</text>}
        </svg>
        <p className="ds-grafico__leitura" aria-live="polite">{foco ? `${foco.nome}: ${Math.round((foco.certas / foco.n) * 100)}% de acerto em ${foco.n} respostas · ${peso(foco)} que mais aparece no TEP. Clique para treinar.` : "Passe o mouse ou o foco num círculo para ver os números."}</p>
        <details className="ds-tabela">
          <summary>Ver em tabela</summary>
          <div className="ds-rolagem"><table>
            <thead><tr><th scope="col">{nivel === "temas" ? "Área" : "Assunto"}</th><th scope="col">Lugar no TEP</th><th scope="col">Acerto de primeira</th><th scope="col">Respostas</th></tr></thead>
            <tbody>{tabela.map((p) => <tr key={p.chave}><th scope="row">{p.nome}</th><td>{peso(p)}</td><td>{Math.round((p.certas / p.n) * 100)}%</td><td>{p.n}</td></tr>)}</tbody>
          </table></div>
        </details>
      </>}
    </div>
  );
}
