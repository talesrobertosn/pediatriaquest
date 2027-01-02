import { useCallback, useEffect, useRef, useState } from 'react'
import { atualizar, correndo, estadoInicial, iniciar, pausar, reiniciar, trocarRitmo, validar, type EstadoPomodoro, type FasePomodoro } from './pomodoro'

const CHAVE_PREFERENCIAS = 'ped:sessao:preferencias:v2'
const CHAVE_POMODORO = 'ped:sessao:pomodoro:v1'

function lerJson(chave: string): unknown {
  try { return JSON.parse(localStorage.getItem(chave) ?? 'null') } catch { return null }
}
function gravarJson(chave: string, valor: unknown) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); return true } catch { return false }
}

/** Título e explicação de cada opção, na ordem em que aparecem em Preferências (do Orto, src/paginas/Sessao.tsx). */
export const opcoes = {
  placar: ["Placar da sessão","Acertos até aqui e as sequências de acertos, na barra do alto."],
  mapa: ["Mapa ao lado","Todas as questões da sessão ao lado da questão, no computador."],
  atalhos: ["Atalhos ao lado","A lista de teclas ao lado da questão, no computador."],
  dicasTeclado: ["Dica de teclas embaixo das alternativas","A linha “Teclas 1 a 5 selecionam…”, no computador."],
  embaralhar: ["Revisão em ordem nova","Ao repetir uma questão, as alternativas mudam de lugar: vale o raciocínio, e não a letra."],
  pomodoro: ["Pomodoro","Blocos de foco com pausa, que continuam ao trocar de questão."],
  somPomodoro: ["Som do Pomodoro","Duas notas suaves ao fim de cada fase."],
  etiquetas: ["Temas no treino","Área e assunto no alto da questão."],
  etiquetasSimulado: ["Temas no simulado","Na prova de verdade o tema não aparece."]
} as const;
type Opcao = keyof typeof opcoes;
/** Quanto espaço a questão ocupa. A compacta é a de quem nunca mexeu: enunciado, alternativas e botão na mesma tela. */
export const espacos = {compacto:"Compacto",confortavel:"Espaçoso"} as const;
export type Espaco = keyof typeof espacos;
export const FONTE = {min:80,max:150,passo:5} as const;
export const padrao:Record<Opcao,boolean> = {embaralhar:true,mapa:false,placar:false,atalhos:false,dicasTeclado:false,
  pomodoro:false,somPomodoro:true,etiquetas:true,etiquetasSimulado:false};

function lerPreferencias(){
  const salvo=lerJson(CHAVE_PREFERENCIAS) as Partial<typeof padrao & {fonte:number;espaco:Espaco}> | null;
  const inicio={...padrao,fonte:100,espaco:"compacto" as Espaco};
  for (const k of Object.keys(padrao) as Opcao[]) {
    const v=salvo?.[k];
    if (typeof v==="boolean") inicio[k]=v;
  }
  if (typeof salvo?.fonte==="number" && salvo.fonte>=FONTE.min && salvo.fonte<=FONTE.max) inicio.fonte=salvo.fonte;
  if (salvo?.espaco && Object.hasOwn(espacos,salvo.espaco)) inicio.espaco=salvo.espaco;
  return inicio;
}

export function usarPreferenciasSessao(){
  const [prefs,definir]=useState(lerPreferencias);
  const atual=useRef(prefs);
  const pendentes=useRef<{base:typeof prefs;mudancas:Partial<typeof prefs>} | null>(null);
  function alterar(mudanca:Partial<typeof prefs>){
    // Mudar só o controle acionado nesta sessão. Outra aba pode ter salvo
    // opções diferentes e a última gravação desta aba pode ter falhado.
    atual.current={...atual.current,...mudanca};
    definir(atual.current);
    const base=lerPreferencias();
    const salvar={...pendentes.current?.mudancas};
    if(pendentes.current){
      // Uma escolha mais recente para o mesmo campo prevalece sobre a tentativa recusada.
      for(const k of Object.keys(salvar) as (keyof typeof prefs)[]){
        if(base[k]!==pendentes.current.base[k]) delete salvar[k];
      }
    }
    const mudancas={...salvar,...mudanca};
    pendentes.current=gravarJson(CHAVE_PREFERENCIAS,{...base,...mudancas})?null:{base,mudancas};
  }
  return {prefs, alternar:(k:Opcao)=>alterar({[k]:!atual.current[k]}), ajustar:(fonte:number)=>alterar({fonte:Math.min(FONTE.max,Math.max(FONTE.min,fonte))}), espacar:(espaco:Espaco)=>alterar({espaco})};
}
/** Som curto de fim de fase: duas notas suaves. Sem áudio no aparelho, só o aviso escrito. */
function tocarAviso(fase: FasePomodoro) {
  try {
    const Contexto = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Contexto) return
    const audio = new Contexto()
    const notas = fase === 'foco' ? [660, 880] : [880, 660]
    notas.forEach((frequencia, i) => {
      const osc = audio.createOscillator()
      const volume = audio.createGain()
      const inicio = audio.currentTime + i * 0.22
      osc.type = 'sine'
      osc.frequency.value = frequencia
      volume.gain.setValueAtTime(0.0001, inicio)
      volume.gain.exponentialRampToValueAtTime(0.18, inicio + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.2)
      osc.connect(volume).connect(audio.destination)
      osc.start(inicio)
      osc.stop(inicio + 0.22)
    })
    window.setTimeout(() => void audio.close().catch(() => {}), 800)
  } catch { /* sem áudio */ }
}

/** O relógio do Pomodoro da sessão. Um só por página (Sessao), passado às duas vistas. */
export function usarPomodoro(ligado: boolean, som: boolean) {
  const [estado, definirEstado] = useState<EstadoPomodoro>(() => validar(lerJson(CHAVE_POMODORO)) ?? estadoInicial())
  const [agora, definirAgora] = useState(() => Date.now())
  const [aviso, definirAviso] = useState<string | null>(null)

  const atual = useRef(estado)
  const salvo = useRef(estado)
  // Uma aba suspensa pode acordar depois que outra pausou ou mudou de ritmo.
  // Se a gravação falhou, preservar o relógio em memória até haver uma mudança externa real.
  const mudar = useCallback((fazer?: (e: EstadoPomodoro, agora: number) => EstadoPomodoro) => {
    const instante = Date.now()
    const local = validar(lerJson(CHAVE_POMODORO)) ?? estadoInicial()
    if (JSON.stringify(local) !== JSON.stringify(salvo.current)) {
      salvo.current = atual.current = local
      definirAviso(null)
    }
    const base = atual.current
    const { estado: fase, terminou } = atualizar(base, instante)
    const novo = fazer ? fazer(fase, instante) : fase
    if (novo !== base && gravarJson(CHAVE_POMODORO, novo)) salvo.current = novo
    atual.current = novo
    definirEstado(novo)
    definirAgora(instante)
    return terminou
  }, [])

  useEffect(() => {
    // Ao esconder o relógio, pausar a fase que estiver valendo naquele instante.
    if (!ligado) {
      if (correndo(estado)) mudar(pausar)
      return
    }
    const reler = () => {
      const terminou = mudar()
      if (terminou) {
        definirAviso(terminou === 'foco' ? 'Foco concluído. Hora da pausa.' : 'Pausa encerrada. Quando quiser, comece o próximo foco.')
        if (som) tocarAviso(terminou)
      }
    }
    const receber = (e: StorageEvent) => {
      if (e.key === CHAVE_POMODORO || e.key === null) reler()
    }
    const passo = () => {
      const instante = Date.now()
      if (estado.fimEm !== null && instante >= estado.fimEm) reler()
      else definirAgora(instante)
    }
    window.addEventListener('storage', receber)
    window.addEventListener('pageshow', reler)
    window.addEventListener('focus', reler)
    reler()
    const id = correndo(estado) ? window.setInterval(passo, 1000) : undefined
    return () => {
      window.clearInterval(id)
      window.removeEventListener('storage', receber)
      window.removeEventListener('pageshow', reler)
      window.removeEventListener('focus', reler)
    }
  }, [ligado, som, estado, mudar])

  useEffect(() => {
    if (!aviso) return
    const id = window.setTimeout(() => definirAviso(null), 8000)
    return () => window.clearTimeout(id)
  }, [aviso])

  return {
    estado,
    agora,
    aviso,
    iniciar: () => { definirAviso(null); mudar(iniciar) },
    pausar: () => mudar(pausar),
    reiniciar: () => { definirAviso(null); mudar((e) => reiniciar(e)) },
    trocarRitmo: (foco: number, pausa: number) => mudar((e) => trocarRitmo(e, foco, pausa)),
  }
}

export type ControlePomodoro = ReturnType<typeof usarPomodoro>
