import aco from '../../nucleo/implantes/catalogo/trauma/traumedica-hpf2.json'
import titanio from '../../nucleo/implantes/catalogo/trauma/traumedica-hpf2-titanio.json'
import placaL from '../../nucleo/implantes/catalogo/trauma/traumedica-placa-l.json'
import placaT from '../../nucleo/implantes/catalogo/trauma/traumedica-placa-t.json'

/** Consulta de códigos, separada da escolha do implante e dos cálculos do plano. */
export function ConsultaSuprimed({ tipo }: { tipo: 'haste' | 'placa' }) {
  const linhas = tipo === 'haste' ? [aco, titanio] : [placaL, placaT]
  return <details className="v-mais">
    <summary>Consultar códigos da Suprimed Implantes</summary>
    <div>
      <p className="v-nota">A Suprimed distribui produtos da Traumédica. Confira a etiqueta e a disponibilidade. Esta consulta não altera o plano.</p>
      {linhas.map(l => <details key={l.nome} className="v-nota">
        <summary>{l.nome} · {l.material}</summary>
        <p>{l.observacao}</p>
        {'hastes' in l ? <>
          <b>Hastes de {l.anguloGraus}°</b>
          <ul>{l.hastes.map(h => <li key={h.codigo}>{h.codigo} · Ø {h.diametroMm} × {h.comprimentoMm} mm</li>)}</ul>
          <b>Parafusos {l.tipoParafuso}</b>
          <ul>{l.parafusos.map(p => <li key={p.codigo}>{p.codigo} · {p.comprimentoMm} mm</li>)}</ul>
        </> : <ul>{l.tamanhos.map(p => <li key={p.codigo}>{p.codigo} · {p.lado} · {p.furos} furos · {p.comprimentoMm} mm{p.sobConsulta && ' · sob consulta'}</li>)}</ul>}
        <a href={l.urlDistribuidora} target="_blank" rel="noreferrer">Distribuidora</a> ·{' '}
        <a href={l.url} target="_blank" rel="noreferrer">Catálogo p. {l.pagina}{'paginaParafusos' in l && ` e ${l.paginaParafusos}`}</a> ·{' '}
        <a href={l.urlMaterial} target="_blank" rel="noreferrer">Material p. {l.paginaMaterial}</a> · Anvisa {l.anvisa}
      </details>)}
    </div>
  </details>
}
