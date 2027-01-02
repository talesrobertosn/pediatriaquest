import {compondoBusca} from "../composicaoBusca";
import {areaDoCatalogo,nomesDaArea} from "../../biblioteca/modelo";
import {carregarLivros,usarTextos} from "../../biblioteca/arquivos";
import {normalizar,indexar,trecho,type Entrada} from "./conteudo";
import {usarConteudo} from "./usarConteudo";
import {usarAcesso} from "../../treino/niveis";
import {rotaDoEndereco} from "../../rota";
import {lerRecentes} from "./recentes";
import { useDeferredValue, useEffect, useLayoutEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { ferramentas } from "../../../nucleo/catalogo";
import type { Ligacoes } from "../../biblioteca/dados";
import type { ItemIndice } from "../../flashcards/tipos";
import { linkTreinar } from "../../treino/filtros/consulta";
import { acharAssuntos, questaoPeloEndereco } from "./buscaQuestoes";
import { IconeMenu } from "./IconeMenu";
import { href, type IconeMenu as Nome, type Pagina } from "./rotas";

/**
 * A busca do menu: uma caixa só, a primeira coisa do portal. Acha, em grupos:
 * - Ferramentas: as páginas do site (nome, frase e palavras de quem procura);
 * - Calculadoras: cada calculadora, pelo nome e pela descrição;
 * - Questões: uma questão pelo endereço ("tep 2019 12"), os assuntos, que abrem o Treinar já filtrado, e sempre, por
 *   último, a busca da palavra nos enunciados e nas alternativas;
 * - Resumos: o resumo e a PARTE dele (os títulos internos), sobre a biblioteca, que só desce no primeiro foco;
 * - Flashcards: o baralho e o texto dos cartões. Com acesso, inclui também o corpo dos resumos.
 * Campo vazio mostra os acessos recentes desta visita. Sem acento, palavra por palavra. Nada de resultado inventado.
 */
type GrupoBusca = "Recentes" | "Ferramentas" | "Assuntos" | "Calculadoras" | "Resumos" | "Flashcards" | "Questões";
interface Resultado { chave: string; grupo: GrupoBusca; titulo: ReactNode; texto?: ReactNode; destino: string; icone: Nome }
interface Livro { id: string; titulo: string; area: string; partes: string[] }

export {normalizar};
const palavras = (t: string) => normalizar(t).split(/[^a-z0-9]+/).filter(Boolean);


const calculadoras: Pagina[] = ferramentas.map((f) => ({ destino: "/calculadoras/" + f.id, rotulo: f.nome, texto: f.descricao, icone: "calculadoras", chaves: f.grupo }));

/** Marca no texto o começo das palavras procuradas (sem acento). */
function Realce({ texto, termos }: { texto: string; termos: string[] }) {
  const limpo = texto.trim().normalize("NFC");
  const base = normalizar(limpo);
  if (base.length !== limpo.length) return <>{texto}</>;
  const faixas: [number, number][] = [];
  for (const t of termos) {
    const achado = new RegExp("(^|[^a-z0-9])" + t.replace(/[^a-z0-9]/g, "")).exec(base);
    if (achado) { const a = achado.index + achado[1].length; faixas.push([a, a + t.length]); }
  }
  if (!faixas.length) return <>{texto}</>;
  faixas.sort((a, b) => a[0] - b[0]);
  const partes: ReactNode[] = [];
  let i = 0;
  faixas.forEach(([a, b], k) => { if (a < i) return; if (a > i) partes.push(limpo.slice(i, a)); partes.push(<mark key={k}>{limpo.slice(a, b)}</mark>); i = b; });
  if (i < limpo.length) partes.push(limpo.slice(i));
  return <>{partes}</>;
}

export function BuscaPortal({ paginas, aoIr, focar, aoDigitar }: { paginas: Pagina[]; aoIr?: () => void; focar: boolean; aoDigitar?: (digitando: boolean) => void }) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const [q, definirQ] = useState("");
  const qAdiada = useDeferredValue(q);
  const {questoes,cartoes,falhas}=usarConteudo(qAdiada);
  const resumoLivre=usarAcesso("resumoInteiro")==="livre";
  const [focado, definirFocado] = useState(false);
  const [escolha, escolher] = useState<string | null>(null);
  const alterarBusca = (valor: string) => { escolher(null); definirQ(valor); };
  const [livros, definirLivros] = useState<Livro[]>([]);
  const [ligacoes, definirLigacoes] = useState<Ligacoes | null>(null);
  const [baralhos, definirBaralhos] = useState<ItemIndice[]>([]);
  const [estado, definirEstado] = useState<"parado" | "carregando" | "pronto" | "erro">("parado");
  const [recentes] = useState(lerRecentes);

  useEffect(() => { if (focar) campo.current?.focus(); }, [focar]);
  useEffect(() => { aoDigitar?.(!!q.trim()); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  // A biblioteca desce no primeiro foco ou na primeira tecla (o menu abre sem esperar por ela).
  const carregar = () => {
    if (estado !== "parado" && estado !== "erro") return;
    definirEstado("carregando");
    // Assuntos e baralhos: sem eles a busca continua com o resto.
    import("../../biblioteca/dados").then((m) => m.carregarLigacoes()).then(definirLigacoes).catch(() => {});
    import("../../flashcards/baralhos").then((m) => m.carregarIndice()).then(definirBaralhos).catch(() => {});
    carregarLivros().then((l) => { definirLivros(l.map(x=>({...x,partes:x.partesPortal??x.secoes.map(s=>s.titulo)}))); definirEstado("pronto"); }).catch(() => definirEstado("erro"));
  };

  const prontas = useMemo(() => [...paginas, ...calculadoras].map((p) => ({ p, nome: normalizar(p.rotulo), w: palavras(`${p.rotulo} ${p.texto} ${p.chaves ?? ""}`) })), [paginas]);
  const livrosProntos = useMemo(() => livros.map((l) => ({ l, w: palavras(l.titulo + " " + nomesDaArea(l.area).join(" ")), partes: l.partes.map((t) => ({ t, w: palavras(t) })) })), [livros]);

  const assuntos = useMemo(() => ligacoes ? [...new Map([...ligacoes.classe].filter(([id]) => id.startsWith("tep-")).map(([, c]) => c).filter((c) => c.subtema && !/^(Sem subtema|Prova de )/.test(c.subtema)).map((c) => [c.tema + "/" + c.subtema, c])).values()].map((c) => ({ ...c, w: palavras(c.subtema) })) : [], [ligacoes]);

  const termos = useMemo(() => palavras(qAdiada), [qAdiada]);
  // Com quatro resultados por título ou seção já não há espaço para trechos.
  const porTitulo=useMemo(()=>livrosProntos.flatMap<{l:Livro;parte?:{t:string}}>(({l,w,partes})=>{
    const combina=(lista:string[])=>termos.every(t=>lista.some(x=>x.startsWith(t)));
    if(combina(w))return [{l,parte:undefined}];
    const parte=partes.find(p=>combina(p.w));
    return parte?[{l,parte}]:[];
  }).slice(0,4),[livrosProntos,termos]);
  const buscarTexto=resumoLivre&&estado==="pronto"&&porTitulo.length<4&&termos.length>0&&qAdiada.trim().length>=2;
  const {valor:textos,tentar}=usarTextos(buscarTexto?qAdiada:"",false);
  const indices=useMemo(()=>new Map(Array.from(textos??[],([id,d])=>[id,indexar(d.texto)])),[textos]);
  const resultados = useMemo<Resultado[]>(() => {
    if (!termos.length) {
      const aqui = rotaDoEndereco().replace(/^#\/?/, "").replace(/\?.*$/, "");
      return recentes.filter((r) => r !== aqui).map((r) => prontas.find(({ p }) => p.destino === "/" + r && !p.trecho)?.p)
        .filter((p): p is Pagina => !!p)
        .map((p) => ({ chave: "rec" + p.destino, grupo: "Recentes" as const, titulo: p.rotulo, destino: p.destino, icone: p.icone }));
    }
    const saida: Resultado[] = [];
    const achadas = prontas.filter(({ w }) => termos.every((t) => w.some((x) => x.startsWith(t))))
      .map((x) => ({ ...x, peso: termos.every((t) => x.nome.includes(t)) ? 2 : 1 })).sort((a, b) => b.peso - a.peso);
    const vistos = new Set<string>();
    const juntar = (grupo: GrupoBusca, limite: number, calc: boolean) => {
      let n = 0;
      for (const { p } of achadas) {
        if (n >= limite) break;
        if (p.destino.startsWith("/calculadoras/") !== calc || vistos.has(p.destino + p.rotulo)) continue;
        vistos.add(p.destino + p.rotulo); n++;
        saida.push({ chave: grupo + p.destino + p.rotulo, grupo, titulo: <Realce texto={p.rotulo} termos={termos} />, texto: p.texto, destino: p.destino, icone: p.icone });
      }
    };
    const direta = ligacoes && questaoPeloEndereco(qAdiada, (id) => ligacoes.classe.has(id));
    if (direta) saida.push({ chave: "q" + direta, grupo: "Questões", icone: "treinar", destino: "/questao/" + encodeURIComponent(direta), titulo: "Abrir esta questão", texto: ligacoes.classe.get(direta)!.subtema });
    juntar("Ferramentas", 4, false);
    for (const a of acharAssuntos(assuntos, termos)) saida.push({
      chave: "a" + a.tema + a.subtema, grupo: "Assuntos", icone: "menu-1", texto: "Treinar · " + a.tema,
      titulo: <Realce texto={a.subtema} termos={termos} />, destino: linkTreinar({ temas: [a.tema + "/" + a.subtema] }).slice(1),
    });
    juntar("Calculadoras", 4, true);
    let n = 0;
    for (const {l,parte} of porTitulo) {
      n++;
      saida.push({
        chave: "r" + l.id, grupo: "Resumos", icone: "resumos", destino: "/resumos/" + encodeURIComponent(l.id),
        titulo: <Realce texto={l.titulo} termos={termos} />,
        texto: parte ? <>Parte: <Realce texto={parte.t} termos={termos} /> · {areaDoCatalogo(l.area)}</> : areaDoCatalogo(l.area),
      });
    }
    for (const b of acharAssuntos(baralhos.map((x) => ({ ...x, w: palavras(x.subtema) })), termos, 2)) saida.push({
      chave: "f" + b.caminho, grupo: "Flashcards", icone: "menu-3", texto: "Baralho · " + b.area,
      titulo: <Realce texto={b.subtema} termos={termos} />, destino: "/flashcards/estudar/" + b.caminho,
    });
    if(qAdiada.trim().length>=2){
      if(resumoLivre) for(const l of livros){
        if(n>=4) break;
        if(saida.some(r=>r.chave==="r"+l.id)) continue;
        const indice=indices.get(l.id);
        if(!indice)continue;
        const texto=trecho(indice,termos);
        if(!texto) continue;
        n++;
        saida.push({chave:"r"+l.id,grupo:"Resumos",icone:"resumos",titulo:l.titulo,
          destino:"/resumos/"+encodeURIComponent(l.id),texto:<Realce texto={texto} termos={termos}/>});
      }
      function incluir(lista:Entrada[]|undefined,grupo:"Flashcards"|"Questões"){
        let quantidade=0;
        for(const item of lista??[]){
          if(grupo==="Questões"&&item.id===direta) continue;
          const texto=trecho(item.indice,termos);
          if(!texto) continue;
          saida.push({chave:item.destino,grupo,icone:grupo==="Questões"?"treinar":"menu-3",
            titulo:item.titulo,destino:item.destino,texto:<Realce texto={texto} termos={termos}/>});
          if(++quantidade===3) break;
        }
      }
      incluir(cartoes,"Flashcards");
      incluir(questoes,"Questões");
    }
    saida.push({ chave: "nas-questoes", grupo: "Questões", icone: "treinar", destino: linkTreinar({ estado:"todas", busca: qAdiada.trim() }).slice(1),
      titulo: <>Buscar “{qAdiada.trim()}” nas questões</>, texto: "Enunciados e alternativas" });
    // A ordem das setas precisa acompanhar os grupos visíveis, inclusive após as cargas.
    return [...new Set(saida.map(r=>r.grupo))].flatMap(grupo=>saida.filter(r=>r.grupo===grupo));
  }, [termos, qAdiada, prontas, porTitulo, recentes, ligacoes, assuntos, baralhos, livros, indices, resumoLivre, questoes, cartoes]);

  // Novos grupos podem chegar acima da opção selecionada.
  const ativo = Math.max(0, resultados.findIndex(r => r.chave === escolha));
  const pendente = q !== qAdiada;
  const ir = (r: Resultado) => {
    if (campo.current?.value !== qAdiada) return;
    aoIr?.();
    location.hash = href(r.destino);
  };
  const teclas = (e: KeyboardEvent<HTMLInputElement>) => {
    if (compondoBusca(e)) return;
    if (e.key === "Escape" && q) { e.preventDefault(); e.stopPropagation(); alterarBusca(""); return; }
    // A tecla pode chegar antes de o React atualizar até o valor de q.
    if (e.currentTarget.value !== qAdiada) {
      if (e.key === "Enter") e.preventDefault();
      return;
    }
    if (!resultados.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); escolher(resultados[Math.min(resultados.length - 1, ativo + 1)].chave); }
    else if (e.key === "ArrowUp") { e.preventDefault(); escolher(resultados[Math.max(0, ativo - 1)].chave); }
    else if (e.key === "Enter") { e.preventDefault(); const r = resultados[ativo]; if (r) ir(r); }
  };
  const buscando = !!q.trim();
  const vazio = buscando && !resultados.length && estado !== "carregando";
  const mostrar = (focado || buscando) && (resultados.length > 0 || buscando);
  useLayoutEffect(() => {
    const painel = lista.current;
    if (!mostrar || !painel) return;
    const corpo = painel.closest(".pt--janela")?.querySelector<HTMLElement>(".pt-corpo");
    if (!corpo) {
      painel.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
      return;
    }
    const alinhar = () => {
      // O rodapé do Menu não rola com a lista e não pode cobrir o último resultado.
      const espaco = corpo.getBoundingClientRect().bottom - painel.getBoundingClientRect().top;
      painel.style.setProperty("--pt-espaco", Math.max(0, espaco) + "px");
      const item = painel.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!item) return;
      const caixa = painel.getBoundingClientRect(), r = item.getBoundingClientRect();
      if (r.top < caixa.top || r.height >= caixa.height - 4) painel.scrollTop += r.top - caixa.top - 2;
      else if (r.bottom > caixa.bottom) painel.scrollTop += r.bottom - caixa.bottom + 2;
    };
    alinhar();
    const observador = new ResizeObserver(alinhar);
    observador.observe(corpo);
    return () => observador.disconnect();
  }, [mostrar, ativo, resultados]);

  const grupos = [...new Set(resultados.map((r) => r.grupo))];

  return (
    <div className={"pt-busca" + (mostrar ? " pt-busca--aberta" : "")} role="search">
      <div className="pt-busca__campo">
        <Search size={20} aria-hidden="true" />
        <label className="so-leitor" htmlFor={`${id}-q`}>Buscar no site</label>
        <input ref={campo} id={`${id}-q`} type="search" value={q} autoComplete="off" spellCheck={false} enterKeyHint="search"
          placeholder="Buscar no site" title="Buscar questão, resumo, cartão ou calculadora"
          onFocus={() => { definirFocado(true); carregar(); }} onBlur={() => window.setTimeout(() => definirFocado(false), 150)}
          onChange={(e) => { carregar(); alterarBusca(e.target.value); }} onKeyDown={teclas}
          role="combobox" aria-expanded={mostrar} aria-controls={`${id}-lista`} aria-autocomplete="list"
          aria-activedescendant={mostrar && !pendente && resultados.length ? `${id}-r${ativo}` : undefined} />
        {q ? <button type="button" className="pt-busca__limpar" onClick={() => { alterarBusca(""); campo.current?.focus(); }} aria-label="Limpar a busca"><X size={16} aria-hidden="true" /></button>
          : <kbd className="pt-busca__atalho" aria-hidden="true">Ctrl K</kbd>}
      </div>
      <p className="so-leitor" role="status" aria-live="polite">{buscando ? (estado === "carregando" ? "Abrindo os resumos" : resultados.length === 1 ? "1 resultado" : `${resultados.length} resultados`) : ""}</p>
      {mostrar && (
        <ul ref={lista} id={`${id}-lista`} className="pt-resultados" aria-busy={pendente} role="listbox" aria-label={buscando ? "Resultados da busca" : "Acessos recentes"}>
          {buscando && estado === "carregando" && <li className="pt-resultados__aviso" role="presentation"><span className="pt-girando" aria-hidden="true" /> Abrindo os resumos…</li>}
          {buscando && estado === "erro" && <li className="pt-resultados__aviso" role="presentation">Não deu para abrir os resumos. <button className="botao" onClick={carregar}>Tentar de novo</button></li>}
          {buscando && buscarTexto && textos===undefined && <li className="pt-resultados__aviso" role="presentation">Buscando no texto dos resumos…</li>}
          {buscando && textos===null && <li className="pt-resultados__aviso" role="presentation">A busca no texto dos resumos falhou. <button className="botao" onClick={tentar}>Tentar de novo</button></li>}
          {buscando && falhas.length>0 && <li className="pt-resultados__aviso" role="presentation">Busca incompleta em {falhas.join(" e ")}. Tente de novo.</li>}
          {vazio && <li className="pt-resultados__aviso" role="presentation">Nenhum resultado. Tente outro nome ou tema.</li>}
          {grupos.map((g) => (
            <li key={g} role="presentation" className="pt-resultados__grupo">
              <p className="pt-resultados__titulo" aria-hidden="true">{g}</p>
              <ul role="group" aria-label={g}>
                {resultados.filter((r) => r.grupo === g).map((r) => {
                  const i = resultados.indexOf(r);
                  return <li key={r.chave} id={`${id}-r${i}`} role="option" aria-disabled={pendente} aria-selected={!pendente && i === ativo} className={"pt-resultado" + (!pendente && i === ativo ? " pt-resultado--ativo" : "")}
                    onMouseDown={(e) => e.preventDefault()} onClick={() => ir(r)} onMouseMove={() => !pendente && i !== ativo && escolher(r.chave)}>
                    <span className="pt-resultado__icone"><IconeMenu nome={r.icone} /></span>
                    <span className="pt-resultado__texto"><strong>{r.titulo}</strong>{r.texto && <small>{r.texto}</small>}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </li>;
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
