import { useEffect, useRef, useState } from 'react'
import { RelatorioModulo } from './RelatorioModulo'
import { ErroExportacao, exportarPng, renderizarPng } from './exportar'
import type { DadosModulo } from './dadosExportacao'
import { comPendencia } from '../nucleo/pendenciaPlano'

/**
 * Botões "Exportar PNG" e "Relatório" para o topo do painel lateral de um módulo. A cena exportada é o
 * primeiro <svg> do módulo (o `.modulo` que contém o painel), sem depender de nenhum painel.
 */
export function BarraExportar({ dados: dadosModulo }: { dados: DadosModulo }) {
  const raiz = useRef<HTMLDivElement>(null)
  // plano reaberto sem conferência (marcado pela BarraPlano no .modulo): a exportação leva o aviso
  const pendente = () => raiz.current?.closest('.modulo')?.getAttribute('data-plano-pendente') === '1'
  const [relPendente, setRelPendente] = useState(false)
  const dados = dadosModulo
  const [msg, setMsg] = useState<string | null>(null)
  const [relatorio, setRelatorio] = useState<{ url: string | null; erro: string | null } | null>(null)
  const urlAtual = useRef<string | null>(null)
  useEffect(() => () => { if (urlAtual.current) URL.revokeObjectURL(urlAtual.current) }, [])

  const cena = () => raiz.current?.closest('.modulo')?.querySelector('svg') as SVGSVGElement | null
  const falha = (e: unknown) => (e instanceof ErroExportacao ? e.message : 'Não foi possível gerar a imagem. Tente de novo.')

  const baixar = async () => {
    const svg = cena(); if (!svg) { setMsg('Cena não encontrada.'); return }
    setMsg('Gerando PNG…')
    try { const r = await exportarPng(svg, comPendencia(dados, pendente())); setMsg(`Baixado: ${r.arquivo} (${r.largura}×${r.altura})`); setTimeout(() => URL.revokeObjectURL(r.url), 10_000) } catch (e) { setMsg(falha(e)) }
  }
  const abrirRelatorio = async () => {
    const svg = cena(); if (!svg) { setMsg('Cena não encontrada.'); return }
    setMsg(null); setRelatorio({ url: null, erro: null })
    const pend = pendente(); setRelPendente(pend); const d = comPendencia(dados, pend)
    try {
      const r = await renderizarPng(svg, d)
      if (urlAtual.current) URL.revokeObjectURL(urlAtual.current)
      urlAtual.current = r.url
      setRelatorio({ url: r.url, erro: null })
    } catch (e) { setRelatorio({ url: null, erro: falha(e) }) }
  }

  return (
    <div className="barra-exportar" ref={raiz}>
      <button onClick={baixar} title="Baixa a imagem da cena em alta resolução, com faixa de identificação">Exportar PNG</button>
      <button onClick={abrirRelatorio} title="Relatório do módulo para imprimir ou salvar em PDF">Relatório</button>
      {msg && <small role="status">{msg}</small>}
      {relatorio && <RelatorioModulo dados={comPendencia(dados, relPendente)} imagemUrl={relatorio.url} erroImagem={relatorio.erro} aoFechar={() => setRelatorio(null)} />}
    </div>
  )
}
