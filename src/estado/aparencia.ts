import { useEffect, useState } from 'react'

/**
 * Aparência (pedido do Tales, 30/10/2026): o cenário pintado das páginas e a cor da interface são escolhas
 * separadas. O cenário segue a hora do dia (manhã, pôr do sol, noite) ou fica fixo num período; a interface
 * (clara ou escura) fica em estado/tema.ts, que também pode seguir o horário.
 *
 * 01/12/2026 (Tales: "o usuário não pode trocar isso, tem que ser 100% automático"; e de novo no mesmo dia, ao ver
 * o botão de administrador: "tira isso, o usuário não pode escolher"): o cenário segue SEMPRE a hora do dia, para todo
 * mundo, administrador incluído. Não há botão em lugar nenhum; as escolhas antigas guardadas no aparelho (a da Conta,
 * 'cenario', e a do botão de administrador, 'oq-cenario-admin') são ignoradas e a segunda é apagada.
 */
export type Periodo = 'manha' | 'tarde' | 'noite'
export type Cenario = 'horario' | Periodo

export const EVENTO_APARENCIA = 'ortoquestoes:aparencia'
// O botão de administrador (só no dia 01/12/2026) pode ter deixado um período fixo neste aparelho: some.
try { if (typeof localStorage !== 'undefined') localStorage.removeItem('oq-cenario-admin') } catch { /* sem armazenamento */ }

/** Manhã das 5h às 12h, tarde até as 18h, noite no resto (hora de Brasília). */
export function periodoAgora(d = new Date()): Periodo {
  const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(d))
  return h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite'
}

/** Sempre 'horario': o período não se escolhe (o tipo continua para as funções que aceitam um período fixo em testes). */
export function lerCenario(): Cenario {
  return 'horario'
}

export function periodoDoCenario(c: Cenario = lerCenario()): Periodo {
  return c === 'horario' ? periodoAgora() : c
}

/** O período que os cenários pintados mostram agora; muda sozinho com a hora. */
export function usarPeriodo(): Periodo {
  const [p, definir] = useState<Periodo>(() => periodoDoCenario())
  useEffect(() => {
    const atualizar = () => definir(periodoDoCenario())
    const id = window.setInterval(atualizar, 300_000)
    window.addEventListener(EVENTO_APARENCIA, atualizar)
    return () => { window.clearInterval(id); window.removeEventListener(EVENTO_APARENCIA, atualizar) }
  }, [])
  return p
}
