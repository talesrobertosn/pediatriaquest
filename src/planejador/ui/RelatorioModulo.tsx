import { referenciaModulo } from './referenciaModulo'
import { createPortal } from 'react-dom'
import { useEffect } from 'react'
import { Ladrilho } from '../casca/Marca'
import { FRASE_EDUCACIONAL, VERSAO_MOTOR_MODULOS, dataCurta, type DadosModulo } from './dadosExportacao'

const NOME_ESCALA = { calibrada: 'Calibrada', estimada: 'Estimada', razoes: 'Não se aplica (razões e ângulos)' } as const

interface Props { dados: DadosModulo; imagemUrl: string | null; erroImagem?: string | null; aoFechar: () => void }

/**
 * Relatório de um módulo da bancada, para imprimir ou salvar em PDF (duas páginas A4 no máximo).
 * Entra direto no <body> (portal) para o CSS de impressão esconder o resto do aplicativo.
 */
export function RelatorioModulo({ dados, imagemUrl, erroImagem, aoFechar }: Props) {
  useEffect(() => {
    document.body.classList.add('relatorio-modulo-aberto')
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar() }
    window.addEventListener('keydown', tecla)
    return () => { document.body.classList.remove('relatorio-modulo-aberto'); window.removeEventListener('keydown', tecla) }
  }, [aoFechar])
  const hoje = dataCurta(new Date())
  return createPortal(
    <div className="relatorio-fundo relatorio-modulo-fundo" role="dialog" aria-modal="true" aria-label={`Relatório: ${dados.modulo}`}>
      <div className="relatorio-acoes">
        <button className="primario" onClick={() => window.print()}>Imprimir ou salvar em PDF</button>
        <button onClick={aoFechar}>Fechar</button>
      </div>
      <article className="relatorio relatorio-modulo">
        <header>
          <div className="relatorio-marca"><Ladrilho tamanho={32} /><div><b>OrtoQuestões Surgical Planner</b><span>{dados.modulo} · relatório educacional</span></div></div>
          <dl>
            <div><dt>Região</dt><dd>{dados.regiao}</dd></div>
            <div><dt>Lateralidade</dt><dd>{dados.lateralidade}</dd></div>
            <div><dt>Escala</dt><dd>{NOME_ESCALA[dados.escala.tipo]}</dd></div>
            <div><dt>Gerado em</dt><dd>{hoje}</dd></div>
          </dl>
        </header>

        {dados.pendencia && <p className="rel-pendencia" role="alert">{dados.pendencia}</p>}

        {/* escala e limitação do campo antes da imagem: o mesmo aviso que o PNG traz no rodapé, aqui como texto legível */}
        <section className="rel-escala">
          <h2>Escala</h2>
          <p><b>{NOME_ESCALA[dados.escala.tipo]}</b>: {dados.escala.texto}</p>
          {dados.limite && <p className="rel-limite" role="note"><b>Limite da imagem.</b> {dados.limite}</p>}
        </section>

        {imagemUrl
          ? <figure><img src={imagemUrl} alt={`Imagem planejada: ${dados.modulo}`} /><figcaption>Imagem planejada, a mesma exportada em PNG. {FRASE_EDUCACIONAL}.</figcaption></figure>
          : <p className="aviso-rel">{erroImagem ?? 'Gerando a imagem planejada…'}</p>}

        <section className="rel-medidas">
          <h2>Medidas</h2>
          {dados.grupos.map((g) => (
            <table key={g.titulo}>
              <thead><tr><th colSpan={3}>{g.titulo}</th></tr></thead>
              <tbody>{g.linhas.map((l) => <tr key={l.nome}><td>{l.nome}</td><td className="rel-valor">{l.valor}</td><td className="relatorio-nota">{l.nota && <>{l.nota}<br /></>}{referenciaModulo(dados, l.nome)}</td></tr>)}</tbody>
            </table>
          ))}
        </section>

        {dados.materiais && dados.materiais.length > 0 && (
          <section>
            <h2>Lista de materiais (genéricos, educacionais)</h2>
            <table><tbody>{dados.materiais.map((b) => <tr key={b.descricao}><td className="rel-valor">{b.quantidade}×</td><td>{b.descricao}</td></tr>)}</tbody></table>
          </section>
        )}

        {dados.avisos.length > 0 && (
          <section>
            <h2>Alertas e observações</h2>
            <ul>{dados.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
          </section>
        )}

        <section className="relatorio-limites">
          <h2>Limitações</h2>
          <ul>{dados.limitacoes.map((l) => <li key={l}>{l}</li>)}</ul>
          {dados.credito && (dados.creditoLinks
            ? <p className="relatorio-nota">{dados.credito}. <a href={dados.creditoLinks.fonte}>Fonte</a> · <a href={dados.creditoLinks.licencaUrl}>Licença {dados.creditoLinks.licenca}</a>.</p>
            : <p className="relatorio-nota">{dados.credito}. <a href="https://www.mdpi.com/2077-0383/11/1/138">Artigo</a> · <a href="https://creativecommons.org/licenses/by/4.0/">Licença CC BY 4.0</a>.</p>)}
          <p className="relatorio-nota">Referências: {dados.referencias.join(' ')} Motor de cálculo: {VERSAO_MOTOR_MODULOS}. Gerado em {hoje}.</p>
        </section>
      </article>
    </div>,
    document.body,
  )
}
