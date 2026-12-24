import {useState} from "react";
import {gravar,ler} from "../treino/historico";

/** O aceite fica neste aparelho. Mudou o texto dos compromissos, muda a chave e o aceite é pedido de novo. */
export const chaveUso="ped:calculadoras:uso:v1";
export const COMPROMISSOS=[
  ["Só para estudo.","As calculadoras servem para aprender o raciocínio e treinar para a prova. Não são produto para saúde nem sistema de apoio à decisão."],
  ["Não use para decidir a conduta de um paciente.","O resultado não faz diagnóstico, não indica tratamento e não substitui a prescrição."],
  ["Analise caso a caso.","Idade, peso, exame físico, comorbidades e contexto mudam a interpretação. Nenhum número sozinho responde por uma criança."],
  ["Confira antes de confiar.","Podem existir erros. Não houve revisão médica individual de cada calculadora. Refaça a conta e compare com a fonte citada, a bula e o protocolo do serviço."],
  ["A responsabilidade profissional é de quem atende.","Toda decisão clínica cabe ao médico habilitado que avaliou o paciente."],
  ["Não informe dados que identifiquem um paciente.","Nome, registro, data de nascimento e foto não entram aqui."]
] as const;

/** Uma linha discreta no pé de toda calculadora, na tela e no papel (Tales, 23/12/2026). */
export const NotaCalculadoras=()=><p className="calc-nota">Apenas para estudo. Não use para decidir a conduta de um paciente: analise caso a caso e confira na fonte. <a href="#/termos">Termos de uso</a></p>;

export function usarAceite(){
  const [aceito,marcar]=useState(()=>ler<boolean>(chaveUso,false)===true);
  return {aceito,aceitar(){gravar(chaveUso,true);marcar(true)}};
}

export function AntesDeUsar({aceitar}:{aceitar:()=>void}){
  const [lido,marcar]=useState(false);
  return <section className="calc-uso" aria-labelledby="calc-uso">
    <h2 id="calc-uso">Antes de calcular</h2>
    <ul>{COMPROMISSOS.map(([t,x])=><li key={t}><strong>{t}</strong> {x}</li>)}</ul>
    <label className="calc-uso__aceite"><input type="checkbox" checked={lido} onChange={e=>marcar(e.target.checked)}/> <span>Li e entendi. Vou usar só para estudo e assumo a responsabilidade pelo uso que fizer.</span></label>
    <button type="button" className="botao principal" disabled={!lido} onClick={aceitar}>Abrir a calculadora</button>
  </section>;
}
