import { Ladrilho } from './Marca'
import { MODULOS, NOME_ESTAGIO, TRILHA, lerVistos, moduloDaRota, type Modulo } from './rotas'

const REGIOES: { id: Modulo['regiao']; texto: string }[] = [
  { id: 'Quadril', texto: 'Artroplastia total e fratura transtrocantérica' },
  { id: 'Joelho', texto: 'Eixo, osteotomia e artroplastia' },
  { id: 'Deformidade', texto: 'Osteotomias e fixador externo' },
  { id: 'Trauma', texto: 'Redução, placas, parafusos, quadril, tornozelo e punho' },
  { id: '3D', texto: 'Ossos do atlas em três dimensões' },
  { id: 'Implantes', texto: 'Modelos a partir de catálogos' },
  { id: 'Ensino', texto: 'Lições com exercício' },
]

const capt = (arquivo: string) => `${import.meta.env.BASE_URL}capturas/${arquivo}`

/** Tela de entrada do aplicativo: por onde começar e a lista de módulos por região. */
export function Inicio({ ultima }: { ultima: string | null }) {
  const continuar = ultima ? moduloDaRota(ultima) : undefined
  const vistos = lerVistos()
  const feitos = TRILHA.filter((t) => vistos.includes(t.rota)).length
  return (
    <div className="sp-inicio">
      <header className="sp-inicio-topo">
        <a className="marca-sp" href="#/"><Ladrilho /><span className="marca-sp-nome"><b>OrtoQuestões</b> <span>Surgical Planner</span></span></a>
        <nav className="sp-inicio-nav"><a className="sp-link" href="#/glossario">Glossário</a><a className="sp-link" href="../">Sobre o planejador</a></nav>
      </header>

      <main className="sp-inicio-corpo">
        <section className="sp-comeco" aria-labelledby="sp-comeco-t">
          <p className="sp-rotulo">Planejamento cirúrgico ortopédico interativo</p>
          <h1 id="sp-comeco-t">Por onde começar?</h1>
          <div className="sp-acoes">
            <a className="sp-acao sp-acao-forte" href="#/quadril">
              <b>Abrir o caso de demonstração</b>
              <span>Artroplastia do quadril com planos A e B prontos</span>
            </a>
            <a className="sp-acao" href="#/quadril">
              <b>Planejar a sua radiografia</b>
              <span>PNG, JPEG ou DICOM. A imagem não sai do aparelho</span>
            </a>
            <a className="sp-acao" href="#/aprender">
              <b>Aprender a planejar</b>
              <span>Doze lições com exercício e correção</span>
            </a>
            {continuar && (
              <a className="sp-acao" href={`#/${continuar.rota}`}>
                <b>Continuar</b>
                <span>{continuar.titulo}</span>
              </a>
            )}
          </div>
        </section>

        <section className="sp-regiao sp-trilha" aria-labelledby="sp-trilha-t">
          <h2 id="sp-trilha-t">Trilha do R1<small>na ordem, do básico ao específico · {feitos} de {TRILHA.length} abertos</small></h2>
          <ol className="sp-trilha-lista">
            {TRILHA.map((t, i) => {
              const m = moduloDaRota(t.rota); if (!m) return null
              const visto = vistos.includes(t.rota)
              return (
                <li key={t.rota} className={visto ? 'visto' : ''}>
                  <a href={`#/${t.rota}`}>
                    <span className="sp-trilha-num" aria-hidden="true">{visto ? '✓' : i + 1}</span>
                    <span className="sp-trilha-texto"><b>{m.titulo}</b><span>Você aprende {t.aprende}.</span>{visto && <span className="so-leitor"> (já aberto)</span>}</span>
                  </a>
                </li>
              )
            })}
          </ol>
        </section>

        {REGIOES.map((r) => {
          const lista = MODULOS.filter((m) => m.regiao === r.id || m.tambemEm?.includes(r.id))
          if (!lista.length) return null
          return (
            <section key={r.id} className="sp-regiao" aria-labelledby={`sp-r-${r.id}`}>
              <h2 id={`sp-r-${r.id}`}>{r.id}<small>{r.texto}</small></h2>
              <ul className="sp-modulos">
                {lista.map((m) => (
                  <li key={m.rota}>
                    <a href={`#/${m.rota}`} className="sp-modulo">
                      <img src={capt(m.captura)} alt="" loading="lazy" width={480} height={300} />
                      <span className="sp-modulo-texto">
                        <span className="sp-modulo-titulo">{m.titulo} <em className={`sp-estagio sp-estagio-${m.estagio}`}>{NOME_ESTAGIO[m.estagio]}</em></span>
                        <span className="sp-modulo-resumo">{m.resumo}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}

        <footer className="sp-rodape">
          <p><b>Ferramenta educacional.</b> Não é dispositivo médico, não foi validada clinicamente e não substitui o julgamento do cirurgião. Implantes são genéricos e não correspondem a produtos comerciais.</p>
          <p>As radiografias que você abre ficam neste aparelho; nada é enviado. O progresso e as preferências ficam guardados só neste navegador.</p>
        </footer>
      </main>
    </div>
  )
}
