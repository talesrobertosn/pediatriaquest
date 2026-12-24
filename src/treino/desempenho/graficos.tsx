import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

/*
 * Peças dos gráficos do Desempenho (portadas do Orto, skill dataviz): barra de no máximo 24 px com a ponta
 * arredondada e a base reta, grade fina e sólida, o valor do ponto sob o cursor (ou sob as setas do teclado) numa
 * legenda fixa, e uma tabela equivalente na página. O SVG é desenhado na largura real do cartão.
 */

export function usarLargura<T extends HTMLElement>(inicial: number) {
  const ref = useRef<T>(null);
  const [largura, definir] = useState(inicial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = (largura: number) => definir(Math.max(240, Math.round(largura)));
    if (typeof ResizeObserver === "undefined") return medir(el.getBoundingClientRect().width);
    // O observador avisa antes da primeira pintura. Ler a largura aqui obrigaria o navegador a montar a página inteira na hora.
    const obs = new ResizeObserver(([e]) => { if (e.contentRect.width) medir(e.contentRect.width); });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, largura] as const;
}

/** Teto "redondo" do eixo: 1, 2, 2,5 ou 5 vezes uma potência de 10. */
export function tetoRedondo(maior: number) {
  if (maior <= 4) return 4;
  const base = 10 ** Math.floor(Math.log10(maior));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * base >= maior) return m * base;
  return 10 * base;
}

export function setas(e: KeyboardEvent, atual: number, total: number, definir: (i: number) => void) {
  const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (e.key === "Home") { e.preventDefault(); definir(0); return; }
  if (e.key === "End") { e.preventDefault(); definir(total - 1); return; }
  if (!passo) return;
  e.preventDefault();
  definir(Math.min(total - 1, Math.max(0, atual + passo)));
}

/** Barra vertical com a ponta de cima arredondada (4 px) e a base reta. */
export function colunaPath(x: number, y: number, w: number, h: number) {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
}

export interface Coluna { chave: string; valor: number; eixo: string; eixo2?: string; descricao: string }

export function GraficoColunas({ colunas, rotulo, altura = 120, padrao }: { colunas: Coluna[]; rotulo: string; altura?: number; padrao?: number }) {
  const [ref, larg] = usarLargura<HTMLDivElement>(640);
  const [ativo, definirAtivo] = useState<number | null>(null);
  const teto = tetoRedondo(Math.max(0, ...colunas.map((c) => c.valor)));
  const E = 34, D = 4, T = 20;
  const eixoAlt = colunas.some((c) => c.eixo2) ? 40 : 24;
  const total = T + altura + eixoAlt;
  const fatia = (larg - E - D) / colunas.length;
  const barra = Math.max(3, Math.min(24, fatia - Math.max(2, fatia * 0.32)));
  const y = (v: number) => T + altura - (v / teto) * altura;
  const mostrado = ativo ?? padrao ?? colunas.length - 1;
  return (
    <figure className="ds-grafico" ref={ref}>
      <div className="ds-grafico__area" tabIndex={0} role="group" aria-label={`${rotulo}. Use as setas para percorrer.`}
        onKeyDown={(e) => setas(e, mostrado, colunas.length, definirAtivo)} onBlur={() => definirAtivo(null)}>
        <svg width={larg} height={total} viewBox={`0 0 ${larg} ${total}`} aria-hidden="true" onMouseLeave={() => definirAtivo(null)}>
          {[0, teto / 2, teto].map((v) => <g key={v}>
            <line x1={E} x2={larg - D} y1={y(v)} y2={y(v)} className={v === 0 ? "ds-grafico__base" : "ds-grafico__grade"} />
            <text x={E - 6} y={y(v) + 4} textAnchor="end" className="ds-grafico__tique">{v.toLocaleString("pt-BR")}</text>
          </g>)}
          <rect x={E + mostrado * fatia} y={T} width={fatia} height={altura} className="ds-grafico__faixa" />
          {colunas.map((c, i) => {
            const h = c.valor ? Math.max(2, altura - (y(c.valor) - T)) : 0;
            const x = E + i * fatia + (fatia - barra) / 2;
            return <g key={c.chave}>
              <path d={colunaPath(x, T + altura - h, barra, h)} className="ds-grafico__coluna" />
              {i === mostrado && <text x={x + barra / 2} y={T + altura - h - 6} textAnchor="middle" className="ds-grafico__valor">{c.valor.toLocaleString("pt-BR")}</text>}
              {c.eixo && <text x={x + barra / 2} y={T + altura + 16} textAnchor="middle" className={"ds-grafico__tique" + (i === mostrado ? " ds-grafico__tique--ativo" : "")}>{c.eixo}</text>}
              {c.eixo2 && <text x={x + barra / 2} y={T + altura + 33} textAnchor="middle" className="ds-grafico__tique ds-grafico__tique--forte">{c.eixo2}</text>}
              <rect x={E + i * fatia} y={0} width={fatia} height={total} fill="transparent" onMouseEnter={() => definirAtivo(i)} onClick={() => definirAtivo(i)} />
            </g>;
          })}
        </svg>
      </div>
      <figcaption className="ds-grafico__leitura" aria-live="polite">{colunas[mostrado]?.descricao}</figcaption>
    </figure>
  );
}

/** Barra horizontal de 0 a 100% sobre um trilho do mesmo tom, mais claro. */
export function Medidor({ valor, rotulo, fina = false }: { valor: number; rotulo?: string; fina?: boolean }) {
  const v = Math.max(0, Math.min(100, valor));
  return (
    <span className={"ds-medidor" + (fina ? " ds-medidor--fina" : "")} aria-hidden={rotulo ? undefined : true} role={rotulo ? "img" : undefined} aria-label={rotulo}>
      <span style={{ width: `${v}%` }} />
    </span>
  );
}
