import {Brisa} from "./Brisa";
import { usePoseDaTurma } from "./PoseDaTurma";
import { Ambiente } from "./Animado";
import { Vinheta } from "./Vinheta";
import { useEffect, useRef, useState } from "react";
import { movimentosDe, Personagem, type Quem } from "./Personagem";
import { tocarNaTurma, useFalando, useGesto } from "./conversa";
import { amigos, nomes, useTurma } from "./Turma";
import { cenaLarga } from "./pinturas";

const fundos = import.meta.glob("../arte/casa/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const lugares = {
  resumos: "Ateliê de resumos", revisao: "Mesa de revisão", ranking:"Pódio da turma",
  treinar: "Sala de aula", cronograma: "Estufa", desempenho: "Observatório",
  biblioteca: "Biblioteca da turma",
  quintal: "Quintal da Gigi",
  varanda: "Varanda da turma",
  calculadoras: "Consultório de brinquedo"
};
const movimentos = {
  gigi: ["pensando", "aceno", "festa"],
  pepe: ["aceno", "esconde", "festa"],
  tata: ["aceno", "soneca", "esconde"]
};
const velocidades = { gigi: 92, pepe: 66, tata: 109 };

function Caminhante({ quem, rota, faixa, destino, rodape }: {
  quem: Quem; rota: string; faixa: number; destino?: { x: number }; rodape: boolean
}) {
  const { pausa, guia, acompanhar } = useTurma();
  const ref = useRef<HTMLButtonElement>(null);
  const ultimaChamada = useRef<typeof destino>();
  const [gesto, reagir] = useState(0);
  const [andando, andar] = useState(false);
  const [esquerda, virar] = useState(false);
  const [visivel, mostrar] = useState(false);
  const favorito = guia === quem;
  // Os quadros da caminhada só descem perto da primeira volta: não disputam a rede com a página.
  const [calcada, calcar] = useState(false);
  useEffect(() => {
    if (!visivel || pausa || calcada) return;
    const id = window.setTimeout(() => calcar(true), rodape ? 0 : 2500);
    return () => clearTimeout(id);
  }, [visivel, pausa, calcada, rodape]);
  const resposta = useGesto(ref);
  const figura = usePoseDaTurma(ref, pausa);
  const falando = useFalando(ref);
  const soGesto = rodape && (rota === "inicio" || rota === "conta");
  useEffect(() => {
    const observador = new IntersectionObserver(([item]) => mostrar(item.isIntersecting));
    observador.observe(ref.current!);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    const ator = ref.current!;
    const pista = ator.parentElement!;
    let timer: number;
    let viagem: Animation | undefined;
    let percurso=0;

    const centro = rota === "calculadoras" && !rodape ? 66 : rota === "resumos" ? 54 : rota === "desempenho" ? 56 : 51;
    const consultorio=rota==="calculadoras"&&!rodape;
    const inicio = rodape ? 12 : centro + (faixa - 1) * (consultorio?20:23);
    // A largura da faixa inclui a sombra e a troca entre o passo e a pose sentada.
    const limite=consultorio?1.25:2;
    if (!ator.style.left || pausa || !rodape&&Math.abs(parseFloat(ator.style.left)-inicio)>limite+.01) ator.style.left = inicio + "%";
    andar(false);
    if (!visivel || pausa || falando) return;
    function partir(alvo?: number) {
      const x = parseFloat(ator.style.left);
      const lado = x > inicio ? -1 : 1;
      const margem = limite*(.45+Math.random()*.3);
      const fim = alvo!==undefined ? Math.max(inicio-limite,Math.min(inicio+limite,alvo)) : (rodape ? (x < 35 ? x+14+Math.random()*8 : x-14-Math.random()*8) : inicio + lado * margem);
      const distancia = (fim - x) * pista.clientWidth / 100;
      if (Math.abs(distancia)<2){timer=window.setTimeout(()=>partir(),24000);return}
      const duracao = Math.max(640, Math.abs(distancia) * 1000 / velocidades[quem] + 290);
      virar(fim < x);
      andar(true);
      // O destino acompanha a largura da cena até durante a rotação do celular.
      percurso=fim-x;
      viagem = ator.animate([{translate:"0px"}, {translate:rodape?distancia+"px":percurso+"cqw"}], {
        duration: duracao, easing: "cubic-bezier(.32,.02,.68,.98)"
      });
      viagem.onfinish = () => {
        ator.style.left = fim + "%";
        viagem=undefined;
        andar(false);
        timer = window.setTimeout(() => partir(), 32000 + Math.random() * 22000);
      };
    }
    if (destino && favorito && destino !== ultimaChamada.current) {
      ultimaChamada.current = destino;
      partir(destino.x);
    }
    else timer = window.setTimeout(() => partir(), gesto ? 32000 : rodape ? 24000 : 19000 + faixa * 12500);
    return () => {
      clearTimeout(timer);
      if (viagem) {
        viagem.onfinish = null;
        const progresso=Number(viagem.effect?.getComputedTiming().progress??0);
        ator.style.left=(parseFloat(ator.style.left)+percurso*progresso)+"%";
        viagem.cancel();
      }
    };
  }, [quem, pausa, falando, visivel, rota, gesto, destino, favorito, faixa, rodape]);

  const cena = ["calculadoras", "emergencia", "vacinas"].includes(rota) ? "consulta" :
    ["cronograma", "menu", "sobre", "minha-pagina"].includes(rota) ? "jardim" : "leitura";
  const lista = movimentos[quem];
  const acao = resposta ? (movimentosDe(quem).some(m => m.id === resposta) ? resposta : lista[0]) : gesto ? lista[(gesto - 1) % lista.length] :
    rota === "treinar" || rota === "resumos" ? "pensando" : lista[0];
  return <button className="caminhante" type="button" ref={ref}
    data-esquerda={esquerda} data-andando={andando} data-quem={quem}
    aria-label={"Falar com " + nomes[quem]} aria-pressed={soGesto ? undefined : favorito}
    title={"Falar com " + nomes[quem]}
    onClick={e => { if (!soGesto) acompanhar(quem); if (!pausa) reagir(g => g + 1); void tocarNaTurma(quem, e.currentTarget); }}>
    {(calcada || andando) && <span className="passada" />}
    <span className="pouso">
      {figura ?? (!rodape && rota!=="conquistas" ? <Vinheta quem={quem} cena={cena} pausa={pausa || !visivel || andando} reacao={gesto}/> :
      <Personagem quem={quem} movimento={rota==="conquistas"?"festa":acao} tamanho={148} quieto={!visivel || andando} />)}
    </span>
  </button>;
}

export function Passeio({ rota, rodape = false }: { rota: string; rodape?: boolean }) {
  const { guia, pausa } = useTurma();
  const [alvo, chamar] = useState<{ x: number; quem: Quem; pagina: string }>();
  const lugar = rota === "treinar" || rota === "cronograma" || rota === "desempenho" || rota === "resumos" ? rota :
    ["calculadoras", "emergencia", "vacinas"].includes(rota) ? "calculadoras" :
    ["creditos","temas","favoritas"].includes(rota) ? "biblioteca" :
    ["revisao","erros","flashcards"].includes(rota) ? "revisao" :
    rota==="conquistas" ? "ranking" : ["sobre","minha-pagina"].includes(rota) ? "varanda" : "quintal";
  const { escuro } = useTurma();
  const larga = cenaLarga(fundos, `../arte/casa/${lugar}-${escuro ? "noite" : "dia"}.webp`, lugar==="revisao"||lugar==="ranking" ? 1620 : 1254);
  const fundo = larga.src;
  const destino = alvo?.quem === guia && alvo.pagina === rota ? alvo : undefined;
  // O toque chama o guia sem trocar sua posição com a de um vizinho.
  const fila=amigos;
  return <div className={rodape ? "beirada" : "passeio"} data-lugar={lugar}
    role="group" aria-label={rodape ? "Passeio no rodapé" : lugares[lugar]}>
    {!rodape && <>
      {lugar==="quintal" ? <Ambiente quintal/> : <img key={fundo} className="paisagem" src={fundo}
        srcSet={lugar==="calculadoras" ? fundos[`../arte/casa/calculadoras-${escuro?"noite":"dia"}-680.webp`]+" 680w, "+fundo+" 1254w" : larga.srcSet}
        sizes={lugar==="calculadoras"?"(max-width: 1160px) 100vw, 1160px":larga.sizes} alt="" width={1254} height={410} decoding="async" {...{fetchpriority:"high"}}/>}
      <Brisa tipo={lugar==="ranking"?"ceu":lugar==="varanda"||lugar==="quintal"?"folhas":lugar==="calculadoras"?"luz":"po"}/>{!pausa && <button className="chamar" type="button" aria-label={"Chamar " + nomes[guia] + " para perto"}
        onClick={e => {
          const caixa = e.currentTarget.getBoundingClientRect();
          const x = e.detail ? (e.clientX - caixa.left) * 100 / caixa.width : 50;
          const consultorio=rota==="calculadoras";
          const ajuste=consultorio&&matchMedia("(max-width:760px)").matches?15:0;
          const limite = consultorio?12:27;
          chamar({ x: Math.max(rota==="calculadoras"?46:limite, Math.min(100 - limite, x+ajuste)), quem: guia, pagina: rota });
        }} />}
    </>}
    {(rodape ? [guia] : fila).map((quem, i) =>
      <Caminhante key={quem} quem={quem} rota={rota} faixa={i} rodape={rodape}
        destino={quem === guia ? destino : undefined} />)}
  </div>;
}
