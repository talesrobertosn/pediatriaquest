import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'


// Exercita o componente real, sem depender do relógio, da conta ou de um navegador.
const { outputFiles } = await build({
  entryPoints: ['src/paginas/AgendaCronograma.tsx'],
  bundle: true, write: false, platform: 'node', format: 'esm', define: { 'process.env.NODE_ENV': '"production"' },
  jsx: 'automatic', loader: { '.css': 'empty' },
})
const { AgendaCronograma, termino } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
assert.equal(termino('07:05', 54.6), '08:00')
assert.equal(termino('23:50', 10), '00:00 +1 dia')
assert.equal(termino('23:50', 1455), '00:05 +2 dias')

const chave = '2026-12-14'
function agenda(celula, meta = 1, semana = true) {
  return renderToStaticMarkup(createElement(AgendaCronograma, {
    lista: [{ chave, data: new Date(2026, 11, 14), fase: 'conteudo', hoje: true, ...celula }],
    selecao: chave, escolher() {}, semana, minutos: 2, meta, inicio: '23:59', nomeArea: s => s,
  }))
}
const hoje = agenda({})
assert.match(hoje, /aria-current="date"/)
assert.match(hoje, /1 questão, 23:59 – 00:01 \+1 dia/)
assert.match(agenda({}, 2), /2 questões/)
assert.match(agenda({ passado: true, hoje: false, feito: { n: 1 } }), /1<small> feita/)
assert.doesNotMatch(agenda({ fase: 'dia' }), /23:59/)
assert.match(agenda({ fase: 'antes' }), /disabled/)
assert.doesNotMatch(agenda({ fase: 'antes' }), /questões|23:59/)
assert.match(agenda({ folga: true }, 0), /Folga/)
assert.match(agenda({ fase: 'vespera' }, 0, false), /Vésp\./)
console.log('Agenda validada em semana, mês, folga, prova e virada de dia.')
