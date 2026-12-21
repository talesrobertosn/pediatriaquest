import { ProvedorConta } from './conta/ContextoConta'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { aplicarModoNatal } from './natal/modoNatal'
import { temRecurso } from './especialidade'
import { ErroDePagina } from './componentes/ErroDePagina'
// CSS global: só o que várias páginas usam. O que é de uma página só mora em
// estilos/paginas/ e é importado pela própria página, para descer junto com
// ela e não em toda visita (a inicial usava menos de 10% do CSS antigo).
// Fontes do Ped (Baloo 2 nos títulos, Inter no texto): o @font-face só baixa o arquivo quando um texto pede a fonte.
import '@fontsource/baloo-2/latin-600.css'
import '@fontsource/baloo-2/latin-700.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './estilos/tokens.css'
import './estilos/base.css'
import './estilos/premium.css'
import './estilos/recursos.css'
import './estilos/temporada.css'
import './estilos/navegacao.css'
import './estilos/impressao.css'
// Por último: a paleta e as fontes da especialidade trocam os valores dos tokens acima.
import './especialidade/tokens-ped.css'
import { registrarServiceWorker } from './util/instalacao'
import { capturarOrigem } from './conta/origem'
import { iniciarPreCarga } from './util/preCarga'
import { vigiarNovaVersao } from './util/novaVersao'

// Antes de qualquer troca de endereço: guarda de onde a pessoa chegou (link
// marcado do anúncio, Instagram, Google…) para o cadastro levar junto.
capturarOrigem()
vigiarNovaVersao()

const raiz = document.getElementById('raiz')
if (raiz) {
  if (temRecurso('eventosSazonais')) aplicarModoNatal()
  createRoot(raiz).render(
    <StrictMode>
      {/* Última rede: um erro fora da área da página (cabeçalho, conta) também
          vira aviso com botão, nunca a tela toda em branco. */}
      <ErroDePagina caminho=""><ProvedorConta><App /></ProvedorConta></ErroDePagina>
    </StrictMode>,
  )
}

registrarServiceWorker()

// Pré-carga das páginas: ao tocar ou passar por cima de um link, e o caminho
// mais provável (montar sessão, responder, resumo) quando o aparelho fica
// ocioso. Quem ativou a economia de dados no celular fica de fora da segunda.
iniciarPreCarga()
