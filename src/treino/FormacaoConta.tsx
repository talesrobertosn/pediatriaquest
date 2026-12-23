import {estados,etapas,formacao,objetivos} from "./formacao";
import "./formacao.css";

export function FormacaoConta({valor,ocupado}:{valor?:unknown;ocupado:boolean}){
  const atual=formacao(valor);
  return <fieldset className="ped-formacao" disabled={ocupado}>
    <legend>Perfil de estudo · opcional</legend>
    <label>Em que etapa você está?
      <select name="etapa" defaultValue={atual.etapa}>
        <option value="">Escolher etapa</option>
        {etapas.map(e=><option key={e}>{e}</option>)}
      </select>
    </label>
    <label>Qual é seu objetivo principal?
      <select name="prova" defaultValue={atual.prova}>
        <option value="">Escolher objetivo</option>
        {objetivos.map(e=><option key={e}>{e}</option>)}
      </select>
    </label>
    <label>Instituição de ensino ou serviço
      <input type="text" name="servico" autoComplete="organization" defaultValue={atual.servico} maxLength={100}/>
    </label>
    <label>Estado
      <select name="uf" defaultValue={atual.uf}>
        <option value="">Escolher UF</option>
        {estados.map(e=><option key={e}>{e}</option>)}
      </select>
    </label>
  </fieldset>;
}
